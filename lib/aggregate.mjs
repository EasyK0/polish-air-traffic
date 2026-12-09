// Wiersze eksportu -> zbiorczy plik dnia. Przy kilkudziesięciu dużych lotniskach surowy CSV
// miałby ok. 2 MB na dzień, więc do repo trafia tylko podsumowanie:
// lotnisko -> kierunek -> godzina -> drugie lotnisko -> liczba lotów.
import { localDate } from "./common.mjs";

// Godzina (0-23) w strefie czasowej.
export function localHour(ts, tz) {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", hourCycle: "h23" }).format(new Date(ts * 1000)));
}

// Podsumowanie dnia:
//   { v: 1, date, tz, flights, outside, airports: { EPWA: { d: { "7": { EGLL: 2, "": 1 } }, a: { ... } } } }
// d = odloty (liczone w chwili startu), a = przyloty (w chwili lądowania), klucz = godzina lokalna,
// "" = nieznane drugie lotnisko. Start i lądowanie na tym samym lotnisku (np. lot szkoleniowy)
// też trafia pod "": brak trasy. Loty z czasem spoza dnia są pomijane i liczone w outside.
export function aggregate(rows, { date, tz }) {
  const airports = {};
  let flights = 0, outside = 0;
  for (const r of rows) {
    const dep = r.type === "departure";
    const ts = Number(dep ? r.firstSeen : r.lastSeen);
    if (!ts || (r.type !== "departure" && r.type !== "arrival")) continue;
    if (localDate(ts * 1000, tz) !== date) { outside++; continue; }
    let other = String((dep ? r.estArrivalAirport : r.estDepartureAirport) || "").trim().toUpperCase();
    if (other === r.airport) other = "";
    const byHour = ((airports[r.airport] ??= { d: {}, a: {} })[dep ? "d" : "a"][localHour(ts, tz)] ??= {});
    byHour[other] = (byHour[other] || 0) + 1;
    flights++;
  }
  const sorted = Object.fromEntries(Object.keys(airports).sort().map((k) => [k, airports[k]]));
  return { v: 1, date, tz, flights, outside, airports: sorted };
}
