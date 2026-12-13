# Verification evidence (run 2026-12-13, re-run after server restart)

Every claim below was produced by executing the named command/flow in this repo.

| Check | Command / flow | Result |
|---|---|---|
| Unit tests (engine, receipts, clauses) | `node --test tests/*.test.mjs` | **23 pass, 0 fail** — KK Tathastu +4-month extension; 12-month boundary exact; unknown dates never guessed; parser regNo/dates/status/area; 1-byte receipt tamper detected; empty-findings seal refused; clause matching + refusal |
| Main network conformance | `node tools/build_network.mjs rera_saathi.hocon --manifest agent-manifest.json --check` | exit 0, no warnings (4815 instruction chars, 2 agents, 8 toolbox actions) |
| Peer network conformance | `node tools/build_network.mjs peer/clause_desk.hocon --manifest peer/agent-manifest.json --check` | exit 0 (1 cruse warning: peer intentionally has no CRUSE) |
| Cross-origin partner (local, 2 origins) | `node tools/check_partner.mjs http://127.0.0.1:8081/clause_desk --origin http://127.0.0.1:8090` | `OK: … can be called from …` — manifest, network, links, bridge all 200 with CORS |
| Cross-origin partner (production) | same tool against `https://vipulgote1999.github.io/rera-saathi/peer/clause_desk` and reverse for `rera_saathi` | `OK` both directions; Pages sends `access-control-allow-origin: *` |
| Maestro web (local) | `maestro test --headless maestro/web-check.yaml web-assistant.yaml web-peer.yaml` | **3/3 Passed** — zero-key check renders extension finding + seal button + questions; assistant mounts with "8 website actions connected" + API-key-required state; peer library renders |
| Maestro web (live) | `maestro test --headless -e LIVE_URL=https://vipulgote1999.github.io/rera-saathi/ maestro/web-live.yaml` | **Passed** — every step COMPLETED against production |
| Maestro Android (emulator MedTrail_API35) | `maestro test maestro/android-app.yaml` (debug APK, `http://10.0.2.2:8090/`) | **Passed** — native bottom-nav assertions + taps (Check / Ask assistant / Receipts / Share). Note: WebView DOM text is not in the Android hierarchy, so web assertions live in the Chromium flows; `docs/shots/android-app.png` (emulator screencap) shows the rendered site + assistant inside the app |
| Android builds | `./gradlew assembleDebug assembleRelease` | both BUILD SUCCESSFUL (debug 5.5 MB, release-unsigned 4.5 MB; release SITE_URL = live Pages URL) |
| Live endpoints | curl status sweep | 200 for `/`, `agent-manifest.json`, `rera_saathi.network.json`, `links.json`, `.well-known/agent-card.json`, `.well-known/nsdeploy.json`, `/peer/` equivalents, both `bridge/action-bridge.html` (`.nojekyll` fix included) |
| Browser inspection | Playwright + Maestro Chromium hierarchy | Assistant boots: 8 website actions listed, partner networks Clause Desk (prod + local) shown in "Agents working for you", key-required guidance correct, zero-key workbench unaffected |

Screenshots: `docs/shots/web-home.png`, `docs/shots/web-check.png`, `docs/shots/android-app.png`.

Upstream listing: PR https://github.com/cognizant-ai-labs/agentic-web/pull/207 adds RERA Saathi to `docs/agentic_websites.md`.

Not verified (needs the entrant): the <2-minute on-camera video, the Devpost form
submission itself, Otari credit claim/feedback, NANDA Index account registration.
See `docs/SUBMISSION.md` checklist.
