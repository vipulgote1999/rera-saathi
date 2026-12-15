# RERA Saathi product hardening — design

**Date:** 2026-12-15 · **Status:** approved direction (user: "in-depth product, win 1st prize,
minimal code changes, subagent-driven, parallel lanes"), competitor matrix pending final scan.

## Intent and why

RERA Saathi is already a strong Open Agentic Web entry (117 tests, clean conformance builds,
live Maestro/Lighthouse evidence). The remaining work is not more surface area — it is
removing every place where a judge's first two minutes, or a careful reviewer's first hour,
finds a crack, and making the "callable by any agent" claim literally true end-to-end:
hosted MCP endpoint, outbound webhooks, WebMCP, A2A card, bridge — all live, all honest.
Plus a product film (HyperFrames) that makes the core insight legible in 74 seconds.

Judging is equally weighted across Technological Implementation (tie-break #1), Design,
Potential Impact, Quality of Idea, deadline 11 Jan 2027. Every task below is justified
against those four.

## Evidence base (verified this round)

- **ASR junk row (P0):** `guidanceForArea("Baner"|"Kharadi"|"Wakad")` returns
  `residentialFlatsPerSqm.min = 4` → rendered/authoritative as **₹0–₹9,221/sq ft**.
  Root cause: `tools/extract-asr.py::parse_rates` keeps the portal's sample row;
  `js/area-rates.js` takes min over all rows; the existing test asserts ordering only.
- **MCP parity gap (P0):** `mcp/server.mjs` searches only the 5 curated `PROJECTS`;
  `search_projects{Wakad}` → 0 while the site returns 19. README/tool descriptions overstate.
- **Hosting:** no host credentials on this machine (no vercel/wrangler/render env).
  Vercel Hobby adapter (~35 lines reusing exported `handleRpc`, `mcp/server.mjs` untouched)
  is the recommended path: $0, ~0.3–1 s cold start, real Node semantics. Render blueprint
  currently defaults to a **paid** plan (missing `plan:`); free = ~50 s cold start.
  Cloudflare Workers free CPU (10 ms) cannot absorb the 2 MB snapshot import.
- **Webhooks:** none exist. A static Pages site cannot receive webhooks — honest scope is
  outbound-only from the hosted MCP server (HMAC-signed, env-gated, fire-and-forget).
  An inbound ring-buffer on serverless would be per-instance fiction → ruled out.
- **Snapshot reproducibility:** `tools/build-snapshot.mjs` needs a CSV that is not committed
  and has no fetch/checksum path. Pune-only (12,963 of 57,146 rows) while branded MahaRERA.
- **Smaller verified seams:** `index.html` "Locality pulse" heading has no i18n key;
  `js/rera-page.js` interpolates dataset strings into `innerHTML` unescaped (latent XSS,
  dataset is clicks away from refresh); Android manifest has `allowBackup="true"` (API key
  in localStorage → backed up) and blanket `usesCleartextTraffic="true"`;
  `tests/e2e-mock-chat.mjs` CDP harness is not wired into CI; no test imports `rera-page.js`.
- **Video:** `product-launch-video` skill is retired → `--skill=hyperframes` +
  `references/types/launch.md`. Chrome blocker on this machine is worked around with
  `HYPERFRAMES_CACHE_DIR=$HOME/.hf-cache` (verified). No HeyGen sign-in → no-VO,
  SFX-only sound plan (19 bundled SFX available). Motion per `hyperframes-animation`
  (2–4 atomic rules/frame, pre-calculated constants — the timeline extension is
  `xo=542→xr=560` of 600 units, so the payoff frame rebuilds the SVG live and punch-ins).

## Goals

1. Zero judge-visible falsehoods: every number, tool result, and parity claim on the site,
   in agents, and over MCP is true against the shipped data.
2. The hosted MCP endpoint live at a public URL, wired into `agent-mcp.json`,
   `agent-manifest.json`, and the network descriptor — flipped only after a 200 verify.
3. Outbound webhooks from the MCP server (HMAC, env-gated) with tests; documented honestly.
4. Snapshot reproducible from the repo (fetch + checksum + build), widened beyond Pune
   within a lazy-chunk size budget.
5. A 74-second HyperFrames product film (storyline A "Four Months") built from real UI
   plates, linked from README/SUBMISSION as a *supplement* to the entrant-on-camera video.
6. Cheap credibility sweep: i18n key, HTML escaping, Android manifest hardening, CI wiring
   for the E2E harness (only if it stays reliable).

## Non-goals / anti-goals

- No refactor of `js/rera-page.js` (779 lines) — test coverage mitigates, structure stays.
- No backend, accounts, live MahaRERA scraping, verdicts/scores, or fabricated price data —
  the existing honesty rules are the moat; nothing below weakens them.
- No inbound webhook receiver, no "available:true" before a live 200, no dependency additions
  to the static site (zero-dep is a feature), no Remotion scaffold (reference craft only).
- Anti-goal: a longer feature list. A shorter, fully-true list wins.

## Constraints (binding on every task)

- **Minimal diffs.** Fix at the smallest seam (lookup filter, adapter file, one manifest line).
- **Atomic commits:** one file per commit by default; explicit `git add` paths; repo style
  (`feat:`/`fix:`/`test:`/`docs:`/`chore:` prefixes, imperative).
- **Zero new npm dependencies** in the site and MCP server.
- **Fail-closed honesty:** unknown stays unknown; placeholders in the film are labelled;
  ephemeral webhook buffer claims are never made.
- **One heavy job at a time** (renders, snapshot builds serialized; nothing alongside Gradle).
- Existing patterns win: pure tested helpers in `js/`, Node-importable; `node --test` suite
  must stay green after every task; network rebuild via official `build_network.mjs --check`.

## Approaches considered

| # | Approach | Trade-off | Verdict |
|---|---|---|---|
| A | Polish-only (fix P0s, submit as-is) | Safe, fast; leaves "hosted MCP" claim false and no film | Rejected — leaves the #1 tie-break surface (Tech Implementation: live MCP door) unproven |
| B | **Product hardening: P0 fixes + hosted MCP + outbound webhooks + reproducible/widened snapshot + HyperFrames film + credibility sweep** (this design) | More lanes, but each is minimal-diff and independently revertible; video is isolated in `videos/` | **Chosen** |
| C | Platform rebuild (workers backend, accounts, live registry sync) | Months of work, breaks zero-key/static honesty story, high risk in 4 weeks | Rejected |

## Lanes (each independently valuable, parallel-safe by disjoint file sets)

1. **Correctness (serial, first):** ASR junk filter + extractor guard; MCP snapshot-backed
   tools; MCP hardening (body cap, 405, protocol clamp); `render.yaml` plan fix.
2. **Hosted door:** `api/mcp.mjs` Vercel adapter + `vercel.json` + provider-agnostic webhook
   dispatch in `mcp/server.mjs` (env-gated). Human runs `npx vercel login` + `--prod`
   (one-time); only then flip availability flags + network descriptor + rebuild.
3. **Data:** fetch+checksum script for the AskRera CSV; widen snapshot districts
   (Pune + Thane + Mumbai City/Suburban + Nagpur + Nashik) under a ≤ ~6 MB lazy chunk;
   re-verify search caps and tests.
4. **Credibility sweep (each its own commit):** i18n key; `esc()` on dataset interpolations;
   Android `allowBackup=false` + scoped cleartext; CI wiring for `e2e-mock-chat.mjs`.
5. **Video (`videos/rera-saathi-launch/`, HyperFrames `launch.md` workflow):** storyline A,
   no VO, SFX-only; capture live site + driven Playwright walkthrough for state plates
   (receipt/consent/peer loading states; chat labelled placeholder — no BYOK key here);
   5 frame-workers × 2–3 scenes; gates G0 (storyline, auto-approved by ruling) → G1 posed
   stills → G2 check/snapshot review → delivery render (`≤ ~25 MB`); link from README +
   SUBMISSION as supplement.
6. **Submission:** README/VERIFICATION/IMPROVEMENTS updates last, after every claim is true.

## Rulings already taken (user pre-approved autonomous execution)

- **Storyline A adopted** over B/C (opens on the buried-date-pair bug, real UI only,
  strongest on Tech Implementation) — cost if wrong: re-cut, storyboard is cheap to change.
- **KK Tathastu stays the real public record** (already live; dataset row corroborates it
  exactly) — cost if wrong: film plates re-captured; `docs/SUBMISSION.md` flag remains.
- **HyperFrames is the video framework; Remotion is craft reference only** — cost if wrong:
  none structural, both are HTML-timeline ideas.
- **Outbound webhooks only** — cost if wrong: inbound agents must poll; documented, not hidden.
- **Vercel Hobby is the primary host** (pending human login) — cost if wrong: adapter is
  ~35 lines, Render blueprint remains the fallback.

## Competitor findings (survey of 141 live entries, 2026-12-15)

Field facts that shape the plan: 9 sites declare hosted MCP (all 9 answered live);
**0 of 141 have bridge + A2A card + WebMCP + hosted MCP together** — hosting ours
makes RERA Saathi the only one. We are 2nd-highest action depth (17), the only
Android companion, the only 3-language (two Indic scripts) site. Top rivals:
Jeonse Guard (same philosophy, sells impact in 5 s), Soi (best design, verbatim-quote
rigor), FlightRights Desk (live `/mcp`, labelled scenario presets). Adopted from the
survey: hosted MCP with `instructions` + `readOnlyHint` annotations (Atlas/FlightRights
recipe), one-click example + scenario chips, hero stat with dated source (verified
above: 44.5% extended, median +12 mo), capability pills + limits line, judges/developers
links, district-widened snapshot. Deferred with reasons: ECDSA receipt signing (would
fork the sealed format), second peer Rules Desk (verbatim legal quotes need verified
official text — stretch only), 2→4 agents (front instructions already 4,995/5,000 chars),
embeddable web component, full landing restructure (minimal-diff constraint).

## Scheduled data refresh (user request, 2026-12-15)

Static data is the top staleness risk. Design: GitHub Actions cron every 3 days
(`.github/workflows/refresh-data.yml`, `workflow_dispatch` too) that re-downloads the
AskRera CC BY CSV from its stable URL (`/data/maharera-registered-projects.csv`, 8.8 MB,
verified 200 + CORS `*`), compares sha256 against `tools/snapshot-csv.sha256`, and only
when changed: rebuilds `js/snapshot-data.js` (configured districts), rebuilds RESIDEX
(`tools/build-residex.mjs`, quarterly source — hash-gated by the same diff check),
regenerates the hero-stat block (`tools/update-hero-stat.mjs`), runs `npm test` + both
network `--check`s, and bot-commits the changed generated files + pin to `master`
(single logical "data" commit; `permissions: contents: write`, serialized concurrency).
Unchanged data ⇒ no commit, no churn. **Not scraping**: MahaRERA/eASR portals are never
scraped on a schedule (robots/ToS/fragile ASPX, established in rounds 19–23); ASR
guidance revisions are annual (Ready Reckoner) and stay a manual
`tools/extract-asr.py` run. Direct-to-master bot commits are chosen over PRs for a
3-day cadence on a solo hackathon repo — cost if wrong: a bad data build would need a
revert; mitigated by the test gate before commit and `git revert` discipline.

## Human-only items (cannot be done from this machine)

`npx vercel login` + deploy (or choose Render/Fly); webhook receiver URL/secret if a live
demo receiver is wanted; BGM catalog access (`hyperframes auth login`) or accept SFX-only;
Devpost form, on-camera video, Otari claim, NANDA registration, upstream PR #207 merge.
