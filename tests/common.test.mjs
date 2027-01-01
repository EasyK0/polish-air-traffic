// Tests for lib/common.mjs: Warsaw dates (including DST change days), CSV output,
// config loading and the HTTP retry logic (with a fake fetch, no network).
// Run: node --test tests/*.test.mjs
import { test, describe, beforeEach, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  localMidnightUtc, localDate, dayBoundsUnix, toCsv, CSV_HEADER,
  loadConfig, fetchJson, HttpError, missingDays, needsRetry, MAX_ATTEMPTS, localDateTime,
} from "../lib/common.mjs";
import { createAeroDataBox } from "../sources/aerodatabox.mjs";

const TZ = "Europe/Warsaw";
const iso = (ms) => new Date(ms).toISOString();

describe("Warsaw dates", () => {
  test("midnight in winter (CET, UTC+1) and summer (CEST, UTC+2)", () => {
    assert.equal(iso(localMidnightUtc("2026-01-15", TZ)), "2026-01-14T23:00:00.000Z");
    assert.equal(iso(localMidnightUtc("2026-07-01", TZ)), "2026-06-30T22:00:00.000Z");
  });

  test("DST change days start at the right UTC time", () => {
    // 2026-03-29: clocks go forward at 02:00, midnight is still CET.
    assert.equal(iso(localMidnightUtc("2026-03-29", TZ)), "2026-03-28T23:00:00.000Z");
    assert.equal(iso(localMidnightUtc("2026-03-30", TZ)), "2026-03-29T22:00:00.000Z");
    // 2026-10-25: clocks go back at 03:00, midnight is still CEST.
    assert.equal(iso(localMidnightUtc("2026-10-25", TZ)), "2026-10-24T22:00:00.000Z");
    assert.equal(iso(localMidnightUtc("2026-10-26", TZ)), "2026-10-25T23:00:00.000Z");
  });

  test("day bounds: 24 h normally, 23 h in March, 25 h in October", () => {
    const hours = (d) => {
      const { begin, end } = dayBoundsUnix(d, TZ);
      return (end + 1 - begin) / 3600;
    };
    assert.equal(hours("2026-11-12", TZ), 24);
    assert.equal(hours("2026-03-29", TZ), 23);
    assert.equal(hours("2026-10-25", TZ), 25);
  });

  test("day bounds across a month and year end", () => {
    const { begin, end } = dayBoundsUnix("2026-12-31", TZ);
    assert.equal(iso(begin * 1000), "2026-12-30T23:00:00.000Z");
    assert.equal(iso((end + 1) * 1000), "2026-12-31T23:00:00.000Z");
  });

  test("localDate uses Warsaw time, not UTC", () => {
    assert.equal(localDate(Date.parse("2026-03-28T23:30:00Z"), TZ), "2026-03-29");
    assert.equal(localDate(Date.parse("2026-07-01T21:59:59Z"), TZ), "2026-07-01");
    assert.equal(localDate(Date.parse("2026-07-01T22:00:00Z"), TZ), "2026-07-02");
  });
});

describe("toCsv", () => {
  test("header only for no rows", () => {
    assert.equal(toCsv([]), CSV_HEADER.join(",") + "\n");
  });

  test("quotes every value, doubles quotes, empty for missing values", () => {
    const csv = toCsv([{ type: "dep", airport: "EPWA", callsign: 'LO "1"', icao24: null, firstSeen: 0, lastSeen: 10 }]);
    const lines = csv.split("\n");
    assert.equal(lines.length, 3);
    assert.equal(lines[2], "");
    assert.equal(lines[1], '"dep","EPWA","LO ""1""","","0","10","",""');
  });

  test("commas and newlines stay inside one quoted field", () => {
    const csv = toCsv([{ callsign: "A,B\nC" }]);
    assert.ok(csv.includes('"A,B\nC"'));
  });
});

