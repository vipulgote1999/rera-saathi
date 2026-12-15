# Improvement rounds — competitor RE + research backlog

_Method (REA skill routing): REA MCP is for shipped binaries/runtime claims.
Competitor agentic sites are public web artifacts (manifests + network JSON),
so they were inspected directly (fetched live, parsed) — observation, not
decompilation. Conclusions below cite the fetched artifacts._

## Competitor artifact analysis (2026-12-13, live fetches)

| Site | Manifest actions | Agents | Notable patterns | Gap for us |
|---|---|---|---|---|
| Agent Atlas (`agent-atlas-phi.vercel.app`) | 3 (`get_page_state`, `show_report`, `filter_directory`) | 1 | **Live MCP endpoint** in network tools (`/api/mcp` with 3 tools); 5 sample queries; Otari default | We declare MCP unavailable → ship `mcp/` server |
| FactGate (`factgate.vercel.app`) | 8 | 4 (coordinator + 3 specialists) | MCP tool for deep checks; custom manifest extension block (`factgate:`); code-decides/model-explains (matches our philosophy) | Multi-specialist is parity-level (we have 1 specialist owning writes); extension block is cosmetic |
| Deadline Desk (`deadline-desk-agent.vercel.app`) | — | — | **Artifacts return HTTP 402** (hosting lapsed) | Uptime lesson: Pages + `.nojekyll` verified live; keep checks green |

Parity confirmed: 5 sample queries, `cruse`, `max_steps`, closed `peer_policy`,
Otari default (all three), 8 actions (FactGate and us).

## Research findings

- MahaRERA extensions are routine, not exceptional (extension-record analyses over
  ~56k projects; TOI reporting on repeat extensions) — our extension finding is the
  core buyer-protection moment. Qualitative use only; no unverified stats on-page.
- WebMCP (Chrome proposal, `navigator.modelContext`) lets agents discover page
  tools directly; spec §7 lists WebMCP integration as an extension opportunity.
  Progressive enhancement: register when available, no-op otherwise.
- MCP Streamable HTTP servers are the common "public door" competitors host
  beside static sites (they need a Node host; GitHub Pages cannot). We ship a
  zero-dependency server with identical read tools + tests, deploy documented.

## Backlog implemented this round (atomic commits)

1. Shareable deep links: `?project=P5…` auto-checks, `?compare=A,B` pre-fills compare.
2. Completion timeline (original → revised vs today) rendered from code-computed values.
3. "Copy summary" — plain-text check summary for WhatsApp/family sharing.
4. Print stylesheet for the check + questions (paper trail for site visits).
5. Accessibility pass (WCAG 2.2 skill): skip link, sticky-header scroll margin,
   `prefers-reduced-motion`, target sizes.
6. WebMCP progressive-enhancement registration (`search_projects`, `check_project`).
7. MCP server (`mcp/server.mjs`, zero deps): `initialize`, `tools/list`, `tools/call`
   over snapshot reads; Node integration tests; honest `available:false` until hosted.
8. Parser robustness is already covered by tests (unknown fields stay null).

## Round 2 (done)

9. Peer Clause Desk EN/HI/MR parity (own bundle, toggle, tests, Maestro local+live).
10. Deep links everywhere: main `?project=` / `?compare=`, peer `?clause=<id>`
    (scroll + highlight); Maestro flows local + live.
11. Lighthouse: Accessibility/Performance/SEO/Best-Practices all 100 (local).
12. Runtime JS deferred until assistant nears viewport; sample-text demo button;
    promoter extraction + date-format variants in parser; PWA manifest.
13. Seal-receipt Maestro flow (local + live); CDP-verified verify status text.

## Round 3 (done)

14. Signed release APK installed + launched on emulator (screenshot evidence).
15. Full assistant-chat E2E with zero keys: `tests/e2e-mock-chat.mjs` drives
    headless Chrome against a throwaway `browser://mock` fixture — consent
    cards gate peer calls, website actions execute, mock summary is grounded
    in real tool output. All pass, exit 0; prod manifest untouched.
