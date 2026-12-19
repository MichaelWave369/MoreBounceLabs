# MoreBounce Continuous R04 — confirmed completion

Baseline: R03 merge `e9c4c389f70e710dbf094860f5e06bd9592c8069`.

The persistent house audio element now advances on a trusted browser `ended`
event for the active, started source. A completion is consumed once. Buffering,
an error, a manually dispatched event, an old source and a released player
cannot advance the queue. A confirmed completion stops at the end unless
repeat is enabled. Repeat track acts on completion; the manual Next button
still moves on. Shuffle rearranges the upcoming queue instead of picking an
unbounded stream of random entries. Album and saved-playlist play retain their
existing entry points. Adding an album or song queues it without starting
playback. **Play next** inserts after the active item. Queue reordering stays in
the Desk.

The player reports buffering and keeps the failed item for retry or manual
Next rather than silently skipping. A browser autoplay denial asks for a tap.
A native failure may still fall back to that song's official Suno embed;
its own Play control is required. The app does not estimate when any song
ends. Next-track preloading is intentionally off. Listening history, queue
identifiers, cursor and position are local to the same browser, with a 2,000
item bound on full-queue restore and no serialized media URLs. Resume
requires a user click and validates the saved identifiers against the current
catalog. Clearing browser storage clears this history.

## Reproduce

```sh
npm run typecheck
python3 scripts/stage-backspin96.py
npm run build:pages
npm run verify:pages
npx playwright install chromium
node scripts/soundcloud-navigation.browser.mjs
```

The existing hosted browser smoke calls the new test without modifying the
workflow. Use `MBL_CHROMIUM_PATH` if using a separate installed Chromium
binary. The acceptance run serves the real compiled app with a synthetic
catalog and intercepted WAV responses. It uses a single real click and observes
one native element, ten browser-confirmed starts, ten real completions, and
nine automatic transitions, in order. The ten-track run does not override the
native play method. The negative run separately injects HTTP 503 and an
autoplay rejection; it also checks a forged end event, cold restore, and queue
editing after reload. The existing simulated SoundCloud/Suno navigation and
the local selected-WAV smoke are separate coverage.

No new public media, catalog changes, dependency changes or workflow changes.
No real Suno-to-Suno advancement, live artist-hosted series, uninterrupted
background or mobile playback is qualified by this rung.
