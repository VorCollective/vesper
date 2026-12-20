# Africa intelligence layer

The Africa endpoints expose normalized static metadata under `/api/africa` and `/api/africa/overview`.

- `GET /api/africa` returns all 54 sovereign-state records.
- `GET /api/africa?country=NG` filters by ISO-2, ISO-3, or country name.
- `GET /api/africa?subregion=Western%20Africa` filters by subregion.
- `GET /api/africa/overview` returns `coverage`, `subregions`, `countries`, and `sources` health fields.

The endpoint intentionally does **not** claim live aircraft, vessel, conflict, weather, or event observations. Airport references are resolved only against the existing local `src/lib/airports.ts` catalogue. `coverageTier` describes metadata/operational readiness, not data freshness or geographic certainty.

## External credentials required for live integrations

These variables are read only to report readiness; this layer does not call the providers:

| Provider | Environment variables | What it would enable |
| --- | --- | --- |
| OpenSky Network | `OPENSKY_CLIENT_ID`, `OPENSKY_CLIENT_SECRET` | Authenticated aircraft state vectors and quota-aware flight polling. |
| AIS provider | `AIS_API_KEY` or `MARINE_TRAFFIC_API_KEY` | Provider-specific vessel positions, tracks, and port calls. Select a licensed provider and confirm African waters/port coverage. |
| ACLED | `ACLED_ACCESS_TOKEN` and/or `ACLED_EMAIL` | Conflict-event enrichment subject to ACLED account terms, rate limits, and attribution. |
| GDELT | No credential in this layer | Media/event enrichment can be added separately; no results are bundled here. |

When wiring live adapters, keep observations in separate provider modules, preserve source timestamps and query status, and never upgrade static metadata into an observation. The existing `sources[].liveObservations` field is deliberately `false` for every source in this static endpoint.
