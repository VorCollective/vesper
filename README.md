<div align="center">

<img src="docs/ceres-logo.png" alt="Ceres logo: a grey alien with a wheat-grain cranium inside an ochre orbit ring" width="200">

# ⬡ VESPER

### Open Source Intelligence & Reconnaissance Integrated System

*A fork of [Osiris](https://github.com/simplifaisoul/osiris) by [Vor Collective](https://github.com/VorCollective), named for the dwarf planet: the largest body in the asteroid belt, and the first one found. In 1801 Piazzi named it after the Roman goddess of agriculture, patron of Sicily, where it was discovered. NASA's Dawn found it to be a small world of rock, salt and ice, with bright salt deposits in Occator crater — the white of the map's "Occator" theme.*

[![Live Demo](https://img.shields.io/badge/ceres.vorcollective.dev-E0A43A?style=for-the-badge&logo=vercel&logoColor=white)](https://ceres.vorcollective.dev)
[![Next.js](https://img.shields.io/badge/Next.js-16-black?style=for-the-badge&logo=next.js)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://typescriptlang.org)
[![MapLibre](https://img.shields.io/badge/MapLibre_GL-GPU_Rendered-9FD8FF?style=for-the-badge)](https://maplibre.org)
[![License](https://img.shields.io/badge/License-MIT-E0A43A?style=for-the-badge)](LICENSE)

**A real-time global intelligence dashboard that aggregates live flight tracking, CCTV networks, earthquake monitoring, conflict zone mapping, social-media mood and 24/7 news feeds into a single GPU-accelerated interface.**

[Report Bug](https://github.com/VorCollective/ceres/issues) · [Request Feature](https://github.com/VorCollective/ceres/issues) · [Osiris upstream](https://github.com/simplifaisoul/osiris)

</div>

---

## Screenshots

<p align="center">
  <img src="docs/screenshots/taiwan-cctv.jpg" alt="CERES over Taipei on the Night map, with live traffic-camera previews pinned across the city and the Longmen Building rooftop feed open" width="100%">
  <br><sub><b>Taiwan</b> — Taipei's public traffic cameras streaming live on the Night map, one feed open full-size</sub>
</p>

<p align="center">
  <img src="docs/screenshots/seoul-live-cctv.jpg" alt="CERES over Seoul in 3D terrain around Namsan Tower, with live CCTV previews and the Cheonggyecheon feed open" width="100%">
  <br><sub><b>Seoul</b> — live CCTV in 3D terrain around Namsan Tower, with the Cheonggyecheon feed playing</sub>
</p>

<p align="center">
  <img src="docs/screenshots/save-an-area.jpg" alt="A drawn area over mountain terrain in CERES, with the live cameras inside it and the Drawing Tools panel showing the saved area" width="100%">
  <br><sub><b>Save an Area</b> — draw a region and CERES finds every camera inside it, ready to export as GeoJSON</sub>
</p>

---

## Overview

Vesper is a production-grade OSINT platform that provides situational awareness across multiple intelligence domains. It keeps every layer, panel and tool of the Osiris original and adds four things: social-media sentiment by region, an AI radio scanner for the visitor's own vicinity, a far wider severe-weather feed with a point forecast, and denser flight coverage over Africa. Built with Next.js 16 and MapLibre GL, every data point is rendered via WebGL for 60fps performance even with thousands of concurrent entities on-screen.

### Key Capabilities

| Domain | Data Points | Sources |
|--------|------------|---------|
| **Aviation** | Commercial, Private, Military, Jets — about 24 African hubs swept every cycle on top of the global feed | OpenSky Network, adsb.fi (regional) |
| **Maritime** | 39 Global Ports, 10 Chokepoints | Static Naval Intel |
| **CCTV** | 17,000+ Cameras | TfL, WSDOT, Caltrans, ODOT, MDOT, HK Transport Dept, Taiwan THB, NZTA, Rijkswaterstaat, [Public Webcams](#acknowledgements) + more |
| **Seismic** | Real-time M2.5+ | USGS Earthquake API |
| **Fires** | Active Hotspots | NASA FIRMS |
| **News** | 24/7 Live Streams | 23 Global Broadcasters |
| **Weather** | Severe Warnings | 42 official CAP feeds: MeteoAlarm (39 European countries), Bureau of Meteorology, Hong Kong Observatory, Icelandic Met Office, NWS, GDACS + NASA EONET |
| **Forecast** | 48-hour and 7-day point forecast, air quality | Open-Meteo (keyless) |
| **Sentiment** | Mood by region and topic | 29 geographically anchored Mastodon communities, Bluesky where reachable |
| **Radio** | Bluetooth LE devices near you, classified and risk-scored | The browser's own antenna (Web Bluetooth), Gemini or heuristics |
| **Space** | Solar Weather, Satellites | NOAA SWPC, N2YO |
| **Cyber** | CVE Threats, Vulnerability Scanning | NVD, Custom Scanner |
| **Conflict** | 15 Curated Zones + the headlines that name them | Hand-kept zone list, BBC / Al Jazeera / NYT world feeds |
| **Crypto** | BTC + ETH Wallet Tracing, OFAC SDN Match | blockstream.info, Blockscout, OpenSanctions |
| **Sanctions** | Person / Org / Vessel SDN Search | OpenSanctions (US OFAC SDN mirror) |
| **Telegram OSINT** | Geoparsed Posts from Public Channels | `t.me/s/<channel>` web preview |

---


## Analyst Console (Ceres redesign)

The default Ceres workspace is an evidence-led analyst console rather than a decorative HUD. It places the map in a bounded workspace between a source-health rail, regional watchlists, an event timeline and an intelligence detail pane. Every selected record can expose its provider, observed time, freshness and confidence so catalogue metadata is not mistaken for a live observation.

Africa is a first-class operating theatre. The regional catalogue covers all 54 sovereign states and five subregions, with country filters, coverage tiers, aviation hubs and provider-readiness metadata available through `/api/africa` and `/api/africa/overview`. This catalogue is deliberately labelled as static metadata: it does not fabricate aircraft, vessel, conflict or weather observations. Live coverage remains provider-dependent and is reported separately through source-health and feed-specific APIs. Optional integrations can be enabled with credentials such as `OPENSKY_CLIENT_ID`/`OPENSKY_CLIENT_SECRET`, `AIS_API_KEY` or `MARINE_TRAFFIC_API_KEY`, and ACLED credentials where licensed access is available.

The nearby-device feature is a browser **BLE observatory**, not an arbitrary radio-spectrum scanner. It requires explicit browser permission and only observes Bluetooth Low Energy advertisements exposed by the user’s own device; it does not intercept cellular, Wi-Fi, private messages or encrypted communications.

## Architecture

```
┌─────────────────────────────────────────────────┐
│                  VESPER CLIENT                   │
│  ┌──────────┐  ┌──────────┐  ┌───────────────┐ │
│  │ MapLibre  │  │  HUD     │  │  RECON Toolkit│ │
│  │  GL (GPU) │  │ Panels   │  │  Port Scan    │ │
│  │  WebGL    │  │ Layers   │  │  DNS / WHOIS  │ │
│  │  Render   │  │ Controls │  │  Vuln Scanner │ │
│  └──────────┘  └──────────┘  └───────────────┘ │
├─────────────────────────────────────────────────┤
│               NEXT.JS API ROUTES                 │
│  /api/flights         /api/earthquakes          │
│  /api/cctv            /api/news                 │
│  /api/fires           /api/maritime             │
│  /api/gdelt           /api/satellites           │
│  /api/weather  /api/weather/point               │
│  /api/sentiment       /api/radio/analyze        │
│  /api/sentinel        /api/telegram-feed        │
│  /api/osint/*  (whois, dns, ip, cve, sanctions, │
│                 crypto, sweep, threats, …)      │
├─────────────────────────────────────────────────┤
│              EXTERNAL DATA SOURCES               │
│  OpenSky · adsb.fi · Open-Meteo · MeteoAlarm   │
│  USGS · NASA · NOAA · TfL · NVD · Mastodon     │
│  GDACS · EONET · FIRMS · N2YO · RSS Feeds      │
│  blockstream.info · Blockscout · OpenSanctions  │
│  t.me public previews                            │
└─────────────────────────────────────────────────┘
```

---

## Features

### Intelligence Layers
- **Every Osiris layer, plus Social Sentiment** — toggleable, with real-time entity counts
- **GPU-accelerated rendering** — all map data rendered via WebGL, not DOM
- **Progressive loading** — data fetched on-demand when layers are activated
- **Viewport-aware** — only loads relevant data for the visible region

### Social Sentiment Layer
- **Mood by region** — public posts from 29 geographically anchored Mastodon communities (and Bluesky where its API is reachable) are scored −1 … +1 by a 475-word lexicon with negation, intensity and emoji handling, weighted by engagement
- Dots grow with the volume of posts and shade from rose (angry) to salt-green (warm); click one for the score, the 12-hour trend, the top hashtags and a sample post
- The **SENTIMENT** panel ranks regions and topics by score and momentum, and shows the most positive and most negative posts of the window
- It is a lexicon over public posts, not a survey; the panel and every popup say so

### AI Radio Scanner
- **Hear what is around you** — the browser's Bluetooth LE radio lists nearby advertisers (phones, earbuds, trackers, beacons, medical and industrial devices) after your permission
- Each device is **classified** from its advertised services, appearance and company ID, then **risk-scored** by `/api/radio/analyze`: Gemini when a key is configured, deterministic heuristics (movement, fleets, surveillance-style trackers) otherwise
- Live RSSI sparklines and a signal waterfall; **PLOT** drops the devices on the map around you, placed at a log-distance range estimate
- Web Bluetooth is Chrome/Edge on desktop and Android only; Safari and Firefox get a clear explanation and a demo mode

### Weather, far beyond EONET
- **Official severe-weather warnings** from 42 CAP feeds — all of Europe through MeteoAlarm, plus Australia, Hong Kong, Iceland, the US and GDACS — merged with NASA EONET, deduplicated and expiry-filtered
- **Right-click anywhere** on the map for the region dossier; its *Forecast here* card shows current conditions, wind and gusts on the Beaufort scale, air quality, a 24-hour temperature and rain-probability strip, and the next seven days (Open-Meteo, no key)

### Flights over Africa
- The global OpenSky snapshot carries only a few hundred aircraft over the whole continent, so Ceres sweeps **24 African hubs** (Lagos, Nairobi, Addis, Kinshasa, Dakar, Casablanca, Kigali, Zanzibar and more) six at a time through adsb.fi's regional feed every cycle, paced to stay within its budget
- About 60 more African airports resolve flight-to-airport matches, and the API reports how many aircraft are over Africa (`coverage.africa`)

### OI — a prediction engine (bring your own key)
**OI Assist**: talk to the map (press O). Ask in words, typed or spoken, and OI flies you there, switches the layers on, finds what is live (flights, military aircraft, ships, quakes, fires, weather, news, cameras, satellites), marks it on the globe in cyan with the area it searched, lists it in cards you can click through, reads the markets, opens panels and starts forecasts, all on your own model key.

**OI Forecast**: a prediction engine inspired by the community-made [Pythia](https://github.com/jangles-byte/Pythia) and by [MiroFish](https://github.com/666ghj/MiroFish). From Pythia comes the idea of forecasting from the live world CERES already watches; from MiroFish, the method: cast the actors who shape an outcome and play them against each other in parallel simulated worlds. Ask a question and OI researches it from sources you can check (news, prices, prediction markets and the live feeds), runs the worlds, and has a report agent weigh the result against the crowd's price and a statistical baseline before it writes a calibrated forecast, every claim linked to its source. The whole run plays out on the globe as it happens.
- **Your own data**: add files (CSV, JSON, Markdown, text, logs, web pages) or paste up to 100,000 characters. The world model reads it once; or have every actor read it in every period, and quote it. The extra input tokens are shown before you run, on your own key.
- **Your own key**: OpenAI, Anthropic, Google Gemini, OpenRouter, Groq, DeepSeek, xAI, Mistral or Qwen. Kept in your browser, sent per request in a header, never stored on the server.
- **REST API** under `/api/oi` with live Server-Sent Events, and an **MCP server** at `/api/mcp` so agents such as Hermes, Claude and Cursor can run predictions, steer them and read CERES intelligence. See [the docs](https://ceres.vorcollective.dev/docs#oi).

### Texas CCTV
Public TxDOT ITS snapshots are integrated with the existing camera markers, preview grid and viewer. Use `/api/cctv?region=texas` for Texas only; global and Texas location queries include the same source. District inventories are cached independently, with stale data retained during outages. Availability varies by district and camera; these are refreshing JPEG snapshots, not video streams.

Source: [TxDOT ITS](https://its.txdot.gov/its/District/DAL/cameras).

Run `npm test` for offline checks or `RUN_LIVE_TESTS=1 npx vitest run src/app/api/cctv/texas.test.ts` to check the public Texas inventory.

### RECON Toolkit
- **Port Scanner** — TCP connect scan with service fingerprinting
- **DNS Lookup** — Full record resolution (A, AAAA, MX, NS, TXT, CNAME)
- **WHOIS** — Domain/IP registration data (auto-cross-checked against OFAC SDN)
- **SSL/TLS Inspector** — Certificate chain analysis
- **IP Intelligence** — Geolocation, ASN, threat reputation (auto-cross-checked against OFAC SDN)
- **Vulnerability Scanner** — CVE lookup against NVD database
- **Crypto Wallet Trace** — BTC + ETH lookup (balance, tx history, OFAC SDN sanctions flag)
- **OFAC Sanctions Search** — query persons, organizations, vessels and aircraft against the US OFAC SDN list

### Live Broadcast Network
- **23 live 24/7 news streams** from global broadcasters
- Click any news dot on the map to open the live stream
- Feeds from NBC, CBS, ABC, Sky News, Al Jazeera, France 24, NHK, WION, and more

### Telegram OSINT Layer
- **Public-channel feed** scraped from the unauthenticated `t.me/s/<channel>` web preview — no Bot API token, no MTProto
- Default curated set of 5 channels (EN + RU/UA war reporting), overridable via `CERES_TELEGRAM_CHANNELS`
- Posts are geoparsed against a multilingual place dictionary (EN + Cyrillic + Arabic) and plotted on the map
- Click any cyan dot to read the post and jump to the original on Telegram

### Crypto Wallet Intelligence
- **BTC** lookups via [blockstream.info](https://blockstream.info) (Esplora API, keyless)
- **ETH** lookups via [Blockscout](https://github.com/blockscout/blockscout)'s public ETH instance (`eth.blockscout.com`, keyless)
- Every lookup is cross-checked against the OFAC SDN sanctioned-address list (mirrored from [`0xB10C/ofac-sanctioned-digital-currency-addresses`](https://github.com/0xB10C/ofac-sanctioned-digital-currency-addresses))
- Sanctioned wallets surface a red **SANCTIONED — OFAC SDN** badge in the RECON panel

### OFAC SDN Cross-Check
- Standalone `SANCTIONS` tab in the RECON toolkit — full-text search across persons, organisations, vessels and aircraft
- WHOIS and IP-intel routes auto-cross-check registrant / ASN-owner names against the SDN list and surface an inline alert
- Data sourced from [OpenSanctions](https://www.opensanctions.org) (CC-BY 4.0) — keyless, ~7 MB cached in-memory for 24h

### Conflict Zone Monitoring
- **15 conflict/tension zones** with severity-coded warning markers. The zones and their severity are a list kept by hand, not a live measurement, and each zone's popup says so
- Active Wars: Ukraine, Gaza, Sudan, Myanmar, DRC, Yemen
- High Tension: Syria, Lebanon, Sahel, Somalia, Red Sea
- Elevated: Taiwan Strait, Korean DMZ, Iraq, Ethiopia
- Each zone lists the current world-news headlines that mention it, with their outlet and link. Headlines are not plotted as points: a story names a place, not where something happened. For geocoded events, turn on the GDELT Events layer

### Performance Optimized
- **75% reduction in edge requests** vs initial release
- Aggressive polling relaxation (15-30 min intervals for stable data)
- Static data served from memory (zero external API calls for news feeds)
- `layerFetchedRef` prevents duplicate API requests

---

## Quick Start

```bash
git clone https://github.com/VorCollective/ceres.git
cd ceres
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

### Docker / Self-Hosting

```bash
git clone https://github.com/VorCollective/ceres.git
cd ceres
cp .env.example .env     # optional: configure keys / port
docker compose up -d
```

Open [http://localhost:3000](http://localhost:3000). The image is a multi-stage
`node:22-alpine` standalone build (~220 MB, non-root). The compose file also
carries CasaOS app metadata (`x-casaos:`) for one-click install on
[CasaOS](https://casaos.io). See **[DOCKER.md](DOCKER.md)** for the full Docker,
CasaOS and API-key guide.

**Prebuilt image (GHCR)** — skip the build and pull it directly once the GitHub Actions workflow has published it:

```bash
docker pull ghcr.io/vorcollective/ceres:latest
docker run -d -p 3000:3000 --env-file .env ghcr.io/vorcollective/ceres:latest
```

**Custom port** — the container always listens on `3000`; set `CERES_PORT` in
`.env` to change the published host port (e.g. `CERES_PORT=3005`) without
editing the compose file.

### Environment Variables

CERES works **partially without any API keys** — all core feeds use public,
keyless sources. Copy [`.env.example`](.env.example) to `.env` and set only
what you need:

```env
# Published host port (container always listens on 3000). Default: 3000
CERES_PORT=3000

# RECON scanner backend (the only vars the current code reads).
# SCANNER_KEY must match the backend's CERES_KEY — generate with: openssl rand -hex 32
SCANNER_URL=
SCANNER_KEY=

# Optional, for higher rate limits / future sources (see DOCKER.md for signup links)
FIRMS_API_KEY=                # NASA FIRMS  — firms.modaps.eosdis.nasa.gov/api/map_key/
OPENSKY_CLIENT_ID=            # OpenSky OAuth2 (since Mar 2025) — opensky-network.org
OPENSKY_CLIENT_SECRET=
N2YO_API_KEY=                 # N2YO satellites — n2yo.com (Profile → API key)
AIS_API_KEY=                 # aisstream.io maritime
```

> Without `SCANNER_URL`/`SCANNER_KEY` the RECON toolkit returns `503`; every
> other layer works out of the box. `.env` is gitignored — only the template is committed.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 16 (App Router, Turbopack) |
| Language | TypeScript 5 |
| Map Engine | MapLibre GL JS (WebGL) |
| Animations | Framer Motion |
| Icons | Lucide React |
| Styling | Custom CSS Design System |
| Deployment | Vercel Edge Network |

---

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `F` | Toggle flight layers |
| `E` | Toggle earthquakes |
| `S` | Toggle satellites |
| `D` | Toggle day/night cycle |
| `Escape` | Close panels |

---

## Acknowledgements

**Public webcams** — the cameras in this layer are open data: each one is broadcast
publicly by whoever runs it, on their own site or their own channel. What the web
lacked was a catalogue of them.

[bekijkhet.nu](https://www.bekijkhet.nu/) is that catalogue, and it is the basis for
every camera in the layer. Bram and Annelies have kept it by hand since 2012, and
without their index these cameras would still be scattered across several hundred
unrelated sites with no way to find them.

CERES links every one of them straight through to the operator who runs it, which is
also how bekijkhet.nu asks to be read.

**OI** — the method behind OI follows [MiroFish](https://github.com/666ghj/MiroFish),
the open-source swarm-intelligence prediction engine: seed a parallel world from real
material, populate it with agents, let them interact while variables are injected, and
hand the simulation to a report agent. CERES rebuilds that method natively for its own
feeds and globe; no MiroFish code is used.

---

## License

MIT — see [LICENSE](LICENSE) for details.

---

<div align="center">

**Built by [Vor Collective](https://github.com/VorCollective)**

Ceres is a fork of [Osiris](https://github.com/simplifaisoul/osiris) by [simplifaisoul](https://github.com/simplifaisoul), whose layers, panels, OI engine and design system this project keeps and extends. If Osiris is useful to you, consider [supporting its author on Patreon](https://www.patreon.com/posts/159077425).

</div>
