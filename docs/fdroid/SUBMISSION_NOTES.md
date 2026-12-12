# F-Droid submission notes

`dev.arunrajiah.birdecho.yml` in this directory is the fdroiddata recipe, kept identical to the
one in the merge request (https://gitlab.com/fdroid/fdroiddata/-/merge_requests/50346). The MR was
reopened on 2026-12-10 with the recipe at 0.20.0 (versionCode 63), after the changes the reviewer
(linsui) asked for: Node and npm from Debian instead of a downloaded Node tarball, and R8
minification plus resource shrinking for release builds. It is awaiting re-review. The current
recipe passed F-Droid's full CI pipeline on the fork on 2026-12-12 (build on the buildserver, APK
check, scanner, lint, rewritemeta, checkupdates).

## Build toolchain

| Need | How the recipe gets it |
|---|---|
| Node + pnpm 10 | `apt-get install -y g++ make python3 npm` from trixie in `sudo:` (pulls nodejs 20.19.2 and npm 9.2), then `npm install -g pnpm@10`. React Native 0.81 declares Node >= 20.19.4 but pnpm does not enforce it and the build works with 20.19.2. Forky is not usable: its nodejs needs libc6 2.43, and forky packages upgraded python3/python3-lxml under fdroidserver, breaking its APK check |
| Java 17 toolchain (React Native 0.81 Gradle plugins) | `apt-get install -t bookworm openjdk-17-jdk-headless` in `sudo:` |
| R8 minify + shrink resources | `enableMinifyInReleaseBuilds` and `enableShrinkResourcesInReleaseBuilds` in `app.json` (`expo-build-properties`), applied at prebuild, so the recipe needs no extra step |

## What the F-Droid build changes

| Concern | Resolution |
|---|---|
| `react-native-maps` pulls Google Play Services | Excluded from autolinking by `scripts/fdroid-prepare.mjs`; the Map tab shows a station list instead. The native map is only loaded when `Constants.expoConfig.extra.hasGoogleMapsKey` is true, which never holds for F-Droid builds (the Play Store profile also sets `EXPO_PUBLIC_FDROID=1`, so `fdroidBuild` alone is not a usable gate). Native map code lives in `src/components/StationMap.tsx` and is `require()`d lazily. |
| `expo-location` is built on `play-services-location` (FusedLocationProviderClient, no option to drop it) | Excluded from autolinking by `scripts/fdroid-prepare.mjs` and its `android/` folder `rm:`d. `app.config.ts` skips the expo-location plugin when it is excluded, so the F-Droid APK asks for no location permission. `src/lib/phoneLocation.ts` loads the module only when its native side is linked; without it, a Base's location starts from the approximate area (Wildlife Network, IP based) or is typed in. |
| `@sentry/react-native` ships prebuilt stub jars | Excluded from autolinking. The JS import is harmless without the native module and `Sentry.init` never runs without a DSN. |
| `expo-notifications` depends on Firebase Cloud Messaging | Removed by `patches/expo-notifications@0.32.16.patch` (applies to every build; BirdEcho only uses local notifications). |
| `expo-application` depends on the Play Install Referrer client | Removed by `patches/expo-application@7.0.8.patch`. It is now only a transitive dep of expo-notifications. |
| Expo SDK 54 ships prebuilt AARs (`expo-*/local-maven-repo`) | `fdroid-prepare.mjs` sets `expo.autolinking.android.buildFromSource: ['.*']`; the recipe `rm:`s the AARs. |
| In-app updater + `REQUEST_INSTALL_PACKAGES` | `EXPO_PUBLIC_FDROID=1` at prebuild time drops both (see `app.config.ts`). |
| Hermes compiler binary (`sdks/hermesc/linux64-bin`) | `scanignore`. It is a host build tool from the react-native npm package and does not ship in the APK. If reviewers object, the fallback is building hermesc from source. |

pnpm stores packages under `node_modules/.pnpm/<name>@<ver>_<hash>/` and symlinks them into
`node_modules/`; the scanner walks the real paths, so `rm:`/`scanignore:` use `.pnpm/...@*` globs.
fdroidserver fails if a glob matches nothing, so every entry must exist on a fresh Linux install.

Reproducible builds are not attempted (Expo + Hermes output is not deterministic), so F-Droid
signs with its own key. Users who installed the GitHub APK must reinstall to switch.

## Opening the merge request

1. Fork https://gitlab.com/fdroid/fdroiddata and clone it (`--depth 1` is fine).
2. Copy `docs/fdroid/dev.arunrajiah.birdecho.yml` to `metadata/dev.arunrajiah.birdecho.yml`.
3. Commit as `New app: BirdEcho` on a branch, push, open the MR against `master` (already done: !50346).
4. F-Droid CI runs lint and a full build; a reviewer then goes through the recipe. Expect
   questions about the hermesc `scanignore` and the two pnpm patches (point them here).

## Per-release maintenance

`AutoUpdateMode: Version` + `UpdateCheckMode: Tags` means the F-Droid bot adds a build block
for each new `v*` tag by copying the last one. The recipe only needs a manual touch when:

- a newer Expo SDK really needs a Node newer than trixie's `nodejs` (the F-Droid build check workflow runs the recipe's `sudo:` block on F-Droid's buildserver image and bundles the JS with that Node, so it shows up there first),
- a dependency upgrade changes the pnpm patch targets (`pnpm patch <pkg>@<ver>` again),
- a new dependency brings binaries or proprietary libs. Re-run the scanner check below.

### Re-running the scanner locally

```
python3 -m venv /tmp/fd && /tmp/fd/bin/pip install fdroidserver
mkdir -p /tmp/fdroiddata/metadata && cp docs/fdroid/dev.arunrajiah.birdecho.yml /tmp/fdroiddata/metadata/
rm -rf node_modules && pnpm install --frozen-lockfile && node scripts/fdroid-prepare.mjs
EXPO_PUBLIC_FDROID=1 CI=1 npx expo prebuild --platform android --clean --no-install
```

Then, from `/tmp/fdroiddata`, apply the recipe's `rm:` globs and call
`fdroidserver.scanner.scan_source(<repo>, build)` (see git history of this file for the
harness). Finish with `git checkout package.json`.

## IzzyOnDroid (optional, faster)

IzzyOnDroid takes the signed APK straight from GitHub Releases: open an issue at
https://gitlab.com/IzzyOnDroid/repo/-/issues titled `Request: BirdEcho` with the releases URL,
package name `dev.arunrajiah.birdecho` and license MIT. Independent of the fdroiddata MR.
