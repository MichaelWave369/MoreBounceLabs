# R06 — Native audio scope in Visual Lab

Baseline: R05 merge `cf34caed17500ace274fffe64aef63002bba7486`.

Open **Lab → Native audio scope**, select an audio file you’re authorized to
play, and click **Play in scope**. The source is the selected File only, with
a temporary object URL. File selection alone does not play or create an
audio graph. Playback passes through one Web Audio analyser to the output.
Stop, completion, collapse and navigation dispose of the URL and close the
context. Starting the scope releases the house player; its transport and
shortcuts are unavailable while the scope owns Lab audio.

The spectrum, waveform and frequency-band meters show real analyser samples.
Visual intensity changes display gain only, not audio volume. The pulse cue
is a simple onset heuristic and timestamp, not verified beat tracking or BPM.
Reduced-motion mode removes animated plots and lowers sampling frequency.
The meters are relative display magnitudes, not calibrated acoustic levels.

InfinityLens remains the only fractal renderer. The scope is a separate SVG
and meter readout, not the old VizCanvas. The bridge still carries
scene/palette commands only. No samples, spectra, file information or timing
are sent across the bridge. No capture from Suno, SoundCloud, a microphone,
system audio, or any cross-origin iframe. Artist-hosted media analysis has
not been field-qualified. No new public media, dependencies or workflows.

## Reproduce

Run TypeScript, the selected regression suite in `.github/workflows/ci.yml`,
the canonical staged Pages build and verification, and
`node scripts/soundcloud-navigation.browser.mjs` using Playwright Chromium.
The R06 browser fixture uses a generated 125 Hz local WAV, tests nonzero
bass-dominant signal, verifies waveform and spectrum output, and observes
the actual Web Audio context close on Stop. The InfinityLens stand-in
continues to receive its existing scene commands; no external audio is
requested. Mobile/background behavior and real music beat accuracy are
outside this evidence.
