// Source: AeroDataBox through API.Market (needs an active subscription, e.g. the free Basic plan).
// The API returns at most 12 h per request, so a day is 2 windows per airport (3 on the day with 25 hours).
import { fetchJson, dayBoundsUnix, localDateTime } from "../lib/common.mjs";

// AeroDataBox expects the LOCAL time of the airport, while the day is counted in Polish time. The time
// zone follows the first two letters of the ICAO code; the other tracked airports use Central European Time.
const TZ_BY_PREFIX = {
  EG: "Europe/London", EI: "Europe/Dublin", LP: "Europe/Lisbon", GC: "Atlantic/Canary",
  LT: "Europe/Istanbul", LG: "Europe/Athens", EF: "Europe/Helsinki", LR: "Europe/Bucharest",
  LB: "Europe/Sofia", LC: "Asia/Nicosia", EV: "Europe/Riga", EY: "Europe/Vilnius", EE: "Europe/Tallinn",
  UK: "Europe/Kyiv", LU: "Europe/Chisinau",
};
const AZORES = new Set(["LPPD", "LPLA", "LPHR", "LPPI", "LPSJ", "LPGR", "LPFL", "LPCR", "LPAZ"]);
export const airportTz = (ap, fallback) => (AZORES.has(ap) ? "Atlantic/Azores" : TZ_BY_PREFIX[ap.slice(0, 2)] ?? fallback);

const STORE = "aedbx", PRODUCT = "aerodatabox";

const unix = (ts) => {
  if (!ts) return "";
  const n = Math.floor(new Date(ts.replace(" ", "T")).getTime() / 1000);
  return Number.isFinite(n) ? n : "";
};
// The best known time of a movement: actual (runway) -> revised -> scheduled.
const bestTime = (mv) => mv?.runwayTime?.utc || mv?.revisedTime?.utc || mv?.scheduledTime?.utc || "";
const icaoOf = (mv) => mv?.airport?.icao || "";

export function createAeroDataBox(cfg, { tz = "Europe/Warsaw" } = {}) {
  const key = cfg.API_MARKET_KEY;
  if (!key) throw new Error("Brak API_MARKET_KEY w api_key.txt");
  const base = `${cfg.GATEWAY_BASE || "https://prod.api.market/api/v1"}/${STORE}/${PRODUCT}`;

  function url(ap, from, to) {
    const u = new URL(`${base}/flights/airports/icao/${ap}/${from}/${to}`);
    const p = { withLeg: "true", direction: "Both", withCancelled: "false", withCodeshared: "true",
      withCargo: "false", withPrivate: "false", withLocation: "false" };
    for (const [k, v] of Object.entries(p)) u.searchParams.set(k, v);
    return u.toString();
  }

  function rowsFrom(json, ap) {
    const out = [];
    const seen = new Set();
    const add = (f, type) => {
      // A codeshare flight is the same aircraft under another number: skip it.
      if (f.codeshareStatus === "IsCodeshared") return;
      const dep = f.departure, arr = f.arrival;
      // A departure counts when it leaves our airport, an arrival when it lands there.
      const depT = unix(bestTime(dep)), arrT = unix(bestTime(arr));
      const row = {
        type, airport: ap, callsign: f.number || f.callSign || "", icao24: f.aircraft?.modeS || "",
        firstSeen: depT, lastSeen: arrT,
        estDepartureAirport: type === "departure" ? ap : icaoOf(dep),
        estArrivalAirport: type === "arrival" ? ap : icaoOf(arr),
      };
      if ((type === "departure" && !depT) || (type === "arrival" && !arrT)) return;
      const k = [type, row.firstSeen, row.lastSeen, row.estDepartureAirport, row.estArrivalAirport].join("|");
      if (seen.has(k)) return; // a second number of the same flight
      seen.add(k);
      out.push(row);
    };
    for (const f of json?.departures ?? []) add(f, "departure");
    for (const f of json?.arrivals ?? []) add(f, "arrival");
    return out;
  }

  const headers = { Accept: "application/json", "x-magicapi-key": key };

  return {
    name: "aerodatabox",
    jobs(ap, date) {
      // The Polish day in the airport's time, in windows of at most 12 h (a clock-change day has 23 or 25 h).
      const local = airportTz(ap, tz);
      const { begin, end } = dayBoundsUnix(date, tz);
      const windows = [];
      for (let from = begin; from <= end; from += 12 * 3600) {
        const to = Math.min(from + 12 * 3600 - 60, end);
        windows.push([localDateTime(from * 1000, local), localDateTime(to * 1000, local)]);
      }
      return windows.map(([from, to]) => ({
        label: `${ap} ${from.slice(11)}-${to.slice(11)}`,
        run: async () => rowsFrom(await fetchJson(url(ap, from, to), { headers }), ap),
      }));
    },
  };
}
