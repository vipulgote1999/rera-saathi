# RERA Saathi Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship a conforming Open Agentic Web site (main + peer Clause Desk) with a zero-key deterministic RERA check workbench, a 2-agent browser runtime network, an Android companion app, Maestro E2E tests, and a deploy-ready GitHub Pages bundle.

**Architecture:** Static site copied from the official agentify-website pattern: own page/state (`App.page`) + `site-actions.js` wrappers + HOCON source built to `.network.json` by official `build_network.mjs`; official nsDeploy runtime copied unchanged into `runtime/`; peer site under `/peer/` with its own manifest/network/bridge; Android WebView shell in `android/`.

**Tech Stack:** Vanilla HTML/CSS/JS (ES modules, no build step for page), Node 22 `node:test`, official runtime/scripts, Kotlin (AGP via gradle wrapper — may need download), Maestro YAML flows.

**Spec:** `docs/ANALYSIS.md`, `docs/DESIGN.md`, official MVP spec §§2–6.

## Global Constraints

- Node ≥22 for build scripts (`node --version` v22.23.2 ✓).
- Runtime folder copied **unchanged** from `cognizant-ai-labs/agentic-web/skills/agentify-website/runtime/`; keep `runtime/LICENSE.txt`.
- No personal data in any published file (no Aadhaar/PAN/phone/person names from source PDFs).
- No verdicts/scores in UI copy; every finding shows evidence + source.
- No API keys anywhere in repo; BYOK only via runtime localStorage.
- Peer requests carry clause topic only — never names, contacts, or pasted document text.
- Commits: one file/logical change each, explicit `git add <path>`, message names one change.

## Review Focus

1. Pasted registry text with missing/garbled dates → parser must return null/record with explicit `unknown` fields, never invent dates; checks on unknown fields are skipped, not guessed.
2. Completion exactly today / exactly 12 months out → boundary behaviour pinned by test.
3. Seal receipt twice / verify tampered chain → hash mismatch must be reported, seal must refuse empty findings.
4. Peer origin not in `allowed_peers` → runtime/validator must surface refusal, UI must not show partner answer.
5. No-key visitor → workbench fully usable; chat shows key-required state without breaking page (existing guesthouse pattern).

---

### Task 1: Scaffold + docs + copied tooling
**Files:** Create `README.md`, copy `tools/build_network.mjs`, `tools/serve_site.mjs`, `tools/check_partner.mjs` (+ attribution comment), `runtime/` (whole copy), `.gitignore`.
**Interfaces:** Produces `tools/*.mjs` used by all later tasks; runtime `boot()` API.
- [ ] Copy runtime + scripts from `/tmp/opencode/agentic-web-ref/skills/agentify-website/{runtime,scripts}`; verify LICENSE present.
- [ ] `node tools/build_network.mjs --help` smoke (expect usage/no crash) — record in commit body if script needs repo-relative paths.

### Task 2: Registry data + check engine (TDD)
**Files:** Create `js/registry-data.js`, `js/check-engine.js`; Test `tests/check-engine.test.mjs`, `tests/registry-data.test.mjs`.
**Interfaces:** Produces `PROJECTS`, `runChecks(project, todayISO)->Finding[]`, `compareProjects(a,b)`, `buildQuestions(findings, project)`, `parseRegistryText(text)->record|null`, `monthsBetween(a,b)`.
- [ ] Write failing tests: KK Tathastu extension +4 months finding; overdue when revised<today; within-12m boundary (exactly 12m = within); unknown completion → no completion findings; parser extracts regNo/dates/status from sample MahaRERA text and returns null on garbage; questions generated per finding code.
- [ ] Run `node --test tests/` → FAIL (modules missing).
- [ ] Implement engine + data (1 real record labelled source, 5 demo records `demo:true`).
- [ ] Run tests → PASS.

### Task 3: Receipt chain (TDD)
**Files:** Create `js/receipt.js`; Test `tests/receipt.test.mjs`.
**Interfaces:** Produces `sealReceipt(payload, prevReceipt, hashFn)`, `verifyChain(list, hashFn)`. Default hashFn = WebCrypto SHA-256 hex (browser) — tests inject synchronous `node:crypto` hasher via same interface.
- [ ] Failing tests: seal produces hash over canonical JSON+prevHash; verifyChain ok; 1-byte tamper → mismatch reported; empty findings refused.
- [ ] Implement; tests PASS.

### Task 4: Page + state + manual UI
**Files:** Create `index.html`, `styles.css`, `js/app.js`, `js/rera-page.js` (App.page: search/check/compare/parse/questions/receipts state + rendering), `js/chat-follow.js` (adapted), favicon.
**Interfaces:** Consumes Task2/3. Produces `App.page.{readState,searchProjects,checkProject,compareProjects,parseAndAddProject,getQuestions,updateQuestions,sealReceipt}`, DOM ids used by Maestro: `#project-search`, `#check-results`, `#compare-results`, `#question-list`, `#receipt-list`, `#assistant-status`, `#agent-app`.
- [ ] Implement page sections: hero, workbench (search+results), compare, paste-parser, question builder, receipts, assistant mount section (markup from reference `assistant-section` pattern), disclaimer footer.
- [ ] Manual smoke via `node tools/serve_site.mjs` (or python http) + curl 200s.

