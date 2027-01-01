# ✈️ Polish Air Traffic Map

🇬🇧 English · [🇵🇱 Polski](README.pl.md)

[![Tests](https://github.com/EasyK0/polish-air-traffic/actions/workflows/tests.yml/badge.svg)](https://github.com/EasyK0/polish-air-traffic/actions/workflows/tests.yml)

An interactive map of air traffic in Europe: all 15 Polish airports and the 45 biggest airports in 20 other countries (Heathrow, Istanbul, Paris CDG, Amsterdam, Madrid, Frankfurt and more): traffic heatmap, routes to destination airports, hourly breakdown and airport ranking. Flight data comes from the [OpenSky Network](https://opensky-network.org) and is collected by a Node.js exporter that runs daily on GitHub Actions.

> 🎓 Originally built as a university project for the **Information Visualization** course, then extended.

**[▶ Live demo](https://easyk0.github.io/polish-air-traffic/?lang=en)**

![Polish Air Traffic Map - light theme](docs/screenshot.png)

## Features

- **Heatmap and airport badges:** colour by average flights per hour in the selected hours, from green (low traffic) to red (only the busiest hours of the biggest airports; the top of the scale is computed from the day's data, about 40 flights/h in Poland), IATA code and flight count on each badge, a ring showing the departure/arrival split.
- **Routes:** arcs to destination airports, line width by number of flights (coordinates of ~5,900 airports from OurAirports).
- **Hour selection:** drag across the hourly chart, pick a time of day (morning, afternoon, evening, night) or animate the whole day.
- **Direction filter:** all flights, departures only or arrivals only.
- **Airport details:** click an airport to see its hourly chart and top destinations.
- **Country picker:** all of Europe or a single country (address `?country=DE`). In the all-Europe view, when zoomed out, the biggest airports get full badges and the smaller ones are dots. Days saved before version 1.3.0 have data for Poland only.
- **Day picker** across saved exports, one shared time for every country (Europe/Warsaw).
- **Polish / English** interface, **light and dark theme**, mobile layout, keyboard support.

<details>
<summary>Dark theme</summary>

![Polish Air Traffic Map - dark theme](docs/screenshot-dark.png)
</details>

## How it works

```
OpenSky REST API (OAuth2)  ─┐
                            ├─>  export.mjs  ─>  data/flights_YYYY-MM-DD.json ─>  index.html (Leaflet)
AeroDataBox (optional)     ─┘                    data/index.json (list of days)
```

- `export.mjs` fetches the day's departures and arrivals for every airport listed in `data/airports_tracked.json` (2 requests per airport, 3,600 of the 4,000 daily credits of a free OpenSky account, which is why there are 60 airports and not several hundred) and writes a day summary `data/flights_YYYY-MM-DD.json` (airport → hour → direction → number of flights; older days are raw CSV, the map reads both). On the way it retries failed requests and refreshes `data/index.json`.
- `sources/opensky.mjs`: OAuth2 client-credentials login with automatic token refresh and rate-limit handling (HTTP 429).
- `sources/aerodatabox.mjs`: alternative source via API.Market (requires a subscription).
- `index.html`: a static page (Leaflet, Leaflet.heat, no framework, no build step) that reads the saved days from `data/`.

## Running locally

Requirements: [Node.js](https://nodejs.org) 18+ and Python 3 (for the local server).

1. Copy `api_key.template.txt` to `api_key.txt` and fill in the API client from your OpenSky account (`OPENSKY_CLIENT_ID`, `OPENSKY_CLIENT_SECRET`).
2. Download yesterday's flights and open the map:

```bash
start.bat export
```

Map only, using saved data:

```bash
start.bat
```

Other export options:

```bash
node export.mjs --date=2026-11-03
node export.mjs --source=aerodatabox --airports=EPWA,EPKK
```

On macOS/Linux run `node export.mjs` and serve the folder with any static server bound to this computer, e.g. `python3 -m http.server 8000 --bind 127.0.0.1` (the folder holds `api_key.txt`).

## Automatic updates

The [`.github/workflows/daily-export.yml`](.github/workflows/daily-export.yml) workflow runs twice a day: it looks for the oldest missing or incomplete day of the last 30 (usually yesterday), downloads it from OpenSky, saves it in `data/` (keeping the last 60 days) and commits it, after which GitHub Pages refreshes the demo. It needs the repository secrets `OPENSKY_CLIENT_ID` and `OPENSKY_CLIENT_SECRET`. A specific day can be fetched manually from the Actions tab (*Run workflow*).

## Project structure

| Path | Description |
|---|---|
| `index.html` | the app (map, sidebar, chart) |
| `export.mjs` | flight export to a day file (JSON) |
| `sources/` | data sources: OpenSky, AeroDataBox |
| `lib/common.mjs` | time-zone dates, HTTP with retries, CSV |
| `lib/airports.mjs` | the list of Europe's biggest airports and the rules for picking airports from OurAirports |
| `lib/aggregate.mjs` | the day summary built from export rows |
| `tests/` | unit tests (`node --test tests/*.test.mjs`), also run by GitHub Actions |
| `tools/build_airports.mjs` | builds `data/airports_coords.json` (coordinates, country) and `data/airports_tracked.json` (airports the export asks about) from OurAirports |
| `data/` | saved days and airport coordinates |
| `start.bat` | one-click start (Windows) |
| `docs/plan-world.md` | plan for extending the map to every country and the whole world ([Polish version](docs/plan-swiat.md)) |

## Data and licences

- Code: [MIT licence](LICENSE).
- Flights: [OpenSky Network](https://opensky-network.org) (non-commercial and research use). Destination airports are estimated from ADS-B signals, so some flights have no known destination.
- Airport coordinates: [OurAirports](https://ourairports.com/data/) (public domain).
- Basemap: Esri World Gray Canvas, © OpenStreetMap.
