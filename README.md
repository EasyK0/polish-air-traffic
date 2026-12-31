# ✈️ Mapa lotów w Polsce

🇵🇱 Polski · [🇬🇧 English](README.en.md)

[![Testy](https://github.com/EasyK0/polish-air-traffic/actions/workflows/tests.yml/badge.svg)](https://github.com/EasyK0/polish-air-traffic/actions/workflows/tests.yml)

Interaktywna mapa ruchu lotniczego w Europie: wszystkie 15 polskich lotnisk i 45 największych lotnisk w 20 innych krajach (Heathrow, Stambuł, Paryż CDG, Amsterdam, Madryt, Frankfurt i kolejne): heatmapa natężenia ruchu, trasy do lotnisk docelowych, rozkład godzinowy i ranking lotnisk. Dane pochodzą z [OpenSky Network](https://opensky-network.org) i są pobierane skryptem Node.js.

> 🎓 Projekt powstał na zaliczenie przedmiotu **Wizualizacja informacji** na studiach, a potem został rozbudowany.

**[▶ Zobacz demo](https://easyk0.github.io/polish-air-traffic/)**

![Mapa lotów - jasny motyw](docs/screenshot.png)

## Funkcje

- **Heatmapa i plakietki lotnisk:** kolor według średniej liczby lotów na godzinę w wybranych godzinach, od zielonego (mały ruch) do czerwonego (tylko najbardziej zatłoczone godziny największych lotnisk; górna granica skali liczona z danych dnia, w Polsce ok. 40 lotów/h), kod IATA i liczba lotów na plakietce, pierścień z podziałem na odloty i przyloty.
- **Trasy:** łuki do lotnisk docelowych, grubość zależy od liczby lotów (współrzędne ~5900 lotnisk z OurAirports).
- **Wybór godzin:** przeciągnięcie po wykresie godzinowym, gotowe pory dnia (rano, popołudnie, wieczór, noc) albo animacja całej doby.
- **Filtr kierunku:** wszystkie loty, same odloty albo same przyloty.
- **Szczegóły lotniska:** po kliknięciu wykres godzinowy tego lotniska i najczęstsze kierunki.
- **Wybór kraju:** cała Europa albo jeden kraj (adres `?country=DE`). W widoku całej Europy przy oddaleniu pełne plakietki mają największe lotniska, a mniejsze są kropkami. Dni zapisane przed wersją 1.3.0 mają dane tylko dla Polski.
- **Wybór dnia** spośród zapisanych eksportów, jeden wspólny czas dla wszystkich krajów (Europe/Warsaw).
- **Interfejs po polsku i angielsku**, **jasny i ciemny motyw**, układ dopasowany do telefonu, obsługa klawiaturą.

<details>
<summary>Ciemny motyw</summary>

![Mapa lotów - ciemny motyw](docs/screenshot-dark.png)
</details>

## Jak to działa

```
OpenSky REST API (OAuth2)  ─┐
                            ├─>  export.mjs  ─>  data/flights_YYYY-MM-DD.json ─>  index.html (Leaflet)
AeroDataBox (opcjonalnie)  ─┘                    data/index.json (lista dni)
```

- `export.mjs` pobiera odloty i przyloty z wybranego dnia dla każdego lotniska z listy `data/airports_tracked.json` (2 zapytania na lotnisko, razem 3600 z 4000 dziennych kredytów darmowego konta OpenSky, dlatego lotnisk jest 60, a nie kilkaset) i zapisuje zbiorczy plik dnia `data/flights_RRRR-MM-DD.json` (lotnisko → godzina → kierunek → liczba lotów; starsze dni to surowy CSV, mapa czyta oba formaty). Po drodze ponawia nieudane zapytania i odświeża `data/index.json`.
- `sources/opensky.mjs`: logowanie OAuth2 (client credentials) z automatycznym odświeżaniem tokenu i obsługą limitów (HTTP 429).
- `sources/aerodatabox.mjs`: alternatywne źródło przez API.Market (wymaga subskrypcji).
- `index.html`: statyczna strona (Leaflet, Leaflet.heat, bez frameworka i bez kroku budowania), czyta zapisane dni z folderu `data/`.

## Uruchomienie lokalne

Wymagania: [Node.js](https://nodejs.org) 18+ i Python 3 (do lokalnego serwera).

1. Skopiuj `api_key.template.txt` jako `api_key.txt` i wpisz dane klienta API z konta OpenSky (`OPENSKY_CLIENT_ID`, `OPENSKY_CLIENT_SECRET`).
2. Pobierz wczorajszy dzień i otwórz mapę:

```bash
start.bat export
```

Sama mapa na zapisanych danych:

```bash
start.bat
```

Inne opcje eksportu:

```bash
node export.mjs --date=2026-11-03
node export.mjs --source=aerodatabox --airports=EPWA,EPKK
```

Na macOS/Linux uruchom `node export.mjs`, a folder udostępnij dowolnym serwerem statycznym dostępnym tylko z tego komputera, np. `python3 -m http.server 8000 --bind 127.0.0.1` (w folderze jest `api_key.txt`).

## Automatyczna aktualizacja

Workflow [`.github/workflows/daily-export.yml`](.github/workflows/daily-export.yml) dwa razy dziennie szuka najstarszego brakującego lub niepełnego dnia z ostatnich 30 (zwykle to wczoraj), pobiera go z OpenSky, zapisuje w `data/` (trzyma 60 ostatnich dni) i commituje. GitHub Pages odświeża wtedy demo. Wymaga sekretów repozytorium `OPENSKY_CLIENT_ID` i `OPENSKY_CLIENT_SECRET`. Konkretny dzień można pobrać ręcznie z zakładki Actions (*Run workflow*).

## Struktura

| Ścieżka | Opis |
|---|---|
| `index.html` | aplikacja (mapa, panel, wykres) |
| `export.mjs` | eksport lotów do pliku dnia (JSON) |
| `sources/` | źródła danych: OpenSky, AeroDataBox |
| `lib/common.mjs` | daty w strefie czasowej, HTTP z ponawianiem, CSV |
| `lib/airports.mjs` | lista największych lotnisk Europy i reguły wyboru lotnisk z bazy OurAirports |
| `lib/aggregate.mjs` | zbiorczy plik dnia z wierszy eksportu |
| `tests/` | testy jednostkowe (`node --test tests/*.test.mjs`), uruchamiane też w GitHub Actions |
| `tools/build_airports.mjs` | generuje `data/airports_coords.json` (współrzędne, kraj) i `data/airports_tracked.json` (lotniska pobierane przez eksport) z OurAirports |
| `data/` | zapisane dni i współrzędne lotnisk |
| `start.bat` | uruchomienie jednym kliknięciem (Windows) |
| `docs/plan-swiat.md` | plan rozbudowy mapy na wszystkie kraje i cały świat |

## Dane i licencje

- Kod: licencja [MIT](LICENSE).
- Loty: [OpenSky Network](https://opensky-network.org) (do zastosowań niekomercyjnych i badawczych). Lotniska docelowe są szacowane z sygnałów ADS-B, więc część lotów nie ma ustalonego celu.
- Współrzędne lotnisk: [OurAirports](https://ourairports.com/data/) (domena publiczna).
- Podkład mapy: Esri World Gray Canvas, © OpenStreetMap.