### Task 5: Agent network + manifest + build
**Files:** Create `rera_saathi.hocon`, `agent-manifest.json`, `links.json`, `site-actions.js`, `site.js`; Generate `rera_saathi.network.json`, `bridge/action-bridge.html` via build.
**Interfaces:** Consumes `App.page` (Task4). Actions: reads `get_registry_state`, `search_projects`, `check_project`, `compare_projects`, `get_question_list`; writes `parse_and_add_project`, `update_question_list`; irreversible `seal_receipt` (dialog in site.js DIALOGS).
- [ ] Write hocon (front + specialist, commondefs grounding/result/partner/cruse rules, no sly_data allows, peer URL placeholder updated per serve origin — build supports `--manifest` partner entries; use production Pages URL in manifest `allowed_peers` + localhost entries for demo).
- [ ] Run `node tools/build_network.mjs rera_saathi.hocon --manifest agent-manifest.json` then `--check` → OK (fix until clean).
- [ ] site.js: boot runtime, custom confirm dialog for `seal_receipt` only, consent focus handling (adapt reference, own words).

### Task 6: Peer Clause Desk site
**Files:** Create `peer/index.html`, `peer/styles.css`, `peer/js/{app.js,clause-data.js,clause-page.js}`, `peer/site-actions.js`, `peer/site.js`, `peer/clause_desk.hocon`, `peer/agent-manifest.json`, `peer/links.json`; copy runtime → `peer/runtime/`; generate `peer/clause_desk.network.json`, `peer/bridge/`.
**Interfaces:** Produces bridge actions `get_clause_library`, `explain_clause` (read, callerOrigins `*` via bridge build), network `clause_desk` front `clause_explainer`.
- [ ] Clause library ≥10 clauses (title, plainWords, watchFor, sourceNote).
- [ ] Build `--check` clean; main-site `check_partner.mjs` against peer (two ports) → OK line.

### Task 7: Conformance extras + A2A card + MCP honesty file
**Files:** Create `.well-known/agent-card.json`, `agent-mcp.json`, `peer/.well-known/agent-card.json`.
- [ ] Validate JSON parses; card fields name/skills/url match manifest.

### Task 8: Android companion app
**Files:** Create `android/` gradle project (Kotlin, WebView, minSdk 26), `MainActivity.kt` (load `SITE_URL` constant default deployed Pages URL, bottom nav deep links `#assistant`/`#receipts`, share intent via JS bridge `window.ReraSaathi.share`), `AndroidManifest.xml`, `maestro/android-*.yaml`.
- [ ] Build: `./gradlew assembleDebug` (download wrapper if needed) → APK exists.
- [ ] Install on emulator AVD; Maestro flow: launch → assert "RERA Saathi" visible → tap Assistant → assert chat mount visible.

### Task 9: Maestro web flows + screenshots
**Files:** Create `maestro/web-check.yaml`, `maestro/web-assistant.yaml`, `maestro/web-peer.yaml` (chromium), `docs/SUBMISSION.md` (Devpost copy + 90s video script/storyboard + screenshot shot-list).
- [ ] Serve main :8080 + peer :8081; run each flow via Maestro MCP `run` (device chromium) → assert pass; capture screenshots (Maestro `take_screenshot` / playwright) into `docs/shots/`.
- [ ] Fix UI/runtime issues found; re-run.

### Task 10: Deploy + final conformance + submission pack
**Files:** Create `.github/workflows/pages.yml` (static deploy of repo root minus android/tools? — publish dir `.` with `path` staging: copy site files to `_site` in workflow) or simpler: deploy branch. Create repo `vipulgote1999/rera-saathi`, push, enable Pages, verify live URLs (manifest/network/peer 200 + CORS), update manifest prod peer URL, rebuild, redeploy, `check_partner.mjs` live.
- [ ] PR to agentic-web `docs/agentic_websites.md` adding RERA Saathi (community contribution; optional but encouraged).
- [ ] NANDA Index registration note in README (manual step for user if form needs account).
- [ ] Final `node --test`, build `--check`, Maestro flows against **live** URL; screenshot live site.

## Self-review
Coverage: spec §§2–6 map to Tasks 5–7 + checks; §7 mobile → Task 8; judging Design → Task 4/9; Impact(shared tools) → engine/parser/receipt published as standalone modules (Task 2/3 files are dependency-light and importable in Node — documented in README). No TBDs; interfaces consistent (`App.page` method names fixed in Task 4, consumed Task 5).
