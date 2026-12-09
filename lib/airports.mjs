// Lotniska z bazy OurAirports: współrzędne dla tras oraz lista lotnisk śledzonych przez eksport
// (wszystkie polskie i największe lotniska Europy). Same funkcje, bez czytania plików, żeby dało
// się je testować.

// Eksport pyta OpenSky o każde lotnisko osobno: 2 zapytania na lotnisko na dzień, po 30 kredytów,
// a darmowe konto ma 4000 kredytów na dobę. Mieści się więc ok. 60 lotnisk: 15 polskich
// i 45 największych w Europie. (Endpoint /flights/all, który dałby całą Europę w 14 zapytaniach,
// oddaje tylko ok. 1/4 lotów: sprawdzone 2026-11-15, opis w docs/plan-swiat.md.)

// Największe lotniska Europy wg liczby pasażerów (bez polskich, te wchodzą wszystkie).
// Lista wpisana ręcznie, bo OurAirports nie ma danych o wielkości ruchu. Bez lotnisk rosyjskich:
// OpenSky prawie ich nie widzi, więc liczby byłyby mylące.
export const HUBS = [
  "EGLL", "EGKK", "EGCC", "EGSS", "EGGW", "EGPH", "EGBB", // Wielka Brytania
  "LTFM", "LTFJ", "LTAI",                                 // Turcja
  "LFPG", "LFPO", "LFMN", "LFLL",                         // Francja
  "LEMD", "LEBL", "LEPA", "LEMG", "LEAL",                 // Hiszpania
  "EDDF", "EDDM", "EDDB", "EDDL", "EDDH",                 // Niemcy
  "LIRF", "LIMC", "LIME", "LIPZ", "LIRN",                 // Włochy
  "EHAM", "EIDW", "LOWW", "LSZH", "LSGG", "LPPT", "LPPR", "LGAV", "EKCH", "ENGM", "ESSA",
  "EBBR", "EFHK", "LHBP", "LKPR", "LROP",
];
export const HOME = "PL"; // kraj, z którego wchodzą wszystkie lotniska z ruchem rozkładowym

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

// Wiersze airports.csv -> lotniska z kodem ICAO (przy duplikatach kodu wygrywa większe lotnisko).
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

// Współrzędne do rysowania tras: lotniska duże/średnie albo z ruchem rozkładowym, plus wszystkie polskie.
// Format: { "EPWA": [lat, lon, "WAW", "nazwa", "miasto", "PL"] }.
export function buildCoords(airports) {
  const out = {};
  for (const a of airports) {
    if (!(a.icao.startsWith("EP") || a.rank >= 2 || a.scheduled)) continue;
    out[a.icao] = [a.lat, a.lon, a.iata, a.name, a.city, a.country];
  }
  return out;
}

// Lotniska śledzone przez eksport wg krajów: { "PL": ["EPWA", ...], "AT": ["LOWW"], ... }.
// Polska pierwsza (duże i średnie lotniska z ruchem rozkładowym, najpierw duże), potem kraje
// największych lotnisk alfabetycznie, lotniska w kolejności listy HUBS.
export function buildTracked(airports, hubs = HUBS, home = HOME) {
  const byIcao = new Map(airports.map((a) => [a.icao, a]));
  const out = {
    [home]: airports.filter((a) => a.country === home && a.scheduled && a.rank >= 2)
      .sort((a, b) => b.rank - a.rank || a.icao.localeCompare(b.icao)).map((a) => a.icao),
  };
  const rest = {};
  for (const icao of hubs) {
    const a = byIcao.get(icao);
    if (!a) throw new Error(`Lotniska ${icao} z listy HUBS nie ma w bazie OurAirports`);
    if (a.country === home) continue;
    (rest[a.country] ??= []).push(icao);
  }
  for (const code of Object.keys(rest).sort()) out[code] = rest[code];
  return out;
}

// Wszystkie śledzone lotniska w kolejności eksportu.
export const trackedList = (tracked) => Object.values(tracked).flat();

// Kraje, z których jest na liście choć jedno lotnisko (trafia do meta.json dnia).
export function countriesOf(airports, tracked) {
  const set = new Set(airports);
  return Object.keys(tracked).filter((code) => tracked[code].some((icao) => set.has(icao)));
}
