// Export rows -> the day summary. With dozens of big airports a raw CSV would take about 2 MB a day,
// so only the summary goes into the repo:
// airport -> direction -> hour -> other airport -> number of flights.
import { localDate } from "./common.mjs";

// Hour (0-23) in a time zone.
export function localHour(ts, tz) {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", hourCycle: "h23" }).format(new Date(ts * 1000)));
}

// Day summary:
//   { v: 1, date, tz, flights, outside, airports: { EPWA: { d: { "7": { EGLL: 2, "": 1 } }, a: { ... } } } }
// d = departures (counted at take-off), a = arrivals (at landing), key = local hour,
// "" = the other airport is unknown. Take-off and landing at the same airport (e.g. a training flight)
// also goes under "": no route. Flights with a time outside the day are left out and counted in outside.
// flights = departures + arrivals, so a flight between two tracked airports counts twice, once at each end.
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
