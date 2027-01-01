// Source: OpenSky Network REST API (free account, OAuth2 client credentials login).
// Documentation: https://openskynetwork.github.io/opensky-api/rest.html
// The endpoints /flights/arrival and /flights/departure return the flights of one airport in a
// time range (the data of the previous day is processed at night).
import { fetchJson, dayBoundsUnix, HttpError } from "../lib/common.mjs";

const TOKEN_URL = "https://auth.opensky-network.org/auth/realms/opensky-network/protocol/openid-connect/token";
const API = "https://opensky-network.org/api";
const CREDITS = 30; // one request for an airport: the Polish day touches two UTC days

export function createOpenSky(cfg, { tz }) {
  const id = cfg.OPENSKY_CLIENT_ID, secret = cfg.OPENSKY_CLIENT_SECRET;
  if (!id || !secret) throw new Error("No OPENSKY_CLIENT_ID / OPENSKY_CLIENT_SECRET in api_key.txt");

  let token = null, tokenExp = 0;
  async function getToken(force = false) {
    if (!force && token && Date.now() < tokenExp) return token;
    const json = await fetchJson(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "client_credentials", client_id: id, client_secret: secret }),
    }, { retries: 3 });
    token = json.access_token;
    tokenExp = Date.now() + ((json.expires_in ?? 1800) - 60) * 1000; // refresh one minute before the end
    return token;
  }

  // How many credits are left for today (header X-Rate-Limit-Remaining). Every request for a day of
  // an airport costs credits, and a free account has about 4,000 of them a day.
  let remaining = null, requests = 0;
  const onResponse = (res) => {
    requests++;
    const left = Number(res.headers.get("x-rate-limit-remaining"));
    if (res.headers.get("x-rate-limit-remaining") !== null && Number.isFinite(left)) remaining = left;
  };

  async function get(path, params) {
    const url = `${API}${path}?${new URLSearchParams(params)}`;
    for (let i = 0; i < 2; i++) {
      try {
        const t = await getToken(i > 0);
        // OpenSky returns 404 when there are no flights in the range.
        return (await fetchJson(url, { headers: { Authorization: `Bearer ${t}` } }, { emptyStatuses: [404], onResponse })) ?? [];
      } catch (e) {
        if (e instanceof HttpError && e.status === 401 && i === 0) continue; // the token expired
        throw e;
      }
    }
  }

  const clean = (s) => (s ?? "").trim();

  return {
    name: "opensky",
    enoughFor: (n) => remaining === null || remaining >= n * CREDITS,
    quota: () => `OpenSky: ${requests} requests` + (remaining === null ? "" : `, ${remaining} credits left for today`),
    jobs(ap, date) {
      const { begin, end } = dayBoundsUnix(date, tz);
      const params = { airport: ap, begin: String(begin), end: String(end) };
      return [
        {
          label: `${ap} departures`,
          run: async () => (await get("/flights/departure", params)).map((f) => ({
            type: "departure", airport: ap, callsign: clean(f.callsign), icao24: clean(f.icao24).toUpperCase(),
            firstSeen: f.firstSeen ?? "", lastSeen: f.lastSeen ?? "",
            estDepartureAirport: f.estDepartureAirport || ap, estArrivalAirport: f.estArrivalAirport || "",
          })),
        },
        {
          label: `${ap} arrivals`,
          run: async () => (await get("/flights/arrival", params)).map((f) => ({
            type: "arrival", airport: ap, callsign: clean(f.callsign), icao24: clean(f.icao24).toUpperCase(),
            firstSeen: f.firstSeen ?? "", lastSeen: f.lastSeen ?? "",
            estDepartureAirport: f.estDepartureAirport || "", estArrivalAirport: f.estArrivalAirport || ap,
          })),
        },
      ];
    },
  };
}