16. Compare-table screenshot for the gallery (`docs/shots/web-compare.png`).

## Round 4 (done)

17. Mock-chat harness scenario 2: local peer consent **allowed** — peer server
    log proves manifest + network + action bridge fetched cross-origin under
    consent (spec §6 composition, evidenced at network level). Front mock
    summary truncates tool results at 1200 chars, so grounding is asserted
    via the peer's request log, not the summary text.
18. Compare-table gallery screenshot; signed-APK screenshot (round 3).

## Round 5 (done)

19. Print/PDF proof: headless-Chrome print-to-PDF inspected via text
    extraction — evidence, values, source, questions print; assistant and
    buttons are hidden by the print stylesheet. No CSS defects found.
20. Live Lighthouse: all four categories 100 in production (LCP 1.2 s,
    initial weight 31 KiB thanks to deferred runtime boot).

## Round 6 (done)

21. Parser layout regression tests: multiline label/value and tab-separated
    copy-paste layouts parse correctly; name extraction never swallows
    following labels (behaviour already correct — now pinned).
22. Mock-chat harness scenario 3: peer unreachable → allowed call fails
    closed (error in tool results), front agent still completes. Spec §5
    fail-closed behaviour now E2E-evidenced alongside S1/S2.

## Round 7 (done)

23. Spec §6 credential-boundary evidence: peer server log asserted in the
    harness — 36 peer requests during the allowed call, none with
    Authorization. Custom branded 404 page (Pages convention).

## Round 8 (done)

24. Seal-confirmation dialog logic unit-tested in Node (details, refusals for
    unknown regNo and no-findings, exact-call text) — the custom dialog path
    previously only reachable via a real LLM call.
25. README hero screenshot (check + timeline) for skim readers/judges.

## Round 9 (done)

26. Mock-chat harness scenario 4 (manual UI, no LLM): seal → stored hash,
    export-download blob verified byte-identical to the stored receipt,
    edited questions persist across reload. Maestro suite now 9 flows.

## Round 10 (done)

27. General spec-audit CLI (`tools/audit-agentic-site.mjs`, zero-dep,
    importable core + 5 tests): checks manifest/network resolution, agent
    minimums, toolbox shape, links, bridge, A2A card, CORS. Dogfooding
    caught the toolbox-agent schema calibration (official build omits
    function.* there). Passes 9/9 on both our sites (local + live) and
    audits third-party sites usefully (FactGate: 8 PASS / 1 WARN).

## Round 11 (done)

28. GitHub Actions CI (unit tests + both conformance builds on push/PR) —
    first run green. Audit tool validated against three third-party sites
    (FactGate, Agent Atlas pass with accurate WARNs; lapsed Deadline Desk
    correctly FAILs).

## Round 12 (done)

29. MCP hosting prep: `mcp/Dockerfile` (repo-root context, 5-file copy set),
    `.dockerignore`, Render blueprint (`render.yaml`), Docker/Render paths
    in `mcp/README.md`. Layout proven by running the server from a clean
    tree with only the copied files; `docker build` untested here (socket
    permissions) — stated honestly. CI + live-site badges in README.

## Round 13 (done)

30. Audit tool hardening: unresolved `${}` substitution detection in the
    published network (spec §2 fully-resolved requirement) and A2A card
    content validation (JSON validity, skills, endpoint declaration).
    Still 9/9 PASS on both live sites; new checks unit-tested.
31. Minimal `package.json` (type:module, engines node>=22, test/check/audit/
    serve/mcp scripts) — zero dependencies added; full suite verified green
    under explicit ESM.

## Round 14 (done)

32. Audit tool: peer-policy consistency (closed mode requires every peer
    URL origin in allowed_peers) + 5000-char instruction budget WARN.
    Both live sites remain 9 PASS / 0 WARN / 0 FAIL under the stricter
    checks. `.nvmrc` pins Node 22 alongside package.json engines.

## Round 15 (done)

33. Audit tool: manifest↔network sample-query drift WARN and missing
    `llm_config.model_name` WARN (mock-1 placeholder trap). Both live sites
    remain 9 PASS / 0 WARN / 0 FAIL; FactGate control unchanged (8/1/0).

