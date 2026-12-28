# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.27.0] - 2026-12-28

### Changed
- Collect detections: every phone that collects from a Wildlife Network Base now gets all of its detections, not only those no other phone has taken yet (needs Base 0.5.1). A phone collecting for the first time starts with the last 7 days.
- A phone that adds a Base set up from another phone now gets the Base's key from it (with the setup code), so it can collect and upload too (needs Base 0.5.1).

## [0.26.0] - 2026-12-27

### Security
- Share with Wildlife Network: the install command no longer contains the device key. The installer asks for it (`WDX_KEY_PROMPT=1`) and the key is shown below the command to paste, so it is not saved in the Pi's command history.
- Security updates for libraries the app is built with (tar 8 for the build tools).

### Changed
- How to use BirdEcho (welcome screen and Settings) opens the new 2 minute video guide.

## [0.25.0] - 2026-12-26

### Security
- Wildlife Network Base: on Wi-Fi the app no longer sends the setup code to a Base 0.5.0 or later. It sends a token worked out from the code instead (scrypt), and Bluetooth sign-in uses the same slow key, so a recorded sign-in cannot be used to guess the code quickly. Older Bases keep working the way they did.
- Change Wi-Fi, Change name and Change location only talk to an address on your own network (a private address or a .local name), never to one a link names elsewhere, and the confirmation shows the address before the Wi-Fi password or setup code is sent.
- Crash reports leave out tokens, keys, setup codes, Wi-Fi passwords and exact coordinates (rounded to about 1 km).

### Changed
- Security updates for several libraries the app is built with.
- Setup codes of 12 characters (new Bases, shown as ABCD-EFGH-JK23) are accepted next to the 8 character codes of older Bases.

## [0.24.0] - 2026-12-24

