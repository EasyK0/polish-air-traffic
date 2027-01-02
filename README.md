# Polish Air Traffic Map

English · [Polski](README.pl.md)

[![Tests](https://github.com/EasyK0/polish-air-traffic/actions/workflows/tests.yml/badge.svg)](https://github.com/EasyK0/polish-air-traffic/actions/workflows/tests.yml)

A web map that shows how busy European airports are: the 15 Polish airports with scheduled flights and 45 of the biggest airports in 20 other countries (Heathrow, Istanbul, Paris CDG, Amsterdam, Madrid, Frankfurt and more).

The data source, the [OpenSky Network](https://opensky-network.org), answers with long lists of single flights, one airport at a time. This project turns the lists of a whole day into one picture: which airports are busy, at which hours, and where the flights go.

[Live demo](https://easyk0.github.io/polish-air-traffic/?lang=en)

![The map of Europe in the light theme, 18 December 2026](docs/screenshot.png)

> The map cannot grow on the free OpenSky API. One day of these 60 airports takes 3,600 of the 4,000 credits a free account gets per day, so there is no room for more airports. The scheduled export is also paused until the OpenSky terms of use for automated use and for publishing the data are cleared. The newest day on the map is 18 December 2026.

## What you can do

- See how busy each airport is: the colour is the average number of movements (departures plus arrivals) per hour, from green to red. When zoomed in, a badge shows the airport code and the number. Its ring shows the split into departures and arrivals.
- Choose the hours on the chart, pick a time of day or play the whole day, and filter by departures or arrivals.
- Click an airport for its hourly chart and top destinations, or switch on the routes.
- Choose a day, and all of Europe or one country.

All times are Polish time. The page is in Polish and English, has a light and a dark theme and works on a phone.

A flight between two airports on the map counts twice, once at each end, because the saved data cannot tell single flights apart. Days before 8 December 2026 mostly cover Poland only, or Poland, Germany and Czechia; the page says so.

<details>
<summary>Dark theme</summary>

![The map of Europe in the dark theme, 18 December 2026](docs/screenshot-dark.png)
</details>

## Run the map

You need [Node.js](https://nodejs.org) 20 or newer and Python 3 (for the local web server). There is nothing else to install; the page loads Leaflet, the font and the basemap from the internet. The saved days work without an account.

```bash
git clone https://github.com/EasyK0/polish-air-traffic.git
cd polish-air-traffic
python3 -m http.server 8000 --bind 127.0.0.1
```

Then open <http://localhost:8000>. `--bind 127.0.0.1` keeps the server private to your computer, because the folder can hold your `api_key.txt`.

On Windows you can run `start.bat` instead. It first closes any program that already uses port 8000, then starts the server and opens the map.

## Export a day

Copy `api_key.template.txt` to `api_key.txt` and fill in the API client of your OpenSky account (`OPENSKY_CLIENT_ID`, `OPENSKY_CLIENT_SECRET`).

```bash
node export.mjs                      # yesterday, or the newest older gap when yesterday is complete
node export.mjs --date=2026-12-19    # one chosen day
node export.mjs --date=2026-12-19 --source=aerodatabox --airports=EPWA,EPKK
node export.mjs --index-only         # only rebuild data/index.json
```

AeroDataBox is a second, optional source and needs a subscription. On Windows `start.bat export` runs the export without options first and then opens the map.

## How it works

[`export.mjs`](export.mjs) asks for the departures and arrivals of one day for every airport in [`data/airports_tracked.json`](data/airports_tracked.json). That takes 3,600 of the 4,000 daily credits of a free OpenSky account, which is why there are 60 airports and not several hundred. It adds the flights up to a file of about 200 KB per day: airport, direction, hour, other airport, number of flights. The repository holds only these sums, no single flights.

Failed requests are repeated. A day saved with gaps is fetched again, up to 3 attempts in total, and a result with fewer flights never replaces a saved day. When the credits are not enough for the whole day, the export stops without saving.

[`index.html`](index.html) is the whole page: plain HTML, CSS and JavaScript with [Leaflet](https://leafletjs.com) and [Leaflet.heat](https://github.com/Leaflet/Leaflet.heat), no framework and no build step. The export uses no npm packages. The lists of airports are built from OurAirports with [`tools/build_airports.mjs`](tools/build_airports.mjs).

The workflow [`daily-export.yml`](.github/workflows/daily-export.yml) runs the export, keeps the newest 60 days and commits them, and GitHub Pages refreshes the demo. Its schedule is paused (see above). It can still be started by hand in the Actions tab and needs the repository secrets `OPENSKY_CLIENT_ID` and `OPENSKY_CLIENT_SECRET`.

## Tests

```bash
node --test tests/*.test.mjs
```

The tests need no network and no keys. GitHub Actions runs them on Node.js 20 and 22.

## Data, credits and licence

- Flights: [OpenSky Network](https://opensky-network.org) (non-commercial and research use). Destination airports are estimated from ADS-B signals (the position messages that aircraft send), so some flights have no known destination. The network is described in: Schäfer, Strohmeier, Lenders, Martinovic, Wilhelm, "Bringing Up OpenSky: A Large-scale ADS-B Sensor Network for Research", ACM/IEEE IPSN, pp. 83-94, April 2014.
- Airport coordinates: [OurAirports](https://ourairports.com/data/) (public domain).
- Basemap: Esri World Gray Canvas, © OpenStreetMap.
- Code: [MIT licence](LICENSE).
