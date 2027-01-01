// Airports from the OurAirports database: coordinates for the routes and the list of airports the
// export tracks (all Polish ones and the biggest in Europe). Functions only, no file reading, so
// that they can be tested.

// The export asks OpenSky about every airport separately: 2 requests per airport per day, 30 credits
// each, and a free account has 4,000 credits a day. So about 60 airports fit: the 15 Polish ones
// and the 45 biggest in Europe. (The /flights/all endpoint would give all of Europe in 14 requests,
// 420 credits a day, but it returns only about 27% of the flights: tested 2026-11-15.)

// Europe's biggest airports by number of passengers (without the Polish ones, all of those are in).
// The list is written by hand, because OurAirports has no traffic figures. No Russian airports:
// OpenSky barely sees them, so the numbers would be misleading.
export const HUBS = [
  "EGLL", "EGKK", "EGCC", "EGSS", "EGGW", "EGPH", "EGBB", // United Kingdom
  "LTFM", "LTFJ", "LTAI",                                 // Turkey
  "LFPG", "LFPO", "LFMN", "LFLL",                         // France
  "LEMD", "LEBL", "LEPA", "LEMG", "LEAL",                 // Spain
  "EDDF", "EDDM", "EDDB", "EDDL", "EDDH",                 // Germany
  "LIRF", "LIMC", "LIME", "LIPZ", "LIRN",                 // Italy
  "EHAM", "EIDW", "LOWW", "LSZH", "LSGG", "LPPT", "LPPR", "LGAV", "EKCH", "ENGM", "ESSA",
  "EBBR", "EFHK", "LHBP", "LKPR", "LROP",
];
export const HOME = "PL"; // the country whose airports with scheduled flights are all tracked

export function parseCsv(text) {
  const rows = []; let row = [], field = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; } else field += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
    else if (c !== "\r") field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows;
}

const RANK = { large_airport: 3, medium_airport: 2, small_airport: 1 };

// Rows of airports.csv -> airports with an ICAO code (for duplicate codes the bigger airport wins).
export function readAirports(csvText) {
  const [header, ...rows] = parseCsv(csvText);
  const col = Object.fromEntries(header.map((h, i) => [h, i]));
  const byIcao = new Map();
  for (const r of rows) {
    const icao = (r[col.icao_code] || r[col.gps_code] || "").toUpperCase();
    if (!/^[A-Z]{4}$/.test(icao)) continue;
    const type = r[col.type];
    if (type === "closed" || type === "heliport") continue;
    const lat = Math.round(+r[col.latitude_deg] * 1e4) / 1e4, lon = Math.round(+r[col.longitude_deg] * 1e4) / 1e4;
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const rank = RANK[type] ?? 0;
    if (byIcao.has(icao) && byIcao.get(icao).rank >= rank) continue;
    byIcao.set(icao, {
      icao, rank, type, lat, lon,
      iata: r[col.iata_code] || "", name: r[col.name], city: r[col.municipality] || "",
      country: r[col.iso_country] || "", region: r[col.iso_region] || "",
      scheduled: r[col.scheduled_service] === "yes",
    });
  }
  return [...byIcao.values()].sort((a, b) => a.icao.localeCompare(b.icao));
}

// Coordinates for drawing the routes: large/medium airports or those with scheduled flights, plus all Polish ones.
// Format: { "EPWA": [lat, lon, "WAW", "name", "city", "PL"] }.
export function buildCoords(airports) {
  const out = {};
  for (const a of airports) {
    if (!(a.icao.startsWith("EP") || a.rank >= 2 || a.scheduled)) continue;
    out[a.icao] = [a.lat, a.lon, a.iata, a.name, a.city, a.country];
  }
  return out;
}

// Airports the export tracks, by country: { "PL": ["EPWA", ...], "AT": ["LOWW"], ... }.
// Poland first (large and medium airports with scheduled flights, large ones first), then the
// countries of the biggest airports by country code, airports in the order of the HUBS list.
export function buildTracked(airports, hubs = HUBS, home = HOME) {
  const byIcao = new Map(airports.map((a) => [a.icao, a]));
  const out = {
    [home]: airports.filter((a) => a.country === home && a.scheduled && a.rank >= 2)
      .sort((a, b) => b.rank - a.rank || a.icao.localeCompare(b.icao)).map((a) => a.icao),
  };
  const rest = {};
  for (const icao of hubs) {
    const a = byIcao.get(icao);
    if (!a) throw new Error(`Airport ${icao} from the HUBS list is not in the OurAirports database`);
    if (a.country === home) continue;
    (rest[a.country] ??= []).push(icao);
  }
  for (const code of Object.keys(rest).sort()) out[code] = rest[code];
  return out;
}

// All tracked airports in the order of the export.
export const trackedList = (tracked) => Object.values(tracked).flat();

// Countries with at least one airport on the list (goes into the day's meta.json).
export function countriesOf(airports, tracked) {
  const set = new Set(airports);
  return Object.keys(tracked).filter((code) => tracked[code].some((icao) => set.has(icao)));
}