describe("loadConfig", () => {
  const KEYS = ["OPENSKY_CLIENT_ID", "OPENSKY_CLIENT_SECRET", "API_MARKET_KEY", "GATEWAY_BASE"];
  let saved, dir;
  beforeEach(() => {
    saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));
    for (const k of KEYS) delete process.env[k];
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "pat-"));
  });
  afterEach(() => {
    for (const k of KEYS) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test("reads KEY=VALUE lines, skips comments, keys upper-cased", () => {
    const file = path.join(dir, "api_key.txt");
    fs.writeFileSync(file, "# comment\r\nopensky_client_id = abc \r\nOPENSKY_CLIENT_SECRET=x=y\n#API_MARKET_KEY=no\n");
    assert.deepEqual(loadConfig(file), { OPENSKY_CLIENT_ID: "abc", OPENSKY_CLIENT_SECRET: "x=y" });
  });

  test("environment variables win; missing file is fine", () => {
    const file = path.join(dir, "api_key.txt");
    fs.writeFileSync(file, "OPENSKY_CLIENT_ID=from-file\n");
    process.env.OPENSKY_CLIENT_ID = "from-env";
    assert.equal(loadConfig(file).OPENSKY_CLIENT_ID, "from-env");
    assert.deepEqual(loadConfig(path.join(dir, "missing.txt")), { OPENSKY_CLIENT_ID: "from-env" });
  });
});

describe("fetchJson", () => {
  let calls;
  const fast = { baseMs: 1, timeoutMs: 1000 };
  // Fake fetch answering with the given responses in order.
  const fakeFetch = (...responses) => {
    calls = 0;
    mock.method(globalThis, "fetch", async () => {
      const r = responses[Math.min(calls++, responses.length - 1)];
      if (r instanceof Error) throw r;
      return new Response(r.body ?? "", { status: r.status ?? 200, headers: r.headers ?? {} });
    });
  };
  beforeEach(() => mock.method(console, "warn", () => {}));
  afterEach(() => mock.restoreAll());

  test("returns parsed JSON, null for an empty body", async () => {
    fakeFetch({ body: '{"a":1}' });
    assert.deepEqual(await fetchJson("https://x", {}, fast), { a: 1 });
    fakeFetch({ body: "" });
    assert.equal(await fetchJson("https://x", {}, fast), null);
  });

  test("retries 429 and 5xx, then succeeds", async () => {
    fakeFetch({ status: 429 }, { status: 503 }, { body: "[1]" });
    assert.deepEqual(await fetchJson("https://x", {}, fast), [1]);
    assert.equal(calls, 3);
  });

  test("retries network errors", async () => {
    fakeFetch(new TypeError("fetch failed"), { body: "2" });
    assert.equal(await fetchJson("https://x", {}, fast), 2);
    assert.equal(calls, 2);
  });

  test("other 4xx errors are not retried", async () => {
    fakeFetch({ status: 404, body: "not found" }, { body: "1" });
    await assert.rejects(fetchJson("https://x", {}, fast), (e) => e instanceof HttpError && e.status === 404);
    assert.equal(calls, 1);
  });

  test("emptyStatuses mean no data", async () => {
    fakeFetch({ status: 404 });
    assert.equal(await fetchJson("https://x", {}, { ...fast, emptyStatuses: [404] }), null);
  });

  test("onResponse sees every response, also the retried ones", async () => {
    fakeFetch({ status: 429 }, { body: "[1]", headers: { "x-rate-limit-remaining": "3970" } });
    const seen = [];
    await fetchJson("https://x", {}, { ...fast, onResponse: (res) => seen.push([res.status, res.headers.get("x-rate-limit-remaining")]) });
    assert.deepEqual(seen, [[429, null], [200, "3970"]]);
  });

  test("gives up after the last retry with the last error", async () => {
    fakeFetch({ status: 500, body: "boom" });
    await assert.rejects(fetchJson("https://x", {}, { ...fast, retries: 3 }), (e) => e instanceof HttpError && e.status === 500);
    assert.equal(calls, 3);
  });

  test("a retry hint longer than maxWaitMs stops at once", async () => {
    fakeFetch({ status: 429, headers: { "x-rate-limit-retry-after-seconds": "3600" } });
    await assert.rejects(fetchJson("https://x", {}, fast), (e) => e instanceof HttpError && e.status === 429);
    assert.equal(calls, 1);
  });
});

