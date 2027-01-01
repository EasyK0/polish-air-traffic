# Polish Air Traffic Map

English · [Polski](README.pl.md)

[![Tests](https://github.com/EasyK0/polish-air-traffic/actions/workflows/tests.yml/badge.svg)](https://github.com/EasyK0/polish-air-traffic/actions/workflows/tests.yml)

A web map that shows how busy European airports are: the 15 Polish airports with scheduled flights and 45 of the biggest airports in 20 other countries (Heathrow, Istanbul, Paris CDG, Amsterdam, Madrid, Frankfurt and more).

The data source, the [OpenSky Network](https://opensky-network.org), answers with long lists of single flights, one airport at a time. This project turns the lists of a whole day into one picture: which airports are busy, at which hours, and where the flights go.

Originally built as a university project for the **Information Visualization** course, then extended.

**[Live demo](https://easyk0.github.io/polish-air-traffic/?lang=en)**

![The map of Europe in the light theme, 18 December 2026](docs/screenshot.png)

> **The scheduled export is paused** until the OpenSky terms of use for automated use and for publishing the data are cleared. The newest day on the map is 18 December 2026.

## Features

- **Heatmap and airport badges:** colour by average flights per hour in the selected hours, from green (low traffic) to red (only the busiest hours of the biggest airports; the top of the scale is computed from the day's data). When zoomed in, a badge shows the IATA code and the number of flights. Its ring shows the split into departures and arrivals.
- **Routes:** arcs to the destination airports, line width by number of flights (coordinates of about 5,900 airports from OurAirports).
- **Hour selection:** drag across the hourly chart, pick a time of day (morning, afternoon, evening, night) or animate the whole day.
- **Direction filter:** all movements, departures only or arrivals only.
- **Airport details:** click an airport to see its hourly chart and top destinations.
- **Country picker:** all of Europe or a single country (address `?country=DE`). In the all-Europe view, when zoomed out, the biggest airports get full badges and the smaller ones are dots.
- **Day picker** for the saved days, one shared time for every country (Europe/Warsaw). Days before 8 December 2026 mostly cover Poland only, or Poland, Germany and Czechia; the page says so.
- **Polish and English** interface, **light and dark theme**, mobile layout, keyboard support.

The total for a day counts **movements: departures plus arrivals**. A flight between two airports on the map counts twice, once at each end, because the saved data cannot tell single flights apart.

<details>
<summary>Dark theme</summary>

![The map of Europe in the dark theme, 18 December 2026](docs/screenshot-dark.png)
</details>

## Technologies

- JavaScript on [Node.js](https://nodejs.org) for the export, without any npm packages
- [Leaflet](https://leafletjs.com) and [Leaflet.heat](https://github.com/Leaflet/Leaflet.heat) for the map; the page is plain HTML, CSS and JavaScript, with no framework and no build step
- OpenSky REST API with an OAuth2 client credentials login
- GitHub Actions for the tests, the export and the releases, GitHub Pages for the demo

## How it works

```
OpenSky REST API (OAuth2)  ─┐
                            ├─>  export.mjs  ─>  data/flights_YYYY-MM-DD.json ─>  index.html (Leaflet)
AeroDataBox (optional)     ─┘                    data/index.json (list of days)
```

- **Requests:** [`export.mjs`](export.mjs) asks for the departures and arrivals of one day for every airport in [`data/airports_tracked.json`](data/airports_tracked.json). That is 2 requests per airport and 3,600 of the 4,000 daily credits of a free OpenSky account, which is why there are 60 airports and not several hundred.
- **Day summary:** the raw rows of one day would take about 2 MB, so [`lib/aggregate.mjs`](lib/aggregate.mjs) adds them up to a file of about 200 KB: airport → direction → hour → other airport → number of flights. Older days are raw CSV, the map reads both.
- **Time zone:** a day is the Polish day for every country, also on the days with 23 or 25 hours when the clocks change ([`lib/common.mjs`](lib/common.mjs)).
- **Which day:** without `--date` the export takes yesterday. When yesterday is already complete, it takes the newest older gap of the last 30 days. After the first request it checks the credits and stops without saving when they are not enough for the whole day.
- **Errors:** failed requests are repeated. A day saved with gaps is fetched again, up to 3 attempts in total, and a result with fewer flights never replaces a saved day.
- **Workflow:** [`daily-export.yml`](.github/workflows/daily-export.yml) runs the export, keeps the newest 60 days and commits them, and GitHub Pages refreshes the demo. Its schedule is paused (see above). It can still be started by hand in the Actions tab and needs the repository secrets `OPENSKY_CLIENT_ID` and `OPENSKY_CLIENT_SECRET`.

| Path | Description |
|---|---|
| [`index.html`](index.html) | the app (map, sidebar, chart) |
| [`export.mjs`](export.mjs) | the export of one day |
| [`sources/`](sources) | data sources: OpenSky (login, token refresh, credits) and AeroDataBox through API.Market (needs a subscription) |
| [`lib/common.mjs`](lib/common.mjs) | dates in a time zone, HTTP with retries, CSV |
| [`lib/airports.mjs`](lib/airports.mjs) | the list of big airports and the rules for picking airports from OurAirports |
| [`lib/aggregate.mjs`](lib/aggregate.mjs) | the day summary built from the export rows |
| [`tests/`](tests) | unit tests |
| [`tools/build_airports.mjs`](tools/build_airports.mjs) | builds `data/airports_coords.json` and `data/airports_tracked.json` from OurAirports |
| [`data/`](data) | the saved days and the airport lists |
| [`start.bat`](start.bat) | start with one click (Windows) |
| [`docs/plan-world.md`](docs/plan-world.md) | plan from November 2026 for more countries, with the measured result of another OpenSky endpoint ([Polish version](docs/plan-swiat.md)) |

## Installation

You need [Node.js](https://nodejs.org) 20 or newer and Python 3 (for the local web server). There is nothing else to install; the page loads Leaflet, the font and the basemap from the internet.

```bash
git clone https://github.com/EasyK0/polish-air-traffic.git
cd polish-air-traffic
```

The map with the saved days works without an account. Only for an export of your own, copy `api_key.template.txt` to `api_key.txt` and fill in the API client of your OpenSky account (`OPENSKY_CLIENT_ID`, `OPENSKY_CLIENT_SECRET`).

## Usage

**Map on Windows:** run `start.bat`. It starts a local server and opens <http://localhost:8000>. It first closes any program that already uses port 8000.

**Map on macOS and Linux:** start the server and open <http://localhost:8000>. `--bind 127.0.0.1` keeps it private to your computer, because the folder can hold your `api_key.txt`.

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

**Export** (the script prints its messages in Polish):

```bash
node export.mjs                      # yesterday, or the newest older gap when yesterday is complete
node export.mjs --date=2026-12-19    # one chosen day
node export.mjs --date=2026-12-19 --source=aerodatabox --airports=EPWA,EPKK
node export.mjs --index-only         # only rebuild data/index.json
```

On Windows `start.bat export` runs the export without options first and then opens the map.

## Tests

```bash
node --test tests/*.test.mjs
```

The tests need no network and no keys. GitHub Actions runs them on Node.js 20 and 22.

## Data, credits and licence

- Flights: [OpenSky Network](https://opensky-network.org) (non-commercial and research use). Destination airports are estimated from ADS-B signals (the position messages that aircraft send), so some flights have no known destination. The network is described in: Schäfer, Strohmeier, Lenders, Martinovic, Wilhelm, "Bringing Up OpenSky: A Large-scale ADS-B Sensor Network for Research", IPSN 2014.
- Airport coordinates: [OurAirports](https://ourairports.com/data/) (public domain).
- Basemap: Esri World Gray Canvas, © OpenStreetMap.
- Code: [MIT licence](LICENSE).
