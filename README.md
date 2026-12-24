<p align="center">
  <img src="docs/assets/cover.svg" alt="BirdEcho cover" width="100%">
</p>

<p align="center">
  <img src="docs/assets/logo.svg" alt="BirdEcho logo" width="96" height="96">
</p>

<div align="center">

# BirdEcho

**Your backyard bird station, on your phone.**

[![Get it on Google Play](https://img.shields.io/badge/Google_Play-BirdEcho-3ddc84?logo=googleplay&logoColor=white)](https://play.google.com/store/apps/details?id=dev.arunrajiah.birdecho)
[![CI](https://github.com/arunrajiah/birdecho/actions/workflows/ci.yml/badge.svg)](https://github.com/arunrajiah/birdecho/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Latest release](https://img.shields.io/github/v/release/arunrajiah/birdecho)](https://github.com/arunrajiah/birdecho/releases)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/arunrajiah/birdecho/badge)](https://scorecard.dev/viewer/?uri=github.com/arunrajiah/birdecho)
[![Sponsors ❤️](https://img.shields.io/badge/Sponsors-%E2%9D%A4%EF%B8%8F-ea4aaa)](https://github.com/sponsors/arunrajiah)

</div>

---

> Part of an open wildlife toolkit. Not sure this is the project you need? See [which project to use](#part-of-an-open-wildlife-toolkit).

## What is BirdEcho?

BirdEcho is a free, open-source companion app for **BirdNET-Pi**, **BirdNET-Go** and **BirdWeather** audio detection stations, and the setup app for a **[Wildlife Network](https://wlnw.org) Base**. If you already have a station running, BirdEcho lets you follow it from your phone, with no new hardware and no cloud account required. It runs on Android (phone and Wear OS) and iPhone.

How it fits together:
- **Your station does the listening.** BirdEcho reads what the station has already detected: straight from a BirdNET-Pi or BirdNET-Go on your network, or from the BirdWeather API.
- **BirdEcho shows it on your phone**: the feed, species, stats and recordings, with an offline copy of the last 24 hours, plus notifications for favourite and rare species.
- **Wildlife Network is optional.** You can share a station with the open map at [wlnw.org](https://wlnw.org) (from the app, or with a one-line install on the station), see which birds are arriving or leaving near you, and set up and look after a Wildlife Network Base.

BirdEcho is **not** a bird-identification app. It does not listen to audio or identify birds itself. It surfaces what your station has already detected, puts the data in your pocket, and notifies you when a species you care about shows up.

---

## Video guide

New to BirdEcho? This 6 minute step by step video shows everything: trying the app with sample data, the feed, species and favourites, stats, settings, and connecting a BirdNET-Pi, BirdNET-Go or BirdWeather station.

[![How to use BirdEcho (video)](https://img.youtube.com/vi/DkeRI1e-wbE/maxresdefault.jpg)](https://youtu.be/DkeRI1e-wbE)

▶ [Watch on YouTube](https://youtu.be/DkeRI1e-wbE)

---

## Screenshots

| Feed | Species | Near you on Wildlife Network |
|---|---|---|
| ![Feed tab](docs/media/feed-light-emulator.jpg) | ![Species detail](docs/media/species-light-emulator.jpg) | ![Near you on Wildlife Network](docs/media/stats-nearyou-light-emulator.jpg) |
| **Feed (dark)** | **Sighting** | **Stats (dark)** |
| ![Feed tab in dark mode](docs/media/feed-dark-emulator.jpg) | ![Sighting detail](docs/media/sighting-light-emulator.jpg) | ![Stats tab in dark mode](docs/media/stats-dark-emulator.jpg) |

> More screens (Species, Stats, Favorites) coming soon — if you're running BirdEcho against your station, we'd love your help! See [docs/media/README.md](docs/media/README.md) for the capture checklist and how to submit a PR.

---

## Features

### Feeds & Detections
- **Live detection feed** — auto-refreshed every 60 seconds, infinite scroll, pull-to-refresh
- **Offline cache** — last 24 hours of detections persisted locally; feed is readable with no network, stale data shown instantly while a background refresh runs
- **Sighting detail** — tap any detection to play the audio recording and share a PNG card
- **Detection times** shown in your station's local timezone

### Species
- **Species browser** — every species your station has ever detected, with images
- **Species detail** — detection count, recent sightings list, star/unstar

### Stats & Export
- **Today card** at the top of the feed: detections today, species count and the latest bird
- **Headline stats** — detections today, this week, unique species all-time
- **14-day detection bar chart**
- **Top 10 species** by detection count
- **CSV export** — export the current feed as a `.csv` file from the Stats tab

### Stations
- **"What do you have?"** (from v0.12): the first screen asks what you have (a Wildlife Network Base, a BirdWeather station, BirdNET-Pi, BirdNET-Go, your own DIY device, or nothing yet) and takes you to the right setup
- **Multi-station support** — monitor any number of BirdWeather, BirdNET-Go, and BirdNET-Pi stations from one app; switch with a tap from Settings
- **Station map** — your Wildlife Network Bases (at the location set on the Base) and BirdWeather stations on an interactive map; tap a marker to switch stations or open in Apple/Google Maps
- **Direct BirdNET-Go support** — connect over your home network; no BirdWeather account needed
- **Direct BirdNET-Pi support** — connect to a local BirdNET-Pi instance (both mcguirepr89 and Nachtzuster forks supported)
- **Wildlife Network Base** (from v0.14): set up a Base from the phone. On home Wi-Fi BirdEcho finds it by itself; otherwise join its own Wi-Fi (Android does this for you, iPhone gets step by step instructions). Its bird feed is added automatically, and the Base page shows its health (microphone, temperature, signal, uploads waiting) and a "Test station" badge
- **Collect detections** (from v0.15): a Base with no Wi-Fi or SIM keeps its detections; the phone collects them over the Base's Wi-Fi and uploads them to Wildlife Network once it has internet. Works for Bases this phone set up
- **Collect over Bluetooth** (from v0.21): the same pickup without changing the phone's Wi-Fi, standing within about 10 m of the Base. Also **Check over Bluetooth** for the Base's health. Needs the Base's latest software
- **Feed from Wildlife Network** (from v0.16): when the phone can't reach a Base on the local network, its Feed comes from Wildlife Network, merged without duplicates once the Base is back. From v0.22 Species, Stats and Today do the same. Recordings play only on the same Wi-Fi as the Base
- **Base page** (v0.17 to v0.20): change where a moved Base stands (using this phone's location, rounded to about 1 km), change its Wi-Fi at a new place, pause its email alerts, view its public page, and manage it from anywhere on wlnw.org
- **Share with Wildlife Network**: a one-line install command for BirdNET-Pi and BirdNET-Go, and (from v0.13) whether your Pi is sending and when it last reported. From v0.19 a BirdNET-Go station can also be shared from the phone itself, with nothing to install on the station
- **Your own (DIY) device** (from v0.12): register a device you built and get its key and the address to send detections to
- **Near you on Wildlife Network**: which birds are arriving or leaving around your station, and species pages with this season's timing in your area
- **Species alerts** (from v0.13): get an email when a species arrives near you, from any Wildlife Network species page

### Notifications & Widget
- **Favourites** — star any species and get a local notification the first time it's detected each day
- **Rare-species alerts** — opt-in local notification when a species rarely seen at your station is detected
- **Android home-screen widget** — today's detection count and last detected species, glanceable without opening the app

### Customisation
- Light / Dark / System theme
- Secure token storage via iOS Keychain / Android Keystore

---

## Roadmap

**Recently shipped**
- 🔵 Collect detections and check a Base over Bluetooth, no Wi-Fi change needed (v0.21)
- 📶 Base page: change Wi-Fi, change name, change location, pause alerts, manage from anywhere (v0.17 to v0.20)
- 📲 Share a BirdNET-Go station with Wildlife Network from the phone (v0.19)
- 🌐 Feed from Wildlife Network when a Base is out of reach (v0.16)
- 📦 Collect detections from a Base with no internet (v0.15)
- 🏠 Set up a Wildlife Network Base, and "What do you have?" setup (v0.12 to v0.14)
- 🗺️ Share with Wildlife Network and Near you (v0.11)
- ⌚ Wear OS glance (tile + watch app) (v0.10)
- 🔔 Rare-species alerts, 📊 CSV export, 📡 multi-station, 🐦 direct BirdNET-Pi and BirdNET-Go, 🔲 home-screen widget (v0.3 to v0.7)

**In progress**
- 🍎 iPhone: approved by Apple; the App Store link will be added here once it is released
- 📦 F-Droid listing: in review at [fdroiddata!50346](https://gitlab.com/fdroid/fdroiddata/-/merge_requests/50346)

**On hold**
- ⌚ Apple Watch glance

See [ROADMAP.md](ROADMAP.md) for the full, living roadmap.

---

## Download

**Android: [get it on Google Play](https://play.google.com/store/apps/details?id=dev.arunrajiah.birdecho).** This is the recommended way to install BirdEcho and get automatic updates.

<p align="center">
  <a href="https://play.google.com/store/apps/details?id=dev.arunrajiah.birdecho">
    <img alt="Get it on Google Play" src="https://play.google.com/intl/en_us/badges/static/images/badges/en_badge_web_generic.png" height="64">
  </a>
</p>

**Prefer to sideload?** Grab the latest signed APK from [GitHub Releases](https://github.com/arunrajiah/birdecho/releases/latest). No Play account needed: enable "Install from unknown sources" in Android Settings, download the APK, and install.

**Staying up to date:** the Google Play build updates automatically through Play. GitHub builds instead self-update from v0.8.0 onward, showing an in-app banner when a newer version is on GitHub Releases (tap **Download & install** and confirm the Android install prompt).

### Wear OS (new in v0.10.0)

BirdEcho has a Wear OS companion: a **tile** and a small **watch app** that show your station's latest detection, when it happened, and today's count.

- **Works on its own.** The watch fetches from your station about every 15 minutes (and when you open the tile or tap Refresh), so it keeps updating with the phone app closed.
- **No typing on the watch.** BirdEcho on your phone sends the active station to the watch whenever you add or switch stations.
- **Stations:** BirdWeather, BirdNET-Go and BirdNET-Pi, plus the demo station.
- **Try it without a station:** tap **Try demo** on the watch, or pick the demo station on your phone.
- **Requires:** Wear OS 3 or newer, and BirdEcho v0.10.0 or newer on the phone.

**Install:** download `birdecho-wear.apk` from [GitHub Releases](https://github.com/arunrajiah/birdecho/releases/latest) and sideload it onto the watch (for example with `adb install` over wireless debugging). Use it together with the **GitHub** phone APK: the phone and watch apps must be signed with the same key to talk to each other, so the watch app cannot yet receive a station from the Google Play or F-Droid builds. The watch app is also on Google Play: install BirdEcho on the phone from Play, then open the Play Store on the watch and install BirdEcho there. Play signs both with the same key, so they pair with each other. The GitHub APKs pair only with each other, not with the Play build.

**Good to know:** a BirdNET-Go station on your home network only updates while the watch can reach that network. This is a first release and has been tested on the Wear OS emulator, not yet on a wide range of watches, so [bug reports](https://github.com/arunrajiah/birdecho/issues) are very welcome.

### iPhone

BirdEcho for iPhone has been approved by Apple and will be on the App Store soon; the link will be added here when it is released. Until then you can build it yourself: see [CONTRIBUTING.md](CONTRIBUTING.md) for how to build locally with EAS. Wear OS has no iPhone counterpart yet (Apple Watch is on hold).

> F-Droid submission is in review: [fdroiddata!50346](https://gitlab.com/fdroid/fdroiddata/-/merge_requests/50346).

---

## Connecting your station

### BirdNET-Pi (direct, no cloud required)

1. Make sure your BirdNET-Pi is reachable from your phone — same Wi-Fi network or VPN.
2. Open BirdEcho → **Connect your station** → choose **BirdNET-Pi**.
3. Enter the host URL, e.g. `http://birdnetpi.local` or `http://192.168.1.50`. BirdEcho will probe the station before saving.

Both the original [mcguirepr89/BirdNET-Pi](https://github.com/mcguirepr89/BirdNET-Pi) and the [Nachtzuster fork](https://github.com/Nachtzuster/BirdNET-Pi) are supported.

### BirdNET-Go (direct, no cloud required)

1. Make sure your BirdNET-Go instance is reachable from your phone — same Wi-Fi network or VPN.
2. Open BirdEcho → **Connect your station** → choose **BirdNET-Go**.
3. Enter the host URL, e.g. `http://192.168.1.100:8080`. BirdEcho will ping the station to verify the connection before saving.

No token or account needed. BirdNET-Go's `/api/v2` endpoints are public by default.

### BirdWeather (cloud)

1. Log in to [app.birdweather.com](https://app.birdweather.com) and copy your **API token** from account settings.
2. Find your **Station ID** on the station dashboard URL: `.../stations/12345`.
3. Open BirdEcho → **Connect your station** → choose **BirdWeather** → paste both values → tap **Connect**.

Your token is stored in the device's secure enclave (iOS Keychain / Android Keystore). It is sent only to the BirdWeather API, never logged or cached in plain text.

### Wildlife Network Base

1. Flash the Base's SD card and power it on: see the [Base setup guide](https://wlnw.org/help/site/base).
2. Open BirdEcho → **Add a Base**. If the Base is already on your home Wi-Fi it appears in the list; otherwise join its Wi-Fi `Wildlife Network-XXXX` with the password on the label.
3. Give it a name and its location (**Use this phone's location** while standing next to it, or type it), and choose how it reaches the internet. Tick **Test station** while you try it at home.
4. No internet where it stands? Visit it with the phone and choose **Collect detections** on the Base page (or **Collect over Bluetooth**, which needs no change of Wi-Fi); the phone uploads them later.

---

## FAQ & Troubleshooting

**Which connection mode should I use?**
If your BirdNET-Pi or BirdNET-Go instance is on your home network (or reachable via VPN), use the direct mode — no third-party account needed. Use **BirdWeather** if you share detections publicly or only have a BirdWeather account.

**Where do I find my BirdWeather API token and Station ID?**
Log in to [app.birdweather.com](https://app.birdweather.com). Your **API token** is under account settings (top-right menu → Account). Your **Station ID** is the number at the end of your station's URL — e.g. `app.birdweather.com/stations/12345` → Station ID is `12345`.

**BirdEcho says "No detections found" but my station is running.**
- *BirdNET-Pi*: try opening `http://birdnetpi.local` in your phone's browser — if the web UI loads, BirdEcho should connect. Make sure you're on the same Wi-Fi network.
- *BirdNET-Go*: check that `/api/v2/ping` is reachable. BirdNET-Go v2.x is required.
- *BirdWeather*: check that BirdWeather integration is enabled on your station. Pull down to refresh after enabling.

**The app says "Invalid token or station" on connect.**
Double-check both values — the token is case-sensitive and the Station ID must be a number, not the station name. Try copying the token fresh from BirdWeather; some browsers add a trailing space.

**I connected successfully but the feed is empty.**
Your station may not have any detections yet. Pull down to refresh. If your station has detections on the BirdWeather website but not in BirdEcho, please [open an issue](https://github.com/arunrajiah/birdecho/issues).

**Notifications aren't arriving.**
Check that you granted notification permission when prompted. On Android, also check that battery optimisation isn't killing the app in the background. Note: alerts are local-only (no server-side push yet) and fire while the app polls — when a **favourited** species is detected, or, if you enable **Rare species alerts** in Settings, when a species rarely seen at your station shows up.

**The Android Map tab says "Map not available in this build."**
The Android map needs a Google Maps API key set at build time (`EXPO_PUBLIC_GOOGLE_MAPS_API_KEY`). Builds compiled without one — including F-Droid/IzzyOnDroid builds — show a station list with "Open in Maps" links instead of the map, because mounting the native map without a key crashes the app. iOS uses Apple Maps and needs no key.

**Is my token stored securely?**
Yes. BirdEcho uses `expo-secure-store`, which maps to iOS Keychain and Android Keystore. Your token is never logged, cached to disk in plain text, or sent anywhere other than the BirdWeather API.

**Can I monitor multiple stations?**
Yes — add as many stations as you like (any mix of BirdWeather, BirdNET-Go, and BirdNET-Pi) and switch between them with a tap from the Settings tab.

---

## Quickstart (development)

```bash
# clone
git clone https://github.com/arunrajiah/birdecho.git
cd birdecho

# install (project uses pnpm)
pnpm install

# start dev server
npx expo start
```

Press `i` for iOS simulator, `a` for Android emulator, or scan the QR code with [Expo Go](https://expo.dev/go).

### Environment variables

| Variable | Default | Description |
|---|---|---|
| `EXPO_PUBLIC_SENTRY_DSN` | _(unset)_ | Optional. Enables Sentry error and performance tracking when set. |
| `EXPO_PUBLIC_SENTRY_TRACES_SAMPLE_RATE` | `0.2` | Optional. Sentry performance traces sample rate (0.0–1.0). |
| `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` | _(unset)_ | Optional. Google Maps API key for Android map tiles. |

Copy `.env.example` to `.env.local` at the project root and fill in the values you need. `.env.local` is git-ignored and never committed.

---

## Part of an open wildlife toolkit

Eight open source projects for listening to, identifying and mapping wildlife. They work together, but you rarely need more than one or two. Start from what you want to do:

| I want to | Use | What it is |
|---|---|---|
| See where birds and wildlife are moving, or download the data | [Wildlife Network](https://github.com/wlnw-org/wildnetwork) | The live map and open data: [wlnw.org](https://wlnw.org) |
| Build a monitoring station from open hardware | [Wildlife Network Base](https://github.com/arunrajiah/wildnetwork-base) | Software and a ready-to-flash SD card image (beta) for the open Wildlife Network station (Raspberry Pi, microphone, solar) |
| Share detections from a BirdNET-Pi, BirdNET-Go, camera trap or bat detector you already have | [wdx-agent](https://github.com/arunrajiah/wdx-agent) | One small program that sends your station's detections. BirdWeather stations are already included and need nothing |
| Follow your own station on your phone | [BirdEcho](https://github.com/arunrajiah/birdecho) (this project) | Android app for BirdNET-Pi, BirdNET-Go and BirdWeather stations |
| Identify a sound you just heard | [WildEcho](https://github.com/arunrajiah/wildecho) | Phone app: record a clip, get ranked species |
| Run your own sound identification server | [wildecho-api](https://github.com/arunrajiah/wildecho-api) | Self-hosted species identification from audio, on CPU, no API keys |
| Check camera trap predictions before you use them | [SpeciesNet Studio](https://github.com/arunrajiah/speciesnet-studio) | Self-hosted review of SpeciesNet results, then send them to Wildlife Network |
| Make your own software or device produce or read detections in a common format | [WDX](https://github.com/arunrajiah/wildlife-detection-exchange) | The open format for one AI wildlife detection; maps to Darwin Core |

**How this one fits.** BirdEcho is the phone app for your own station, and shows Wildlife Network arrivals near it.

**How they connect:** stations (a Wildlife Network Base, BirdNET-Pi, BirdNET-Go, camera traps) produce detections; wdx-agent sends them in the WDX format, SpeciesNet Studio adds a human check for camera traps, and Wildlife Network maps them. Connected today: wdx-agent, the Wildlife Network Base, SpeciesNet Studio and WildEcho (if you switch sharing on) send to Wildlife Network, BirdEcho shows Wildlife Network arrivals near your station, and WildEcho uses wildecho-api.

## Contributing

Pull requests are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) before opening one.

How the project is run: [GOVERNANCE.md](GOVERNANCE.md), [MAINTAINERS.md](MAINTAINERS.md), [Code of Conduct](CODE_OF_CONDUCT.md), [getting help](SUPPORT.md), [security](SECURITY.md) and [how releases are made](docs/release-cadence.md).

**How to cite:** use [CITATION.cff](CITATION.cff) (GitHub's "Cite this repository" button).

Bug reports and feature requests go in [Issues](https://github.com/arunrajiah/birdecho/issues) — use the provided templates.

---

## Sponsors

If BirdEcho is useful to you, consider sponsoring continued development:

**[Open Collective](https://opencollective.com/wildlife-network)** (every expense is public) or **[GitHub Sponsors](https://github.com/sponsors/arunrajiah)**

---

## Acknowledgments

- [BirdWeather](https://www.birdweather.com) — the API and hosted platform
- [BirdNET-Pi](https://github.com/mcguirepr89/BirdNET-Pi) by @mcguirepr89
- [BirdNET-Pi (Nachtzuster fork)](https://github.com/Nachtzuster/BirdNET-Pi) by @Nachtzuster
- [BirdNET-Go](https://github.com/tphakala/birdnet-go) by @tphakala
- [Cornell Lab of Ornithology](https://www.birds.cornell.edu) for the BirdNET research and model
- The [Expo](https://expo.dev) and [React Native](https://reactnative.dev) communities

---

## License

[MIT](LICENSE) © 2026 Arun Rajiah
