// Exports one day of flights at the Polish airports and the biggest ones in Europe (the list is
// data/airports_tracked.json) to the day summary data/flights_YYYY-MM-DD.json
// (airport -> direction -> hour -> other airport -> number of flights) and refreshes data/index.json
// (the list of days for the map).
// A day exported before 1.3.0 is a raw CSV (data/flights_YYYY-MM-DD.csv); the map still reads it.
//
// Usage:
//   node export.mjs                          yesterday, or the newest older gap of the last 30 days when yesterday
//                                            is complete; picks the source itself; does nothing when no day is missing
//   node export.mjs --source=opensky         OpenSky Network (OAuth2)
//   node export.mjs --source=aerodatabox     AeroDataBox through API.Market
//   node export.mjs --date=2026-11-03 --airports=EPWA,EPKK
//   node export.mjs --index-only             only rebuild data/index.json
//   node export.mjs --keep=60                after the export keep the 60 newest days
//
// Keys: api_key.txt (template: api_key.template.txt) or environment variables.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadConfig, yesterday, missingDays, needsRetry, sleep, toCsv } from "./lib/common.mjs";
import { trackedList, countriesOf, parseCsv } from "./lib/airports.mjs";
import { aggregate } from "./lib/aggregate.mjs";
import { createOpenSky } from "./sources/opensky.mjs";
import { createAeroDataBox } from "./sources/aerodatabox.mjs";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.join(ROOT, "data");
const TZ = "Europe/Warsaw";
// The day is the Polish day for every country, so that the hours on the map are shared.
const POLAND = ["EPWA", "EPMO", "EPKK", "EPGD", "EPWR", "EPKT", "EPPO", "EPSC", "EPRZ", "EPLB", "EPBY", "EPZG", "EPSY", "EPLL", "EPRA"];

// Tracked airports by country (built by tools/build_airports.mjs). Without the file: Poland only.
function loadTracked() {
  const file = path.join(DATA, "airports_tracked.json");
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : { PL: POLAND };
}

// How many flights a saved day has (0 when there is no such day). In a CSV only what the map shows
// counts: airports from the list and a time inside the day, the same as in the day summary.
function savedFlights(date) {
  const json = path.join(DATA, `flights_${date}.json`), csv = path.join(DATA, `flights_${date}.csv`);
  if (fs.existsSync(json)) return JSON.parse(fs.readFileSync(json, "utf8")).flights;
  if (!fs.existsSync(csv)) return 0;
  const [head, ...rows] = parseCsv(fs.readFileSync(csv, "utf8"));
  const tracked = new Set(trackedList(loadTracked()));
  const flights = rows.map((r) => Object.fromEntries(head.map((k, i) => [k, r[i]])));
  return aggregate(flights.filter((f) => tracked.has(f.airport)), { date, tz: TZ }).flights;
}

function readMeta(date) {
  try {
    return JSON.parse(fs.readFileSync(path.join(DATA, `flights_${date}.meta.json`), "utf8"));
  } catch {
    return null;
  }
}

const args = Object.fromEntries(process.argv.slice(2).map((a) => {
  const m = /^--([^=]+)(?:=(.*))?$/.exec(a);
  return m ? [m[1], m[2] ?? true] : [a, true];
}));

function buildIndex() {
  fs.mkdirSync(DATA, { recursive: true });
  const days = [];
  for (const f of fs.readdirSync(DATA)) {
    const m = /^flights_(\d{4}-\d{2}-\d{2})\.(csv|json)$/.exec(f);
    if (!m) continue;
    // A day saved in both formats (an old day exported again): the day summary wins.
    if (m[2] === "csv" && fs.existsSync(path.join(DATA, `flights_${m[1]}.json`))) continue;
    const rows = savedFlights(m[1]);
    let meta = {};
    const metaFile = path.join(DATA, `flights_${m[1]}.meta.json`);
    if (fs.existsSync(metaFile)) meta = JSON.parse(fs.readFileSync(metaFile, "utf8"));
    days.push({ date: m[1], file: f, rows, source: meta.source ?? "?", missing: meta.missing ?? [], countries: meta.countries, note: meta.note, incomplete: meta.incomplete });
  }
  days.sort((a, b) => b.date.localeCompare(a.date));
  // --keep=N: keep only the N newest days (so that the repo and the demo do not grow forever).
  const keep = Number(args.keep);
  if (keep > 0 && days.length > keep) {
    for (const d of days.splice(keep)) {
      for (const f of [`flights_${d.date}.csv`, `flights_${d.date}.json`, `flights_${d.date}.meta.json`]) fs.rmSync(path.join(DATA, f), { force: true });
      console.log(`Usunięto stary dzień ${d.date} (--keep=${keep})`);
    }
  }
  fs.writeFileSync(path.join(DATA, "index.json"), JSON.stringify({ generated: new Date().toISOString(), days }, null, 2));
  console.log(`index.json: ${days.length} dni (${days.map((d) => d.date).join(", ") || "brak"})`);
}

function pickSource(cfg) {
  const want = args.source;
  if (want === "opensky" || (!want && cfg.OPENSKY_CLIENT_ID)) return createOpenSky(cfg, { tz: TZ });
  if (want === "aerodatabox" || (!want && cfg.API_MARKET_KEY)) return createAeroDataBox(cfg, { tz: TZ });
  if (want) throw new Error(`Nieznane źródło: ${want} (opensky | aerodatabox)`);
  throw new Error("Brak kluczy API. Skopiuj api_key.template.txt jako api_key.txt i uzupełnij.");
}

