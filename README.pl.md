# Mapa lotów w Polsce i Europie

[English](README.md) · Polski

[![Testy](https://github.com/EasyK0/polish-air-traffic/actions/workflows/tests.yml/badge.svg)](https://github.com/EasyK0/polish-air-traffic/actions/workflows/tests.yml)

Mapa w przeglądarce, która pokazuje, jak duży ruch mają lotniska w Europie: 15 polskich lotnisk z ruchem rozkładowym i 45 z największych lotnisk w 20 innych krajach (Heathrow, Stambuł, Paryż CDG, Amsterdam, Madryt, Frankfurt i kolejne).

Źródło danych, [OpenSky Network](https://opensky-network.org), oddaje długie listy pojedynczych lotów, osobno dla każdego lotniska. Ten projekt zamienia listy z całego dnia w jeden obraz: które lotniska mają największy ruch, o jakich godzinach i dokąd prowadzą loty.

Projekt powstał na zaliczenie przedmiotu **Wizualizacja informacji** na studiach, a potem został rozbudowany.

**[Zobacz demo](https://easyk0.github.io/polish-air-traffic/?lang=pl)**

![Mapa Europy, jasny motyw, 18 grudnia 2026 (wersja angielska)](docs/screenshot.png)

> **Automatyczny eksport jest wstrzymany** do czasu wyjaśnienia warunków OpenSky dotyczących automatycznego użycia i publikowania danych. Najnowszy dzień na mapie to 18 grudnia 2026.

## Funkcje

- **Heatmapa i plakietki lotnisk:** kolor według średniej liczby lotów na godzinę w wybranych godzinach, od zielonego (mały ruch) do czerwonego (tylko najbardziej zatłoczone godziny największych lotnisk; górna granica skali liczona z danych dnia). Po przybliżeniu na plakietce jest kod IATA i liczba lotów. Pierścień pokazuje podział na odloty i przyloty.
- **Trasy:** łuki do lotnisk docelowych, grubość zależy od liczby lotów (współrzędne ok. 5900 lotnisk z OurAirports).
- **Wybór godzin:** przeciągnięcie po wykresie godzinowym, gotowe pory dnia (rano, popołudnie, wieczór, noc) albo animacja całej doby.
- **Filtr kierunku:** wszystkie operacje, same odloty albo same przyloty.
- **Szczegóły lotniska:** po kliknięciu wykres godzinowy tego lotniska i najczęstsze kierunki.
- **Wybór kraju:** cała Europa albo jeden kraj (adres `?country=DE`). W widoku całej Europy przy oddaleniu pełne plakietki mają największe lotniska, a mniejsze są kropkami.
- **Wybór dnia** spośród zapisanych dni, jeden wspólny czas dla wszystkich krajów (Europe/Warsaw). Dni przed 8 grudnia 2026 obejmują przeważnie samą Polskę albo Polskę, Niemcy i Czechy; strona o tym informuje.
- **Interfejs po polsku i angielsku**, **jasny i ciemny motyw**, układ dopasowany do telefonu, obsługa klawiaturą.

Suma dla dnia to **operacje: odloty plus przyloty**. Lot między dwoma lotniskami z mapy liczy się dwa razy, po razie na każdym końcu, bo z zapisanych danych nie da się odróżnić pojedynczych lotów.

<details>
<summary>Ciemny motyw</summary>

![Mapa Europy, ciemny motyw, 18 grudnia 2026 (wersja angielska)](docs/screenshot-dark.png)
</details>

## Technologie

- JavaScript na [Node.js](https://nodejs.org) do eksportu, bez żadnych paczek npm
- [Leaflet](https://leafletjs.com) i [Leaflet.heat](https://github.com/Leaflet/Leaflet.heat) do mapy; strona to czysty HTML, CSS i JavaScript, bez frameworka i bez kroku budowania
- OpenSky REST API z logowaniem OAuth2 (client credentials)
- GitHub Actions do testów, eksportu i wydań, GitHub Pages do dema

## Jak to działa

```
OpenSky REST API (OAuth2)  ─┐
                            ├─>  export.mjs  ─>  data/flights_RRRR-MM-DD.json ─>  index.html (Leaflet)
AeroDataBox (opcjonalnie)  ─┘                    data/index.json (lista dni)
```

- **Zapytania:** [`export.mjs`](export.mjs) pobiera odloty i przyloty z jednego dnia dla każdego lotniska z listy [`data/airports_tracked.json`](data/airports_tracked.json). To 2 zapytania na lotnisko i razem 3600 z 4000 dziennych kredytów darmowego konta OpenSky, dlatego lotnisk jest 60, a nie kilkaset.
- **Zbiorczy plik dnia:** surowe wiersze z jednego dnia zajęłyby ok. 2 MB, więc [`lib/aggregate.mjs`](lib/aggregate.mjs) sumuje je do pliku ok. 200 KB: lotnisko → kierunek → godzina → drugie lotnisko → liczba lotów. Starsze dni to surowy CSV, mapa czyta oba formaty.
- **Strefa czasowa:** dzień to polska doba dla wszystkich krajów, także wtedy, gdy przy zmianie czasu ma 23 albo 25 godzin ([`lib/common.mjs`](lib/common.mjs)).
- **Który dzień:** bez `--date` eksport bierze wczoraj. Gdy wczorajszy dzień jest już kompletny, bierze najnowszą starszą lukę z ostatnich 30 dni. Po pierwszym zapytaniu sprawdza kredyty i kończy bez zapisu, gdy nie starczy ich na cały dzień.
- **Błędy:** nieudane zapytania są ponawiane. Dzień zapisany z brakami jest pobierany jeszcze raz, łącznie najwyżej 3 próby, a wynik z mniejszą liczbą lotów nigdy nie zastępuje zapisanego dnia.
- **Workflow:** [`daily-export.yml`](.github/workflows/daily-export.yml) uruchamia eksport, trzyma 60 najnowszych dni i je commituje, a GitHub Pages odświeża demo. Jego harmonogram jest wstrzymany (patrz wyżej). Nadal można go uruchomić ręcznie z zakładki Actions; wymaga sekretów repozytorium `OPENSKY_CLIENT_ID` i `OPENSKY_CLIENT_SECRET`.

| Ścieżka | Opis |
|---|---|
| [`index.html`](index.html) | aplikacja (mapa, panel, wykres) |
| [`export.mjs`](export.mjs) | eksport jednego dnia |
| [`sources/`](sources) | źródła danych: OpenSky (logowanie, odświeżanie tokenu, kredyty) i AeroDataBox przez API.Market (wymaga subskrypcji) |
| [`lib/common.mjs`](lib/common.mjs) | daty w strefie czasowej, HTTP z ponawianiem, CSV |
| [`lib/airports.mjs`](lib/airports.mjs) | lista dużych lotnisk i reguły wyboru lotnisk z bazy OurAirports |
| [`lib/aggregate.mjs`](lib/aggregate.mjs) | zbiorczy plik dnia z wierszy eksportu |
| [`tests/`](tests) | testy jednostkowe |
| [`tools/build_airports.mjs`](tools/build_airports.mjs) | buduje `data/airports_coords.json` i `data/airports_tracked.json` z bazy OurAirports |
| [`data/`](data) | zapisane dni i listy lotnisk |
| [`start.bat`](start.bat) | uruchomienie jednym kliknięciem (Windows) |
| [`docs/plan-swiat.md`](docs/plan-swiat.md) | plan z listopada 2026 na kolejne kraje, ze zmierzonym wynikiem innego endpointu OpenSky ([wersja angielska](docs/plan-world.md)) |

## Instalacja

Potrzebne są [Node.js](https://nodejs.org) 20 lub nowszy i Python 3 (do lokalnego serwera). Nic więcej nie trzeba instalować; strona pobiera Leaflet, czcionkę i podkład mapy z internetu.

```bash
git clone https://github.com/EasyK0/polish-air-traffic.git
cd polish-air-traffic
```

Mapa z zapisanymi dniami działa bez konta. Tylko do własnego eksportu skopiuj `api_key.template.txt` jako `api_key.txt` i wpisz dane klienta API z konta OpenSky (`OPENSKY_CLIENT_ID`, `OPENSKY_CLIENT_SECRET`).

## Użycie

**Mapa w Windows:** uruchom `start.bat`. Włącza lokalny serwer i otwiera <http://localhost:8000>. Najpierw zamyka program, który już używa portu 8000.

**Mapa na macOS i Linuksie:** uruchom serwer i otwórz <http://localhost:8000>. Dzięki `--bind 127.0.0.1` jest dostępny tylko z tego komputera, bo w folderze może być Twój `api_key.txt`.

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

**Eksport:**

```bash
node export.mjs                      # wczoraj albo najnowsza starsza luka, gdy wczoraj jest kompletne
node export.mjs --date=2026-12-19    # jeden wybrany dzień
node export.mjs --date=2026-12-19 --source=aerodatabox --airports=EPWA,EPKK
node export.mjs --index-only         # tylko przebuduj data/index.json
```

W Windows `start.bat export` najpierw uruchamia eksport bez opcji, a potem otwiera mapę.

## Testy

```bash
node --test tests/*.test.mjs
```

Testy nie potrzebują sieci ani kluczy. GitHub Actions uruchamia je na Node.js 20 i 22.

## Dane, źródła i licencja

- Loty: [OpenSky Network](https://opensky-network.org) (do zastosowań niekomercyjnych i badawczych). Lotniska docelowe są szacowane z sygnałów ADS-B (komunikatów o pozycji wysyłanych przez samoloty), więc część lotów nie ma ustalonego celu. Sieć opisuje praca: Schäfer, Strohmeier, Lenders, Martinovic, Wilhelm, "Bringing Up OpenSky: A Large-scale ADS-B Sensor Network for Research", IPSN 2014.
- Współrzędne lotnisk: [OurAirports](https://ourairports.com/data/) (domena publiczna).
- Podkład mapy: Esri World Gray Canvas, © OpenStreetMap.
- Kod: licencja [MIT](LICENSE).