describe("missingDays", () => {
  test("newest missing day first, across a month end", () => {
    const have = new Set(["2026-12-14", "2026-12-12", "2026-12-11", "2026-12-01"]);
    assert.deepEqual(missingDays(have, "2026-12-14", 5), ["2026-12-13", "2026-12-10"]);
    assert.deepEqual(missingDays(have, "2026-12-02", 3), ["2026-12-02", "2026-11-30"]);
  });
  test("yesterday comes before an older gap, the gap comes when yesterday is there", () => {
    const have = new Set(["2026-12-03"]);
    assert.equal(missingDays(have, "2026-12-05", 3)[0], "2026-12-05");
    have.add("2026-12-05");
    assert.equal(missingDays(have, "2026-12-05", 3)[0], "2026-12-04");
  });

  // The job was down for two weeks: saved up to 2026-12-18, back on 2027-01-02 with 14 days missing.
  // Runs it for 30 days and returns the saved days; `perDay` = how many days of flights the credits allow.
  const afterGap = (perDay, check) => {
    const day = (n) => new Date(Date.UTC(2026, 11, 18 + n)).toISOString().slice(0, 10);
    const have = new Set(Array.from({ length: 30 }, (_, i) => day(-i)));
    for (let today = 15; today < 45; today++) {
      const missing = missingDays(have, day(today - 1));
      for (const d of missing.slice(0, perDay)) have.add(d);
      check?.([...have].sort().at(-1), day(today - 1));
    }
    return have;
  };
  test("after a two-week gap the newest saved day is yesterday from the first run on", () => {
    afterGap(1, (newest, yesterday) => assert.equal(newest, yesterday));
  });
  test("with credits for a second day the two-week gap is closed as well", () => {
    assert.deepEqual(missingDays(afterGap(2), "2027-01-30", 45), []);
  });
  test("nothing missing", () => {
    assert.deepEqual(missingDays(new Set(["2026-12-14", "2026-12-13"]), "2026-12-14", 2), []);
  });
});

describe("needsRetry", () => {
  test("a day with failed requests is fetched again, at most MAX_ATTEMPTS times", () => {
    assert.equal(needsRetry(null), false);
    assert.equal(needsRetry({ missing: [] }), false);
    assert.equal(needsRetry({ missing: ["EPWA dep"] }), true); // older meta without attempts
    assert.equal(needsRetry({ missing: ["EPWA dep"], attempts: MAX_ATTEMPTS - 1 }), true);
    assert.equal(needsRetry({ missing: ["EPWA dep"], attempts: MAX_ATTEMPTS }), false);
  });
});

describe("AeroDataBox windows", () => {
  const jobs = (ap, date) => createAeroDataBox({ API_MARKET_KEY: "x" }).jobs(ap, date).map((j) => j.label);
  test("the Polish day in the airport's own time", () => {
    assert.equal(localDateTime(Date.UTC(2026, 11, 16, 23, 0), "Europe/Warsaw"), "2026-12-17T00:00");
    assert.deepEqual(jobs("EPWA", "2026-12-16"), ["EPWA 00:00-11:59", "EPWA 12:00-23:59"]);
    assert.deepEqual(jobs("EGLL", "2026-12-16"), ["EGLL 23:00-10:59", "EGLL 11:00-22:59"]);
    assert.deepEqual(jobs("LTFM", "2026-12-16"), ["LTFM 02:00-13:59", "LTFM 14:00-01:59"]);
    assert.deepEqual(jobs("LGAV", "2026-07-01"), ["LGAV 01:00-12:59", "LGAV 13:00-00:59"]);
  });
  test("a 25-hour day takes three windows of at most 12 h", () => {
    assert.deepEqual(jobs("EPWA", "2026-10-25"), ["EPWA 00:00-10:59", "EPWA 11:00-22:59", "EPWA 23:00-23:59"]);
  });
});
