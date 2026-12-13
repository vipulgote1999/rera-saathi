# Verification evidence (run 2026-12-13, re-run after server restart)

Every claim below was produced by executing the named command/flow in this repo.

| Check | Command / flow | Result |
|---|---|---|
| Unit tests (engine, receipts, clauses, helpers, WebMCP, MCP, i18n main+peer, integrity, peer deep links) | `node --test tests/*.test.mjs` | **54 pass, 0 fail** — KK Tathastu +4-month extension; 12-month boundary exact; unknown dates never guessed; parser regNo/dates/status/area/promoter + date-format variants; 1-byte receipt tamper detected; empty-findings seal refused; clause matching + refusal + `?clause=` deep-link parsing (every library id addressable, unknowns rejected); timeline states; deep-link parsing; WebMCP registration no-op paths; MCP server integration (7 tests, live HTTP); locale key parity (both sites); integrity hashing |
| Main network conformance | `node tools/build_network.mjs rera_saathi.hocon --manifest agent-manifest.json --check` | exit 0, no warnings (4815 instruction chars, 2 agents, 8 toolbox actions) |
| Peer network conformance | `node tools/build_network.mjs peer/clause_desk.hocon --manifest peer/agent-manifest.json --check` | exit 0 (1 cruse warning: peer intentionally has no CRUSE) |
| Cross-origin partner (local, 2 origins) | `node tools/check_partner.mjs http://127.0.0.1:8081/clause_desk --origin http://127.0.0.1:8090` | `OK: … can be called from …` — manifest, network, links, bridge all 200 with CORS |
| Cross-origin partner (production) | same tool against `https://vipulgote1999.github.io/rera-saathi/peer/clause_desk` and reverse for `rera_saathi` | `OK` both directions; Pages sends `access-control-allow-origin: *` |
| Maestro web (local) | `maestro test --headless -e SITE_URL=http://127.0.0.1:8090/ maestro/web-check.yaml web-assistant.yaml web-peer.yaml web-deeplink.yaml web-i18n.yaml` | **5/5 Passed** — zero-key check (extension finding, seal, questions); assistant mount ("8 website actions connected"); peer library; deep-link `?project=` auto-check + integrity fingerprint computes; EN→हिंदी→EN toggle (asserted via ASCII nav signals; Maestro matcher can't handle Devanagari combining marks — screenshots in run artifacts show rendered Hindi) |
| Maestro web (live) | `maestro test --headless -e LIVE_URL=… -e SITE_URL=… maestro/web-live.yaml web-deeplink.yaml web-i18n.yaml` + `web-peer-i18n.yaml` with `PEER_URL=https://…/peer/` | **Passed** against production (all steps COMPLETED, incl. peer EN→हिंदी→EN toggle); peer library + toggle also pass locally (2/2) |
| Maestro Android (emulator MedTrail_API35) | `maestro test maestro/android-app.yaml` (debug APK, `http://10.0.2.2:8090/`) | **Passed** — native bottom-nav assertions + taps (Check / Ask assistant / Receipts / Share). Note: WebView DOM text is not in the Android hierarchy, so web assertions live in the Chromium flows; `docs/shots/android-app.png` (emulator screencap) shows the rendered site + assistant inside the app |
| Android builds | `./gradlew assembleDebug assembleRelease` | both BUILD SUCCESSFUL (debug 5.5 MB, release-unsigned 4.5 MB; release SITE_URL = live Pages URL) |
| Live endpoints | curl status sweep | 200 for `/`, `agent-manifest.json`, `rera_saathi.network.json`, `links.json`, `.well-known/agent-card.json`, `.well-known/nsdeploy.json`, `/peer/` equivalents, both `bridge/action-bridge.html` (`.nojekyll` fix included) |
| Browser inspection | Playwright + Maestro Chromium hierarchy | Assistant boots: 8 website actions listed, partner networks Clause Desk (prod + local) shown in "Agents working for you", key-required guidance correct, zero-key workbench unaffected |

| Lighthouse (local site) | `npx lighthouse http://127.0.0.1:8090/ --only-categories=accessibility,best-practices,performance,seo` | **Accessibility 100, Best Practices 100, Performance 100, SEO 100** (localhost simulation; only advisory: bf-cache). Automated subset only — not a full WCAG conformance claim |
| Lighthouse (live site) | `npx lighthouse https://vipulgote1999.github.io/rera-saathi/ --only-categories=accessibility,performance,seo,best-practices` | **All four categories 100**; LCP 1.2 s, TBT 0 ms, CLS 0, initial weight 31 KiB (runtime deferred), zero failing binary audits |
| Print/PDF proof | headless Chrome `--print-to-pdf` on `?project=P52100080148`, text extracted with pdftotext | 4-page PDF (`docs/shots/print-check.pdf`): finding table, values, source and questions present; assistant section, API-key UI and action buttons absent (print CSS hides them). One benign textual hit: the receipts empty-state sentence quoting the seal button's label |
| Seal receipt E2E | Maestro `web-seal.yaml` + CDP browser drive | Seal renders "Receipt 1" in UI (Maestro flow passes); CDP drive of the same browser path: verify status reads `Chain verified: 1 receipt(s), no tampering detected` |
| Android release signing | `apksigner sign` + `verify --print-certs` on release APK with throwaway keystore (outside repo) | Signature valid, signer certificate printed; real signing steps in `android/README.md` |
| Signed APK install + launch | `adb install` signed APK on MedTrail_API35, `am start`, screencap | **Install Success, Status ok (866 ms)**; screenshot `docs/shots/android-signed.png` shows the release build rendering the live site |
| Assistant chat E2E (mock LLM, 2 scenarios) | `node tests/e2e-mock-chat.mjs` — CDP drives headless Chrome against a throwaway `browser://mock` fixture. Scenario 1: submit → peer consent cards gated+declined → website tools run → `(mock summary)` grounded in KK Tathastu output. Scenario 2: prod peer declined, **local peer allowed** → peer server log shows `agent-manifest.json` + `clause_desk.network.json` + bridge fetched under consent → front summary completes | **ALL PASS** (11 checks, exit 0): keyless mount, consent gating both ways, cross-origin peer composition evidenced at network level. Reproducible harness committed; prod manifest untouched |

Screenshots: `docs/shots/web-home.png`, `docs/shots/web-check.png`, `docs/shots/web-check-timeline.png`, `docs/shots/web-compare.png`, `docs/shots/web-hindi.png`, `docs/shots/android-app.png`, `docs/shots/android-signed.png`. Improvement-round method + competitor RE findings: `docs/IMPROVEMENTS.md`.

Upstream listing: PR https://github.com/cognizant-ai-labs/agentic-web/pull/207 adds RERA Saathi to `docs/agentic_websites.md`.

Not verified (needs the entrant): the <2-minute on-camera video, the Devpost form
submission itself, Otari credit claim/feedback, NANDA Index account registration.
See `docs/SUBMISSION.md` checklist.