async function main() {
  if (args["index-only"]) return buildIndex();

  // Without --date: the newest day that is not in data/ or was saved with gaps, so yesterday first.
  // One day takes about 3,600 of the 4,000 daily OpenSky credits: an older gap is filled only when
  // yesterday is complete and the credits are still there (checked after the first request below).
  let date = args.date;
  if (typeof date !== "string") {
    const have = new Set();
    if (fs.existsSync(DATA)) for (const f of fs.readdirSync(DATA)) {
      const m = /^flights_(\d{4}-\d{2}-\d{2})\.(csv|json)$/.exec(f);
      if (m && !needsRetry(readMeta(m[1]))) have.add(m[1]);
    }
    date = missingDays(have, yesterday(TZ))[0];
    if (!date) {
      console.log("Wszystkie dni z ostatnich 30 są już pobrane, nic do zrobienia.");
      return;
    }
  }
  const cfg = loadConfig(path.join(ROOT, "api_key.txt"));
  const source = pickSource(cfg);
  const tracked = loadTracked();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`Zła data: ${date}`);
  const airports = typeof args.airports === "string" ? args.airports.split(",").map((s) => s.trim().toUpperCase()).filter(Boolean) : trackedList(tracked);
  const pause = Number(args.sleep ?? 500);

  console.log(`Eksport ${date} (${TZ}), źródło: ${source.name}`);
  console.log(`Lotniska (${airports.length}): ${airports.join(", ")}\n`);

  fs.mkdirSync(DATA, { recursive: true });
  const partial = path.join(DATA, `flights_${date}.partial.csv`);
  const rows = [];
  const failed = [];
  let checked = false;

  const runJob = async (job) => {
    try {
      const r = await job.run();
      rows.push(...r);
      console.log(`  ${job.label}: ${r.length}`);
      return true;
    } catch (e) {
      console.warn(`  ${job.label}: BŁĄD ${e.message}`);
      if (e.status === 400 || e.status === 401 || e.status === 403) {
        // A problem with the key or the subscription: the next requests would fail too.
        throw new Error(`Źródło ${source.name} odrzuciło zapytanie (${e.message}). Sprawdź klucz/subskrypcję w api_key.txt.`);
      }
      return false;
    }
  };

  let left = airports.reduce((n, ap) => n + source.jobs(ap, date).length, 0);
  for (const ap of airports) {
    console.log(`== ${ap}`);
    for (const job of source.jobs(ap, date)) {
      if (!(await runJob(job))) failed.push(job);
      left--;
      // The source reports the credits only in its answer. Too few for the whole day (e.g. a second run
      // on the same day): stop at once instead of saving a day with only the first airports.
      if (!checked && source.enoughFor?.(left) === false) {
        console.warn(`\nZa mało kredytów na cały dzień ${date}: nic nie zapisano, spróbuje następny przebieg.`);
        console.log(source.quota());
        return;
      }
      checked = true;
      await sleep(pause);
    }
    fs.writeFileSync(partial, toCsv(rows)); // checkpoint after every airport
  }

  if (failed.length) {
    console.log(`\nPonawiam ${failed.length} nieudanych zapytań...`);
    await sleep(5000);
    for (let i = failed.length - 1; i >= 0; i--) {
      if (await runJob(failed[i])) failed.splice(i, 1);
      await sleep(pause);
    }
  }

  if (!rows.length && failed.length) {
    // Nothing arrived (e.g. the source is down or the credits ran out): do not save an empty day.
    throw new Error(`Żadne zapytanie się nie udało, dzień ${date} nie został zapisany.`);
  }
  const day = aggregate(rows, { date, tz: TZ });
  const out = path.join(DATA, `flights_${date}.json`);
  // a day saved earlier (with or without a meta file) already counts as one attempt
  const prevMeta = readMeta(date);
  const prevFlights = savedFlights(date);
  const attempts = (prevMeta?.attempts ?? (prevFlights ? 1 : 0)) + 1;
  if (prevFlights > day.flights) {
    // The new attempt brought fewer flights than the saved day: keep the old one, only count the attempt.
    fs.writeFileSync(path.join(DATA, `flights_${date}.meta.json`), JSON.stringify({ ...prevMeta, date, attempts }, null, 2));
    fs.rmSync(partial, { force: true });
    console.warn(`\nPonowna próba dała ${day.flights} lotów, poprzedni zapis ma ${prevFlights}: zostaje poprzedni (próba ${attempts}).`);
    process.exitCode = 2;
    return;
  }
  fs.writeFileSync(out, JSON.stringify(day));
  fs.rmSync(partial, { force: true });
  fs.rmSync(path.join(DATA, `flights_${date}.csv`), { force: true }); // the old file of this day
  const missing = failed.map((j) => j.label);
  fs.writeFileSync(path.join(DATA, `flights_${date}.meta.json`), JSON.stringify({ date, source: source.name, exported: new Date().toISOString(), countries: countriesOf(airports, tracked), missing, attempts }, null, 2));

  console.log(`\nZapisano ${path.relative(ROOT, out)} (${day.flights} lotów na ${Object.keys(day.airports).length} lotniskach, ${Math.round(fs.statSync(out).size / 1024)} KB)`);
  if (day.outside) console.log(`Pominięto ${day.outside} lotów z czasem spoza dnia.`);
  if (missing.length) console.warn(`UWAGA, brakuje danych: ${missing.join("; ")}`);
  const quota = source.quota?.();
  if (quota) console.log(quota);
  buildIndex();
  if (missing.length) process.exitCode = 2;
}

main().catch((e) => {
  console.error(`\n${e.message}`);
  process.exitCode = 1;
});
