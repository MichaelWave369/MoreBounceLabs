# MoreBounce Continuous R03 — audio source adapters

Baseline: R02 merged at `a3d8b17a53df9e82fe5dc98bbc18323e1a8ace6f`.
R03 puts provider capabilities at the same boundary that picks the existing
player. This is not a new queue engine or a provider integration credential.

| Source | Play/pause, seek, duration, volume | Completion | Advancement | Audio analysis | Background |
| --- | --- | --- | --- | --- | --- |
| Official Suno embed | Provider UI only, as exposed by the embed | Not exposed to the house | Manual in house | No | Browser/provider dependent |
| Official SoundCloud playlist | Provider UI only for these controls | Widget FINISH after READY | Existing widget behavior and event-based recovery attempt; browser may require Play | No | Browser/provider dependent |
| Reviewed artist-hosted HTTPS | Native transport after successful load/decoding | Native ended | Existing house native queue | Optional Web Audio, subject to browser and host CORS | Browser dependent |
| Existing catalog HTTPS native path | Same native mechanics; not evidence of artist authorization | Native ended | Existing house native queue | Optional Web Audio | Browser dependent |
| User-selected file | Native local player after successful decoding | Native ended | Existing local radio queue | Not connected to the house visualizer | Browser dependent; no lock-screen qualification |
| Suno direct streaming | Disabled | No | No | No | No |

The artist-hosted code-owned exact URL list is empty in this release. No new
remote track is published. A legacy native route is not elevated to checked
rights by its scheme, a flag in metadata, or a successful decode. Adding
artist-hosted tracks requires authorizing the media and confirming real MIME,
CORS and range behavior with the target browser. The R02 catalog bridge
remains metadata-only and is not imported by any player.

Local radio mints an object URL only from a selected, accepted File. Stop,
replacement and teardown keep local disposal with the player that owns the
element. No upload or persistence of local audio is introduced. The house,
SoundCloud, and local radio retain their existing ownership and handoffs.
No time-based fake completion or attempt to bypass browser gesture policies
was added. Native duration/seek require media metadata and seekable media,
not a catalog estimate. Runtime rejection remains possible (codec, autoplay,
connection, CORS).

## Verification

- `npm run typecheck` and the selected hosted regression command in
  `.github/workflows/ci.yml` (129 tests). The adapter fixtures test exact
  reviewed locators, legacy separation, provider readiness, blocked paths and
  idempotent file URL disposal. The old local source safety assertions follow
  the operations into the adapter; they still forbid remote fetch behavior.
- `python3 scripts/stage-backspin96.py && npm run build:pages && npm run verify:pages`.
- `node scripts/soundcloud-navigation.browser.mjs` exercises the actual
  static React build. The local fixture is generated WAV silence; it checks
  decoded duration, advancing media time, stop, and object URL revocation.
  SoundCloud and Suno embeds are simulated; live provider audio is not used.
  An optional `MBL_CHROMIUM_PATH` selects an existing Chromium-compatible binary.
- No public catalog edits, dependency changes, or CI workflow changes. This is
  not evidence for ten real tracks, uninterrupted mobile/background audio,
  or authorization to stream or redistribute Suno-hosted audio directly.

R04 remains separate: use observed starts and completions (not guessed
durations), verify a ten-track native queue, and report synthetic vs live
results separately.
