# The Stronger Me

A personal, equipment-free fitness PWA built from [Build.md](Build.md) with React, Vite, JavaScript, and localStorage.

## Run locally

Requires Node.js 22.12+ (tested with Node 24).

```sh
npm install
npm run dev
```

For an installable offline build:

```sh
npm run build
npm run preview
```

The development server intentionally does not install a service worker. `npm run build` creates `dist/`, including a versioned service worker that precaches the application, icons, JavaScript, CSS, and bundled fonts. Serve over HTTPS in production; localhost also supports service workers.

## Included

- An honest first-use dashboard with no fabricated statistics or completed sessions.
- Six guided baseline checks: endurance, upper body, lower body, core, mobility, and pelvic control. Comfortable results and difficulty are recorded; a zero result means the movement was skipped.
- Deterministic workouts for Tuesday, Wednesday, Saturday, and Sunday. Baseline ability and effort, prior recorded repetitions, exercise-specific difficulty, session feedback, training history, and daily recovery shape the next session. Consecutive training days have reduced volume. Warm-up and cool-down are included. Skipped strength and mobility checks are excluded; a skipped endurance check requires reassessment before training.
- Existing filmed exercise demonstrations, inspected with Video Understanding, replace the generated SVG figures. Original positions, full frames, and timing are preserved when converting silent GIFs to MP4. Play/pause controls, source credits, written form cues, and reduced-motion support are included. Clips and source posters are precached for offline use, including byte-range responses for video playback. A breathing pace indicator is labeled as a relaxation cue rather than anatomy. Timers pause when the document becomes hidden and use wall-clock deadlines to avoid interval drift.
- Workout timers, actual repetition entry, movement feedback, completion summaries, and notes. Completing an exercise early records only elapsed timer time; blank repetition entries record zero. One completed workout per local calendar day.
- Pelvic floor practice is integrated into eligible regular workouts before cool-down, with no separate navigation section or practice launcher. Settling, gentle holds, and full releases at least twice as long as holds are guided in the normal workout player. Phases start manually to allow extra rest, and a block can be skipped. Only complete holds and releases are counted as a completed practice. History and hold progression appear in My progress. A complete recovery day follows each practice; a zero pelvic assessment blocks contractions. Difficulty feedback shapes progression, with holds capped at five seconds and cycles at five. Records from the previous separate-practice flow remain compatible.
- Daily and full-training-week streaks, month calendar, session history, movement-specific progression, and weekly activity charts.
- Hydration, sleep, and manual daily step entry. Device records persist across reloads. Validated JSON backup import/export is included; import replacement is confirmed in the UI.
- Opt-in in-app reminders and recurring calendar downloads, install guidance, app manifest, iPhone icons, and offline behavior.
- Responsive layouts, keyboard-accessible dialogs, focus trapping, Escape dismissal, and mobile navigation.

## Firebase and device integration

The provided Firebase configuration is initialized in `src/firebase.js`. Optional Firebase Analytics is disabled until enabled in Settings. No fitness metrics are logged as Analytics events. All fitness data currently stays in this browser; cloud authentication, Firestore sync, and Firebase Cloud Messaging are not configured.

Health Connect and Apple Health are native integrations and are **not directly available to this PWA**. The app clearly offers manual step entry. A future native wrapper can supply a permissioned health bridge.

In-app reminders run only while the app is open. Download and import the recurring `.ics` reminder in Settings for alerts from your calendar when the app is closed. The service worker can display standards-based push payloads, but background delivery requires a server, subscriptions, and push credentials. The Firebase web configuration alone does not provide that delivery service. On iPhone, notification permission also requires a Home Screen installation on a supported iOS version.

Browser storage can be cleared by the OS or browser. Export backups regularly and before changing devices. A storage warning prevents a damaged existing record from being silently overwritten.

## Verify

```sh
npm test
npm run build
npm run test:e2e
```

The browser tests use installed Google Chrome (`channel: 'chrome'`). Alternatively, install Playwright Chromium and remove `channel` from `playwright.config.js`. Tests cover assessment-to-workout completion, saved habits and history, pelvic hold/release timing, recovery limits, mobile overflow, dialog dismissal, offline reload, reminders, and backup handling. Dashboard screenshots are written to `artifacts/`.

PNG app icons are already included. To regenerate them from the original SVG, run `node scripts/make-icons.mjs` with Chrome installed.

Exercise media source records are in `src/exercise-media.json` and `public/media/exercises/sources.json`; the original creators are credited beside each clip and in Settings. [Reference review notes](docs/movement-references.md) document what was inspected. `python scripts/fetch-exercise-media.py` refreshes the source copies and MP4/poster conversions using Pillow and imageio-ffmpeg. It does not generate body animation or synthesize poses.

## Hosting

Firebase Hosting configuration targets the supplied `the-stronger-me` project. Nothing has been deployed automatically. After building and signing in with an account authorized for the project:

```sh
npx firebase-tools login
npx firebase-tools deploy --only hosting --project the-stronger-me
```

## Guidance references

- [Firebase web setup](https://firebase.google.com/docs/web/setup)
- [WebKit: Web Push for Home Screen web apps](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)
- [Cambridge University Hospitals: pelvic floor exercise guidance](https://www.cuh.nhs.uk/patient-information/pelvic-floor-exercises-in-men-frequently-asked-questions/)

The workout engine is a conservative, rule-based fitness tool. It does not assess clinical fitness or diagnose conditions. Stop for pain, dizziness, chest discomfort, unusual breathlessness, or pelvic symptoms and seek appropriate care.
