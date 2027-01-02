# Mapa lotów w Polsce i Europie

[English](README.md) · Polski

[![Testy](https://github.com/EasyK0/polish-air-traffic/actions/workflows/tests.yml/badge.svg)](https://github.com/EasyK0/polish-air-traffic/actions/workflows/tests.yml)

Mapa w przeglądarce, która pokazuje, jak duży ruch mają lotniska w Europie: 15 polskich lotnisk z ruchem rozkładowym i 45 z największych lotnisk w 20 innych krajach (Heathrow, Stambuł, Paryż CDG, Amsterdam, Madryt, Frankfurt i kolejne).

Źródło danych, [OpenSky Network](https://opensky-network.org), oddaje długie listy pojedynczych lotów, osobno dla każdego lotniska. Ten projekt zamienia listy z całego dnia w jeden obraz: które lotniska mają największy ruch, o jakich godzinach i dokąd prowadzą loty.

[Zobacz demo](https://easyk0.github.io/polish-air-traffic/?lang=pl)

![Mapa Europy, jasny motyw, 18 grudnia 2026 (wersja angielska)](docs/screenshot.png)

> Na darmowym API OpenSky mapy nie da się rozbudować. Jeden dzień dla tych 60 lotnisk zużywa 3600 z 4000 kredytów, które darmowe konto dostaje na dobę, więc na kolejne lotniska nie ma miejsca. Automatyczny eksport jest też wstrzymany do czasu wyjaśnienia warunków OpenSky dotyczących automatycznego użycia i publikowania danych. Najnowszy dzień na mapie to 18 grudnia 2026.

## Co można zrobić

- Zobaczyć, jak duży ruch ma każde lotnisko: kolor to średnia liczba operacji (odlotów i przylotów) na godzinę, od zielonego do czerwonego. Po przybliżeniu na plakietce jest kod lotniska i liczba operacji. Pierścień pokazuje podział na odloty i przyloty.
- Zaznaczyć godziny na wykresie, wybrać porę dnia albo odtworzyć całą dobę, a także pokazać same odloty lub same przyloty.
- Kliknąć lotnisko, żeby zobaczyć jego wykres godzinowy i najczęstsze kierunki, albo włączyć trasy.
- Wybrać dzień oraz całą Europę albo jeden kraj.

Wszystkie godziny są w czasie polskim. Strona działa po polsku i po angielsku, ma jasny i ciemny motyw i działa na telefonie.

Lot między dwoma lotniskami z mapy liczy się dwa razy, po razie na każdym końcu, bo z zapisanych danych nie da się odróżnić pojedynczych lotów. Dni przed 8 grudnia 2026 obejmują przeważnie samą Polskę albo Polskę, Niemcy i Czechy; strona o tym informuje.

<details>
<summary>Ciemny motyw</summary>

![Mapa Europy, ciemny motyw, 18 grudnia 2026 (wersja angielska)](docs/screenshot-dark.png)
</details>

## Uruchomienie mapy

Potrzebne są [Node.js](https://nodejs.org) 20 lub nowszy i Python 3 (do lokalnego serwera). Nic więcej nie trzeba instalować; strona pobiera Leaflet, czcionkę i podkład mapy z internetu. Zapisane dni można oglądać bez konta.

```bash
git clone https://github.com/EasyK0/polish-air-traffic.git
cd polish-air-traffic
python3 -m http.server 8000 --bind 127.0.0.1
```

Potem otwórz <http://localhost:8000>. Dzięki `--bind 127.0.0.1` serwer jest dostępny tylko z tego komputera, bo w folderze może być Twój `api_key.txt`.

W Windows możesz zamiast tego uruchomić `start.bat`. Najpierw zamyka program, który już używa portu 8000, a potem włącza serwer i otwiera mapę.

## Eksport dnia

Skopiuj `api_key.template.txt` jako `api_key.txt` i wpisz dane klienta API z konta OpenSky (`OPENSKY_CLIENT_ID`, `OPENSKY_CLIENT_SECRET`).

```bash
node export.mjs                      # wczoraj albo najnowsza starsza luka, gdy wczoraj jest kompletne
node export.mjs --date=2026-12-19    # jeden wybrany dzień
node export.mjs --date=2026-12-19 --source=aerodatabox --airports=EPWA,EPKK
node export.mjs --index-only         # tylko przebuduj data/index.json
```

Skrypt wypisuje komunikaty po angielsku. AeroDataBox to drugie, opcjonalne źródło, które wymaga subskrypcji. W Windows `start.bat export` najpierw uruchamia eksport bez opcji, a potem otwiera mapę.

## Jak to działa

[`export.mjs`](export.mjs) pobiera odloty i przyloty z jednego dnia dla każdego lotniska z listy [`data/airports_tracked.json`](data/airports_tracked.json). Zużywa to 3600 z 4000 dziennych kredytów darmowego konta OpenSky, dlatego lotnisk jest 60, a nie kilkaset. Loty są sumowane do pliku o wielkości ok. 200 KB na dzień: lotnisko, kierunek, godzina, drugie lotnisko, liczba lotów. W repozytorium są tylko te sumy, bez pojedynczych lotów.

Nieudane zapytania są ponawiane. Dzień zapisany z brakami jest pobierany jeszcze raz, łącznie najwyżej 3 próby, a wynik z mniejszą liczbą lotów nigdy nie zastępuje zapisanego dnia. Gdy kredytów nie starczy na cały dzień, eksport kończy się bez zapisu.

[`index.html`](index.html) to cała strona: czysty HTML, CSS i JavaScript z bibliotekami [Leaflet](https://leafletjs.com) i [Leaflet.heat](https://github.com/Leaflet/Leaflet.heat), bez frameworka i bez kroku budowania. Eksport nie używa żadnych paczek npm. Listy lotnisk buduje z bazy OurAirports skrypt [`tools/build_airports.mjs`](tools/build_airports.mjs).

Workflow [`daily-export.yml`](.github/workflows/daily-export.yml) uruchamia eksport, trzyma 60 najnowszych dni i je commituje, a GitHub Pages odświeża demo. Jego harmonogram jest wstrzymany (patrz wyżej). Nadal można go uruchomić ręcznie z zakładki Actions; wymaga sekretów repozytorium `OPENSKY_CLIENT_ID` i `OPENSKY_CLIENT_SECRET`.

## Testy

```bash
node --test tests/*.test.mjs
```

Testy nie potrzebują sieci ani kluczy. GitHub Actions uruchamia je na Node.js 20 i 22.

## Dane, źródła i licencja

- Loty: [OpenSky Network](https://opensky-network.org) (do zastosowań niekomercyjnych i badawczych). Lotniska docelowe są szacowane z sygnałów ADS-B (komunikatów o pozycji wysyłanych przez samoloty), więc część lotów nie ma ustalonego celu. Sieć opisuje praca: Schäfer, Strohmeier, Lenders, Martinovic, Wilhelm, "Bringing Up OpenSky: A Large-scale ADS-B Sensor Network for Research", ACM/IEEE IPSN, s. 83-94, kwiecień 2014.
- Współrzędne lotnisk: [OurAirports](https://ourairports.com/data/) (domena publiczna).
- Podkład mapy: Esri World Gray Canvas, © OpenStreetMap.
- Kod: licencja [MIT](LICENSE).
