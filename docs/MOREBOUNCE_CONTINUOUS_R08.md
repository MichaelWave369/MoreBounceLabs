# R08 — Browser and device qualification

Baseline: R07 merge `ec5dbbc90260ba2d754d4b91a0612c274fb345e4`.
Path D is the user-selected file player in Radio. The house native queue and
official provider embeds are separate lanes. Passing one does not qualify
the others.

## Release disposition

**Candidate ready for physical-device field testing, not production-qualified
continuous playback.** Desktop Chrome for Testing and a Chromium Pixel 7
touch profile are lab runs. None establish Android/iOS audio focus, browser
background policy, lock screen behavior, or OS media keys. No credentials,
downloads from music providers, production patches, playlists or hosting
were changed during the test.

| Target | Result and scope |
| --- | --- |
| Linux Chrome for Testing 151.0.7922.34 | Actual native decoding of ten local synthetic files after one click; observed ten starts, ten endings and nine transitions (8.80 s). Also ran the house player, fault, reload, R05 station, scope, and room navigation regressions. |
| Pixel 7 touch profile, same Linux Chromium | Ten starts, ten endings and nine transitions in 8.87 s after one emulated tap. Not Android Chrome running on Android. |
| Linux Firefox 155.0, Playwright | Blocked before app launch: executable reported that it could not find the isolated profile folder. A separate workspace temp path gave the same result. No app behavior measured. |
| Linux Microsoft Edge 142.0.3595.94 | Blocked before app launch: the process singleton socket was denied by the executor. No app behavior measured. Does not qualify Windows Edge. |
| WebKit 26.6 with iPhone 13 profile | Blocked at launch by missing GTK 4 and Graphene host libraries. Linux WebKit also would not establish real iOS Safari behavior. No system dependencies installed. |
| Physical Android, physical iPhone Safari | Not run. Foreground, background, screen locking and interruptions all remain open. |
| OS Media Session controls | Native player code registers optional handlers. Headset/notification-center/lock-screen dispatch not witnessed. |
| Public Pages | Read-only HTML returned the same R07 baseline asset as the pinned local rebuild (`main-DTOgc92M.js`). The cleanup fix below is a new candidate, not a live publication. No public audio was fetched by this check. |

### What the lab witnessed
- Two-minute candidate run, desktop Chrome: ten 12-second files, ten
  starts, ten completions and nine automatic transitions in **121.01 s**.
  The same run passed file re-selection and stopped the original player
  on navigation. This is not the pending 30-minute physical-device test.

- A new regression retained the original Radio element, switched to Lobby
  while it was moving, then checked it was both paused and detached from
  its source. It timed out on the inherited build. React can clear the
  live ref before passive effect cleanup; cleanup now retains the element
  owned by that mount. The regression requires paused state and no source
  on the same element, not just removal of the UI. Passed after the fix on
  desktop Chrome and the Pixel 7 touch profile.
- The local lane keeps audio in tab memory and deliberately requires file
  re-selection after a reload. The separate house native fixture restores
  catalog queue and position after reload and requires a new Play action.
- Native HTTP 503 and injected autoplay denial hold the house queue rather
  than faking a completion; manual retry/Next recovered in the fixture.
  This is not physical loss-and-return of a mobile network connection.
- Private/unknown visibility refusal from the R02 projection and playback
  separation from R03 remain covered in the selected unit suite. R07's
  Pages boundary still applies to manually edited catalog files. Existing
  SoundCloud and Suno embeds use mock fixtures; the staged Backspin room
  was tested through its existing navigation checks, not with actual music.
- The local-file browser test aborts outbound requests; the only loopback
  resources are the staged app and its public static files. It does not
  instrument unrelated browser/background OS traffic. The observed outbound
  attempts were cover art and a stylesheet, not audio transfers.

## Reproduce in a clean checkout

Stage Backspin, typecheck and build Pages as in R07. The selected hosted
regression command stays unchanged. The existing browser-smoke entry
point now additionally runs the local-file acceptance test on Chromium;
there are no new CI workflows.

```sh
node scripts/soundcloud-navigation.browser.mjs
MBL_LOCAL_ONLY=1 MBL_PROFILE='Pixel 7' node scripts/soundcloud-navigation.browser.mjs
MBL_LOCAL_ONLY=1 MBL_LONG=1 node scripts/soundcloud-navigation.browser.mjs
MBL_LOCAL_ONLY=1 MBL_BROWSER=firefox node scripts/soundcloud-navigation.browser.mjs
MBL_LOCAL_ONLY=1 MBL_BROWSER_PATH=/path/to/msedge node scripts/soundcloud-navigation.browser.mjs
MBL_LOCAL_ONLY=1 MBL_BROWSER=webkit MBL_PROFILE='iPhone 13' node scripts/soundcloud-navigation.browser.mjs
```

Use existing Playwright-compatible binaries, or install workspace-local
test browsers through your normal process. `MBL_BROWSER_PATH` can pin a
binary. The script does not install missing host dependencies or change permissions.
The long option changes each of the ten local files from 0.8 s to 12 s.
Both runs use generated low-amplitude tones, not artist material.
Remove this commit to restore the previous test suite and teardown
behavior; there is no schema, persistence migration, policy or catalog change.

## Physical field card (not executed)

1. Record OS, browser version, exact build asset, foreground/background
   state and output route. Start with ten numbered short, authorized local
   files. Open Radio → Continuous Radio · Local Audio. Select all ten,
   turn Repeat off and press Play once. Record ten actual starts/endings,
   nine automatic transitions, any unrequested prompts and any skips.
2. Switch to Lobby while a track is sounding; confirm sound stops. Restart
   with local files, switch apps, then lock the screen. Record audio,
   supported OS controls and elapsed time in each case. Distinguish pause,
   intentional stop, buffering and missed transition; do not infer from UI
   alone. Try one benign interruption such as headphones disconnecting.
3. After the site is loaded, take the device offline during local playback;
   do not conflate that with opening a fresh offline page. Restore network
   and verify no automatic upload, skipped files, or double starts. Reload
   and verify local files need re-selection. Test native catalog resume
   separately only when a source is explicitly authorized and available.
4. Do a 30-minute foreground session, plus at least two lock/unlock
   cycles. Record results with timestamps and browser/version, not personal
   titles or full URLs. Test sound and teardown in existing Suno/SoundCloud
   and Backspin only within the user's rights. Treat background playback
   and controls as browser-specific, not prerequisites for foreground use.

A production statement must keep browser, source, observed result and
environment together. Public Suno-to-Suno automatic advancement stays
unqualified until there is an authorized public source; this report cannot
close that gate.
