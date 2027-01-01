# Changelog

All notable changes to Polish Air Traffic Map. Adding a new version at the top publishes a GitHub release for it. Daily data commits (`Data: YYYY-MM-DD`, earlier `Dane: YYYY-MM-DD`) are not listed.

## [1.4.2] - 2027-01-01

- After a break the map is up to date again with the first export. Without `--date` the export now takes **yesterday** first and an older missing day only when yesterday is complete and the OpenSky credits are enough. Since 1.4.0 it took the oldest missing day; one day of flights uses 3,600 of the 4,000 daily credits, so after a two-week break the map would have stayed about two weeks behind. With a free account an old gap is therefore filled only on a day with credits left over. New tests simulate a two-week break.
- The total for a day is called what it is: **movements (departures + arrivals)**, in Polish "operacje (odloty + przyloty)", next to the map, in the day list and above the chart of the hours. Before, it was called "all flights", but a flight between two airports of the list is in the data twice, as a departure and as an arrival: of the 29,652 movements on 2026-12-18 about half are to or from another airport on the list. The numbers and the data files are the same as before. The day list uses short month names, so that the text fits.
- The page shows "Data up to 18 December 2026" (the date of the newest day) below the day list when the newest saved day is more than 3 days old.
- Changing the theme no longer swaps the background map for another part of the world (Asia instead of Europe). At half zoom levels, such as 4.5, Leaflet's `setUrl()` asked the tile server for zoom "4.5"; the layers are now added again, which rounds the zoom.
- The scheduled export is paused until the OpenSky terms of use for automated use and for publishing the data are cleared. The newest saved day is 2026-12-18.
- The English README is now `README.md`, the Polish one is `README.pl.md`.
- Both READMEs are rewritten: a plain introduction, technologies, how it works, installation, usage and tests. Corrected: the layout of the day files (airport, direction, hour, other airport), which day is fetched, what `start.bat export` does, Node.js 20 or newer, and that the export does not run daily at the moment. The OpenSky paper is credited.
- The 33 oldest days (2026-11-03 to 2026-12-07) are now day summaries like the newer ones, so the repository no longer holds single flights with call signs and aircraft addresses. The map shows the same numbers. The source below the map links to the credits.
- New light and dark screenshots show the map of Europe.
- Code comments, `.gitignore`, `api_key.template.txt` and the names in the export workflow are translated to English. The page keeps its Polish and English texts.

## [1.4.1] - 2026-12-22

- The map opens on the newest **complete** day. On 2026-12-21 it opened on 2026-12-18 with 701 flights instead of about 25,000: the second run of the day started with too few OpenSky credits left. The export now checks the credits after the first request and stops without saving when they are not enough for the whole day; the next run takes that day.
- A new export of an old CSV day keeps the CSV when it brings fewer flights (before, only `.json` days were protected).
- The daily workflow no longer fails when a retry changed only the day's meta file.
- 2026-11-10 to 2026-11-14 (52 to 114 flights) are marked as incomplete, with a note on the map.
- Choosing another day while the last one is still loading shows the day chosen last.
- The day list shows the same number of flights as the map, also for 2026-11-25 to 2026-12-07 (it counted airports that are no longer tracked). `data/index.json` gets the new numbers with the next daily export.

## [1.4.0] - 2026-12-16

- Old gaps are filled: without `--date` the export now takes the **oldest** missing day of the last 30, not the newest. With one run a day the newest-first order took the new "yesterday" every time, so a skipped day never came back (2026-11-30 and 2026-12-10 are still empty). Test for the skipped-run case.
- Days saved with failed requests are fetched again: a day whose meta lists `missing` jobs counts as missing, up to 3 attempts in total (`attempts` in the meta file), so one airport that always fails cannot block the other days. A retry that brings fewer flights than the saved day keeps the saved day. A run where every request failed (source down, no credits) no longer saves an empty day. 2026-11-26 (75 failed requests) will be fetched again.
- Second daily run at 13:45 UTC. It fills a day the morning run missed and stops at once, without using credits, when nothing is missing. The commit step pulls new commits on main before pushing.
- AeroDataBox: each airport is asked for the Polish day in its own local time. Before, UK, Irish and Portuguese airports lost the first hour of the day and Turkish, Greek, Finnish and Romanian ones were shifted the other way. A 25-hour day (October clock change) takes three windows of at most 12 h.
- `start.bat`: the map server listens only on this computer (`--bind 127.0.0.1`). The folder holds `api_key.txt`, and before, anyone on the same Wi-Fi could download it from `http://<your PC>:8000/api_key.txt`. The map opens the same way as before; it is no longer reachable from a phone on the same network.

