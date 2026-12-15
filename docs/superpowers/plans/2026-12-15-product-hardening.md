# RERA Saathi Product Hardening Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove every judge-visible falsehood, make the hosted-MCP + webhook door live and honest, keep registry data fresh via a scheduled 3-day refresh, and ship a 74-second HyperFrames product film — all with minimal diffs.

**Architecture:** Four file-disjoint lanes in separate git worktrees, merged sequentially by the controller: **A** correctness + MCP server/hosting (mcp/, js/area-rates.js, android/, CI), **L** landing legibility (index.html, js/rera-page.js, js/i18n.js, js/registry-data.js helpers), **C** data pipeline (tools/, generated data, refresh workflow), **V** video (videos/rera-saathi-launch/ only). Each lane: one implementer subagent (TDD, atomic per-file commits), controller lane-review, fix loop, then merge.

**Tech Stack:** Zero-dep Node ≥22 ESM (`node --test`), official `tools/build_network.mjs`, Vercel serverless adapter (hosting), GitHub Actions cron, HyperFrames (`--skill=hyperframes`, launch workflow).

**Spec:** `docs/superpowers/specs/2026-12-15-product-hardening-design.md`

## Global Constraints

- Minimal diffs; fix at the smallest seam. No refactor of `js/rera-page.js` structure.
- Zero new npm dependencies in root `package.json` site/MCP code (video lane's own `videos/` package.json is exempt).
- Atomic commits: one file per commit by default, explicit paths, prefixes `fix:`/`feat:`/`test:`/`docs:`/`chore:`; never `git add -A`. A data-refresh commit may contain the generated data file(s) + sha pin + hero-stat block as one logical change (state why in body).
- `npm test` (117 baseline) + both `build_network.mjs --check` green after every task; TDD: watch the new test fail first.
- Fail-closed honesty: no `available:true` before a live 200; no fabricated data; ASR = guidance not market price; webhooks outbound-only, HMAC-signed, env-gated (`WEBHOOK_URL` unset ⇒ inert).
- Never scrape MahaRERA/eASR/InspectRERA. Data sources only: AskRera CC BY 4.0 CSV, NHB RESIDEX endpoint, official eASR (manual only).
- One heavy job at a time: renders, snapshot builds, Gradle builds serialized; never parallel with each other.
- Commit messages name exactly one change; body states why if >1 file.

## Review Focus

1. ASR guidance for any shipped area returns min ≤ 0 ₹/sqft → junk rows must be filtered everywhere (UI + agent `rows`), tested across **all** areas, not sampled ones.
2. MCP `search_projects` parity with site search for the same query (snapshot-only regNo resolves; curated KK record still supersedes its snapshot row).
3. Webhook dispatch must never fail or delay a tool response beyond ~1 s, must fire exactly once per `tools/call`, never on `initialize`/`tools/list`, and its payload must contain no project arrays/PII.
4. Scheduled refresh must be a no-op (zero commits) when the CSV sha is unchanged, and must not commit when tests fail.
5. Hosted-endpoint flip: `agent-mcp.json`/`agent-manifest.json` may only claim availability after `curl` verifies `tools/list` + one `tools/call` on the production URL.

---

## Lane A — Correctness + MCP server/hosting

### Task A1: ASR junk-row filter

**Files:**
- Modify: `js/area-rates.js` (`guidanceForArea`)
- Modify: `tools/extract-asr.py` (`parse_rates` guard)
- Test: `tests/area-rates.test.mjs`

**Interfaces:**
- Consumes: `ASR_AREAS` rows `{subdivision, openLandPerSqm, residentialFlatsPerSqm, ...}` from `js/asr-data.js`.
- Produces: `guidanceForArea(query)` returns only sane rows in `rows`; ranges computed over rows with finite `residentialFlatsPerSqm >= 1000` (₹/sqm floor: real zone guidance is tens of thousands; junk sample row is 3–4). `subZones` counts sane rows only.

- [ ] Step 1: Write failing test — for each of Baner, Kharadi, Wakad: `residentialFlatsPerSqft.min > 0`; iterate **all** `ASR_AREAS`: guidance non-null ⇒ min per-sqm ≥ 1000, every returned row sane.
- [ ] Step 2: Run `node --test tests/area-rates.test.mjs` → FAIL (min = 4 today).
- [ ] Step 3: Filter in `guidanceForArea` before ranges/`rows`/`subZones`. In `extract-asr.py::parse_rates`, skip rows whose flat rate is missing/non-numeric or < 1000 (portal sample-row guard).
- [ ] Step 4: Run test → PASS; run full `npm test` → PASS; `python3 -m py_compile tools/extract-asr.py`.
- [ ] Step 5: Commit `js/area-rates.js` ("fix: filter portal sample rows out of ASR guidance ranges"), then test file ("test: pin ASR guidance sanity for every shipped area"), then `tools/extract-asr.py` ("fix: extractor skips sample rows with implausible rates").

### Task A2: MCP server searches the full snapshot

**Files:**
- Modify: `mcp/server.mjs` (imports, `search_projects`/`check_project` execute)
- Test: `tests/mcp-server.test.mjs`

**Interfaces:**
- Consumes: `decodeSnapshotRow(tuple)` + `SNAPSHOT_ROWS` from `../js/snapshot-data.js` (tuple layout in `tools/build-snapshot.mjs` header), `searchSnapshot(list, text)`, `findIn(list, query)` from `../js/registry-data.js`, curated `PROJECTS` (supersedes snapshot row on same regNo, same rule as `mergedProjects`).
- Produces: module-level merged snapshot list; both tools search it; tool descriptions unchanged.

- [ ] Step 1: Write failing tests — `search_projects{query:"Wakad"}` count > 0 and equals site-side `searchSnapshot` count for same merged list; `check_project{P52100080148}` still returns curated record (`demo:false` source handling unchanged); snapshot-only `P52100000168` returns `ok:true` with findings.
- [ ] Step 2: Run `node --test tests/mcp-server.test.mjs` → FAIL (Wakad = 0 today).
- [ ] Step 3: Build merged list once at module load: curated PROJECTS keyed by regNo, snapshot rows decoded and added when regNo absent. Keep import cost sane (snapshot chunk import is what the site lazy-loads; server is Node, fine).
- [ ] Step 4: Run test → PASS; full suite PASS.
- [ ] Step 5: Commit server ("fix: MCP tools search the full shipped snapshot, not only curated rows"), then test ("test: pin MCP/site search parity on snapshot-only records").

### Task A3: MCP hardening + protocol annotations

**Files:**
- Modify: `mcp/server.mjs` (`createServer`, `handleRpc`, `TOOLS` annotations)
- Test: `tests/mcp-server.test.mjs`

**Interfaces:**
- Produces: body cap 64 KiB → JSON-RPC error `-32600` with HTTP 400; non-POST on `/mcp` → 405 JSON; `initialize` result gains `instructions` (one-paragraph server guidance: snapshot-only, evidence-not-verdicts, topic-only clauses); `protocolVersion` echoes client value only if in `["2025-06-18","2025-03-26","2024-11-05"]`, else server default; each tool in `tools/list` gains `annotations: {readOnlyHint: true, openWorldHint: false}` and `inputSchema.additionalProperties: false`; Origin present ⇒ must be in `MCP_ALLOWED_ORIGINS` (comma list, default `https://vipulgote1999.github.io,http://127.0.0.1:8090`) else 403; absent Origin allowed.

- [ ] Step 1: Write failing tests for each behaviour above (HTTP-level via existing ephemeral-server harness in the test file).
- [ ] Step 2: Run → FAIL.
- [ ] Step 3: Implement minimally inside existing server structure; keep `handleRpc(msg)` sync and exported.
- [ ] Step 4: Run → PASS; full suite PASS.
- [ ] Step 5: Commit server ("feat: harden MCP endpoint — body cap, origin allowlist, 405, annotations"), then test ("test: pin MCP hardening and initialize instructions").

### Task A4: Outbound webhooks from the MCP server

**Files:**
- Modify: `mcp/server.mjs` (webhook dispatch)
- Test: `tests/mcp-server.test.mjs`

**Interfaces:**
- Consumes: env `WEBHOOK_URL`, `WEBHOOK_SECRET` (both optional).
- Produces: `export async function dispatchWebhook(event)` — no-op resolved promise when `WEBHOOK_URL` unset; else POSTs JSON with headers `x-rera-event: mcp.tool_call`, `x-rera-delivery: <id>`, `x-rera-signature: sha256=<HMAC-SHA256(rawBody, secret)>` when secret set; `AbortSignal.timeout(1000)`; never throws. `createServer` awaits dispatch (bounded) after `tools/call` only. Payload per spec §webhooks: `{event,id,ts,server:"rera-saathi",tool,ok,durationMs,args,resultSummary}` — `resultSummary` is `{findings:<n>}` for check_project, `{count:<n>}` for search, `{}` otherwise; never project arrays.

- [ ] Step 1: Write failing tests with a local `node:http` receiver on port 0: exactly one event per `tools/call`; HMAC verifies with secret, fails with wrong secret; no event on `initialize`/`tools/list`/GET `/`; unset `WEBHOOK_URL` ⇒ zero events and unchanged responses; receiver unreachable ⇒ response still 200 within 1.5 s; payload has no `projects` key.
- [ ] Step 2: Run → FAIL.
- [ ] Step 3: Implement with `node:crypto` `createHmac`; event id `evt_` + timestamp+counter (no `Date.now` concern — server runtime, not render).
- [ ] Step 4: Run → PASS; full suite PASS.
- [ ] Step 5: Commit server ("feat: opt-in HMAC-signed outbound webhooks on MCP tool calls"), then test ("test: webhook dispatch, signature, and fail-open behaviour").

### Task A5: Render blueprint free-plan fix

**Files:** Modify: `render.yaml` — add `plan: free` under the service.
- [ ] Step 1: Edit (one line). Step 2: `python3 -c "import yaml,sys; yaml.safe_load(open('render.yaml'))"` if yaml available else visual check + `git diff`. Step 3: Commit ("fix: pin Render blueprint to free plan instead of default paid tier").

### Task A6: Vercel adapter + docs (no deploy — human gate after)

**Files:**
- Create: `api/mcp.mjs` — default-exported handler using raw Node req/res API; imports `handleRpc`, `dispatchWebhook`, `TOOLS` from `../mcp/server.mjs`; same CORS/OPTIONS/405/parse behaviour as `createServer` (reuse by extracting? NO — keep server.mjs untouched beyond A2–A4 exports; adapter duplicates ~30 lines of HTTP glue, acceptable and safer).
- Create: `vercel.json` — `{ "rewrites": [{ "source": "/mcp", "destination": "/api/mcp" }] }`.
- Modify: `mcp/README.md` — Vercel steps (login → `--prod` → verify curls), webhook env table, Hobby non-commercial caveat.
- Test: `tests/vercel-adapter.test.mjs` — wrap handler in a real `node:http` server on port 0; assert GET `/` tool list, `tools/call search_projects` Wakad > 0, OPTIONS 204, oversized body rejected (adapter enforces same 64 KiB cap).

- [ ] Steps: write test → FAIL (module missing) → implement → PASS → full suite → commits: `api/mcp.mjs` ("feat: Vercel serverless adapter for the MCP endpoint (server.mjs unchanged)"), `vercel.json` ("chore: rewrite /mcp to the serverless adapter"), test ("test: exercise the Vercel adapter over real HTTP"), README ("docs: Vercel hosting + webhook env for the MCP server").
- [ ] **HUMAN GATE (controller stops lane here):** user runs `npx vercel login` then `npx vercel --prod`; controller verifies `curl` tools/list + one tools/call, then Task A7.

### Task A7: Flip availability (only after live verify)

**Files:** `agent-mcp.json`, `agent-manifest.json`, `rera_saathi.hocon`, regenerated `rera_saathi.network.json`.
- [ ] Set `available:true`, `endpoint`, `tools[]` in agent-mcp.json; `agent_mcp.available:true` + `deployment.public_mcp_facade:true` in manifest; add MCP descriptor `{"url":"https://<host>/mcp","tools":["search_projects","check_project","explain_clause"]}` to front agent `tools` in hocon (first confirm runtime support by grepping `runtime/` for MCP descriptor handling — if unsupported, stop and ledger a ruling to ship manifest-only claims).
- [ ] Rebuild: `node tools/build_network.mjs rera_saathi.hocon --manifest agent-manifest.json`; `--check` exit 0; `npm test` PASS.
- [ ] Commits per file: agent-mcp.json, agent-manifest.json, hocon+network ("feat: wire hosted MCP descriptor into the front agent network" — network.json is generated output of hocon, one logical change).

### Task A8: Android manifest hardening

**Files:** `android/app/src/main/AndroidManifest.xml`, create `android/app/src/main/res/xml/network_security_config.xml` (cleartext only for `10.0.2.2` debug host; base-config denies cleartext), release/debug config as needed after reading build types.
- [ ] `android:allowBackup="false"`; scoped cleartext replaces blanket `usesCleartextTraffic="true"`.
- [ ] Verify `./gradlew assembleDebug` BUILD SUCCESSFUL (serialized heavy job).
- [ ] Commits: manifest ("fix: exclude WebView storage from Android backup"), network config ("fix: scope cleartext to the debug emulator host only").

### Task A9: Wire E2E mock-chat harness into CI

**Files:** `.github/workflows/ci.yml`.
- [ ] First run `CHROME_BIN=/usr/bin/google-chrome node tests/e2e-mock-chat.mjs` locally → must exit 0 (ALL PASS) before touching CI.
- [ ] Add a step (after audit step) with generous timeout; keep existing steps untouched.
- [ ] Commit ("ci: run the mock-chat E2E harness on every push"). If the CI run fails twice for flake, revert this commit and ledger the ruling.

---

## Lane L — Landing legibility (index.html / rera-page.js / i18n.js)

### Task L1: `escHtml` helper + dataset escaping

**Files:** Modify `js/registry-data.js` (export `escHtml(s)`), modify `js/rera-page.js` (wrap dataset interpolations: project name/promoter/locality in check, compare, builder, similar, guidance blocks), Test `tests/helpers.test.mjs`.
- [ ] Failing test: `escHtml('<img src=x onerror="a">&')` escapes `<>"&`; round-trip safe string unchanged. → implement → PASS → commits: helper ("feat: add escHtml for dataset string interpolation"), test, rera-page ("fix: escape registry dataset strings rendered into innerHTML").

### Task L2: Scenario chips + one-click KK example

**Files:** Modify `js/registry-data.js` (pure `findExampleProjects(list)` returning named presets found in the given list: `{id,labelKey,predicate}`-style or concrete `{label, regNo}` resolved from list), modify `js/rera-page.js` (render chip row, click → existing check-by-regNo path), modify `index.html` (chip container), modify `js/i18n.js` (keys EN/HI/MR), Test `tests/helpers.test.mjs` or new `tests/examples.test.mjs`.
- [ ] Presets resolved from data, never hard-coded regNos except the KK example: "KK Tathastu example" (P52100080148), "Extended completion" (first revised>original with months ≥ 12), "Overdue possession" (revised < today — pass todayISO in), "Penalty on record" (first `penaltyOnRecord === true`; if none in curated+demo list, preset omitted — never fabricated).
- [ ] Failing test pins: KK preset resolves; each predicate matches its own definition on fixture rows; missing-category preset absent.
- [ ] i18n parity test must pass (all 3 dicts same keys).
- [ ] Commits per file: registry-data ("feat: resolve scenario presets from project data"), test, index.html ("feat: scenario chips above project search"), rera-page ("feat: run a check from a scenario chip"), i18n ("feat: chip labels in EN/HI/MR").

### Task L3: Hero stat block + update script

**Files:** Create `tools/update-hero-stat.mjs`, modify `index.html` (stat line with marker comments `<!-- hero-stat:start -->`…`<!-- hero-stat:end -->` around number spans), modify `js/i18n.js` (stat wording keys with separate number spans so i18n swaps don't wipe numbers), Test `tests/hero-stat.test.mjs`.
- [ ] Script computes from `js/snapshot-data.js`: pct of rows with revised>original, median extension months, total rows, as-of from `SNAPSHOT_META`; rewrites only the marked block (idempotent). Export pure `computeHeroStat(rows, asOf)` for tests.
- [ ] Failing test: computed values match manual expectation on fixture; shipped index.html block equals computed values for current snapshot.
- [ ] Run script once; verify diff shows 44.5% / +12 months / 12,963 / as-of 2026-12-11 (recompute — do not hardcode the competitor's numbers).
- [ ] Commits: script ("feat: regenerate the hero impact stat from snapshot data"), test, index.html ("feat: hero impact stat with dated source"), i18n ("feat: hero stat wording in EN/HI/MR").

### Task L4: Capability pills + limits line + flow diagram

**Files:** Modify `index.html`, `js/i18n.js`, (no JS logic).
- [ ] Pill row under hero CTA: "No API key needed to check" · "English · हिंदी · मराठी" · "Android app" · "Print-ready evidence" · "Hosted MCP for agents" (MCP pill text finalized after A7; if A7 blocked, omit that pill — ledger ruling). One-line limits under CTA: "General information, not legal advice — verify at maharera.maha.gov.in."
- [ ] Static inline SVG flow diagram in How-it-works: `Your tab (nothing uploaded) → Code checks the record → Agent explains · Peer sees topic only`, with `role="img"` + aria-label.
- [ ] i18n keys ×3 for every new string; parity test green; Maestro web flows still pass locally for check/i18n (run later in Lane F).
- [ ] Also add the missing `localityPulse` heading key (index.html "Locality pulse" currently has no data-i18n) in EN/HI/MR in the i18n commit.
- [ ] Commits: index.html ("feat: capability pills, limits line, and check-flow diagram on the landing page"), i18n ("feat: landing pills/diagram labels in EN/HI/MR").

### Task L5: Receipt verifier + judges footer links

**Files:** Modify `index.html` (verify textarea+button in Receipts section; footer links: MCP endpoint (post-A7), A2A card, audit tool doc), modify `js/rera-page.js` (parse JSON → `verifyChain` → verdict line; malformed JSON fails closed with visible reason), modify `js/i18n.js`, Test: reuse `tests/receipt.test.mjs` (add one case: verifier accepts exported JSON string shape) + Maestro flow `maestro/web-receipt-verify.yaml` (paste a known-good receipt fixture, assert "verified" text).
- [ ] Honesty copy: "Hash-chain tamper-evidence — anyone can verify; this is not a signature."
- [ ] Commits per file.

---

## Lane C — Data pipeline + scheduled refresh

### Task C1: Snapshot fetch script + sha pin

**Files:** Create `tools/fetch-snapshot.mjs`, create `tools/snapshot-csv.sha256`, Test `tests/fetch-snapshot.test.mjs`.
- [ ] Exports: `SNAPSHOT_CSV_URL = "https://askrera.com/data/maharera-registered-projects.csv"`, `sha256Hex(string|Buffer)`, `fetchSnapshotCsv(fetchFn)` returning `{bytes, sha256}`. Main: download → write to argv path (default `/tmp/opencode/maharera-projects.csv`) → print `sha256=<hex>`; `--check <path>` compares sha to pin, exit 0 match / 3 mismatch.
- [ ] Failing tests (no network): sha256 known-vector; pin file matches `/^[0-9a-f]{64}$/`; URL constant exact.
- [ ] Run main once to initialise pin (`node tools/fetch-snapshot.mjs` then write pin; commit pin with script, message states initialisation from live CSV date).
- [ ] Commits: script, pin, test.

### Task C2: Widen snapshot districts within size budget

**Files:** Modify generated `js/snapshot-data.js` (via builder only), modify `tests/snapshot.test.mjs` + `js/registry-data.js` `SNAPSHOT_NOTE` text if district wording changes.
- [ ] Measure: distinct district counts from CSV (node one-liner over builder's `parseCsv`). Choose districts greedily by count (Pune first — must stay) until generated chunk ≤ 6 MB: expected Pune+Thane+Mumbai City+Mumbai Suburban+Nagpur+Nashik, verify against actuals.
- [ ] Rebuild: `node tools/build-snapshot.mjs <csv> --districts <list>`. Verify KK curated supersede still wins; search caps (50 rows) intact; `npm test` green with updated meta expectations (districts list, count > 12,963).
- [ ] Commits: data file ("feat: widen snapshot to <districts> (<n> rows, <size>MB lazy chunk)"), test, note text if changed.

### Task C3: Scheduled refresh workflow (after L3 merges)

**Files:** Create `.github/workflows/refresh-data.yml`.
- [ ] `on: schedule: cron "17 5 */3 * *"` (UTC) + `workflow_dispatch`; `permissions: contents: write`; `concurrency: {group: refresh-data, cancel-in-progress: false}`; job on ubuntu-latest, node 22.
- [ ] Steps: checkout → setup-node → `node tools/fetch-snapshot.mjs --check` (exit 3 = changed) → if changed: rebuild snapshot with C2 district list → `node tools/build-residex.mjs` → `node tools/update-hero-stat.mjs` → `npm test` + both `--check` builds → `git add` only generated files + pin (explicit paths) → commit `chore(data): scheduled snapshot refresh <date> (<sha8>)` → push. If unchanged: summary "no change", zero commits.
- [ ] Validate YAML locally (`python3 -c yaml.safe_load`); cannot execute GH Actions here — VERIFICATION.md states this honestly.
- [ ] Commit ("ci: refresh registry snapshot every three days from the CC BY dataset").

---

## Lane V — HyperFrames product film

### Task V1..V5: Film build in `videos/rera-saathi-launch/`

**Skills (binding):** `hyperframes` (launch route + `references/types/launch.md`), `hyperframes-cli`, `hyperframes-animation`, `hyperframes-creative`, `media-use`; `remotion-create` reference only; `anti-ui-slop` for frame UI fidelity to `styles.css`.

- [ ] V1 Scaffold: `export HYPERFRAMES_CACHE_DIR=$HOME/.hf-cache`; `npx hyperframes init videos/rera-saathi-launch --skip-skills --skill=hyperframes --resolution=landscape --non-interactive`. Write `BRIEF.md` (storyline A "Four Months", 74 s, 1920×1080, no VO, SFX-only unless BGM authorised).
- [ ] V2 Capture: `hyperframes capture` live site + `/peer/`; driven Playwright walkthrough (script inside lane dir) for state plates at 1920 + 2× timeline region: filtered list, KK check, timeline, receipt, consent card, peer loading. Chat/consent-answer states without BYOK key = labelled placeholders, never drawn mock UI. Live-SVG timeline rebuilt from `js/rera-page.js` x-constants (xo=542, xr=560, xt=40, viewBox 600×104).
- [ ] V3 Storyboard + SPEC (BANNED list, brand tokens from styles.css) + posed stills (`snapshot --at …`) → G1 heads-up in lane report.
- [ ] V4 Build: 5 frame-workers × 2–3 scenes (W1 f01–f03 continuous take, W2 f04–f05, W3 f06 hero + f07, W4 f08–f09, W5 f10–f11); `lint` → `check --json` → `snapshot --review` → fix offenders.
- [ ] V5 Render (serialized, foreground; detached only if > tool timeout): `render --quality delivery -o renders/video.mp4`; verify `ffprobe` duration ≈74 s, 1920×1080, ≤ ~25 MB; `hyperframes audio <mp4> --json` measured loudness noted in REVIEW.md.
- [ ] Commits in lane branch: scaffold+BRIEF, capture script, storyboard/SPEC, frames (one commit per worker wave), renders excluded via lane `.gitignore` if >25 MB (video linked from README by release/attachment note instead — decide at render size; if ≤25 MB commit is allowed? GitHub repo guidance: keep mp4 out of git history, prefer LFS-less external — default: do NOT commit mp4, record path + checksum in REVIEW.md; README links the live Devpost/attachment copy).

## Lane F — Submission & verification (serial, after A/L/C merge)

### Task F1: Docs truth pass
- Modify `README.md` (hosted MCP URL + tools table parity narrowed, webhooks section, refresh cadence, video supplement link, hero stat), `docs/VERIFICATION.md` (new round rows with exact commands/results), `docs/IMPROVEMENTS.md` (round 24), `docs/SUBMISSION.md` (checklist: MCP live ✓, film supplement vs on-camera video distinction). One file per commit.

### Task F2: Final verification
- [ ] `npm test` full green; both `--check` builds exit 0; local audit 10/10 both sites (serve per CI commands); Maestro web flows (check, deeplink, i18n, seal, peer) headless pass; MCP production curl evidence recorded; `git log --stat` review for accidental multi-file commits.
- [ ] Whole-branch review by fresh subagent (most capable available) against this plan + spec Review Focus; Critical/Important fixed in one pass with RED→GREEN tests; minors ledgered.

## Merge order

Lane A → Lane C1/C2 → Lane L (L3 script must merge before C3) → Lane V (independent, merge any time) → C3 workflow → A7 flip (needs human deploy) → Lane F. A7 and F1 README MCP claims land only after live verify.
