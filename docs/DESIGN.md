# RERA Saathi — Design

**Intent:** Help a Maharashtra homebuyer answer "what does the public registry actually say
about this project, and what should I ask before I book?" — with facts computed by code,
explained (optionally) by an agent on the visitor's own key, and agreement clauses explained
by a peer site after a consent card. No scores, no verdicts, no legal advice.

## Product surfaces

### Main site `/` (origin A)
- Hero + how-it-works (3 steps) + trust strip ("Your documents never leave this tab").
- **Project check workbench (zero-key):** search snapshot registry by name/reg-no/locality;
  pick a project → run deterministic checks → evidence table (finding, values, source).
  Compare two projects side-by-side. Paste-a-registry-page parser (local only).
- **Question builder:** from findings, generates promoter/RTI questions (deterministic
  templates over finding codes); editable list; save is browser-local.
- **Receipt:** "Seal check receipt" (confirmation dialog) → SHA-256 hash-chained JSON
  receipt (findings + inputs + timestamp + prev-hash) downloadable; chain persists in
  localStorage so receipts accumulate verifiably.
- **Assistant (official runtime):** chat section; BYOK settings from runtime (Otari default
  `alibaba/qwen3.8-flash` in manifest; any OpenAI-compatible endpoint). Front agent
  `rera_saathi_assistant` delegates sealing/saving to specialist `rera_sahayak` agent.
- Sample queries seeded in manifest.

### Peer site `/peer/` (origin B in local demo)
- **Clause Desk:** plain-word explainers for ~10 common agreement clauses (possession date,
  carpet area, payment schedule, cancellation/refund, maintenance charges, RERA extension,
  escalation, car parking, society formation, default interest) — general information only.
- Own agent network `clause_desk` front agent `clause_explainer`; bridge shares read actions
  (`get_clause_library`, `explain_clause`) with `callerOrigins: ["*"]`.
- Main agent calls it after consent, sending **only the clause topic** (no names/PII ever).

### Android companion `android/`
- Kotlin + WebView shell loading the deployed site URL (build-time constant, deep-link
  overridable), native bottom navigation (Check / Assistant / Receipts deep links into the
  page), system share for the page/receipt. Spec §7 mobile extension.
- Maestro-tested (emulator AVD `MedTrail_API35` exists on this machine; Chromium fallback).

## Data model

`js/registry-data.js` — snapshot records:
`{regNo, name, locality, district, promoter, status, registeredOn, completionOriginal,
completionRevised, landAreaSqm, projectType, penaltyOnRecord:false|true|null,
source:{label,url}, demo:boolean}`
- 1 real record (KK Tathastu P52100080148) from public MahaRERA page; rest labelled demo.
- User-parsed records stored browser-local, flagged `demo:false, source:"pasted by you"`.

`js/check-engine.js` — pure functions, node-testable:
- `runChecks(project, todayISO)` → findings `[{code, severity:"info"|"note", title,
  evidence:{...}, source}]`: `completion_extended` (revised>original, months),
  `possession_overdue` (revised < today), `possession_within_12m`, `registration_age`
  (>3y note), `penalty_on_record`, `status_not_active`.
- `compareProjects(a,b)` → aligned rows.
- `buildQuestions(findings, project)` → question strings per finding code.
- `parseRegistryText(text)` → record|null (reg-no `P5\d{11}`, dates DD/MM/YYYY, status).

`js/receipt.js` — `sealReceipt(payload, prev)` SHA-256 (Web Crypto; node:crypto in tests
via injectable hasher), `verifyChain(receipts)`.

State lives in page object `App.page` (pattern from official skill): manual UI and agent
actions call the same methods. Actions (`site-actions.js`):
reads — `get_registry_state`, `search_projects`, `check_project`, `compare_projects`,
`get_question_list`; writes — `parse_and_add_project` (write), `update_question_list`
(write); irreversible — `seal_receipt` (confirmation dialog in `site.js`).

## Agent network (Neuro SAN JSON via HOCON source)

- Front `rera_saathi_assistant`: grounds only in `website_*` results; explains findings;
  for clause meaning asks peer (≤140-char request, topic only); delegates save/seal to
  `rera_sahayak`; renders tables via CRUSE.
- Specialist `rera_sahayak`: only agent with `seal_receipt`/`update_question_list`; cannot
  see chat — front agent must pass exact project regNo + finding codes.
- `sly_data`: **no fields allowed anywhere** (deny-by-default demonstrated by absence);
  instructions forbid sending names/phones/agreement text to peers or models.
- `max_steps: 12`; partner URL in front agent `tools` + `link_labels`; closed `peer_policy`
  with only the peer origin allowed.

## Conformance extras
- `agent-manifest.json` (name/front_man/hocon, llm_router Otari, allowed_peers, peer_policy,
  actions module+bridge+agentTools, linking exports/imports, theme, agent_mcp honest-false).
- `links.json` peer binding; `.well-known/agent-card.json` (A2A card, informational);
  `agent-mcp.json` declaring static-bundle MCP unavailable + how to enable.
- Build/check with official `build_network.mjs --check`; cross-origin `check_partner.mjs`.
- `_headers`/`web.config`-style CORS for GH Pages: Pages serves `Access-Control-Allow-Origin`
  not configurable via _headers (that's Netlify/Cloudflare) → also ship `headers.json`
  note: GH Pages + same-repo subpath peer needs no CORS (same origin); cross-origin demo
  locally via `serve_site.mjs`. Document in README.

## Non-goals
No backend, no accounts, no live MahaRERA scraping, no legal advice, no verdicts/scores,
no real payments/bookings. Android app is a shell + native share, not a reimplementation.

## Calls made by builder (defaults)
- Runtime copied **unchanged** from official skill (sanctioned by README step 1), with
  `runtime/LICENSE.txt` retained; build scripts copied to `tools/` with attribution header.
- No LLM key embedded; Otari is manifest *default* only (visitor supplies key/BYOK).
- KK Tathastu included with public facts only; user may flip `demo:true` before submitting.