## Round 16 (done)

34. Audit tool: HTTPS transport check (loopback exception) + multi-network
    isolation test. Live audit now 10 PASS / 0 WARN / 0 FAIL.
35. Full 7-flow live Maestro suite re-run against production: 7/7 passed.

## Round 17 (done)

35. Audit tool: links.json bindings must sit inside `allowed_peers`
    (closed mode) — §3.3/§3.2 mutual consistency; invalid links JSON FAILs.
36. CI now also serves both sites and audits them end-to-end on every push
    (in addition to unit tests + build checks); run green.

## Round 18 (done)

36. **Complaint draft generator** — deterministic MahaRERA complaint outline
    built from findings (facts + prayer points + document checklist,
    `[bracketed]` buyer placeholders, not-legal-advice footer), rendered
    after every check with Copy + Print actions. EN/HI/MR heading keys.
37. **Watchlist diff** — every check snapshots findings to localStorage;
    re-checking shows "Since your last check on …" (new / changed / resolved
    findings). Local, free analogue of paid registration-tracking alerts.

## Round 19 (done)

38. InspectRERA evaluation (user-requested): multi-state free RERA library
    (176k projects, 28 registers). No agent artifacts (no manifest/A2A card)
    and robots.txt disallows /api/ — so no scraping or peer-calling; the
    legitimate integration is outbound deep links, now shipped: every check
    result links to `inspectrera.com/projects?q=<regNo>` with attribution,
    and the footer credits them. Their Calculators section inspired #39.
39. EMI calculator (`js/calculators.js`, pure tested helpers + UI section):
    reducing-balance EMI, total interest/payable, Indian digit grouping.
    Maestro flow passes; screenshot in docs/shots/web-calculator.png.

## Round 20 (done)

40. **Expanded snapshot from a legitimate open dataset.** Research (SearXNG):
    InspectRERA crawls public register pages (robots.txt disallows their
    /api/ — no scraping them); AskRera publishes the full MahaRERA
    registered-projects CSV (57,146 rows) free under **CC BY 4.0**.
    `tools/build-snapshot.mjs` maps it to compact tuples; shipped chunk is
    Pune district only (12,963 rows, 1.9MB) lazy-loaded via dynamic import
    so first paint stays light. Status codes mapped (ongoing_extended →
    Active with dates carrying the finding); PC-prefixed non-P5 ids and
    unknown statuses are skipped and counted. KK Tathastu's dataset row
    matches our hand-curated record exactly (independent corroboration);
    the curated record supersedes its snapshot row.
41. **Snapshot-scale hardening** (found via Maestro hangs): search results
    capped at 50 rendered rows, compare selects capped (205 + user),
    agent state/search payloads truncated with counts, manual/deep-link
    checks auto-scroll results into view. A Maestro flow for the snapshot
    deep link kept racing the lazy chunk (scroll/tap polling vs elements
    materialising above the scroll position; screenshots proved the page
    correct) — that path is instead covered deterministically by CDP
    harness scenario 5. Existing Maestro flows re-tuned (scroll budgets).

## Round 19 (done)

42. **Agent capability expansion** (user-requested): builder history by
    promoter (snapshot aggregation: status counts, extended count, known
    units), project internals (units, type, taluka/pincode, planning
    authority from pasted text, caution sheet), price-per-sqft from
    visitor-supplied numbers. All three exposed as agent actions
    (`website_get_builder_profile`, `website_get_project_internals`,
    `website_quote_price_per_sqft`) + manual UI (builder search, caution
    block in results, ₹/sqft mini-calculator). Sold-inventory and market
    ₹/sqft benchmarks are NOT in any legitimate free dataset we hold —
    those stay as InspectRERA deep links, never fabricated.
43. **Caution sheet instead of a verdict**: deterministic watch-outs
    (extension months, overdue, penalty, non-Active status, snapshot
    coverage limits, project size) — evidence lines with questions to ask,
    deliberately no score/buy-avoid verdict.
