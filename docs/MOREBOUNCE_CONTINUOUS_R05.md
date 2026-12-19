# R05 — Continuous native Radio stations

Baseline: R04 merge `0f7d7f50e9d619e40322d63d1f98979b68cd54a4`.

The Radio room keeps its five illustrated presets, the official Suno embed,
and local-file radio. A separate Continuous stations panel previews album,
curated preset, genre, shuffled catalog, favorites, recent additions and saved
station queues. Edit or shuffle the preview, optionally loop it, or save it
as a station in this browser's existing playlist storage. Preview and save
do not start audio. The house player owns active native playback; upcoming
tracks can be reordered in Radio or in the Desk. A station won't silently
fall back to an embed. Looping uses the same confirmed-completion rules as R04.

Genre and added-date views use explicit catalog fields only, with no inference
from names, year or description. Saved and curated rows are checked against
the current catalog. Native candidates indicate transport support, not rights,
working URLs or successful decode. The shipped catalog is unchanged and has
no eligible native audio today. Use existing local-file radio to listen
continuously to audio you own or are authorized to play. Sync with a Suno
playlist is explicitly unavailable: no connector call, credentials, network
sync, publication or external catalog account changes.

## Reproduction and evidence

Use the selected regression suite from `.github/workflows/ci.yml`,
`npm run typecheck`, and the canonical Backspin staging, Pages build and
Pages verification. Run `node scripts/soundcloud-navigation.browser.mjs` with
Playwright Chromium. The R05 case injects a tiny tagged fixture catalog and
intercepted synthetic WAVs, edits and saves the station without playing audio,
reopens it after reload, and observes 2 → 1 → 2 on one shared native player.
R04 still separately verifies ten real browser starts and completions on
synthetic WAVs. Existing SoundCloud and Suno navigation fixtures simulate
the providers. No live authorized remote playback, mobile background
behavior, or Suno sync was qualified.
