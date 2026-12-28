# MoreBounceLabs

## Current discography — December 27, 2026 (Pacific time)

**71 Suno albums · 1,236 album-track placements (1,227 distinct Suno song IDs)** plus the preserved **18 SoundCloud archive albums · 200 album-track placements**. The two catalogs together document 89 releases and 1,436 track placements; placements are not necessarily unique recordings.

The holiday refresh verifies 25 additional public albums (508 track placements) against the artist's authorized Suno album listings, including **The Council of Bounce**, **STUDIO 34 & ½ - The Funky Accidents**, **STUDIO69: The Extended Mixes**, **Monday Reese: THE NOIR BLANKET**, **Limit Annihilation**, **A Cup of Reese**, and the 96-cut **ΦHOME369 — The Infinite Soundscape**.

The original 46 albums, their order, song IDs, links, artwork and metadata are unchanged. New albums are appended in public-release order (newest first within this batch), with official cover URLs and exact track IDs, including alternate takes. The new tracks use the official Suno embed; no direct audio stream URLs are added. Public playback remains subject to provider and browser behavior. The existing SoundCloud archive, radio, Decks, Writers and agent mix contracts remain untouched.


A local-first music experience by **Mikey More Bounce**, with an album vault, listening lounge, visual lab, radio stations, two DJ decks, browser-local favorites and playlists, and a persistent player.

## PhiSkrit composition review (Desk)

More Bounce Labs now includes a **read-only PhiSkrit Review** workspace inside the Desk. It accepts the versioned `phiskrit.rhythm.composition.v1` JSON exported by PhiSkrit's Composer, reconstructs the complete timeline independently, and shows validated clips, notes, tempo and durations. Nothing uploads or autoplays, and it cannot modify the DJ queue or album catalog.

The existing **Agent Mix Studio** remains separate: `mbl-mix-v1` requires actual catalog album/track identities and is **not** a music-note interchange format. PhiSkrit patterns never become fabricated MBL track references. For validation and the trust model see [PhiSkrit Composition Review v1](docs/PHISKRIT_COMPOSITION_REVIEW_V1.md).

## Catalog integrity

The committed catalog lives at `public/catalog/albums.json`: **19 albums and 344 tracks** at the October 2026 import baseline. Its existing titles, Suno IDs, source references, artwork, and album ordering must be preserved unless the artist explicitly edits the catalog. The baseline is enforced by `scripts/house-logic.test.mjs`.

The app references remote Suno media and embeds. **A track in the catalog is not proof that playback is available to every visitor.** Direct streaming depends on the remote host and browser restrictions; official Suno embed fallback is available in the main player. Do not bypass access controls or treat undocumented clip links as a permanent distribution contract. For long-term independence, prefer properly licensed, artist-controlled audio hosting.

## Run locally

Requires Node.js 22 and npm:

```bash
npm install
npm run dev
```

The exported lockfile currently fails a clean `npm ci` because some transitive dependencies are out of sync. `npm install` reconciles those versions during installation; a future cleanup should commit a refreshed lockfile so CI can return to strict `npm ci`.

The development server listens at `http://localhost:8080`.

## Checks

```bash
npm run typecheck
node --test scripts/house-logic.test.mjs
npm run lint
npm run build
```

The inherited Grok platform test suite (`npm test`) currently includes PWA identity tests that fail against this branded export (8 failures observed on the initial GitHub Actions run). This first-flight CI checks the music-house regression tests separately; the full inherited suite still needs an isolated-fixture cleanup before it should become a required gate.

The project retains its **TanStack Start + Nitro/Vercel** build as well as a separate Vite static GitHub Pages build. The original `mictek-house` Pages site is a distinct legacy deployment and is not modified by this repository.

## Rooms

- **Lobby:** featured releases and entry points.
- **Vault:** album gallery, search, sort, and viewing styles.
- **Lounge:** queue, Now Playing, sleep timer, visualizer.
- **Lab:** ten visualizer modes, with ambient fallback if audio analysis is unavailable.
- **Radio:** automatically assembled stations based on album titles, not invented genre labels.
- **Decks:** two separate audio elements and a volume crossfader. No beatmatching claim.
- **Desk:** browser-local favorites, playlists, history, and catalog export.

## First-flight stability improvements

- Both DJ decks bind their selected album's first authorized HTTPS track at initial render and on selection changes. The listener no longer has to switch away from an album to load it.
- Queue movements preserve the identity of the active track when an adjacent item crosses the playing cursor. Regression tests cover each direction and invalid indices.
- Desk instructions refer to this repository instead of the original Pages repository.

## Next recommended milestones

1. Verify playback and official embed fallback on a real desktop and mobile browser.
2. Confirm intended hosting and public URL; build deployment validation around that target.
3. Improve media error handling and playback recovery with source-level integration tests.
4. Add track deep-link behavior and accessible mobile player testing.
5. Expand the DJ deck only after its audio-source limitations are understood.

## Shareable song links

Song URLs like `#/album/trunk-funk/3` now select and highlight the fourth song (the existing URL convention is **zero-based**) with a **Play this song** action. These links do not autoplay, because browsers often block media without a direct tap. Invalid or out-of-bounds indexes show a friendly message, leaving the rest of the album usable. Album-only links still open normally.

Hash routing is compatible with simple static navigation but does not create individually server-rendered track previews for social-media crawlers.

## GitHub Pages (static React build)

This repo includes a separate static build so GitHub Pages does not need TanStack Start, Nitro, Vercel, PGLite, or a server.

- **Expected public URL after deployment:** https://michaelwave369.github.io/MoreBounceLabs/
- **Run locally:** `npm install` then `npm run build:pages`
- **Verify:** `npm run verify:pages`
- **Output folder:** `dist-pages/`
- **CI:** Pull requests verify both the existing server-oriented build and the static Pages build.
- **Publish:** Merge the Pages deployment PR to `main`. GitHub Actions runs `.github/workflows/pages.yml`, uploads the static build and deploys it with `actions/deploy-pages`.

**Important GitHub setting:** Under **Settings → Pages → Build and deployment**, choose **Source: GitHub Actions**. If Pages has never been enabled, this one-time repository setting may be required before the deploy job succeeds. No repository secrets or paid hosting are needed.

This is a **second deployment target**. The original `mictek-house` GitHub Pages site remains unchanged, and this build does not attempt to host a server-side auth/database backend. Hash routes like `#/album/trunk-funk/3` remain on the same static `index.html` path and are safe to refresh. The catalog request uses Vite's base URL, so it resolves to `/MoreBounceLabs/catalog/albums.json` on Pages, not the domain root. It is still subject to Suno/media-host playback rules and browser restrictions.

## Unified playback controls

The public catalog includes 344 Suno clips with undocumented clip-host URLs. The main player now **opens the official Suno embed first** for those tracks, instead of attempting a blocked direct stream and showing a second player beneath fake controls.

