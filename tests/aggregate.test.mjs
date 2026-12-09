// Tests for lib/aggregate.mjs: the day summary the export writes and the map reads.
// Run: node --test tests/*.test.mjs
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { localHour, aggregate } from "../lib/aggregate.mjs";

const TZ = "Europe/Warsaw";
const at = (iso) => Date.parse(iso) / 1000;
const row = (type, airport, iso, dep, arr) => ({ type, airport, firstSeen: at(iso), lastSeen: at(iso), estDepartureAirport: dep, estArrivalAirport: arr });

describe("aggregate", () => {
  test("local hour in Warsaw, winter and summer", () => {
    assert.equal(localHour(at("2026-11-14T06:30:00Z"), TZ), 7);
    assert.equal(localHour(at("2026-07-01T22:10:00Z"), TZ), 0);
  });

  test("counts flights per airport, direction, hour and other airport", () => {
    const day = aggregate([
      row("departure", "EPWA", "2026-11-14T06:05:00Z", "EPWA", "EGLL"),
      row("departure", "EPWA", "2026-11-14T06:55:00Z", "EPWA", "egll "),
      row("departure", "EPWA", "2026-11-14T06:10:00Z", "EPWA", ""),
      row("departure", "EPWA", "2026-11-14T09:00:00Z", "EPWA", "EPWA"), // training flight: no route
      row("arrival", "EPWA", "2026-11-14T12:00:00Z", "EDDF", "EPWA"),
      row("arrival", "EDDF", "2026-11-14T08:00:00Z", "EPWA", "EDDF"),
    ], { date: "2026-11-14", tz: TZ });
    assert.deepEqual(day, {
      v: 1, date: "2026-11-14", tz: TZ, flights: 6, outside: 0,
      airports: {
        EDDF: { d: {}, a: { 9: { EPWA: 1 } } },
        EPWA: { d: { 7: { EGLL: 2, "": 1 }, 10: { "": 1 } }, a: { 13: { EDDF: 1 } } },
      },
    });
  });

  test("a departure counts at take-off, an arrival at landing", () => {
    const day = aggregate([
      { type: "departure", airport: "EPWA", firstSeen: at("2026-11-14T10:10:00Z"), lastSeen: at("2026-11-14T12:40:00Z"), estDepartureAirport: "EPWA", estArrivalAirport: "EGLL" },
      { type: "arrival", airport: "EPWA", firstSeen: at("2026-11-14T10:10:00Z"), lastSeen: at("2026-11-14T12:40:00Z"), estDepartureAirport: "EGLL", estArrivalAirport: "EPWA" },
    ], { date: "2026-11-14", tz: TZ });
    assert.deepEqual(day.airports.EPWA, { d: { 11: { EGLL: 1 } }, a: { 13: { EGLL: 1 } } });
  });

  test("flights outside the Warsaw day, without a time or of an unknown type are left out", () => {
    const day = aggregate([
      row("arrival", "EPWA", "2026-11-13T22:59:59Z", "EDDF", "EPWA"), // 23:59 the day before
      row("arrival", "EPWA", "2026-11-13T23:00:00Z", "EDDF", "EPWA"), // midnight: in
      row("departure", "EPWA", "2026-11-14T23:00:00Z", "EPWA", "EDDF"), // midnight of the next day
      { type: "arrival", airport: "EPWA", firstSeen: 1, lastSeen: "", estDepartureAirport: "", estArrivalAirport: "EPWA" },
      row("overflight", "EPWA", "2026-11-14T10:00:00Z", "", ""),
    ], { date: "2026-11-14", tz: TZ });
    assert.equal(day.flights, 1);
    assert.equal(day.outside, 2);
    assert.deepEqual(day.airports, { EPWA: { d: {}, a: { 0: { EDDF: 1 } } } });
  });
});