### Added
- Base page: Change name renames the Base from the phone (on the Base's Wi-Fi or the same Wi-Fi as the Base). BirdEcho renames its saved Base and station at once, and Wildlife Network shows the new name after the Base's next detection.

## [0.23.0] - 2026-12-23

### Added
- Map: Wildlife Network Bases now appear on the map, at the location set on the Base (at setup or with Change location).
- Feed: away from the Base, the note says how old its newest detection on Wildlife Network is and when the app last checked.

### Changed
- Settings: a Base and its station are one row under Stations, with Health next to it (the Bases list only shows Bases with no station saved).
- The Map tab is hidden when no station has or can have a location (only BirdNET-Go or BirdNET-Pi stations).

### Fixed
- Species pages open at once with the name and picture from the Species list, and away from the Base they no longer wait for the station's timeout on every screen.
- Map: the empty map screen follows dark mode and says what to do for each kind of station.
- Build: expo-constants and expo-linking are installed directly and expo-constants is no longer duplicated (expo-doctor).

## [0.22.0] - 2026-12-23

### Fixed
- Away from a Base's Wi-Fi, Species, Stats, the Today box and species pages show the Base's last 14 days from Wildlife Network instead of an error.
- Detections from Wildlife Network show the species' English name and picture.

## [0.21.0] - 2026-12-22

### Added
- Collect over Bluetooth: collect a Wildlife Network Base's detections while standing within about 10 m of it, without changing the phone's Wi-Fi. Same pickup as over Wi-Fi: the detections go to the same outbox and upload to Wildlife Network the same way, and the Base keeps one queue for both, so a batch is never collected twice. Needs the Base's latest software (Bluetooth pickup). The app signs in with the setup code without sending it, and what the Base sends is encrypted. Wi-Fi pickup works as before.
- Base page: Check over Bluetooth reads the Base's health without joining its Wi-Fi.
- Bluetooth permission ("Nearby devices" on Android 12 and later, location on older Android; Bluetooth on iPhone) is asked only when you tap a Bluetooth option.

### Fixed
- Check over Bluetooth now also shows temperature, uptime, waiting uploads and free storage (the status request was refused because it was sent at the same moment as the info request).
- Add a Base on home Wi-Fi: the search also tries the addresses a Base answered at before (including the BirdNET-Go station of a forgotten Base) and searches the network a second time when the first search finds nothing, so a Base on the same Wi-Fi is found more reliably.
- Settings no longer says "See its health under Bases" when no Base is added; it says to add the Base instead.
- A Base renamed on the Base itself shows its new name in the app the next time the app reads it, also for its BirdNET-Go station.

## [0.20.0] - 2026-11-27

### Added
- Base page: Change Wi-Fi, for a Base moved to a new place. At a new place the Base cannot find its old Wi-Fi and turns on its own Wi-Fi about 2 minutes after it starts. Stand next to it, enter the new Wi-Fi name and password, and the phone joins the Base's Wi-Fi (or shows how to join it by hand), saves the new network on the Base and leaves again. The Base moves to the new network within about 5 minutes. The password is only sent to the Base, never to Wildlife Network, and is not kept on the phone.

## [0.19.1] - 2026-11-24

### Changed
- Species, Stats and Favorites now load in the background a few seconds after the Feed, one request at a time, so switching to them shows data straight away instead of waiting on the station.

### Fixed
- BirdNET-Pi (Nachtzuster): the Species tab showed counts rounded to three digits ("84,100") on stations with a lot of detections. The exact totals come from the station's stats page, which on a busy Pi can take longer than the app waited. The app now waits longer for it, asks for it alongside the species list once a station needs it, and keeps the last totals for the next load.

## [0.19.0] - 2026-11-23

### Added
- Share a BirdNET-Go station with Wildlife Network from this phone, with nothing to install on the station: Share with Wildlife Network > Share from this phone. When the app opens or comes back to the front and the phone can reach the station (same Wi-Fi), BirdEcho reads the detections made since the last one it sent from BirdNET-Go's API and uploads them with the station's own key, at most every 10 minutes; the first share goes back 7 days. BirdNET-Go keeps the detections, so nothing is queued on the phone and a phone that was away catches up. Same rules as wdx-agent: 70% confidence and up, nothing marked wrong or unlikely for the location, coordinates rounded to about 1 km. Shows how many were sent and when, Send now and Stop sharing; if the station has no location, it can use this phone's GPS. Installing the agent later carries on where the phone stopped (the install command passes the station id and the time of the last shared detection), so nothing is counted twice.

### Changed
- Share with Wildlife Network: the install command for a BirdNET-Go or BirdNET-Pi station now says which kind it is, so the installer looks for that database (including Docker and NAS setups) instead of guessing, and the page says to run it on the computer that runs BirdNET.
- Faster: the Feed scrolls more smoothly (detection times no longer rebuild a date formatter for every card); on a BirdNET-Pi station the Stats chart asks the Pi for each finished day only once and at most 3 pages at a time, so it loads sooner and no longer swamps a small Pi with 14 requests; the app also does less work at start when no Base detections are waiting to upload.

## [0.18.0] - 2026-11-22

### Added
- Base page: pause the email alerts Wildlife Network sends when a Base stops reporting, loses its microphone or runs hot, for a Base set up from this phone. Choose 1 day, 1 week, 1 month or until you turn them back on, and turn them back on at any time. Shows whether alerts are on or paused until when. Works over any internet connection, including mobile data; the phone does not need to be near the Base.
- Base page: View its public page (the Base's station page on Wildlife Network, once BirdEcho knows where its detections are filed; not for test stations).
- Base page: Manage from anywhere, for a Base set up from this phone. Opens My stations on wlnw.org in the phone's browser with the Base already added, so you can check its health, switch test mode and pause alerts from any browser without finding the device key. The key is sent only to Wildlife Network in the request, never put in the link; the link works for 10 minutes.

## [0.17.0] - 2026-11-21

### Added
- Use this phone's location when adding a Base or changing where a Base stands: one GPS reading while the app is open (never in the background), rounded to about 1 km before it is sent to the Base. If location is not allowed, is off or takes too long, the form starts from the phone's approximate area as before, with the reason shown; typing the coordinates still works. Add a Base fills it in by itself only when location was already allowed. The F-Droid version has no GPS (expo-location needs Google Play services there) and keeps the approximate area; it asks for no location permission.
- Base page: Change location, for a Base that was moved. Shown while the phone can reach the Base (on the Base's Wi-Fi or the same Wi-Fi as the Base); otherwise a short note says how to connect. Shows the Base's current location, starts from the phone's approximate area or takes latitude and longitude typed in, and uses the setup code this phone saved (or asks for it from the label). The Base updates both its uploads and BirdNET-Go's species filter. Detections from before keep their old place; new ones use the new location.

### Fixed
- Feed for a Base on mobile data: it no longer shows the loading spinner for minutes while trying the station's local address. BirdEcho now knows at once that the station is out of reach when the phone has no Wi-Fi or is on a different Wi-Fi than the station, gives up on a station that does not answer within 4 seconds (10 seconds for BirdNET-Pi), and loads the detections from Wildlife Network at the same time as trying the station, showing them as soon as they arrive with "Station out of reach, showing detections from Wildlife Network". When the phone is back on the station's Wi-Fi, the station is tried again right away. On Android this uses the "view Wi-Fi connections" permission (granted without a prompt), only to read the phone's own Wi-Fi address.

## [0.16.0] - 2026-11-20

### Added
- Base page: a note when the Base has not reported to Wildlife Network for over an hour, saying it may have lost Wi-Fi and to check it over the Base's Wi-Fi.
- Feed for a Base (or a BirdNET-Go station linked to one) when the phone cannot reach it on this network: its detections come from Wildlife Network instead, marked "From Wildlife Network". Recordings play only on the same Wi-Fi as the station, so those entries have no recording. When the station answers again the lists merge, each detection shown once with the station's own copy kept. A test Base's detections show only on the phone that set it up.
- The Base tells the app where its detections are on Wildlife Network (Base software 0.2.1 or later): BirdEcho asks while the Base is reachable and remembers it, so the Feed from Wildlife Network also works for a Base set up on another phone.

## [0.15.0] - 2026-11-19

### Added
- Collect detections from a Wildlife Network Base that has no Wi-Fi or SIM: on the Base page, the phone joins the Base's Wi-Fi (on iPhone, follow the steps to join it in Settings), keeps each batch safely on the phone before the Base lets it go, and uploads them to Wildlife Network as soon as it has internet again. Shows how many detections are waiting to upload and when the last pickup was. Works for Bases set up from this phone (it needs the Base's key).

## [0.14.0] - 2026-11-19

### Added
- Add a Base on home Wi-Fi: BirdEcho now looks for Bases on the network (Bonjour service `_wlnw-base._tcp` and the Base's .local name), checks each one and lists them, so there is no address to type. Typing the address still works. iPhone asks once for local network access.
- Add a Base on iPhone (and Android phones that cannot join the Base's Wi-Fi themselves): step by step instructions for joining its Wi-Fi in Settings, and BirdEcho goes on by itself once the Base answers.
- Base page: a "Test station, not on the public map" badge for test Bases, and more health: microphone (with a clear warning when it is not active), last detection, temperature, how long it has been running, network and signal, and detections waiting to upload. Read from the Base itself on the same Wi-Fi, and from Wildlife Network's health reports when this phone set the Base up (it holds the Base's key).

### Fixed
- Removing your last station no longer sends you back to the welcome screen when a Wildlife Network Base is saved under Settings, Bases. BirdEcho now asks first and says what will happen; it only starts over when no station and no Base is left.
- Setting up a Base with BirdNET-Go now adds its bird feed too, so its detections show in the Feed without adding it again by hand. The station is linked to the Base, and one that already uses that address is linked instead of added twice.
- Stations that belong to a Base no longer offer "Share this station with Wildlife Network": the Base already shares its detections, so registering it again would count them twice. A BirdNET-Go station added by hand is recognised as a Base too.

## [0.13.0] - 2026-11-17

### Added
- Wildlife Network species pages: "Email me when it arrives near me" sets up a Wildlife Network arrival alert (town pre-filled from your rough area, confirmation email first).
- Share with Wildlife Network: the app now shows whether your Pi is sending ("Sending. Last report 5 minutes ago", or what to check). New install commands carry the device id, which turns on the agent's health reports (wdx-agent 0.4.2).

### Security
- Updated build-time packages with known security problems (shell-quote, tar, node-forge and others in Expo's tooling). The app itself behaves the same.

## [0.12.2] - 2026-11-10

### Added

- **Video guide.** A 6 minute step by step video shows how to use BirdEcho. Open it from the welcome screen ("New here? Watch the 6 minute video guide") or from Settings ("How to use BirdEcho").
- **New splash screen** with the BirdEcho bird on green, instead of a placeholder image.

### Fixed

- **Disconnect all stations** (and removing your last station) now returns to the welcome screen instead of an empty feed.
- **Back buttons** on the sighting and species pages no longer show "(tabs)".
- **Pages stopped opening** after going back once on some iPhones; navigation libraries are now on the versions that match the app's platform.
- **Startup stability.** Native libraries are aligned with the app's Expo SDK, and a startup error now shows a message instead of closing the app.

---

## [0.12.1] — 2026-11-02

### Fixed

- **Exact counts on the Species tab (BirdNET-Pi).** Nachtzuster stations rounded counts from 1000 up ("13.6k"); the tab now shows the exact number, using one request to the station's stats page.

---

## [0.12.0] — 2026-10-28

### Added

- **"What do you have?"** The first screen (and Settings, "Add a device") asks what you have: a Wildlife Network Base, a BirdWeather station, BirdNET-Pi, BirdNET-Go, your own DIY device, or nothing yet, and takes you down the right setup.
- **Add a Wildlife Network Base.** BirdEcho joins the Base's own Wi-Fi (Android 10 and later; older phones join in Wi-Fi settings), reads it, lets you name and place it, registers it with Wildlife Network over the phone's internet and saves the settings on the Base. Optional home Wi-Fi and SIM APN. A Base already on your home Wi-Fi can be set up by its address. Settings lists your Bases with their health.
- **My own (DIY) device.** Register a device you built and get its key, events address and links to the WDX format and wdx-agent.
- **Species pages for Near you.** Tapping a species in Near you opens a page in the app (photo, what is changing, timing in your area) instead of the browser.
- **Use my approximate area** fills the station area from your network location.

### Fixed

- **Today on BirdNET-Go** counts by your phone's calendar day; it showed 0 after midnight when the station keeps UTC.
- **Station names.** BirdNET-Pi and BirdNET-Go stations get a name when you connect them instead of showing their address twice.
- **Empty Near you** says when Wildlife Network has no stations near you yet (with a link to add one), instead of reading as "no birds".
- **Build numbers.** Play and GitHub builds of a version now share one versionCode.

---

## [0.11.3] — 2026-10-23

### Changed

- **WildNetwork is now Wildlife Network, at [wlnw.org](https://wlnw.org).** The share screen, Near you and species pages use the new name and address. Older versions keep working: the old address still answers.

---

## [0.11.2] — 2026-10-07

### Fixed

- **Near you hides doubtful arrivals.** WildNetwork scores how solid each seasonal arrival is; arrivals it marks as weak (usually a repeated misdetection, such as a Eurasian Curlew near Boston) no longer appear in Near you or on species pages.

---

## [0.11.1] — 2026-10-07

### Fixed

- **Species counts on the original BirdNET-Pi (mcguirepr89).** The Species tab and Top species showed today's detections as if they were all-time totals, because that version's species page lists no counts. BirdEcho now reads the all-time totals from the station's stats page. Found by testing against a local mcguirepr89 station; Nachtzuster's BirdNET-Pi and BirdNET-Go were already correct.

---

## [0.11.0] — 2026-10-07

### Added

- **Share your station with WildNetwork.** BirdNET-Pi and BirdNET-Go stations can join [WildNetwork](https://wildnetwork.arunrajiah.com), the open map of where birds are moving. Settings > WildNetwork registers the station and gives you a one-line install command for the Pi; the agent on the Pi does the sending. Stations that already upload to BirdWeather are on the map already and are told so.
- **Near you on WildNetwork.** The Stats tab shows which birds arrived or are leaving in the 5 degree square around your station, and species moving north or south across your continent. Species pages show this season's arrival and peak weeks in your area. BirdNET-Pi and BirdNET-Go stations set an approximate area once; it stays on the phone.
- **Today card** at the top of the feed: detections today, species count and the latest bird.
- **Real bird photos in the demo station** (CC0 photos from iNaturalist, bundled so the demo still makes no network requests).

### Changed

- **Refreshed design.** BirdEcho's own forest green, cream and gold palette throughout, card-based lists, larger titles, softer confidence chips, a new welcome screen, and full dark mode on the species and sighting pages.
- Status bar icons now follow the app theme (dark icons in light mode).

---

## [0.10.5] — 2026-10-06

### Changed

- **Smaller, optimised Android builds.** Release builds now run R8 code shrinking and resource shrinking (Google Play flagged the app for having none). Tested on the emulator: feed, sighting pages, Species, Favorites, Stats, Map, Settings and the home-screen widget provider all work on a minified build.

---

## [0.10.4] — 2026-10-06

### Added

- **Species names in your language for BirdWeather stations.** BirdWeather's API returns localized common names when asked, so the app now requests them in the device language (Italian, German, French and the other languages BirdWeather supports). English devices are unchanged. BirdNET-Pi and BirdNET-Go stations keep using the language the station itself is configured for (requested in Discussions #29).

---

## [0.10.3] — 2026-09-29

### Fixed

- **Wear OS: the watch app was stuck on "No station yet"** unless the phone was connected to a BirdWeather or BirdNET-Go station. The phone's demo station and BirdNET-Pi stations showed "not supported" on the watch. Google Play rejected the Wear OS update for this.

### Added

- **Wear OS: BirdNET-Pi stations** (both forks) now work on the watch, with the latest detection and today's count.
- **Wear OS: Try demo** on the watch shows sample data with no phone, station or network. Choosing the demo station on the phone also works on the watch.

---

## [0.10.2] — 2026-09-29

### Fixed

- **No bird pictures on Android** for BirdNET-Pi stations, and for any picture hosted by Wikipedia (#28). Wikimedia refuses image requests that don't identify the app, and Android's default client doesn't. Every image and Wikipedia request now identifies itself as BirdEcho.
- **BirdNET-Pi: detections never had a picture.** Feed rows, the Species tab, species pages and sighting pages now show one on both forks. Nachtzuster's Flickr pictures are used when the station is set to Flickr; otherwise a small Wikipedia thumbnail is used instead of the full-size original (often several MB).
- **BirdNET-Pi (Nachtzuster): species counts were rounded** ("13,600 detections" for 13,643). Species pages and Stats' top species now show the exact number.
- **A picture that fails to load no longer leaves a grey box** at the top of the species page.

---

## [0.10.1] — 2026-09-28

### Fixed

A full check of all three station types against real BirdNET-Pi (both forks), BirdNET-Go and BirdWeather servers.

- **BirdNET-Pi: Feed, Species and Favorites were empty while Stats worked** (#28). The station's detection list closes table rows only once, after the last row, and the app read the whole list as one unreadable row. Affected every station with 4 or more detections in a day, on both the Nachtzuster and mcguirepr89 forks.
- **BirdNET-Pi (mcguirepr89): Feed was empty even after that fix.** This fork plays recordings through a `<video>` element the app did not recognise, so every row was skipped. Rows without a recognised player are now kept too.
- **BirdNET-Pi: species pages showed "Species not found" or a count of 0,** and species names with an apostrophe (Anna's Hummingbird) were garbled. The Species tab now lists every species the station has detected, with all-time counts on Nachtzuster, and pictures on Nachtzuster.
- **BirdNET-Pi: the 14-day chart showed only today.** On Nachtzuster it now shows every day.
- **BirdNET-Go: tapping play on a detection did nothing.** Recordings are now requested by detection id; the old path always returned "not found".
- **BirdNET-Go and BirdWeather: a species page listed recent detections of other species.** Both used a filter the server ignores. The correct filter is used now, and other species are dropped if a server ignores it anyway.
- **BirdWeather: the Species tab showed only species heard today** (empty in the morning), and only the top 100. It now lists all species, with all-time counts.
- **BirdWeather: the 14-day chart showed only today.** It now shows every day, and "Today" matches the chart.
- **If a station's page format ever changes again, the app now says it could not read the station** instead of showing "No recent sightings", so the problem is visible and reportable.

### Added

- Automated tests that replay recorded responses from each station type (`pnpm test`), run on every push.

---

## [0.10.0] — 2026-09-27

### Added

- **Wear OS glance** (Wear OS 3 and newer). A tile and a small watch app show your station's latest detection, when it happened, and today's count. The watch fetches on its own about every 15 minutes, so it keeps working with the phone app closed.
  - Setup is automatic: BirdEcho on your phone sends the active station to the watch whenever you add or switch stations.
  - Supports BirdWeather and BirdNET-Go stations. BirdNET-Pi is not supported on the watch yet.
  - Install `birdecho-wear.apk` from the GitHub release on the watch. Not part of F-Droid builds, because phone to watch sync needs Google Play Services.

### Fixed

- **BirdWeather: "today" count and all-time totals were wrong.** The app counted a page of detections using a filter the API ignores, so "today" could show up to 100 on a day with no detections, and the all-time totals were really the last day's. Both now come from the station stats endpoint, and today's count is no longer capped at 100.

---

## [0.9.2] — 2026-09-27

### Changed

- **F-Droid ready build.** The app no longer depends on any proprietary Google library, so it can be built by F-Droid from source (#16):
  - Removed Firebase Cloud Messaging from `expo-notifications` and the Play Install Referrer client from `expo-application` via pnpm patches (`patches/`). BirdEcho only ever used local notifications, so nothing user-facing changes.
  - `expo-application` is no longer a direct dependency; the version footer now reads from the Expo config.
  - The Map tab's native map (`react-native-maps`, which needs Google Play Services) is loaded lazily and only when the build has a Google Maps key. Builds without one, including F-Droid, now show a station list with "Open in Maps" links instead of the plain "Map not available" message.
  - F-Droid builds also exclude `react-native-maps` and the Sentry SDK at the native level (Sentry was already a no-op without a DSN).
- New `scripts/fdroid-prepare.mjs` applies the F-Droid autolinking config; the recipe lives in `docs/fdroid/` and a new `fdroid-check` GitHub workflow builds the F-Droid flavor from source on relevant changes.

---

## [0.9.1] — 2026-07-29

### Fixed

- **BirdNET-Pi (mcguirepr89 and Nachtzuster forks): Feed and Species tabs showed "No recent sightings" while Stats worked fine** (#28). The `todays_detections.php?display_limit=N` endpoint isn't "return up to N rows" — the server always runs `LIMIT (display_limit-40),40`, so `display_limit` has to climb in steps of exactly 40 to line up with a fixed 40-row page. The app was requesting `display_limit=500` in several places to mean "give me everything," which computes an offset of 460 and returns empty unless the station logged 461+ detections that same day. Stats was unaffected because it queries a separate summary endpoint. The adapter now paginates correctly in steps of 40, matching the station's own "Load 40 More" behaviour.

---

## [0.9.0] — 2026-06-18

### Changed

- **Rarity is now user-defined, not auto-detected** (#24). The previous "station-relative" heuristic flagged the *least-detected* species as rare, which wrongly labelled common-but-infrequent birds (Robin, Wood Pigeon, …) as "Rare". True regional/seasonal rarity needs an external checklist dataset that's out of scope, so rarity is now something **you** decide:
  - A **"⚑ Mark as rare"** toggle on each species' detail page.
  - The **Rare** badge (Species / Favorites lists and detail) shows only for species you've marked.
  - **Rare-species alerts** now fire for your marked species (the Settings copy and notification text were updated to match).
  - Removed the old auto-rarity logic entirely. Marked species persist locally; nothing leaves the device.

---

## [0.8.3] — 2026-06-18

### Fixed

- **BirdWeather was broken end-to-end — connect, feed, species, and stats** (#23). The app's BirdWeather data layer no longer matched the live `app.birdweather.com/api/v1` responses:
  - **Connect** read `data.station`, but the API returns the station object directly (`{id, name, coords:{lat,lon}}`, no `timezone`). `data.station` was `undefined`, and reading `.name` threw a `TypeError` that surfaced as a misleading "network error" — exactly the reported symptom. Now parses the real shape (and maps `coords` → lat/lon).
  - **Feed** expected a `{records, cursor}` wrapper; the API returns `{detections:[{species:{…}, soundscape:{…}}]}`. Detections are now mapped correctly, with `?cursor=<id>` pagination.
  - **Species** now reads the per-station count from `species.detections.total` (previously missing → no counts) and uses the real image URLs.
  - **Stats** read `data.stats` (the API returns `{detections, species}` directly). Fixed; "today" is counted via `?period=day`.
  - All of the above were verified against the live BirdWeather API.

- **BirdNET-Go: Species/Favorites images still showed dark boxes** (#21). `mapSpecies` used `thumbnail_url ?? <media endpoint>`, but the summary's `thumbnail_url` is an unloadable value and `??` doesn't fall back on a non-null empty/relative string. Now always uses the `/api/v2/media/image/{scientificName}` proxy — the same endpoint detection images already load from. Also reset the image-error flag when a recycled list row changes species, so FlashList recycling can't leave a stale broken image.

- **BirdNET-Go: Stats "Today" always 0 and 14-day chart empty** (#22). `/analytics/time/daily` requires a `start_date` query param and returns `{data:[{date,count}], total}`. The code sent `?days=1` (invalid → HTTP 400) and parsed the result as a bare array, so "Today" fell back to 0. Now sends `start_date`/`end_date` and reads `total` for today; the chart fetches the real date range and zero-fills missing days.

---

## [0.8.2] — 2026-06-18

### Added

- **App version shown in Settings** — a small footer at the bottom of the Settings tab now displays the installed version and build number (e.g. `BirdEcho v0.8.2 (23)`). Makes it easy to confirm which build you're running — useful after an in-app update, and a quick way to verify the version is reported correctly.

---

## [0.8.1] — 2026-06-18

### Added

- **`EXPO_PUBLIC_FDROID` build flag** — set to `1` at build time to produce an F-Droid / IzzyOnDroid-compliant build: the in-app GitHub APK updater is disabled and the `REQUEST_INSTALL_PACKAGES` permission is dropped. Those repositories provide their own update channel and their inclusion policies disallow self-updating without an explicit bypass opt-in, so the standard GitHub build keeps the updater while repo builds omit it. The flag is baked into the app config (`extra.fdroidBuild`) so the JS layer and the native permission stay in sync. No effect on the default GitHub APK.

---

## [0.8.0] — 2026-06-18

### Added

- **In-app updates from GitHub** — since BirdEcho is distributed as a sideloaded APK (no Play Store), the app now checks GitHub Releases on launch and, if a newer version is available, shows a banner on the Feed with a one-tap **Download & install** that fetches the APK and hands it to Android's package installer. Android still asks you to confirm the install (a sideloading requirement — there is no silent auto-update without device-owner/MDM). Adds the `expo-application` and `expo-intent-launcher` modules and the `REQUEST_INSTALL_PACKAGES` permission. Android-only; no external service — it talks straight to the GitHub Releases API.

### Fixed

- **Critical: app version and versionCode were frozen at 0.5.3 / 16 in every build since v0.5.4.** `app.config.ts` supersedes `app.json` in Expo, but version bumps were only being made in `app.json`, so every release from v0.5.4 through v0.7.0 actually embedded version `0.5.3` / versionCode `16`. Because Android blocks installing an APK whose versionCode isn't higher than the installed one, this could prevent updates from installing at all, and left every build mis-reporting its version. `app.config.ts` now derives its config from `app.json` (single source of truth), so version/versionCode bumps can no longer drift. This release embeds the correct `0.8.0` / `21`.

---

## [0.7.0] — 2026-06-18

### Added

- **Rare-species detection alerts** — the "Rare species alerts" toggle in Settings now does something. When enabled, BirdEcho fires a local notification the first time each rare species is detected per day, as the feed polls. "Rare" reuses the v0.6.0 station-relative definition (a species detected far less often than your station's most common bird). The toggle now persists across launches, and the dedup is namespaced separately from favourites alerts so a species that is both starred and rare fires both. Entirely on-device — no server, no push, no data leaves the phone. (roadmap: v0.6)

### Changed

- Settings "Rare species alerts" copy updated from "Coming soon" to describe the now-live behaviour.

---

## [0.6.0] — 2026-06-18

### Added

- **Species rarity badge** — species that are infrequently detected at your station now show a "Rare" badge in the Species and Favorites tabs and on the species detail screen. Rarity is computed relative to the station's own detection distribution: a species detected less than 5% as often as the station's most-common bird is flagged (only on stations with at least 5 distinct species, so new stations aren't over-labelled). No external data or network calls — it works entirely off the detection counts already fetched. The species detail screen also shows "Rarely detected at this station" for context. (roadmap: v0.6)

---

## [0.5.5] — 2026-06-18

### Fixed

- **BirdNET-Go: species and detection images show dark placeholders** — `SpeciesRow` and `RecordCard` had no `onError` handler on the `Image` component. When the BirdNET-Go instance's `/api/v2/media/image/` endpoint returned a 404 (no species images downloaded), React Native silently displayed the component background instead of the bundled placeholder. Both components now fall back to the local placeholder asset on any image load failure. (#21)

- **BirdNET-Go: Stats tab shows error screen** — `fetchStats()` used `Promise.all` to call two analytics endpoints in parallel; if either call failed, the entire stats screen showed an error. Changed to `Promise.allSettled` — if one endpoint fails, the stats screen still shows whatever data the other returned. Only if both fail is the error state surfaced. (#22)

- **BirdWeather: "network error" on connect with no explanation** — `apiFetch` did not catch network-level errors from `fetch()`, causing a raw TypeError to surface. Wrapped in try/catch with a clean message. Added a note in the connect screen that BirdWeather requires an internet connection, unlike BirdNET-Go and BirdNET-Pi which work over your local network. (#23)

---

## [0.5.4] — 2026-06-11

### Fixed

- **Nachtzuster fork: no detections shown** — when `display_limit` is a numeric parameter (which the app always sends), Nachtzuster's `todays_detections.php` packs all row content (time, common name, scientific name, confidence, audio player) into a **single `<td>`** instead of the four-cell layout used by mcguirepr89. The parser's `cells.length < 4` guard skipped every Nachtzuster row, resulting in an empty feed. The parser now detects single-cell rows and extracts each field with targeted regexes (`<b><a class="a2">` for common name, `<i>` for scientific name, `HH:MM:SS` pattern for time, `N%` for confidence). (#20)

- **Nachtzuster fork: Species tab empty** — `fetchTopSpecies` called `/play.php?getlabels=true`, which returns raw BirdNET model labels in the format `"Turdus migratorius"` (scientific name with spaces, no underscore, no common name). The code expected `"Sci_Name_Common Name"` format and skipped every label when `indexOf('_') === -1`, returning an empty species list. For Nachtzuster, the species list is now derived directly from today's parsed detections (which carry both common and scientific names), eliminating the broken API call. (#20)

---

## [0.5.3] — 2026-05-29

### Fixed

- **BirdNET-Pi feed shows only one detection with "..." species name** — the detection HTML parser only recognised the `data-audio-src` attribute used by the custom audio player in newer BirdNET-Pi builds. Installations that serve audio via a plain `<audio src="...">` element (older versions / some forks) had all detection rows skipped; only one spurious non-detection element that happened to carry `data-audio-src` was parsed, producing "..." as the species name and 9 % confidence. The parser now also matches `<audio … src="…">` so all rows are found regardless of audio player implementation. Added row validation (time must be `HH:MM:SS`, species name must be non-empty and non-placeholder) to filter out any remaining template rows. (#20 follow-up)

- **Top species counts all showing "—" after v0.5.2** — cascading consequence of the parser bug above: `fetchTopSpecies` built today's count map from the same parser, found only one spurious detection, and gave every real species a count of 0, which rendered as "—". Fixed automatically by the parser fix. (#20 follow-up)

- **Dark mode: headers and tab bar stay white** — React Navigation's `Stack` and `Tab` navigators do not inherit NativeWind's dark-mode colour scheme. Added explicit `headerStyle`, `headerTintColor`, and `tabBarStyle` driven by `useColorScheme()` in both `app/_layout.tsx` and `app/(tabs)/_layout.tsx`. Navigation chrome now matches the rest of the app in dark mode. (#20 follow-up)

- **Dark mode: screen backgrounds and text stay light** — `Feed`, `Species`, `Favorites`, and `Stats` screens used `bg-white` with no `dark:` variants, so their backgrounds and text remained white/dark-on-light even when the system was in dark mode. Added `dark:bg-gray-900` and matching `dark:text-*` / `dark:border-*` variants throughout all four screens and the `RecordCard` and `SpeciesRow` shared components. (#20 follow-up)

- **Species count shows 0 in Species tab** — `SpeciesRow` always rendered `species.count.toLocaleString()` even when count was 0, showing "0" for every BirdNET-Pi species. Now shows "—" when count is 0, consistent with the Stats tab. (#20 follow-up)

---

## [0.5.2] — 2026-05-29

### Fixed

- **Tab bar icons missing** — no `tabBarIcon` was defined in `_layout.tsx`, causing React Navigation to render broken-image placeholders on Android instead of icons. Added Ionicons for all six tabs (Feed: home, Species: leaf, Favorites: heart, Stats: bar-chart, Map: map, Settings: settings). Active tab shows filled variant; inactive shows outline. (#20 screenshot)

- **BirdNET-Pi stats — Unique species always 0** — `parseStatsHtml` used a regex that only matched bare `<td>N</td>` cells, silently dropping cells with inner elements (e.g. `<td><b>48531</b></td>`) and cells from forks that omit the species columns. Fixed by stripping inner HTML tags before parsing. Added a fallback: if `uniqueSpecies` is still 0 after parsing but `totalRecords > 0`, the species count is derived from `/play.php?byspecies=1`. (#20 screenshot)

- **BirdNET-Pi stats — Top species counts always 0** — `fetchTopSpecies` hardcoded `count: 0` for all BirdNET-Pi results. Now fetches today's full detection list (up to 500 records), tallies detections per species, and sorts the species list by that count so "Top species" reflects meaningful data. The Stats screen also renders `—` instead of `0` for any species with no today's detections, making it clear the value is unavailable rather than actually zero. (#20 screenshot)

---

## [0.5.1] — 2026-05-29

### Fixed

- **BirdNET-Pi blank screen** — the HTML parser extracted the audio file path date by position
  (`pathParts[1]`), which produced a species-name string instead of a date on installs where the
  folder layout differs from the expected `/By_Date/YYYY-MM-DD/Species/` order.  The resulting
  timestamp (`'American_RobinT14:23:05'`) could not be parsed, causing `Intl.DateTimeFormat` to
  throw `RangeError: Invalid time value` inside `RecordCard`, which silently blanked the entire
  tab navigator in production builds.  The parser now scans every path segment for the first
  `YYYY-MM-DD`-shaped token, falling back to today's date if none is found.  (#20)

- **`formatTime` / `formatDateTime` throw on unparseable timestamps** — both helpers now guard
  against `Invalid Date` with `isNaN(date.getTime())` and return `'—'` instead of letting
  `Intl.DateTimeFormat.format` throw.  This makes the app resilient to any malformed timestamp
  that may reach `RecordCard`, regardless of source.  (#20)

- **Stale cache survives disconnect** — `disconnect()` and the last-station-removed path in
  `removeStation()` now wipe the React Query AsyncStorage cache (`birdecho-query-cache`)
  atomically alongside credentials.  Previously, corrupt detections in the cache would
  re-crash the feed on every reopen even after "clearing storage" in the app, because only
  the SecureStore credentials were erased.  (#20)

---

## [0.5.0] — 2026-05-07

### Added

- **Station map tab**: a new **Map** tab shows every BirdWeather station on an interactive map.
  - Active station marker is green; inactive station markers are gray. Tapping any marker reveals a callout with a **Switch** button (switches to that station instantly) and an **Open in Maps** button (hands off to Apple Maps / Google Maps).
  - When multiple stations are visible a colour-coded legend is shown at the bottom of the map.
  - BirdNET-Go and BirdNET-Pi stations (which have no GPS coordinates) are shown an explanatory message instead of the map; the fallback state also handles "no stations connected" and "station has no coordinates".
  - GPS coordinates (`latitude`, `longitude`) are now stored in `SavedStation` at connect time for BirdWeather stations and forwarded through the store's `connectBirdWeather` action.
  - Android map tiles require a Google Maps API key (`EXPO_PUBLIC_GOOGLE_MAPS_API_KEY`). Without it, tiles are blank but all markers and interactions still work. iOS uses Apple Maps and requires no key.
  - Powered by `react-native-maps` 1.27.2.

- **CSV export** on the Stats tab: tap **Export detections as CSV** to save and share the current feed's detections as a `.csv` file.
  - Columns: `id`, `common_name`, `scientific_name`, `timestamp`, `confidence_pct`.
  - Uses the already-cached feed data (no extra network call) — go to the Feed tab first, then export from Stats.
  - File is named `{station-slug}-detections-{YYYY-MM-DD}.csv` and shared via the system share sheet.
  - Powered by `expo-file-system` (legacy API) + `expo-sharing`.

---

## [0.4.0] — 2026-05-04

### Added

- **Multi-station support**: monitor up to any number of stations simultaneously and switch between them in seconds.
  - Add as many stations as you like — any mix of BirdWeather, BirdNET-Go, and BirdNET-Pi.
  - The active station is shown by name in the Feed tab header.  When you have multiple stations a count badge appears on the Feed tab.
  - Switch stations by tapping the station row in Settings → Stations.
  - Remove individual stations with the per-row **Remove** button (confirms before deleting).
  - **Disconnect all** is still available at the bottom of the Settings screen as a full reset.
  - Connect screen title changes to "Add a station" once the first station is already saved.
  - After adding a second+ station, the connect flow returns to Settings rather than navigating to the feed, so you can continue managing your list.

### Changed

- `stationStore` rewritten with a `stations: SavedStation[]` list and an `activeStationId` pointer.  All backwards-compatible flat fields (`stationName`, `stationId`, `hostUrl`, `connectionType`, `isConnected`) are derived from the active station on every state update, so every existing screen continues to work without changes.
- Station list is stored in `AsyncStorage` under `birdecho-stations`; the active station pointer lives in SecureStore.  BirdWeather API tokens are archived per-station so they are restored correctly when switching.
- **Automatic migration**: users upgrading from v0.1–v0.3 have their existing single-station data silently migrated to the new multi-station format on first launch.  No data is lost.

---

## [0.3.3] — 2026-05-04

### Added

- **Android home-screen widget**: add the *BirdEcho – Latest Detection* widget to your Android home screen to see your station's most recent detection, the time it was recorded, and today's total detection count — all without opening the app.
  - Widget is updated automatically every time the feed refreshes (every 60 seconds while the app is in the foreground).
  - Android also triggers a background refresh every 30 minutes when the app is killed, reading the last-known data from AsyncStorage so the widget never goes blank.
  - Widget UI uses the app brand colours (forest green `#1A3226`, warm gold `#C8A94C`, cream `#F5F0E8`) with rounded corners for a consistent look on any launcher.
  - Powered by `react-native-android-widget` v0.20.3 with the official Expo config plugin; added `app.config.ts` to carry the plugin configuration.
  - Widget registration moved to a custom `index.js` entry point (`registerWidgetTaskHandler`) while continuing to boot via `expo-router/entry`.

---

## [0.3.2] — 2026-05-04

### Fixed

- **Favorites screen blank for BirdNET-Go/Pi users**: `app/(tabs)/favorites.tsx` imported `fetchSpecies` directly (BirdWeather-only) instead of going through `useApiAdapter()`. Starred species never loaded on non-BirdWeather connections. Fixed with adapter pattern.
- **Sighting detail screen failing for BirdNET-Go/Pi users**: `app/record/[id].tsx` imported `fetchRecord` directly (BirdWeather-only). The detail screen always errored for BirdNET-Go and BirdNET-Pi users. Fixed with adapter pattern.

These are the last two screens that bypassed the adapter layer. All app screens now route exclusively through `useApiAdapter()`.

---

## [0.3.1] — 2026-05-04

### Added

- **BirdNET-Pi direct connection**: connect to a local BirdNET-Pi instance over your home network — no BirdWeather account needed. Enter `http://birdnetpi.local` (or your Pi's IP address) on the connect screen. BirdNET-Pi serves HTML rather than a JSON API, so the adapter parses detection tables, stats, and species lists directly from the PHP endpoints. Supports both the original mcguirepr89/BirdNET-Pi and the Nachtzuster fork (which adds species image lookup via `/api/v1/image/{Sci_Name}` and a clean JSON species-label endpoint).
- Connect screen now has a three-way toggle: **BirdWeather** / **BirdNET-Go** / **BirdNET-Pi**.
- Settings screen shows `BirdNET-Pi · {url}` for BirdNET-Pi connections.

---

## [0.3.0] — 2026-05-04

### Added

- **Offline cache**: the last 24 hours of query data (detections, species, stats) are now persisted to `AsyncStorage` via `@tanstack/react-query-persist-client`. The feed, species list, and stats remain readable when the app opens without a network connection, and stale data is shown instantly while a background refresh runs. Data is refreshed in the foreground after 5 minutes of staleness; the on-disk cache expires after 24 hours. Writes are throttled to 2 s to avoid AsyncStorage churn.

---

## [0.2.5] — 2026-05-02

### Fixed

- **Species detail screen blank for BirdNET-Go users**: `app/species/[id].tsx` used `stationId` directly from the store to gate its React Query calls — `stationId` is `null` for BirdNET-Go connections, so the queries were never enabled and the species card and recent sightings list stayed permanently empty. Replaced direct `stationId`/`fetchSpecies`/`fetchRecordsForSpecies` calls with `useApiAdapter()`, matching the pattern used by all other tab screens. Both queries now use `adapter.fetchSpecies()` and `adapter.fetchRecordsForSpecies()`, which route correctly for both BirdWeather and BirdNET-Go connections.

---

## [0.2.4] — 2026-05-02

### Fixed

- **BirdNET-Go connection appeared to succeed but landed on "Connect your station" screen** (issue #14): `app/index.tsx` used `stationId` to decide whether a station was connected. `stationId` is only set for BirdWeather connections — BirdNET-Go connections set `hostUrl` and `isConnected` instead. Replaced `stationId` check with `isConnected` so the screen correctly reflects BirdNET-Go connections.
- Home screen now shows a loading spinner while the store is hydrating on startup, preventing a flash of the "Connect your station" button before persisted connection state is loaded.
- When the store finishes hydrating and `isConnected` is true, the app automatically navigates to the feed (`/(tabs)`) so users land directly on their detections instead of having to tap "View recent sightings" every time they open the app.

---

## [0.2.3] — 2026-05-02

### Fixed

- **BirdNET-Go `http://` connections still blocked on Android in v0.2.2** (issue #14): v0.2.2 set `usesCleartextTraffic` in the wrong location in `app.json` — Expo's prebuild silently ignores that field at `android.usesCleartextTraffic` and does not write it to `AndroidManifest.xml`. The correct approach is the `expo-build-properties` plugin, which is a proper config plugin that writes `android:usesCleartextTraffic="true"` into the generated manifest. Verified locally that the attribute is present in the manifest after prebuild.

---

## [0.2.2] — 2026-05-02

### Fixed

- **BirdNET-Go `http://` connections blocked on Android** (issue #14 follow-up): Android 9+ (API 28) blocks plaintext HTTP traffic in production apps by default. BirdNET-Go stations are almost always served over plain HTTP on a local network, so the `fetch()` call was rejected at the OS level before even reaching the station. Fixed by setting `android:usesCleartextTraffic="true"` in the Android manifest via `app.json`. iOS is fixed by adding `NSAllowsLocalNetworking: true` to the App Transport Security config (allows HTTP for RFC 1918 private addresses only, without opening HTTPS-bypass for the internet).

---

## [0.2.1] — 2026-05-02

### Fixed

- **BirdNET-Go connection always failed** (issue #14): the connect screen reported "Unexpected response from BirdNET-Go station" even when the station was fully reachable on the local network. Root cause: the liveness probe (`/api/v2/ping`) was using a JSON-only fetch helper, but BirdNET-Go's ping endpoint returns plain text — causing the Content-Type check to reject an otherwise healthy response. The ping now uses a raw HTTP fetch (just needs HTTP 200). Error messages on connection failure are also more specific.
- GitHub Actions workflows updated to Node.js 24 and latest action versions ahead of GitHub's June 2026 enforcement deadline.

---

## [0.2.0] — 2026-05-01

### Added

**BirdNET-Go direct connection**
- Connect to a local BirdNET-Go instance over your home network — no BirdWeather account needed
- New connect screen with BirdWeather / BirdNET-Go mode toggle
- BirdNET-Go adapter covers: live detection feed, audio playback, species browser, stats, 14-day chart
- Host URL validated against `/api/v2/ping` before saving; station name auto-fetched from `/api/v2/settings/dashboard`
- Audio served from `/api/v2/media/audio/{clipName}`; species images from `/api/v2/media/image/{scientificName}`
- Offset→cursor pagination bridges BirdNET-Go's offset/limit API with BirdWeather's cursor model

**Connection error UX**
- Structured `ErrorState` component replaces blank screens on network and API errors
- Auth errors (401/403) show a "Reconnect station" prompt that navigates directly to the connect screen
- Network errors and API errors show a retry button with a subject-specific message (feed / species / stats)

**Station timezone localisation**
- Detection timestamps displayed in the station's IANA timezone (e.g. `America/New_York`), not UTC
- `formatTime()` and `formatDateTime()` helpers using `Intl.DateTimeFormat` with timezone fallback

### Changed

**Settings screen**
- Station info section now shows connection type and host URL / BirdWeather ID for BirdNET-Go connections
- Notification toggle label updated to "Coming soon — grant permission now to opt in early"; removes misleading push-token collection

### Fixed

- Favorites list migrated from `expo-secure-store` (2 KB per-key limit) to `@react-native-async-storage/async-storage` — large favourites lists no longer silently truncate
- `package-lock.json` removed from repository (project uses pnpm; npm lockfile was conflicting)

### Security

- BirdWeather API token moved from `?token=` URL query parameter to `X-Auth-Token` request header — prevents token appearing in server logs, referrer headers, and browser history
- Response body capped at 200 characters in error messages to prevent sensitive data leaking through error surfaces
- `Content-Type: application/json` validated before calling `.json()` on API responses
- GitHub Actions workflow actions pinned to exact commit SHAs (supply-chain hardening)
- Keystore file automatically deleted from CI runner disk immediately after signing
- Global `permissions: {}` deny-by-default added to all workflow files; jobs declare only what they need
- Sentry `beforeSend` hook strips `X-Auth-Token` header and `token` query parameter from captured events
- `SECURITY.md` extended with explicit response-timeline table (48 h ack → 7 d confirm → 14 d patch → 90 d disclosure)

---

## [0.1.0] — 2026-04-20

### Added

**Core infrastructure**
- Expo SDK 54 (managed workflow, new architecture enabled) with Expo Router v6, TypeScript strict mode, NativeWind v4
- TanStack Query v5 for all remote data — infinite queries, parallel queries, 60-second background polling
- Zustand v5 stores for station, favorites, and theme state; all persisted via `expo-secure-store` (device Keychain / Keystore)
- Brand colour palette: warm gold `#C8A94C`, forest green `#1A3226`, cream `#F5F0E8`, stone `#78716C`, sunset orange `#E26A2C`
- Optional Sentry error tracking (`@sentry/react-native`) gated on `EXPO_PUBLIC_SENTRY_DSN` env var

**Station connection**
- Connect screen: API token + Station ID inputs, validated live against the BirdWeather API
- Station name fetched on connect and displayed throughout the app
- Token stored in the device secure enclave; never logged or transmitted elsewhere

**Feed tab**
- Infinite-scroll detection feed backed by `useInfiniteQuery` with cursor pagination
- Pull-to-refresh and auto-refresh every 60 seconds via `refetchInterval`
- `@shopify/flash-list` for performant list rendering
- Confidence colour pill (green ≥ 80%, amber ≥ 50%, red < 50%)

**Sighting detail**
- Full-width species image, scientific name, confidence pill, timestamp, station name
- Audio playback with play/pause toggle via `expo-av`; sound unloaded on screen unmount
- Share sighting as a PNG card via `react-native-view-shot` + `expo-sharing`

**Species tab**
- Browse all species ever detected by the station (up to 200)
- Species detail screen: image, detection count, star/unstar, recent sightings list

**Stats tab**
- Headline totals: detections today, detections this week, unique species all-time
- 14-day detection bar chart via `victory-native`
- Top 10 species by detection count

**Favorites tab**
- Star any species from the species detail screen
- Favorites screen shows parallel-fetched species cards via `useQueries`
- Local notification on first daily detection of any favourited species (24-hour debounce)

**Settings tab**
- Light / Dark / System theme toggle, applied via NativeWind `setColorScheme`, persisted to SecureStore
- Notification opt-in: requests permission and registers Expo push token
- Disconnect and re-connect to a different station

**Repo & CI**
- GitHub Actions CI pipeline: `pnpm install --frozen-lockfile`, ESLint, TypeScript typecheck on every push/PR to `main`
- EAS build profiles: `development` (internal/simulator), `preview` (internal APK + simulator), `production` (store)
- MIT license, CONTRIBUTING guide, SECURITY policy, GitHub issue templates (bug, feature, support), PR template
- `.github/FUNDING.yml` for GitHub Sponsors (`arunrajiah`)