## [1.3.1] - 2026-12-15

- Days no longer go missing from the map. GitHub starts the daily export hours late, and the export always fetched "yesterday" counted from the moment it ran, so when two runs fell on the same Warsaw date a day was skipped (2026-11-30, 2026-12-10 and 2026-12-13 have no data). Without `--date` the export now fetches the newest day of the last 30 that has no file in `data/`, which is yesterday on a normal day and an older gap when yesterday is already there; when nothing is missing it does nothing. One day still takes about 3,600 of the 4,000 daily OpenSky credits, so missed days come back one run at a time. New `missingDays()` in `lib/common.mjs` with tests.
- The daily data commit is named after the day it adds, not the newest day in `data/index.json`.

## [1.3.0] - 2026-12-09

Europe through its biggest airports (see `docs/plan-swiat.md`): all 15 Polish airports and the 45 biggest in 20 other countries. Europe data starts with the first daily export after this release; earlier days keep what they had.

- Europe through its biggest airports: `data/airports_tracked.json` now lists all 15 Polish airports and the 45 biggest airports of 20 other European countries (a hand-picked list, `HUBS` in `lib/airports.mjs`, because OurAirports has no traffic figures; no Russian airports, OpenSky barely sees them). 60 airports use 3,600 of the 4,000 daily OpenSky credits. This replaces the list of Poland's neighbours from 1.2.0; the file is written with one country per line and the tests follow the new rule.
- The export writes a day summary `data/flights_YYYY-MM-DD.json` (airport → direction → local hour → other airport → number of flights) instead of the raw CSV, which would be about 2 MB a day with the big hubs. Flights with a time outside the day are counted in `outside` and left out. `data/index.json` lists both kinds of day files, `--keep` removes both, and a re-exported old day replaces its CSV. New `lib/aggregate.mjs` with tests.
- The map shows Europe. The page reads day summaries (`.json`) next to the old CSV days. "All of Europe" is the default view with a fixed frame on the continent; when zoomed out the biggest airports get full badges and the smaller ones are dots in the colour of the scale. Heatmap blobs shrink further when zoomed out. The country picker is sorted by name in the current language, the big airports have short names (e.g. "London Heathrow"). Page title is now "Air Traffic Map: Europe".
- Both READMEs describe the Europe map and the day summary. The world plan records the `/flights/all` test of 2026-11-15: the endpoint costs 420 credits a day but returns only about 27% of the flights, so per-airport requests for the biggest airports stay. Screenshots still show Poland only.

## [1.2.0] - 2026-11-26

The first step beyond Poland (see `docs/plan-swiat.md`): the map now also covers the countries bordering Poland, 52 airports in total, with a country picker. Neighbour data starts with the first daily export after this release; earlier days show Poland only.