- **Suno embed mode:** only the official embedded player offers Play, Pause, seek, and volume. The house shows an honest selected-track label and explicit **Previous song / Next song** selectors. Selecting another song reloads the embed; **automatic advance, exact playback state, native volume, seek, sleep timer, and Media Session controls are not supported for cross-origin embeds**.
- **Native mode:** independent artist-hosted HTTPS audio uses the house transport controls, seek, queue, speed, media session and sleep timer.
- **Fallback:** if native playback for a track with a valid Suno ID fails, transition to the official embed and stop/clear the native audio element.
- **Visualizer:** Suno embed mode is ambient only; it does not claim access to audio analysis.

This is intentionally an honest two-source adapter, not an attempt to control or bypass Suno's cross-origin player. The Site cannot directly start the music inside a third-party iframe; visitors must tap Play inside the official player. The existing catalog is unchanged.

## Public brand

The **site and application** are named **MoreBounceLabs**, shortened to **MBL** in compact UI. The old public-facing “MicTek House” branding has been removed from the navigation, player, browser title, PWA/OG metadata, static Pages HTML and no-script message. Artist attribution and pre-existing technical paths/legacy repository links are retained where they still have meaning.

## Experimental MBL DJ Bot Lab (local only)

The first DJ Bot rung lives in `scripts/dj-bot-lab.mjs`. **It does not operate Suno.** It opens a private local Playwright browser with a simulated embedded player hosted on two different localhost ports. The bot reads **visible clock labels and the player state**, clicks the iframe's Play button, observes the real *playing → ended* progression, selects the next synthetic song, and clicks Play again. The acceptance test requires **10 starts, 10 completions, and 9 transitions**.

```bash
npm install
npx playwright install chromium
npm run dj:lab
# On a desktop with a graphical display:
npm run dj:lab:headed
npm run dj:lab:unit
```

This is a proof of browser automation, **not evidence that the official Suno iframe supports automated operation or that GitHub Pages can do this**. Playwright is a local desktop process, not a feature installed in listeners' browsers. The code has no configurable target URL and no Suno access, credentials, downloads, or control bypass.

Timer-based inference is deliberately conservative: a countdown reaching the duration is **not** enough to advance if the player is paused or buffering. The controlled iframe also exposes a separate *ended* state, and the bot requires having observed *playing* before accepting it. For a real external embed, missing observability and gesture/autoplay restrictions remain unresolved. A production continuous radio system should use music files hosted under the artist's control, with normal HTML audio `ended` events.

## InfinityLens369 guest stage (rung 7)

