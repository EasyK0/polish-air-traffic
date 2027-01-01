// Builds two files from the OurAirports database (public domain):
//   data/airports_coords.json   coordinates, name, city and country of the airports (for drawing routes)
//   data/airports_tracked.json  the airports the export asks about: Polish ones and the biggest in Europe
// Source file: https://davidmegginson.github.io/ourairports-data/airports.csv
//
// Usage: node tools/build_airports.mjs <path to airports.csv>
//
// The rules for picking airports and the list of airports: lib/airports.mjs.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readAirports, buildCoords, buildTracked, trackedList } from "../lib/airports.mjs";

const src = process.argv[2];
if (!src) { console.error("Podaj ścieżkę do airports.csv"); process.exit(1); }

const airports = readAirports(fs.readFileSync(src, "utf8"));
const data = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "data");

const coords = buildCoords(airports);
const coordsFile = path.join(data, "airports_coords.json");
fs.writeFileSync(coordsFile, JSON.stringify(coords));
console.log(`Zapisano ${Object.keys(coords).length} lotnisk do ${coordsFile} (${Math.round(fs.statSync(coordsFile).size / 1024)} KB)`);

const tracked = buildTracked(airports);
const trackedFile = path.join(data, "airports_tracked.json");
// one country per line: a readable diff when the list changes
fs.writeFileSync(trackedFile, `{\n${Object.entries(tracked).map(([code, list]) => `  ${JSON.stringify(code)}: ${JSON.stringify(list)}`).join(",\n")}\n}\n`);
console.log(`Zapisano ${trackedList(tracked).length} śledzonych lotnisk do ${trackedFile}`);
console.log(`  ${Object.entries(tracked).map(([code, list]) => `${code} ${list.length}`).join(", ")}`);
