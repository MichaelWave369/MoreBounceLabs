# R07 — Deployment decision: static site, local audio first

Reviewed December 18, 2026 against R06 merge
`a1171c842a23f8eb40ffc8a08c6f51443429704f`.

## Decision

Keep the public React frontend on GitHub Pages. Qualify **Path D** first: a
listener explicitly chooses authorized local audio, presses Play once, and
the queue advances on actual media completion. Keep the existing official
Suno embeds and SoundCloud player for provider playback. Neither a local
fixture nor a shareable Suno link counts as a public Suno album playing
continuously inside MoreBounceLabs. No deployment or spending is authorized
by this decision.

| Path | Decision | Evidence required to change it |
| --- | --- | --- |
| A. Official playlist player | Keep existing embeds and links; do not label the Suno embed a continuous playlist | Official documented multi-track embed contract for this use and a browser pilot. [Suno's playlist notes](https://suno.com/release-notes/playlists) document shareable links, not this embed contract. |
| B. Official secure stream | Blocked; no backend or provider account changes | Written support for existing tracks and the intended public audience, permitted authorization/redistribution, byte ranges, origin support, expiry, errors, rate limits and costs. The [MCP FAQ](https://help.suno.com/en/articles/14486145) covers assistant authorization/creation, not a production public stream contract. [R01](MOREBOUNCE_CONTINUOUS_R01.md) did not establish one. |
| C. Artist-controlled host | Best candidate for public in-site continuity when approved; no host chosen | Track-by-track rights and explicit publication approval, stable owned HTTPS media, MIME/range/CORS checks from the real Pages origin, one-track pilot, then a real ten-track run. No inherited rights from metadata visibility or account tier. |
| D. Local-only | Selected for R08 field qualification | Real-device continuity and save/restore/interrupt tests. R04's ten-track run was synthetic Chrome input; it does not prove production/mobile behavior. |

## Security and privacy review

- Pages builds the separate static entry points using `vite.pages.config.ts`.
  It copies `public/` and uploads `dist-pages`; neither the server build
  nor the local-only file inputs are a publishing boundary. Treat **every
  file in public/ and every exposed build setting as public**. A client
  bundle is not a place for a Suno token, OAuth refresh token, signing key or
  private/bearer media URL. Existing hosted Pages permissions and workflows
  stay unchanged; a draft does not trigger the main-branch Pages push job.
- R02's public projection denies private/unknown visibility and requires a
  separate approval to project public metadata. It is **not wired into the
  Pages build or the handwritten catalog**. Manual catalog changes still
  require public-only review. Explicitly exclude private track titles, IDs,
  artwork, membership and account details from commits, bundles and logs.
- The existing catalog still contains legacy clip locators. They are
  public catalog strings, not approved stream endpoints; the house
  routes those recognized sources to provider embeds and R05 admits zero
  native tracks from this production catalog. Do not fetch them to test
  continuity or expand the exception list to bypass provider restrictions.
- Local-file Radio and the scope use temporary browser-owned audio URLs.
  They do not persist bytes, absolute paths or object URLs. House history
  stores catalog references and position in local browser storage, not an
  encrypted vault. Provider embeds make their own requests; do not claim
  the entire website is offline or anonymous.
- If Path B is ever authorized, keep provider credentials server-side,
  limit credentials and applicable public media by scope, redact logs,
  rate-limit requests and reject redirects outside approved hosts. Do not
  persist signed media in the client or proxy undocumented endpoints. A
  policy switch or revert must restore existing embeds/local playback
  without changing the catalog. Revoke credentials and purge copies if
  anything private is accidentally published; reverting a commit alone
  cannot recall a disclosed secret.

## Observations and costs

- Exact merged R06 Core and Pages checks passed. Rebuilt locally with
  `python3 scripts/stage-backspin96.py && npm run build:pages && npm run verify:pages`.
  The output had 76 files, 12,809,264 bytes and the same R06 JS asset
  `main-DTOgc92M.js`. Catalog: 46 albums, 728 placements, 344 legacy
  `src` fields. Bounded artifact checks found no audio file extensions,
  source maps, environment/credential filenames, known connector/adapter
  markers, common token/private-key prefixes, or common signed-URL
  markers. This is a targeted review, **not** a general secret-scan or
  security certification. No live media request was made.
- Paths A and D add **$0 in new infrastructure commitments** under this
  decision: no audio server, storage subscription, generation credits or
  media relay added. Existing site usage and provider Terms still apply.
  [GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)
  describe a 1 GB published-site limit and a soft 100 GB monthly bandwidth
  limit. Pages is the frontend, not the proposed audio origin.
- For illustrations only, a 160–320 kbps stream uses about 72–144 MB per
  listening hour (decimal), or 72–144 GB at 1,000 hours, before overhead,
  retries and preloads. C would add origin storage/egress and potentially
  request costs; B adds those plus server/operations and any vendor fees.
  No prices, free-tier guarantees or load capacity were established. Get
  an approved cap and cost quote before enabling either.

## Rollback and R08 entry

R07 is documentation only; a revert removes this decision record without
changing any runtime. R08 can test the D lane with harmless synthetic or
explicitly provided authorized local files on the actual target browsers.
Observe each start/end and room handoff, record locking/background and
Media Session separately, verify restart and visibility controls, and
retain the fixture-vs-live distinction. If no authorized public source is
available, public one-click music remains unqualified, regardless of R08's
local results.