Visual Lab now offers a dedicated opt-in **InfinityLens369 guest stage**, showing the maintained MIT-licensed fractal visualizer from [the original project](https://github.com/MichaelWave369/infinitylens369). The stage opens the published `https://michaelwave369.github.io/infinitylens369/` experience in an isolated browser iframe. Nothing loads until the listener selects **Launch InfinityLens stage**. **Stop visual stage** unmounts it, releasing WebGL resources; the built-in visual modes remain available separately.

The guest stage retains the original application's shaders, visual controls, presets, comfort options and update cadence without shipping a second copy of its 27 KB+ shader module in MoreBounceLabs. It can open separately or fullscreen if the browser permits. On browsers with reduced-motion preference, launch is unavailable to prevent surprises. An explicit original-site link is always provided if a browser blocks embedding.

**Audio boundary:** a Suno iframe and an InfinityLens iframe cannot directly share waveform/audio analyser state. This integration makes ambient visual effects available alongside MBL playback, **not Suno-reactive visuals**. To use InfinityLens's own audio analysis, listeners must explicitly provide audio to its player. No autoplay or cross-origin control claims.

## MBL ↔ InfinityLens369 Visual Bridge v1

The **Visual Lab** guest stage now includes local MBL controls for **8 fractal scenes, 4 palettes, Safe mode, and Reset visuals**. It uses a narrow versioned `window.postMessage` protocol to speak with the *real* InfinityLens renderer, not an imitation. It doesn't control the original application's audio interface.

Two independently deployed repositories must have matching versions:
1. Merge [InfinityLens369 receiver PR #1](https://github.com/MichaelWave369/infinitylens369/pull/1) and allow its GitHub Pages deployment to finish.
2. Merge this **MoreBounceLabs host PR**. Visit Visual Lab, Launch InfinityLens stage and wait for **Visual bridge connected**.
3. Use the MBL Scene Controls. If the other app hasn't deployed, the controls stay disabled and a clear **bridge unavailable** notice appears; the original InfinityLens stage remains usable.

**Security/permission boundary:** MBL accepts messages only from the correct iframe window at the exact InfinityLens origin, on the matching protocol/version. InfinityLens validates that commands come only from the trusted MBL embedding parent and permits an explicit four-action allowlist. Neither side receives auth, arbitrary scripts, file data, or direct third-party audio access. The iframe remains isolated. **Suno audio cannot be bridged via this mechanism.** Real audio reactivity requires a separately authorized local/native audio source and an explicit opt-in.

Run `node --experimental-strip-types --test scripts/infinity-bridge.test.mjs` to check the host protocol invariants.

## Decks takeover: Backspin '96 v1.5.0 (PR #9)

The Decks room is now reserved for the **original Backspin '96 dual-AudioWorklet DJ booth**. The old demo two-`<audio>` mixer is removed. The MBL bottom mini-player is hidden in Decks, and entering Decks clears/stops the existing MBL playback so the DJ rig owns the audio.

**One source import is needed to activate the real booth.** The uploaded artist-owned original archive is not automatically accessible to GitHub Actions. Commit that exact Backspin v1.5.0 ZIP, unchanged, to **`vendor/backspin96-source.zip`** on this PR's branch (GitHub: Add file → Upload files). Expected SHA-256:

```
0653316cf3e6a8f331d56089d6d79916b3543497519a4b3fb1d911d06bb5bd6e
```

On GitHub Actions, `python3 scripts/stage-backspin96.py` validates the archive hash and ZIP paths, then copies the original approved runtime to `public/backspin96/`. The GitHub Pages build includes it under `/MoreBounceLabs/backspin96/`. Runtime stage marker `mbl-stage.json` lets the Decks room distinguish an actually published booth from an empty/unavailable source pack. The original engine, worker, scratch timeline and Suno download crate library are **not rewritten**. A clean install can be tested with:

```bash
python3 scripts/stage-backspin96.py
npm run build:pages
npm run verify:pages
```

**Do not merge before committing the original source archive** if you expect the full booth to appear on the public site immediately. Without it, the rest of MBL still deploys safely, and Decks shows an honest source-pack-pending panel instead of pretending to be Backspin.

**Audio and storage boundaries:** Backspin requires a visitor-initiated gesture to initialize its AudioWorklets. Visitors bring their own authorized downloaded audio; Suno embeds are not mixed, captured, or downloaded. Backspin's IndexedDB crate data remains in the browser's origin storage. GitHub Pages does not provide the custom COOP/COEP headers from Backspin's local Python server, so the non-isolated copy transport is used; actual scratching, latency, recording, and long-session reliability **must** be qualified on the deployed site before declaring it production-ready. On Decks exit, the iframe unmounts. For uninterrupted independent DJ sessions, use **Open standalone booth**.

The included original `LICENSE` is staged with the app. Reference source: user-supplied `Backspin96_Library_Reliability_Recovery_Phase6A3_v1.5.0.zip`.

## SoundCloud Archive Shelf (PR #10)

The **Vault** now includes a SoundCloud Archives section with 18 verified public albums from [MicTek's original SoundCloud page](https://soundcloud.com/microneesia/albums), totaling **200 listed album-track placements** as of the 2026-10-07 catalog snapshot. Album links and artwork were verified against their actual public SoundCloud pages. Each album plays via SoundCloud's **official playlist iframe widget**; the original 19 Suno albums and 344 tracks remain intact.

Select an album's cover to open its playlist in the Vault. SoundCloud provides the Play, Pause, seek, and other media controls within its own iframe. While that player is selected, the MBL bottom mini-player is hidden and its native/Suno audio is suspended, preventing two independent playback controls. Closing the official SoundCloud player returns the MBL mini-player.

For optional continuity support, the page loads SoundCloud's [HTML5 Widget API](https://developers.soundcloud.com/docs/api/html5-widget). After a FINISH event, the **Assist next-track playback** option (enabled by default) waits a second for SoundCloud's own playlist auto-advance, then **only if SoundCloud is still paused** tries the documented `next()` and `play()` methods. The help text explicitly warns when autoplay might be blocked by a browser. This is best-effort, not guaranteed radio; it does not skip tracks if SoundCloud is already playing. Cross-*album* continuous radio is not included in this first archive import.

The archive snapshot is manually maintained in `src/data/soundcloud-albums.json`. It includes no SoundCloud API tokens, direct transcoding/stream URLs, downloaded music or audio caching. Public playback availability remains subject to SoundCloud's own restrictions. **Backspin '96** still uses separately imported authorized local audio files and does not capture SoundCloud's playback. User-facing site branding stays MoreBounceLabs or MBL, while historic **MicTek** artist attribution is preserved where it identifies the original recording account.


## SoundCloud Archive Expansion (PR #11)

The SoundCloud Archive Shelf includes eight newly recovered public releases missing from SoundCloud's first ten visible album results: **Boga Beatz V.1, V.2, V.3, V.4, V.5, V.6, V.7**, and the 2022 instrumental album **Reflections**. Each album's published SoundCloud set, artwork and track count were independently checked against its public page. The complete Boga Beatz **V.1–V.9** album sequence is now represented.

**SoundCloud archive now: 18 albums, 200 album-track placements** (not necessarily 200 unique songs). The original Suno catalog remains 19 albums and 344 tracks. This is a manually verified snapshot, **not an exhaustive account export**: SoundCloud's public listing stops after the first ten visible albums, so additional historical releases may still exist. We do not invent a public SoundCloud player for titles seen only on a different distributor. A separate `/sets` collection hosts playlists, not albums; these stay outside the album total.

The archived album pages are played in their official SoundCloud playlist widget with the same transport-hand-off behavior and best-effort next-track assist as PR #10. No tracks, streams, API keys or private downloads are saved by this import.

## Music Timeline: Explore the Eras (PR #12)

The **Timeline** navigation room at `#/timeline` presents MoreBounceLabs' entire currently verified discography as a colorful year-by-year journey. It's a static GitHub Pages view built from two **existing** catalog sources, not a new database or scraper:

- **19 Suno releases (344 tracks)** from `public/catalog/albums.json`
- **18 SoundCloud albums (200 album-track placements)** from `src/data/soundcloud-albums.json`
- **37 releases, 544 track placements, 5 represented years** (2026 through 2022). Some tracks may appear in more than one collection; these figures do **not** claim 544 unique recordings.

Listeners can filter by year, platform (All / SoundCloud archive / Suno releases), and the shared header search. Each year has a lightweight ambient color atmosphere and original cover art. The **release year** is the only chronological precision claimed; album order within a year is deterministic alphabetical, not a claim of exact release dates.

Selecting a **Suno** release opens the MBL album route. Selecting a **SoundCloud** release navigates into the Vault with its official embedded playlist player; MBL's native transport is suspended during that playback, following the PR #10 player handoff. Backspin, radio, Vault, and InfinityLens code are unchanged.

Atmospheric animations respect the browser's **prefers-reduced-motion** setting and do not use microphone access, WebGL, or SoundCloud/Suno audio analysis. A future optional InfinityLens enhancement could select visual scene presets by historical era but would require its own permission-checked bridge rung.

Development tests: `node --experimental-strip-types --test scripts/timeline.test.mjs`. GitHub CI now checks the Timeline route, year grouping, filter correctness, preserved catalog totals and Pages bundle inclusion.

## SoundCloud navigation reliability (PR #13)

The official SoundCloud embed is scoped to the Vault. Navigating elsewhere now closes the selected player **in the same user action**, rather than deferring teardown until after the next room is rendered. The SoundCloud Widget SDK's `unbind` calls are guarded so an iframe disappearing or a late third-party callback cannot throw from a React cleanup and crash the entire music house.

An application error boundary guards both the GitHub Pages and the server-rendered entry points. If an unexpected React error still occurs, a clear **Restore MoreBounceLabs** recovery button takes the visitor back to `#/lobby` and reloads, rather than presenting an unexplained blank screen.

CI builds the real static React bundle and uses Chromium to exercise `Vault → SoundCloud album → Timeline → Vault → SoundCloud album → Lobby → Vault → close SoundCloud → reload Timeline`. It deliberately supplies a local mock of the SoundCloud Widget API whose `unbind()` throws, proving navigation survives provider teardown errors. The browser test does not make requests for streamed SoundCloud audio or rely on the live SoundCloud player network.

The original **19 Suno + 18 SoundCloud albums** are untouched; this is solely a player-lifecycle, navigation and recovery fix.

## Radio Control Room (PR #14)

The **Radio** navigation tab now mounts a Vessie-inspired, full-width retro CB/satellite console with **real clickable and keyboard-accessible controls over the user's exact approved radio artwork**.

The image is the single source of truth for its look. Do not redraw, recolor, recreate or rewrite the art. The unchanged PNG is deliberately mounted as an image, cropped only to omit the **duplicated header and dock already provided by MBL**. The source image stays byte-for-byte intact.

### One original-asset upload required before the PR is ready

Upload the generated file **`morebouncelabs_radio_console.png`** unchanged to this branch as **`public/radio/mbl-radio-console.png`**. Download the original generated image from the ChatGPT conversation and name it `mbl-radio-console.png`. GitHub UI: choose this branch, navigate to `public/radio/`, select **Add file → Upload files**, and commit it on the PR branch. The approved 1448×1086 source SHA-256 is:

```
89af9a5564f5bb46a5e18048f4a8cef6aff41114cd297ae8199e397934867fb7
```

CI validates the exact image hash, dimensions and built Pages copy whenever the source file exists. **Until it's committed, this PR must remain a draft**. Radio presents a functional fallback surface instead of a blank page when the image is absent.

### Clickable Radio controls

- Five station presets: **Solar Bounce FM, Night Trucker, Porch Static, Deep Desert AM, Orbit Lounge**. These are transparent, responsive overlay hotspots aligned to the artwork.
- **Tune & Play**, Power, next/previous, Shuffle, Repeat, Scan and AM/FM/SAT/ALL *themed* bands. Station queues reuse the existing MBL genre-agnostic album-title matching rules and existing house playback.
- Top-ribbon clicks toggle motion and Vessie-style ambient, signal pulse, sweep arc, scan trails and dust; controls adjust intensity, speed, visualizer, and optional **visual-only** station drift.
- CSS signal arcs, faint scanner line, needle motion, ambient light and particle dust are lightweight GPU-friendly decorations; `prefers-reduced-motion` disables them. Touch-sized mobile station controls and effect sliders are **below** the static art instead of sub-24px hotspots.

**Broadcast honesty:** AM/FM/SAT are thematic frequency presets, **not radio-frequency receivers or 24/7 streaming servers**. The underlying source is the existing 19-album MBL Suno catalog. Suno's official embedded player continues to require user interaction and may not auto-advance reliably. Animated signal meters are ambient unless native authorized audio is playing. Real internet radio streaming and always-on station scheduling need a separately licensed/hosted audio backend.

**Engineering:** The Radio stage is a real DOM control map over the unmodified artwork, not a new screenshot or a second music player. The existing persistent mini-player remains visible (unless you're in Backspin Decks), and no audio is extracted from a third-party iframe. Browser regression tests enter Radio, scan to a new preset, tune/play, leave for Vault, and verify the page remains usable.



## PR #15: Backspin '96 Poster DJ Booth

The **Decks** tab gets a new poster-first design based on the original uploaded artwork:
`ChatGPT Image Aug 5, 2026, 10_39_01 AM.png`.

**The image is preserved exactly, not regenerated.** It sits underneath genuine React controls mapped to the **existing Backspin v1.5.0 AudioWorklet**. The source ZIP remains SHA-pinned and unmodified. The GitHub Pages staging script adds a narrow, same-origin adapter to its generated `app.js` only, exposing deck status plus Backspin's existing `setJogRatio` and `releaseJog` scratch functions; no independent or simulated audio engine is created.

### Required art upload, one time
Download the original art from this ChatGPT conversation or its original uploaded source, keep the PNG bytes unchanged, and upload it directly to the **PR #15 branch** with the exact repository path:

```
public/backspin96-decks-art.png
```

Expected **SHA-256** (1055×1491 PNG):

```
0f2764175607d944ac3be89e62ba114953d3bb9b7307e5e20be0421806d47bcf
```

CI checks the image hash/dimensions and verifies that Pages includes the identical file when present. **Keep the PR in draft until the uploaded image is present and CI has been rerun.** Without it, the controls still work over a clear art-pending fallback; an alternate stock image is never substituted.

### Controls on the original poster
- Click the vinyl platter A/B to play or pause after loading a track. **Drag the vinyl platter to scratch**: pointer angular velocity is bounded and routed directly to Backspin's AudioWorklet scratch/release commands.
- Hotspot buttons for Cue A/B, hot cue A1/B1, Start Dual Audio, Auto Mix and emergency Stop Both; one real crossfader slider appears over the battle mixer.
- A touch-sized control rail directly under the poster supports local file import, loading decks, Play/Pause, Cue, four hot cues per deck, full crossfade, Auto Mix and emergency Stop. The rail is the small-screen control fallback.
- **Advanced rig & crates** expands the original Backspin iframe, including all detailed EQ, filters, loops, track browser, waveform, recording, and MIDI. **The iframe remains mounted even when collapsed**, so performance doesn't stop just because a listener closes the advanced pane.
- All old audio-safety rules remain: deliberate user gesture to start AudioWorklet, authorized user-loaded audio only, no SoundCloud/Suno stream download or capture. GitHub Pages still uses non-isolated copy transport and requires latency qualification on target devices.

### Implementation and verification
- Stage adapter: `scripts/backspin-overlay-bridge.js`; inserted *after* original module code only into temporary Pages runtime.
- Original ZIP remains immutable with the exact pre-existing expected digest in `scripts/stage-backspin96.py`.
- Snapshot/status are read over same-origin iframe access only. The bridge does not expose arbitrary selectors, URLs, messages, or sensitive data.
- CI unit tests assert the integration does not contaminate the original archive. Pages assertions check the staged adapter. Chromium visits Decks, observes the original iframe engine/bridge, opens and closes the advanced rig, and navigates back to Vault.
- The poster is art, not a semantic UI. Actual controls live in focusable buttons and range inputs over it, with keyboard names and a separate touch rail. Reduced-motion preferences disable decorative platter glow animations.

**Note:** The artist's poster has promotional claims about whole-catalog mixing; those claims remain part of the unchanged artwork. The actual playable Backspin library consists of audio the listener has locally imported and is authorized to use. Merely seeing MBL's Suno/SoundCloud albums in the Vault does not grant downloadable files to the DJ engine.


## Rung 16: Backspin poster filename repair

The exact original image was uploaded to `public/backspin96-decks-art.png` when PR #15 was merged, but the Decks UI was still requesting `backspin96-poster.png`. That mismatch displayed the fallback placeholder even though the real asset was present. The runtime now uses the actual committed filename; the asset integrity gate requires the file and verifies its original SHA-256 plus dimensions, while the Pages verifier requires the copied file in the static output. Missing artwork is no longer allowed to pass CI silently.

## PR #17: Lab is exclusively InfinityLens369

**Lab → Infinity Lab** now opens straight into the original InfinityLens369 interactive fractal portal. The old MBL visual mode button row and inline `VizCanvas` have been removed from **Lab only**, so there is no second competing visual stage and no redundant local-only audio-analysis claim above InfinityLens.

The established **mbl-infinitylens-v1** cross-origin message bridge still controls the real InfinityLens renderer: eight scene modes, four palettes, safe mode, reset, and fullscreen. The iframe expands to 560px tall on small screens, 740px on medium, and 840px on large screens; Lab has the wider performance-room layout. InfinityLens mounts automatically when the Lab route becomes active and unmounts on exit, so it does **not** consume WebGL resources while browsing Vault, Decks or other rooms. **Stop InfinityLens** explicitly unloads it; Launch restores it. Users with reduced-motion preference retain a stationary on-demand alternative and an external link instead of forced motion.

The previous built-in `VizCanvas` is still available inside **Listening Lounge**. This PR does **not** remove legacy modes from Lounge or change the music player, timeline, Radio, Backspin, catalogs, or InfinityLens project's own repository.

CI has a new static test checking Lab contains only InfinityLens, and the Chromium suite now uses an isolated, network-free InfinityLens iframe stub to test handshake, mode selection, absence of legacy Lab canvas/mode buttons, and iframe teardown on navigation. The synthetic stub does not certify live remote InfinityLens network behavior; test the deployed page after merge.

## PR #18: Update Albums, Suno and SoundCloud

Under **Vault → Update albums**, the artist can prepare a new public release for the catalog without editing source code. The public website is hosted on static GitHub Pages, which cannot commit to GitHub. A listener does not obtain repository credentials or album-editing powers.

**Owner workflow:**
1. In MBL Vault, click **Update albums** and choose SoundCloud or Suno.
2. Paste the public album link and release year.
   - **SoundCloud:** enter the accurate track count. The official SoundCloud [oEmbed API](https://developers.soundcloud.com/docs/oembed) supplies the existing public album title, artist attribution and artwork during the update job.
   - **Suno:** enter the album name, public Suno artwork URL, and one song per line formatted `Song title | Suno song UUID` (or `Song title | https://suno.com/song/UUID`). No undocumented Suno API or direct audio source is assumed; published tracks play through official Suno embeds.
3. Click **Prepare update on GitHub**. The site opens an already filled release issue. **Sign in as MichaelWave369 and submit the issue.**
4. `.github/workflows/update-albums.yml` accepts ONLY release issues actually submitted by the repository owner. It validates the album provider, artist URL, title/artwork and song IDs, avoids duplicate imports and prepares a catalog PR. **Review its diff and merge only when GitHub CI is green.** The ordinary GitHub Pages deploy then makes the release available in Vault and Timeline.
5. **Check published catalog** confirms the currently deployed Suno catalog size. SoundCloud is currently compiled into the deployed JS bundle; counts reflect the version of the site you loaded. Reload after a new Pages deployment to see updates.

If the update workflow cannot create pull requests, the repository owner may need to enable **Settings → Actions → General → Workflow permissions → Allow GitHub Actions to create and approve pull requests**. The workflow's issue comment links the validation log when an import is rejected.

**No credentials are stored in the public app.** GitHub performs owner authentication. Submitted URLs are restricted to `soundcloud.com/microneesia/sets/…` and `suno.com/album/<UUID>`. A SoundCloud oEmbed author mismatch is rejected. The importer does not scrape or download music or invoke arbitrary commands from release data.

**Catalog growth:** The previous fixed-size tests have been changed to preserve at least the original 19 Suno albums/344 songs and 18 SoundCloud albums/200 album-track placements while allowing new approved releases. Baseline albums, protected original catalog IDs, and current playable links are not removed or edited. An imported SoundCloud album uses official SoundCloud iframe playback; an imported Suno album uses official embeds for each listed song. Individual music streams remain subject to provider playback and autoplay restrictions.

This is **reviewed update-by-link**, not automatic monitoring of your entire SoundCloud or Suno account. Automatically discovering every future release would require a separately authorized provider data feed/API, which this free static site does not have.

## PR #19: The Desk HQ replaces Lounge

The **Lounge** room is retired. It no longer appears in the navigation or renders the outdated MBL VizCanvas; the Lab remains the exclusive InfinityLens369 visual room. Historic `#/lounge` deep links and direct app store navigation redirect to **`#/desk`**, including the bottom player's queue button.

The **Desk** is the new immersive creative operator room built around the artist's supplied 1536×1024 research/studio/pets image (the image is used as-is, not redrawn). UI content is layered in readable warm-glass panels over the photograph. The exact source image is expected at **`public/desk/desk-room-bg.png`** (see `public/desk/README.md` for original digest). The source photo remains byte-for-byte unchanged; CSS handles responsive placement and contrast. Until the source is uploaded, the Desk works with a plain warm-gradient fallback. Keep this PR draft until the exact source PNG is committed.

**No loss of listening controls:** all previously useful Lounge features move into Desk: current queue display, jump-to-song, queue earlier/later, sleep timers for native audio, save queue as a browser-local playlist, re-play playlists, listening history and catalog export. The main player is still available everywhere except Backspin Decks and a selected SoundCloud widget, as before. Former Lounge-only demo visuals are not mounted anywhere.

**Regression tests:** static checks enforce no Lounge navigation/component and verify queues/playlists/history remain present. Route tests require `#/lounge → #/desk`. Chromium opens the Desk, checks the preserved controls and the absence of the Lounge tab, then navigates directly to the old Lounge URL to verify the hash correction. If artwork has already been committed, Chromium also requires the original 1536×1024 image to actually decode in the Desk page. The Pages build checks that the referenced image is packaged when present, and the SHA-256 gate verifies no replacement/compression occurred.

**All other rooms remain intact:** Lobby, Vault/Update Albums, Timeline, InfinityLens Lab, Radio and Backspin Decks.

## PR #20: Mr. FL's field feedback and Agent Mix Exchange v1

The first independent test of MoreBounceLabs found real UI issues and an exciting opportunity to let humans and agents collaborate on sets. This rung preserves all existing artwork, albums, Lab modes, Backspin audio engine and existing playlist architecture while addressing:

- **Backspin FPS safety:** The main Decks page now explains automatic visual fallback on slower GPUs and keeps a warning from the original iframe visible when it detects a `Visual pressure ... FPS` message. The actual safeguard remains governed by the original Backspin runtime, not bypassed by the wrapper. A one-click Advanced rig link makes the live rendering controls findable.
- **Local music clarity:** The Decks UI explicitly says it mixes authorized local files and bundled demo sounds. A Suno/SoundCloud website album is **not** a directly importable Backspin music file. No unauthorized streams or file downloads.
- **Lab canvas space:** When Suno embeds are selected, the official Suno player is kept **in document flow below the Lab**, rather than in a tall fixed dock covering the WebGL scene at 1280×800. The embedded iframe stays mounted and accessible. Other rooms retain their established dock.
- **Suno playback clarity:** The Suno panel now explains that MBL cannot detect third-party play/pause or reliable automatic song endings. Clicking Next selects another official player; visitors press Play inside Suno. This is an honest provider limitation rather than fake autoplay.

### Agent Mix Studio: save, share, collaborate, approve

In **Desk → Agent Mix Studio**, a human or agent can prepare an **MBL Mix Exchange v1 JSON** document referencing only public MBL Suno catalog album IDs and zero-based track indexes. An agent can use **Copy agent DJ instructions**, fetch the public `catalog/albums.json` metadata, and return a playlist with optional fade/blend/cut *suggestions*. A human then pastes/imports the JSON, **reviews the track list and missing catalog entries**, and explicitly clicks **Play approved mix** to load the existing MBL queue. No agent can force playback or control Backspin, download tracks or execute scripts.

The UI also supports **Build mix from current queue**, browser-local saved mixes (max 20), **Export JSON**, and **Share link**. Links include a bounded base64url-encoded JSON payload in the page query string and open at `#/desk`. Opening a shared link never starts audio. Shared sets can be reopened on another browser with the same published catalog. A long mix falls back to downloading JSON rather than producing unreliable giant URLs.

Example agent-created mix (use real album IDs from the publicly exported catalog):

```json
{
  "format": "mbl-mix-v1",
  "name": "Dimensional Night Drive",
  "creator": { "type": "agent", "name": "Mr. FL" },
  "description": "A journey from late-night warmth into high-energy bounce.",
  "tracks": [
    { "albumId": "INSERT_ACTUAL_CATALOG_ID", "index": 0, "transition": "cut", "note": "Set the atmosphere." }
  ]
}
```

**What sharing means:** This shares catalog references and transition ideas, **not rendered DJ audio or recordings**. Suno controls its iframe and will not automatically beat-match or crossfade. Actual recorded / scratched mixes still require authorized local tracks in Backspin. A future, separate operator-approved bridge can let agents propose timed cue/crossfade commands for local Backspin decks, but that capability is not silently enabled here.

**Remaining field-test items:** The original Backspin `404` lacks an exact URL; CI cannot justify inventing a fix. Original `Full Booth` versus `Booth/Lab/Safe Flat` names depend on the pinned Backspin build, so this rung does not claim that an absent mode is available. Timeline initial-load profiling requires actual network/browser timing and is not asserted fixed.

Regression tests cover mix manifest safety, unicode sharing, missing catalog references, import rejection, and wrapper fixes. A browser test confirms the actual Desk Mix Studio refuses to play invalid proposed tracks.

## PR #21: Mr. FL's Agent Mix QA follow-up

An independent agent successfully prepared, reviewed, saved, exported and opened a shared 10-song set named **"Golden Hour to Funk Peak and Back"**. Mr. FL then filed eight reproducible usability issues, which this rung corrects without changing the Backspin DJ engine or any original artwork.

**Validator and UI fixes:**
- Required missing description now reports **"Description is missing"** distinctly from a too-long description.
- Unknown `albumId` or out-of-range song references produce an **UNPLAYABLE MIX** with per-track errors `{code, trackIndex, albumId, message}` and a **Can't play** badge. Playback, Save, JSON export, and Share are disabled until all catalog references resolve.
- Script/file URL schemes including `file://`, `javascript:`, `data:`, and `vbscript:` are rejected from free-text notes/descriptions; string content is never executed.
- Invalid track indexes, transition values, song data and metadata name the **exact set position and album ID**.
- Numbered song titles no longer get an extra ordinal prefix in the visual mix review.
- Mix title, artist/agent name and creator type start blank/human; they no longer pre-attribute a set to Mr. FL.
- Valid subsequent imports clear previous rejection messages and old preview state.
- The validated mix review is moved above the long creator/import editor; composition controls are collapsed when not in use for 1280×800 desktops.

**Agent contract, published directly on GitHub Pages:**
- `https://michaelwave369.github.io/MoreBounceLabs/agent/mix-manifest-v1.json`
- `https://michaelwave369.github.io/MoreBounceLabs/agent/mix-schema-v1.json`
- Canonical public catalog: `https://michaelwave369.github.io/MoreBounceLabs/catalog/albums.json`

The **v1 JSON format remains backward-compatible**. Optional `albumTitle`, `artist`, and `trackTitle` fields make exports readable even if someone renames a record; stable `albumId` and zero-based `index` remain authoritative. Optional `bpm`, `key`, `energy` (0–1), and `startAtSec` fields can express planning hints. They are NOT claims of analyzed or measured audio, and never authorize seeking, automated mixing or autoplay. Unknown catalog records produce errors; outdated readable titles produce warnings.

The JSON Schema and manifest are an opt-in public contract for AI agents, not a permission grant or a remote execution endpoint. Agents can prepare mix plans; a person must still approve actual playback. We deliberately did **not** add an unauthenticated live deck-control API or invent unavailable BPM/duration metadata. Machine-readable validation structure is available in `validateMix(...).errors` and `.warnings` locally, with tests for known and unknown references.

Remaining issues from the broader field pass: Backspin's Safe Flat fallback behavior and missing top-bar modes require auditing the pinned rig build separately; Suno's cross-origin iframe still does not expose reliable programmatic autoplay to MBL.


## PR #22: Independent agent-authored DJ mix fixture

`tests/fixtures/mr-fl-golden-hour-to-funk-peak-and-back.json` is the **unchanged source export** shared by the artist from Mr. FL / Grok Bot's first complete ten-song Agent Mix Studio tour. It references verified MBL catalog songs from *The Azure Inheritance*, *The Ocean Has an Alibi*, *Lucid Altitude*, *Anti-Gravity Protocol*, *Neon Afterglow Society*, *Funktendo 369*, and *Architectural Intuition*.

`scripts/mr-fl-golden-hour.test.mjs` adds an independent real-world test: exact catalog song identity and ordering, transitions, structured validation, share link JSON round-trip, no embedded music, and refusal to play a corrupted mix. The fixture is a **curated set plan**, not a rendered recording, audio stream or automated DJ control sequence. It doesn't auto-publish this mix in the UI or change the artist's existing songs.

## PR #23: Mr. FL's second Agent Mix QA pass

Mr. FL successfully re-imported **"Golden Hour to Funk Peak and Back"**, with verified readable track metadata and a subjective ten-song energy arc peaking at **0.95 on OverFunk**. His seven remaining reports drove this rung:

- **Mix order vs original song names:** show each set placement 1–N and remove old catalog song-number prefixes for *display only*, including Desk queue and now playing. Catalog titles/exports remain canonical and unmodified.
- **Out-of-range track:** show a per-track **Track error** with exact mix position/albumId as well as the unplayable badge and full summary.
- **Canonical IDs:** reject, rather than silently trim, leading/trailing whitespace in album IDs.
- **Metadata-enriched export:** saving, sharing and JSON exporting a valid mix fill missing `albumTitle`, `artist` and `trackTitle` directly from the current public Suno catalog. They never change `albumId` or `index`.
- **Title mismatch receipt:** a submitted outdated title survives export, with a generated advisory `catalogWarnings` property. The validator ALWAYS recalculates the authoritative errors/warnings from the current catalog. Export receipts cannot grant playback or hide a missing song.
- **1280x800 Desk:** an **Open Agent Mix Studio** control shows the mix editor/review directly underneath the Desk header, bypassing the giant artwork spacer and queue. **Desk workbench** restores the original image-first view. Shared `?mix=` links open the Studio immediately. The official Suno iframe remains below the Desk workspace, not in a fixed 237px overlay.
- **Version history:** Desk now states `Desk QA R23 · Mix Exchange v1` with `agent/mix-changelog.txt`.

**Read-only agent integration:**
- Project-scoped `https://michaelwave369.github.io/MoreBounceLabs/llms.txt`
- In-browser `window.mblMix.validate(mixOrJson)` and `window.mblMix.preview(mixOrJson)`, installed while the app is open and using the current public catalog. Results contain `ok`, structured `errors`, `warnings`, `queue` (empty for invalid mixes) and safe text labels. A max 18 KB payload is enforced. Both functions are **pure read-only inspections** with no playback, file writes, remote calls or authorization.
- The agent manifest points to these methods and records the strict whitespace policy; JSON Schema includes the optional `catalogWarnings` export receipt.

The annotated 10-song energy mix is stored as a **normalized semantic fixture** in `tests/fixtures/mr-fl-golden-hour-annotated-recheck.json`, separate from the unchanged original R22 export. Regression tests cover the energy arc, numbering, out-of-range index, strict IDs, enriched exports, warnings and agent discovery. The V1 mix format remains backwards compatible. Optional BPM/key/startAtSec/energy metadata is advisory and never interpreted as measured audio or motor instructions.

**Not attempted in this rung:** cross-origin Suno autoplay/scratch, unattended agent deck control, nor a domain-root `/llms.txt` outside this GitHub Pages project.

## PR #24: Rotating Lobby, Auto New Album, and real MBL Radio programming

**Lobby spotlight:** The main hero is no longer hard-wired to The Azure Inheritance. On each Lobby visit, choose an album from the entire published Suno catalog at random, excluding the previously visited hero where possible. A tiny browser-local key tracks the last hero to avoid immediate repeats after a hard refresh. **Next album spotlight** is a manual step-through. The smaller Spotlight ribbon continues rotating across the whole collection; no artwork, track sources or albums were modified.

**Auto New Album (Vault → Update albums):** A one-link-first owner-only workflow coexists with the full manual editor. Paste a public `soundcloud.com/microneesia/sets/...` or `suno.com/album/<uuid>` link, optionally change the prefilled release year and click **Auto new album**. This opens a *prefilled GitHub issue*, submitted under the owner account, which invokes the existing governed import Action. It does not give write tokens to anonymous web visitors or publish before you merge a reviewed green PR.

- **SoundCloud URL-only:** Official oEmbed supplies the publicly available album title and artwork, checked against the user's existing original artist URL. oEmbed does **not reliably include playlist track count**, so Quick import records 0 with explicit `trackCountVerified:false`; Vault and Timeline show **Track count pending** instead of falsely claiming zero real songs. The official SoundCloud album widget remains playable. The original 18 SoundCloud albums and their verified 200 tracks remain intact. The owner can later supply the count via a separate review.
- **Suno URL-only:** We **do not** invent album art, song count or playable Suno song IDs. A quick Suno link opens the owner request; the Action responds with specific instructions to use **Manual details** for album name, cover and song UUIDs, rather than creating a broken/empty record. New Suno Albums can be public, but an MBL-compatible complete, verifiable song-list feed is not authorized here. No scraping or third-party tokens.
- The original complete manual workflow remains available behind **Manual details**, including the original SoundCloud exact track count option and Suno song list.

**Radio:** Five programmed virtual stations now correspond 1:1 with five preserved physical button hotspots on the original radio artwork. Every station has a real, distinct playlist composed of the artist's known song IDs in a curated round-robin from multiple real albums, not a vague album-title regex or a fake streaming link. **Solar Bounce FM (104.3 FM)**, **Night Trucker (92.6 FM)**, **Porch Static (98.1 FM)**, **Deep Desert AM (88.4 AM)**, and **Orbit Lounge (107.7 SAT)** are internally consistent with AM/FM/SAT band tuning, scan/next/preset/power, and clickable artwork. On-page station preview shows the first six real tracks and known total size; each station loads up to 48 catalog songs through the official Suno player. **These are curated MBL streaming playlists, not terrestrial live radio stations**, and Suno still controls its actual playback and autoplay rules. Motion controls remain ambient.

Regression tests verify no immediately repeated hero, all five distinct known-song program definitions, AM/FM/SAT band-to-preset consistency, secure SoundCloud auto import, Suno safe hold, and built UI availability.

## PR #25: Mr. FL's Desk QA final polish

Independent browser tests using the agent-created **Golden Hour to Funk Peak and Back** set confirmed the existing read-only mix API, schema and playback approval gate. R25 addresses four specific remaining friction points without changing any original music, rooms, or artwork:

1. **Duplicate saved chips:** saving a set again with the same creator type, case-insensitive creator name and case-insensitive mix name **overwrites that browser-local saved mix**. Older duplicate entries collapse when loading browser storage. Different creators may keep separate sets with the same title; saved mixes stay local to the user's browser.
2. **Readable export names:** filled/prefixed track titles like `4. Tunnel Bloom` and `6. Signal Orchard` export as `Tunnel Bloom` and `Signal Orchard`, while stable albumId/zero-based index, official catalog originals and DJ energy notes remain unchanged. Truly historic/mismatched titles remain intact and continue to carry advisory `catalogWarnings[]`.
3. **Agent error context:** the safe in-browser validator now emits `{code:"albumId_whitespace",trackIndex:<zero-based>,albumId:<exact raw ID>,message}` rather than a generic issue for silently trimmed IDs. The playback gate remains human-only. Other malformed input still returns the existing `invalid_mix` code.
4. **1280x800 Desk:** when switching into Mix Studio, the Desk title header compacts and the import textarea + **Review imported JSON** button appear immediately after the short Studio intro, before the long review, saved chips, and the collapsed author controls. The original photographic workbench stays intact in Desk workbench mode.

**Agent discovery (project-scoped):**
- `https://michaelwave369.github.io/MoreBounceLabs/agent/` (public static HTML index)
- `https://michaelwave369.github.io/MoreBounceLabs/.well-known/mbl-agent.json` (static manifest pointer)
- Existing `/MoreBounceLabs/llms.txt`, `/agent/mix-manifest-v1.json`, `/agent/mix-schema-v1.json` remain available.
- No WebMCP or `navigator.modelContext` write/autoplay tooling is registered; agents retain only validated, explicit read-only inspection.

Regression tests cover the annotated Golden Hour set, duplicate-save overwrite semantics, compact import order, canonical track-title display/export, typed whitespace validation, public Pages agent discovery, and a real Chromium double-save and above-fold UI check.


## Writers Room: Freestyle Book, Rhymes and Word Connections

Open **Writers** in the house navigation or visit `#/writers`. This is a creative workspace, separate from the Desk's DJ and playlist tools.

- **Freestyle Book** holds up to 120 browser-local pages for freestyles, lyrics, verses, hooks and ideas. Each page has an editable title, collection type and up to 16,000 characters. Search by lyric content or title and filter by collection.
- **Rhyme Finder** returns rhymes and near-rhymes for a word or the last word of a lyric line.
- **Word Connections** finds words and phrases with similar meanings and associated ideas. Tap a result to append it to the selected page, or copy it.
- **Export book** downloads versioned JSON. **Import book** merges pages without replacing existing ones, retaining divergent same-ID pages as imported copies. Malformed and oversized imports are rejected.
- **Privacy**: pages live in this browser's `localStorage`, without account sync, publishing, cloud backup or encryption. Browser data can be deleted. Export backups regularly and avoid shared devices for sensitive lyrics. If storage is unreadable the UI warns rather than silently replacing existing data.
- **Word search boundary**: only the word or phrase you explicitly search is sent to Datamuse over HTTPS. No lyric page, book, playlist or catalog is uploaded. Online searches need an internet connection and can return approximate or imperfect suggestions.

**Provider note (2027)**: Datamuse's official documentation says an API key will become mandatory on February 1, 2027. The lexical adapter in `scripts/writers-room.mjs` is deliberately isolated so a future authorized server-side proxy or replacement can be added without hardcoding a private key in GitHub Pages client JavaScript. A failed lookup never disables the local writing tools.

### Writers Room verification

```bash
node --test scripts/writers-room.test.mjs scripts/desk-room.test.mjs
npm run typecheck
npm run build:pages
npm run verify:pages
```

Manual smoke test: create a freestyle, enter and rename lyrics, switch to Rhyme Finder and append a suggestion, reload to confirm local persistence, export a backup, reimport it without duplicates, and try a network-offline search. Also verify the existing Desk and DJ Decks still work.

## November 2026: Seven new Suno releases and Writers Flow Bench

The Vault now includes the seven public releases **Bonsai Bap, Head Nod Proof, Break The Matrix - The Soundtrack, G-Funktendo, Visions of the Wax, RTKO - Rip The Knob Off, and I-5 Nights**. This brings the committed Suno catalog to **26 albums / 476 track placements** (467 unique song IDs; nine *I-5 Nights* songs also appear on older albums). All 19 original albums and their 344 placements are retained. See [the verification record](docs/SUNO_CATALOG_RECONCILIATION_2026-11-03.md).

**Writers → Flow Bench** adds a private, offline writing aid to the existing Freestyle Book. Choose a 4-, 8-, 16-, or 32-bar target, append numbered empty writing guides, inspect written-line counts, final words and rough syllable estimates, and explore an original scene/theme/twist prompt deck. Sparks are appended as notes only when explicitly requested and are excluded from the line count. The Flow Bench reads the selected local lyric page; it does not upload, analyze acoustics, or claim accurate syllabic/phonetic scansion. You can also copy lyrics or export a single page as `.txt` in addition to the existing full-book JSON backup.

Verification: `node --test scripts/suno-import-2026-11.test.mjs scripts/writers-flow.test.mjs` plus the existing house tests, TypeScript, and both builds.

## Freestyle Dojo (Writers Room R3)

The Writers Room now includes a fifth tab, **Freestyle Dojo**, for 55–180 BPM practice with a four-count lead-in, 4/8/16/32-bar rounds, a spelling-based long-word end-pattern display, a local backing beat selector, and microphone recording. With a chosen local audio file and explicit mix enabled, the browser records the local backing beat together with the microphone; third-party Suno streaming remains separate.

Each take is private-by-default in IndexedDB, linked to the active Freestyle Book page, with replay, download, and delete controls (12 takes/page, 32 MB per clip). **Book JSON backups do not contain audio**: export takes separately. Recording requires a compatible secure browser, microphone permission, local quota, and a deliberate click. The app never silently uploads or shares recordings.

Read [Freestyle Dojo R1](docs/FREESTYLE_DOJO_R1.md) for behavior, constraints, and manual microphone/beat-mix verification. Automated checks: `node --test scripts/freestyle-dojo.test.mjs` and the PR/Pages CI workflows.

## Bar Review Sampler and updated Vault order

The Vault now shows the **26 Suno albums at the top** and the original **SoundCloud archives below**. Sorting and layouts still apply to Suno releases; the SoundCloud shelf retains its own filtering and official playback.

Inside **Writers → Freestyle Dojo**, the **Bar Review Sampler** lets you select or type a single sentence, save its text, record short microphone performances of that bar, replay different attempts and export each take. These samples are held in a new, separately indexed browser-local store; existing full-length Dojo clips are preserved by a non-destructive IndexedDB version upgrade. All audio backups remain manual. Read [the sampler guide](docs/BAR_REVIEW_SAMPLER_R1.md).

## Bar Review R2: A/B delivery lab

The Writers Room's **Freestyle Dojo → Bar Review Sampler** now supports a user-controlled **A/B Bar Audition** for two short recorded takes, editable **review notes**, artist-provided **0–5 rating**, and **one keeper per lyric page**. Marking a keeper never deletes the other takes. Save review changes explicitly and download a text-only review sheet for backups; audio recordings must still be downloaded individually.

Existing local samples and full-length recordings remain intact; no Suno audio is copied, and no lyric or audio data is uploaded. Details and acceptance testing: [Bar Review R2](docs/BAR_REVIEW_R2.md).

## Continuous Radio R1: local artist-approved audio

**Radio → Continuous Radio · Local Audio** now supports user-selected audio files and music folders. After a single click on **Play continuous radio**, the browser's owned HTML5 audio player moves to the next selected file on the genuine `ended` event, with optional Shuffle and Repeat all. It can play all local files or conservatively map filenames to the current MBL station's catalog song titles. Console Next/Previous/Power controls operate the local player while it's active; selecting an official Suno station stops that local source.

This solves continuous playback for explicitly chosen and authorized local files, **not for Suno's cross-origin embeds**. There is no supported reliable Suno `ended`/autoplay control API in MBL. No music is uploaded, scraped or persisted; leaving Radio/reloading clears the selected local files. See [Continuous Radio R1](docs/RADIO_CONTINUOUS_LOCAL_R1.md) for caveats, verification and the longer-term authorized streaming path.