- Airport data for Poland and the countries bordering it: `tools/build_airports.mjs` now also writes `data/airports_tracked.json`, the airports the map covers, by country (Poland 15, Germany 22, Czechia 6, Slovakia 3, Lithuania 3, Belarus 2, Kaliningrad Oblast 1; Ukraine is listed with none, its airspace is closed to civilian flights). Poland keeps every large and medium airport with scheduled flights; the neighbours get the large ones plus Brno, Košice and Poprad, to stay inside the daily OpenSky credits. `data/airports_coords.json` gains the airport's country as a sixth field and is rebuilt from the current OurAirports file. The country list and the rules live in the new `lib/airports.mjs`.
- Unit tests for `lib/airports.mjs` (`tests/airports.test.mjs`): OurAirports CSV parsing, duplicate ICAO codes, the coordinates entry, which airports are tracked per country (Kaliningrad only for Russia, none for Ukraine), and checks of the committed `data/airports_tracked.json` (the 15 Polish airports, coordinates and country for each one, the export staying under 3,600 OpenSky credits a day).
- `export.mjs` fetches every airport from `data/airports_tracked.json` (52 instead of the 15 Polish ones; Poland goes first) and saves the covered countries in the day's `meta.json` and in `data/index.json` (`countries`). The day is still the Warsaw day for every country, so hours are comparable. Without the tracked file the export falls back to the 15 Polish airports.
- The export prints how many OpenSky requests it made and how many credits are left for the day (`X-Rate-Limit-Remaining`), now that 52 airports use about 3,100 of the 4,000 daily credits. `fetchJson` gets an `onResponse` option for that, with a test.
- Map ready for more airports: heatmap blobs shrink when zoomed out (so neighbouring airports do not merge into one), airports without flights become small dots at a distance, and with no airport selected only the 400 busiest routes are drawn.
- The map covers Poland and the countries bordering it. New country picker (all together or one country, address `?country=DE`, the view zooms to the chosen country); countries without data for the chosen day are greyed out, and days saved before this change show Poland with a note. Airports are no longer hard-coded in the page: they come from `data/airports_tracked.json` and `data/airports_coords.json` (the 15 Polish airports remain as a fallback). The colour scale is shared by every country, the subtitle shows the number of airports, the ranking lists the 15 busiest with a "Show all" button and a country code next to each name. Page title is now "Air Traffic Map: Poland and neighbours".
- Both READMEs and the world plan (`docs/plan-swiat.md`, `docs/plan-world.md`) describe the neighbouring countries, the country picker and the new files. Screenshots still show Poland only.
- Unit tests (`tests/common.test.mjs`, `node --test`) for `lib/common.mjs`: Warsaw midnight and day bounds including the 23 h and 25 h DST change days, local dates, CSV quoting, `api_key.txt` parsing with environment variables winning, and the HTTP retry logic with a fake fetch (429/5xx and network errors retried, other 4xx not, `emptyStatuses`, giving up after the last try or on a too-long retry hint). New `Tests` workflow runs a syntax check and the tests on Node 20 and 22 for every push (except data-only commits) and pull request.
- Both READMEs: Tests badge and a `tests/` row in the structure table.
- `docs/plan-swiat.md` (Polish) and `docs/plan-world.md` (English): the plan for extending the map to every country and the whole world, linked from both READMEs. The 1.1.0 release notes point to it.

## [1.1.0] - 2026-11-10

Preparation for the world map (see `docs/plan-swiat.md`): the colour scale no longer depends on Poland's numbers, so when more countries or the whole world are added, the map will not turn red everywhere.

- Heatmap and airport badges are coloured by average flights per hour in the selected hours instead of the total. Before, the total grew with the number of selected hours, so for the whole day Warsaw, Kraków and Gdańsk were red every day. The top of the scale is no longer fixed: it is 1.3 × the 99th percentile of flights per airport per hour in the loaded day (about 40-45 in Poland, thresholds 1, 4, 7-8, 15, 25-30, 40-45+), so with more airports (e.g. a world view) red still means only the busiest hubs at their peak. Now the whole day shows Warsaw orange, Kraków and Gdańsk yellow, and red appears only in Warsaw's busiest hours. Legend title says "per hour" and its labels follow the day's scale.
- MIT licence for the code (`LICENSE`), mentioned in both READMEs. Flight data, airport coordinates and the basemap keep their own terms.

## [1.0.0] - 2026-11-08

First release of the map as it runs on the [live demo](https://easyk0.github.io/polish-air-traffic/).

- Interactive map of 15 Polish airports (Leaflet): traffic heatmap and airport badges on one shared absolute, logarithmic colour scale (1 to 250+ flights) with a continuous legend.
- Routes to destination airports, line width by number of flights (coordinates of about 5,900 airports from OurAirports, `tools/build_airports.mjs`).
- Hourly chart with drag selection, times of day and a whole-day animation; all / departures / arrivals filter; airport details with hourly chart and top destinations; airport ranking; day picker; local time (Europe/Warsaw).
- Polish / English interface (remembered, `?lang=en` in the address), light and dark theme, mobile layout, keyboard support. English README (`README.en.md`).
- `export.mjs`: daily departures and arrivals from the OpenSky REST API (OAuth2 client credentials, token refresh, HTTP 429 handling, retries, duplicates removed) to `data/flights_YYYY-MM-DD.csv` and `data/index.json`; `--date`, `--airports`, `--keep=N`; optional AeroDataBox source.
- GitHub Actions workflow that exports the previous day every morning (and on demand for a chosen day) and keeps the last 60 days; GitHub Pages serves the demo.
- Security: Subresource Integrity for the cdnjs libraries, a Content-Security-Policy limiting scripts and data to allowed sources, GitHub Actions pinned to commits, validation of the manually entered date.
