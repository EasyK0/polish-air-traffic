// Tests for export.mjs as a whole and for how index.html picks a day: a copy of the exporter in a
// temporary folder, with OpenSky replaced by a stub. No network.
// Run: node --test tests/*.test.mjs
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { toCsv } from "../lib/common.mjs";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const DATE = "2026-11-24";
const NOON = Date.UTC(2026, 10, 24, 11) / 1000;
const flight = (airport, type = "departure", ts = NOON) =>
  ({ type, airport, callsign: "X", icao24: "a", firstSeen: ts, lastSeen: ts, estDepartureAirport: airport, estArrivalAirport: "EGLL" });

// Runs export.mjs with `data` as its data folder; every OpenSky answer has `flights` flights and
// says `credits` are left. `now` (ms) sets the clock that decides which day is yesterday.
function run(data, args, { flights = 1, credits = 4000, now } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "export-"));
  try {
    for (const f of ["export.mjs", "lib", "sources"]) fs.cpSync(path.join(ROOT, f), path.join(dir, f), { recursive: true });
    fs.mkdirSync(path.join(dir, "data"));
    for (const [name, text] of Object.entries(data)) fs.writeFileSync(path.join(dir, "data", name), text);
    const answer = JSON.stringify(Array.from({ length: flights }, () => ({ callsign: "X", icao24: "a", firstSeen: NOON, lastSeen: NOON })));
    fs.writeFileSync(path.join(dir, "stub.mjs"), `globalThis.fetch = async (u) => String(u).includes("openid")
      ? new Response('{"access_token":"x","expires_in":1800}')
      : new Response(${JSON.stringify(answer)}, { headers: { "x-rate-limit-remaining": "${credits}" } });
      ${now ? `Date.now = () => ${now};` : ""}`);
    const done = spawnSync(process.execPath, ["--import", pathToFileURL(path.join(dir, "stub.mjs")).href, "export.mjs", "--sleep=0", ...args],
      { cwd: dir, encoding: "utf8", env: { ...process.env, OPENSKY_CLIENT_ID: "x", OPENSKY_CLIENT_SECRET: "x" } });
    const files = {};
    for (const f of fs.readdirSync(path.join(dir, "data"))) files[f] = fs.readFileSync(path.join(dir, "data", f), "utf8");
    return { code: done.status, out: done.stdout + done.stderr, files };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const TRACKED = JSON.stringify({ PL: ["EPWA", "EPKK"] });

describe("export.mjs", () => {
  test("the list counts only the flights the map shows", () => {
    const rows = [flight("EPWA"), flight("EPKK", "arrival"), flight("LKPR"), flight("EPWA", "departure", NOON - 86400)];
    const { files } = run({ "airports_tracked.json": TRACKED, [`flights_${DATE}.csv`]: toCsv(rows) }, ["--index-only"]);
    assert.equal(JSON.parse(files["index.json"]).days[0].rows, 2);
  });

  test("a new export with fewer flights does not replace a day saved as CSV", () => {
    const csv = toCsv(Array.from({ length: 10 }, () => flight("EPWA")));
    const { code, files } = run({ "airports_tracked.json": TRACKED, [`flights_${DATE}.csv`]: csv }, [`--date=${DATE}`]);
    assert.equal(code, 2);
    assert.equal(files[`flights_${DATE}.csv`], csv);
    assert.equal(files[`flights_${DATE}.json`], undefined);
  });

  test("a new export with more flights replaces the CSV", () => {
    const data = { "airports_tracked.json": TRACKED, [`flights_${DATE}.csv`]: toCsv([flight("EPWA")]) };
    const { code, files } = run(data, [`--date=${DATE}`]);
    assert.equal(code, 0);
    assert.equal(files[`flights_${DATE}.csv`], undefined);
    assert.equal(JSON.parse(files[`flights_${DATE}.json`]).flights, 4);
  });

  test("too few credits for the whole day: stops after one request and saves nothing", () => {
    const { code, out, files } = run({ "airports_tracked.json": TRACKED }, [`--date=${DATE}`], { credits: 60 });
    assert.equal(code, 0);
    assert.match(out, /Too few credits/);
    assert.deepEqual(Object.keys(files), ["airports_tracked.json"]);
  });

  test("after a two-week gap: yesterday first, an older day only when yesterday is complete and the credits are enough", () => {
    const now = Date.UTC(2026, 10, 25, 8); // the last saved day is 2026-11-10, so 14 days are missing
    const days = (files) => Object.keys(files).filter((f) => /^flights_[\d-]+\.json$/.test(f)).map((f) => f.slice(8, 18)).sort();
    const old = Array.from({ length: 16 }, (_, i) => new Date(Date.UTC(2026, 10, 10 - i)).toISOString().slice(0, 10));
    const saved = { "airports_tracked.json": TRACKED, ...Object.fromEntries(old.map((d) => [`flights_${d}.json`, '{"flights":4}'])) };

    const first = run(saved, [], { now }).files;
    assert.deepEqual(days(first).slice(-2), ["2026-11-10", "2026-11-24"]);

    assert.deepEqual(days(run(first, [], { now, credits: 60 }).files), days(first));
    assert.deepEqual(days(run(first, [], { now }).files).slice(-3), ["2026-11-10", "2026-11-23", "2026-11-24"]);

    const incomplete = { ...first, [`flights_${DATE}.meta.json`]: '{"missing":["EPWA"],"attempts":1}' };
    const retried = run(incomplete, [], { now }).files;
    assert.deepEqual(days(retried), days(first));
    assert.equal(JSON.parse(retried[`flights_${DATE}.meta.json`]).attempts, 2);
  });

  test("a day marked as incomplete says so in index.json", () => {
    const data = { "airports_tracked.json": TRACKED, [`flights_${DATE}.csv`]: toCsv([flight("EPWA")]), [`flights_${DATE}.meta.json`]: '{"incomplete":true}' };
    assert.equal(JSON.parse(run(data, ["--index-only"]).files["index.json"]).days[0].incomplete, true);
  });
});

describe("index.html", () => {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8").replaceAll("\r\n", "\n");
  const cut = (from, to) => html.slice(html.indexOf(from), html.indexOf(to, html.indexOf(from)));

  test("opens on the newest complete day, or the newest when none is complete", () => {
    const newestComplete = new Function(`${cut("const newestComplete", "\n\n")}; return newestComplete;`)();
    const day = (date, more) => ({ date, missing: [], ...more });
    const partial = day("2026-12-18", { missing: ["EPWA departures"] });
    assert.equal(newestComplete([partial, day("2026-12-17", { incomplete: true }), day("2026-12-16")]).date, "2026-12-16");
    assert.equal(newestComplete([partial]).date, "2026-12-18");
  });

  // Fills the day list in the given language; `now` is the clock for the "data up to" note below it.
  const dayList = (lang, days, now = Date.UTC(2026, 11, 19, 12)) => {
    const els = {};
    new Function("$", "state", "Date", `const LANG = "${lang}", esc = String, TZ = "Europe/Warsaw";
      ${cut("const localFmt", "\nconst inWindow")}
      ${cut("const fmt =", "\n")} ${cut("const I18N =", "\nlet LANG")} ${cut("const LOCALE", "\nconst depArrHtml")}
      ${cut("function plural", "\n\n")} ${cut("const dayName", "\n")} ${cut("function fillDaySelect", "\n\n")} fillDaySelect();`)(
      (id) => (els[id] ??= {}), { days }, class extends Date { static now() { return now; } });
    return { list: els.daySelect.innerHTML.replace(/\s/g, " "), note: els.dataUpTo?.textContent };
  };

  test("departures + arrivals are called movements, not flights", () => {
    // A flight between two airports of the list is in the data twice: as a departure and as an arrival.
    const days = [{ date: "2026-12-18", rows: 29652 }];
    assert.match(dayList("en", days).list, /· 29,652 movements</);
    assert.match(dayList("pl", days).list, /· 29 652 operacje</);
    const kpi = /id="kTotal">.*?data-i18n="(\w+)"/.exec(html);
    const I18N = new Function(`${cut("const I18N =", "\nlet LANG")} return I18N;`)();
    assert.equal(I18N.en[kpi[1]].replace(/\s/g, " "), "movements (departures + arrivals)");
    assert.equal(I18N.pl[kpi[1]].replace(/\s/g, " "), "operacje (odloty + przyloty)");
  });

  test("says how old the data is when the newest day is older than 3 days", () => {
    const days = [{ date: "2026-12-18", rows: 1 }, { date: "2026-12-17", rows: 1 }];
    const note = (lang, iso) => dayList(lang, days, Date.parse(iso)).note;
    assert.equal(note("en", "2026-12-21T22:59:00Z"), ""); // 23:59 in Warsaw, 3 days later
    assert.equal(note("en", "2026-12-21T23:00:00Z"), "Data up to 18 December 2026");
    assert.equal(note("pl", "2027-01-01T12:00:00Z"), "Dane do 18 grudnia 2026");
  });

  test("a slow answer for a day no longer chosen is ignored", async () => {
    const free = {}, shown = [];
    const chooseDay = new Function("loadDay", "render", "state", `
      const setScale = () => {}, fillCountrySelect = () => {}, updateSubtitle = () => {}, updateNotes = () => {}, isActive = () => true;
      const legend = null, location = { href: "http://x/" }, history = { replaceState() {} }, $ = () => ({}), esc = String;
      ${cut("let dayAsked", "\nfunction updateNotes")}; return chooseDay;`)(
      (day) => new Promise((done) => { free[day.date] = () => done({ flights: [], outside: 0 }); }),
      () => shown.push(state.day.date),
      globalThis.state = { days: [{ date: "a" }, { date: "b" }] });
    const both = [chooseDay("a"), chooseDay("b")];
    free.b(); await both[1]; free.a(); await both[0];
    assert.deepEqual(shown, ["b"]);
  });
});

describe("daily-export.yml", () => {
  test("a commit with only a meta file changed does not stop the job", () => {
    const yml = fs.readFileSync(path.join(ROOT, ".github/workflows/daily-export.yml"), "utf8");
    assert.match(yml, /day=\$\(git diff .*\|\| true\)/);
  });
});
