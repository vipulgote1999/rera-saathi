# RERA Saathi — Open Agentic Web Challenge entry

[![CI](https://github.com/vipulgote1999/rera-saathi/actions/workflows/ci.yml/badge.svg)](https://github.com/vipulgote1999/rera-saathi/actions/workflows/ci.yml)
[![Live site](https://img.shields.io/badge/live-vipulgote1999.github.io%2Frera--saathi-0e4f4a)](https://vipulgote1999.github.io/rera-saathi/)

**Check a MahaRERA project before you book — evidence, not verdicts.**

RERA Saathi is a conforming [Open Agentic Web](https://github.com/cognizant-ai-labs/agentic-web)
site (MVP Profile 0.3) for Maharashtra homebuyers. MahaRERA registration pages bury the
**original** and **revised** completion dates inside dense PDFs; buyers rarely notice an
extension, an overdue possession date, or a non-Active status before signing. RERA Saathi:

- **Finds** a project in a labelled snapshot of public registry records — or parses registry
  text you paste, locally in your tab (nothing is uploaded; unknown fields stay unknown).
  The snapshot holds 35,180 projects across Pune, Thane, Mumbai Suburban, Raigarh and
  Nashik (AskRera MahaRERA dataset, CC BY 4.0), refreshed by a scheduled GitHub Actions
  workflow every three days (sha-pinned; no-op when the dataset is unchanged).
- **Checks** it with deterministic code: completion extension (months added), overdue /
  within-12-months possession, registration age, penalty-on-record, status notes. Every
  finding is an evidence row with values and source. **No score, no verdict.**
- **Asks**: promoter/RTI questions are drafted from the findings; the check can be sealed
  as a SHA-256 hash-chained receipt (exportable JSON, tamper-evident), copied as a plain-text
  summary, printed via a print stylesheet, or shared by deep link (`?project=P5…`).
  A code-drawn timeline visualises original → revised completion vs today.
- **Explains clauses** via a peer agentic site, the **Clause Desk** (`/peer/`): after a
  consent card, the assistant sends only the clause topic and brings back a plain-word
  explainer. General information, not legal advice.
- **Runs an agent network in your browser** (official nsDeploy runtime, unchanged):
  front agent `rera_saathi_assistant` + specialist `rera_sahayak`, on **your** API key
  (Otari default in the manifest, or any OpenAI-compatible BYOK). The workbench above
  needs no key at all.
- **Is callable by other agentic sites**: its bridge shares snapshot-only reads
  (`search_projects`, `check_project`) with any caller origin. Visitor-pasted projects
  are never shared. An A2A Agent Card is published at `/.well-known/agent-card.json`.
  The same reads are also exposed as browser-native **WebMCP** tools when the browser
  supports them (`js/webmcp.js`, no-op otherwise) and via a zero-dependency **MCP server**
  in `mcp/` with a Vercel serverless adapter in `api/`, **live** at
  `https://open-agentic-web-rera.vercel.app/mcp` (verified tools/list + calls; redeploy
  with `npx vercel --prod` after server changes — steps in `mcp/README.md`). The hosted server also supports opt-in HMAC-signed outbound webhooks
  on tool calls (`WEBHOOK_URL`/`WEBHOOK_SECRET` env; inert when unset).
  Header chrome localises to **English / हिंदी / मराठी**; a fingerprint widget hashes the
  published manifest + network in-browser for integrity pinning.
- **Has an Android companion** (`android/`): a WebView shell with native navigation and
  share bridge — the mobile extension invited by spec §7 — tested with Maestro.

Live: https://vipulgote1999.github.io/rera-saathi/ · Peer: https://vipulgote1999.github.io/rera-saathi/peer/

![Check results for KK Tathastu: extension finding with evidence and completion timeline](docs/shots/web-check-timeline.png)

## Run locally

```bash
node --version   # needs Node >= 22 for the official build scripts
node --test tests/*.test.mjs                              # engine + receipt + clause tests
node tools/build_network.mjs rera_saathi.hocon --manifest agent-manifest.json --check
node tools/build_network.mjs peer/clause_desk.hocon --manifest peer/agent-manifest.json --check
node tools/serve_site.mjs . --port 8090 --open-as 127.0.0.1        # main site
node tools/serve_site.mjs peer --port 8081 --open-as 127.0.0.1     # peer (second origin)
node tools/check_partner.mjs http://127.0.0.1:8081/clause_desk --origin http://127.0.0.1:8090
```

Then open http://127.0.0.1:8090/ — check `P52100080148`, paste registry text, seal a
receipt. For the assistant, add your key in *AI model settings* (Otari/OpenRouter/any
OpenAI-compatible endpoint); the key stays in your browser.

Maestro flows (`maestro/`): web flows on Chromium
(`maestro test --headless maestro/web-check.yaml maestro/web-assistant.yaml maestro/web-peer.yaml`),
Android flow on an emulator after `./gradlew assembleDebug` in `android/`
(debug builds load `http://10.0.2.2:8090/`; release builds load the Pages URL).

## Layout

| Path | What |
|---|---|
| `index.html`, `styles.css`, `js/` | Main site; `js/check-engine.js` + `js/receipt.js` are dependency-free, Node-importable shared tools |
| `rera_saathi.hocon` → `rera_saathi.network.json` | Agent network source → published definition (build with `tools/build_network.mjs`) |
| `agent-manifest.json`, `links.json`, `.well-known/` | Public agent files (manifest, peer links, A2A card) |
| `runtime/` | Official nsDeploy browser runtime, copied unchanged (Apache-2.0, see `runtime/LICENSE.txt`) |
| `bridge/` | Action bridge sharing snapshot reads with calling sites |
| `peer/` | Clause Desk peer site (own manifest/network/runtime/bridge) |
| `mcp/`, `api/` | Zero-dep MCP server + Vercel serverless adapter (same `handleRpc`; opt-in outbound webhooks) |
| `videos/rera-saathi-launch/` | HyperFrames product film source (74 s, "Four Months"); MP4 is gitignored — see its `REVIEW.md` for provenance + sha256 |
| `.github/workflows/refresh-data.yml` | Scheduled snapshot refresh every 3 days (sha-gated, tests before commit) |
| `android/` | Kotlin WebView companion app |
| `tests/`, `maestro/` | `node:test` suites; Maestro web + Android flows |
| `tools/` (official) | Official build/serve/check scripts, copied unchanged |
| `tools/audit-agentic-site.mjs` | Our zero-dep MVP 0.3 conformance auditor — run it on any agentic site: `node tools/audit-agentic-site.mjs <siteBaseUrl>` |
| `templates/` | Official build templates, copied unchanged |
| `docs/ANALYSIS.md` | Full hackathon analysis (rules, spec, judging, competitors, links) |
| `docs/SUBMISSION.md` | Devpost submission draft + 90-second video script |

## Conformance notes

- Published network is fully resolved JSON (no includes/substitutions); `sly_data`
  crosses no boundary — the peer receives a clause topic only.
- Writes: question edits are tab-local (`write`); sealing is `irreversible` with a
  site-written confirmation dialog bound to the exact project/findings.
- Execution is bounded (`max_steps` in-network); malformed/unknown inputs fail closed
  with visible reasons (`ok: false`), never guessed values.
- `agent-mcp.json` honestly declares the static bundle's MCP facade unavailable;
  enable it by hosting the same actions behind an MCP endpoint.

## Data honesty

One snapshot record (KK Tathastu, P52100080148) reproduces facts from its public
MahaRERA page. Other built-in rows are labelled **DEMO**. The expanded snapshot is
regenerated from the AskRera CC BY 4.0 dataset by a sha-pinned scheduled workflow
(every three days; never by scraping MahaRERA) — `tools/fetch-snapshot.mjs` +
`tools/snapshot-csv.sha256` reproduce it. Verify anything that matters
at [maharera.maha.gov.in](https://maharera.maha.gov.in/). This site gives general
information, not legal advice.
