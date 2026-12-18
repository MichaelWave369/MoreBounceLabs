# MoreBounce Continuous R00 — Playback reconnaissance

**Scope:** read-only audit of source, catalog, hosted deployment and existing playback tests. No player change, new dependency, Suno account write, download or publication.

**Baseline:** [main `4babf79e6a1b5dcb5864dc2849b5d4a94aa4f9dd`](https://github.com/MichaelWave369/MoreBounceLabs/commit/4babf79e6a1b5dcb5864dc2849b5d4a94aa4f9dd), merged catalog refresh [#42](https://github.com/MichaelWave369/MoreBounceLabs/pull/42), checked December 18, 2026. No open PRs at inspection. Historical Suno import, local-radio and playback-fix branches exist; don't rewrite them. Recheck main and open PRs before each new rung.

## What plays where

| Concern | Existing source | Observed contract |
| --- | --- | --- |
| Curated catalog | `public/catalog/albums.json`, `src/data/soundcloud-albums.json` | 46 Suno albums / 728 track placements; all 728 resolve to the official song embed under the current resolver. 18 SoundCloud albums / 200 reported track placements. The directive's earlier counts are historical, not current. |
| Source selection | `scripts/house-logic.mjs` (`playbackSource`, `safeEmbed`) | Valid Suno IDs select the official iframe. The resolver has a native HTTPS lane; no existing Suno placement uses it. Do not pass raw lookup URLs or unfamiliar hosts into the permissive HTTPS branch. |
| Persistent transport and queue | `src/lib/engine.ts` (`useHouse`, `getAudio`, `suspendForExternal`) | One native audio element, `ended` → `next()` outside embed mode, explicit play/pause/error handling, in-memory queue and browser-local favorites/playlists/history/resume. Do not treat selected embed or attempted play as confirmed playback. |
| Manual Suno path | `src/components/HouseApp.tsx` (`Player`) | A new selection remounts the cross-origin song iframe. Next only selects; the parent does not observe confirmed Suno completion or control the iframe's play button. The iframe's autoplay allowance is not a playback API. |
| Radio | `src/components/RadioConsole.tsx`, `scripts/radio-programs.mjs`, `src/components/LocalContinuousRadio.tsx`, `scripts/radio-local.mjs` | Preset Suno stations reuse the house queue. User-selected audio already advances on native `ended` via a separate Radio-scoped element; handoff stops the competing player. Local file handles are not persisted. |
| SoundCloud | `src/components/SoundCloudShelf.tsx`, `src/lib/soundcloud.ts` | Separate official widget with a FINISH handler and continuation check; this is not a Suno integration. Preserve cross-room teardown. |
| Lab and DJ | `src/components/VizCanvas.tsx`, `src/components/InfinityLensStage.tsx`, `scripts/dj-bot-lab.mjs` | Analysis can use the house-owned native element. Preserve ambient fallback for opaque embeds and separate Backspin ownership. Existing ten-track DJ Bot fixture test is not a real Suno playback run. |

## Baseline evidence

- [Public Pages](https://michaelwave369.github.io/MoreBounceLabs/) returned HTTP 200; its entry asset name matched the fresh local Pages build (`main-DQkXWs1j.js`). This is a delivery check, not listening or production browser acceptance.
- [Exact-main More Bounce Labs checks](https://github.com/MichaelWave369/MoreBounceLabs/actions/runs/47498340305) and [Pages workflow](https://github.com/MichaelWave369/MoreBounceLabs/actions/runs/47498340423) passed on the baseline.
- Local run: 119 tests from the hosted regression command, 34 focused playback/catalog checks (overlapping), 55 app-data/auth checks, typecheck, pinned Backspin staging, Pages build, and Pages verification passed. No runtime code was changed.
- Full `npm test` on the unchanged application baseline: 334 of 342 script tests passed; eight Grok title/Open Graph wrapper assertions failed outside the hosted regression selection. Preserved as an inherited local failure, not a Suno regression. The Pages verifier requires running the existing Backspin staging command before build.

Reproduce the focused local baseline:

```sh
node --test scripts/house-logic.test.mjs scripts/suno-import-2026-11.test.mjs \
  scripts/lobby-radio-auto-albums.test.mjs scripts/radio-local.test.mjs \
  scripts/soundcloud-archives.test.mjs scripts/dj-bot-core.test.mjs
```

## Next gates

1. **R01:** qualify what the official Suno connector and externally supported playback contracts actually offer; verify metadata only until a supported playback path and rights are established. No private data or provider URLs in the Pages build.
2. **R02:** build a fixture-first normalized metadata projection with explicit public allowlisting and separate private state. Never overwrite curated albums, infer audio entitlement from visibility or mistake a song-page URL for media.
3. **R03–R04:** reuse `engine.ts` and `playbackSource` for supported sources. Keep separate provider capability flags and an active-session token so late completion cannot double-skip or move a different queue. Keep the local Radio lane as the first already-supported path. For real acceptance require one gesture, ten observed starts, ten observed ends and nine transitions, with no duration-based inference. Preserve manual embeds and honest play-blocked/error status.
4. Only after field checks and further approval consider a public host or backend. Removing this note reverts R00; there is no app behavior or data to roll back.