44. Harness caught a real bug: adding tools without raising the front
    agent's `max_steps` (12 → 20) stalls completion; fixed in the network
    and re-verified (23 harness checks, ALL PASS).

## Round 21 (done)

45. **Delay analytics + locality pulse + similar projects** (researched
    from InspectRERA's delay-index and AskRera's free delayed/lapsed
    datasets — same computation over our CC BY snapshot):
    `delayStats` (extended share, avg/max extension months, overdue count,
    definitions printed assumptions-side), folded into builder profiles;
    `localityPulse` by district/taluka/pincode; `similarProjects`
    (same district, completion ±18mo). New agent actions
    `website_get_locality_pulse`, `website_find_similar_projects`;
    UI: locality pulse block, delay line in builder profile, similar-
    projects list in check results. Paid-only data (complaints, quarterly
    sales/progress) deliberately NOT fabricated — InspectRERA deep links
    remain the route to those.
46. Harness scenario 7 (CDP): locality pulse + similar block over the real
    snapshot. Front max_steps already 20 covers the enlarged toolbox;
    instructions trimmed to stay under the 5000-char builder budget (4999).

## Round 22 (done)

47. **Open price data, legitimately sourced** (user-requested research):
    InspectRERA obtains its data by crawling public register pages (their
    About page says so; robots.txt disallows /api/ — not reusable by us).
    AskRera's free CC BY datasets carry no prices (paid tier does).
    **NHB RESIDEX** is the open official source: quarterly city
    house-price indices (50 cities, base 2024-25) via its public dashboard
    endpoint. `tools/build-residex.mjs` extracts all 50 series into a 7KiB
    generated chunk; `cityTrend` computes QoQ/YoY; UI block in Calculators
    + agent action `website_get_city_price_trend`. Labelled everywhere as a
    city trend benchmark, never a project price. Ready-Reckoner guidance
    values (official eASR portal) remain a possible future deep-link, not
    scraped (form-driven ASPX, fragile).
48. Instructions trimmed to 4,995 chars after the trend tool addition.

## Round 23 (done)

49. **Area-wise official guidance values (user-requested: Moshi/Wakad-level
    prices).** Researched sources: InspectRERA crawls public registers
    (robots.txt disallows their /api/ — not reusable); AskRera free CC BY
    sets have no prices (paid tier does); listings scrapes rejected
    (ToS/provenance). Two legitimate open sources used instead:
    (a) **NHB RESIDEX** city indices via its public dashboard endpoint
    (50 cities, HFC valuations, base 2024-25) → generated 7KiB chunk +
    trend helper + agent action + UI block. (b) **Maharashtra ASR /
    Ready Reckoner** official guidance rates per zone, extracted by
    driving the eASR portal's own ASPX flow (tools/extract-asr.py):
    Moshi, Borhadewadi, Undri, Baner, Kharadi, Wakad sub-zone rows
    (₹/sqm as published; combined "residential/flats" column mirrored
    verbatim — mapping validated by header-position semantics).
    Lookup + project matching in js/area-rates.js; guidance line in
    check results (KK Tathastu → Borhadewadi/Moshi), calculators-section
    lookup, agent action `website_get_area_guidance_value`.
    Guidance ≠ market price — labelled as such everywhere.
    Maestro flow for the trend result was dropped (matcher cannot match
    the mixed-inline result text; screenshots + CDP + unit tests cover
    rendering — same documented limitation class as Devanagari flows).

## Round 24 (done) — product hardening: competitor survey + fixes + film

Full survey of the field (141 live manifests parsed; 16 deep-inspected;
9 hosted MCP endpoints called live): we are 2nd-highest action depth (17),
the only Android companion, the only 3-language site, and would be the
**only site with bridge + A2A card + WebMCP + hosted MCP together** (0/141
today). Nearest demo-legibility rivals: Jeonse Guard (impact in 5 s),
Soi (design), FlightRights Desk (live /mcp + labelled presets). Survey
informed this round's scope; spec + plan:
`docs/superpowers/specs/2026-12-15-product-hardening-design.md`,
`docs/superpowers/plans/2026-12-15-product-hardening.md`.

50. P0 fixes: ASR portal sample rows filtered (was rendering ₹0/sq ft for
    Baner/Kharadi/Wakad — now sane ranges, all-area test); MCP tools search
    the full snapshot (was 5 curated rows; site parity pinned by test);
    MCP hardening (64 KiB body cap, Origin allowlist, 405, protocol clamp,
    initialize instructions, readOnlyHint + closed schemas); outbound
    HMAC webhooks on tools/call (env-gated, fail-open, summary-only payloads).
51. Hosted-door prep: `api/mcp.mjs` Vercel adapter + `vercel.json` rewrite
    (server.mjs behaviour unchanged; adapter HTTP-tested). Deploy itself is
    a one-time user login (`npx vercel login`, steps in mcp/README.md) —
    availability flags flip only after a live 200.
52. Data: snapshot widened Pune-only → 35,180 rows over Pune, Thane, Mumbai
    Suburban, Raigarh, Nashik (5.62 MB lazy chunk, ≤6 MB budget test);
    reproducible fetch+sha256 pin (`tools/fetch-snapshot.mjs`); scheduled
    refresh workflow every 3 days (sha-gated no-op, tests before bot-commit,
    15-min job cap). No scraping anywhere — CC BY dataset + NHB RESIDEX only.
53. Landing legibility (competitor patterns): scenario chips resolved from
    data (KK example/extended/overdue/penalty), hero impact stat with dated
    source (43.6% revised, median +12 mo — regenerated by
    `tools/update-hero-stat.mjs`, freshness pinned by test), capability
    pills + limits line, check-flow SVG diagram, paste-a-receipt verifier
    (hash-chain honesty line), judges/developers footer links, missing
    Locality-pulse i18n key, `escHtml` on all dataset interpolations.
54. Android: `allowBackup=false` (protects WebView-stored API key),
    cleartext scoped to debug emulator host 10.0.2.2 via network security
    config; assembleDebug green. CI now runs the mock-chat E2E harness.
55. HyperFrames product film (`videos/rera-saathi-launch/`, storyline A
    "Four Months", 74 s): real plates + rebuilt moving components (live SVG
    timeline punch-in on the 18/600-unit extension), silent (no audio
    assets/sign-in offline), lint 0/0, check ok (contrast 24/24), delivery
    render verified (1920×1080@30, 74.000 s, 19.7 MB). Supplement to the
    required on-camera video — provenance in its REVIEW.md.

Deferred with reasons (spec): ECDSA receipt signing (would fork the sealed
format; verifier UI ships instead), second peer Rules Desk (verbatim legal
quotes need verified official text), 4-agent network (instructions already
4,995/5,000 chars), embeddable web component, full landing restructure,
full-body Marathi translation.

## Round 25 (done) — MCP hosted, availability flipped

56. Entrant deployed via Vercel (`npx vercel --prod`); endpoint verified live
    on the stable alias (tools/list, Wakad → 19, KK check, preflight 204,
    evil-Origin 403; hashed deployment URL is auth-walled by default).
    Manifest flipped to `available:true` + endpoint/tools, front agent gained
    the MCP descriptor (origin added to `allowed_peers` per official-build
    enforcement), network rebuilt clean, snapshot coverage copy corrected
    to the five shipped districts everywhere it was stale, Hosted-MCP hero
    pill added. RERA Saathi is now the only surveyed entry with bridge +
    A2A card + WebMCP + hosted MCP simultaneously live.

## Remaining queue

- Publish the film MP4 (`videos/rera-saathi-launch/renders/video.mp4`,
  gitignored) as a release/Devpost attachment and link it from the
  submission as the product-intro supplement (round 24/25).
- First scheduled data-refresh run on GitHub Actions (workflow added
  round 24; local dry-run was throttled by this machine's ~10 KB/s to
  askrera.com — the job is time-boxed and sha-gated).
- Upstream PR cognizant-ai-labs/agentic-web#207 — OPEN, awaiting maintainer.
- User-only submission steps (video, Devpost form, Otari claim, KK record
  decision) — see `docs/SUBMISSION.md`.
