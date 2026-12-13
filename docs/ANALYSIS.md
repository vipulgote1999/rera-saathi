# Open Agentic Web Challenge — In-depth Analysis

_Researched 2026-12-13 from Devpost (overview, resources, rules, updates), the official
GitHub repo + MVP spec v0.3, and the live contributed-sites list. All links verified live._

## 1. The challenge at a glance

| Item | Fact |
|---|---|
| Name | Open Agentic Web Challenge (Cognizant) |
| Site | https://cognizant-agenticweb.devpost.com/ |
| Deadline | **11 Jan 2027, 8:00am PST (16:00 UTC)** — ~29 days from 13 Dec 2026 |
| Judging | 11–18 Jan 2027; winners ~19 Jan 2027 |
| Prize fund | **$10,000 cash** ($5,000 / $3,000 / $2,000) + $2,750 Otari credit + signed Aston Martin F1 gear (Alonso/Stroll) — Total $13,000 value per updates |
| Employee prize | $250 Otari credit (sponsor/partner employees only) |
| Field size | **5,602 participants** registered (Devpost counter, 13 Dec 2026) |
| Format | Online, public, worldwide (age of majority; OFAC-sanctioned + Brazil/Quebec/Russia etc. excluded) |
| Organisers | Cognizant (Cognizant AI Lab), MIT Media Lab **NANDA**, Mozilla (Otari), AWS, UT Austin, AI Commons |
| Judges | Babak Hodjat (Cognizant CAIO), Ramesh Raskar (MIT NANDA), Risto Miikkulainen (UT Austin), Toto Bille (Mozilla.ai), Madisen Taylor (AI Commons) |
| Official repo | https://github.com/cognizant-ai-labs/agentic-web (README + `docs/worldwide_agentic_web_mvp_spec.md` MVP Profile 0.3, 18 Nov 2026) |
| Offices | Slack (openagenticwe workspace), GitHub issues/discussions, weekly office hours (Zoom) |

Full link inventory: §8.

## 2. What you must build (Stage-1 pass/fail gate)

A **working open agentic website** with standard web tech, conforming to the MVP spec:

1. A publicly accessible conforming **`.json` file** describing an agent network + capabilities
   (spec form: `agent-manifest.json` + resolved `<network>.network.json`, CORS-enabled).
2. A **`runtime` file** that runs the agent network **in the browser** (reference: nsDeploy
   runtime, copied unchanged from the `agentify-website` skill).
3. An **interface** for users/agents to interact with the network (chat mounted in the page).
4. Optional: interface to configure LLMs/keys (BYOK — runtime provides this).
5. The network should interact with the website, optionally with **other agentic websites**,
   and/or be **called by** other agentic websites.
6. Everything open source.

**Submission also requires:** public URL, text description, **<2-min YouTube video** (entrant
explaining on camera, browser footage, no third-party trademarks/music), ≥1 screenshot.
Judges may judge from description/video alone — the demo must be legible in 2 minutes.

## 3. The spec in one page (MVP Profile 0.3)

Three tenets:

1. **Common multi-agent representation** — Neuro SAN HOCON data model; JSON is a valid
   serialisation. Published form must be fully resolved (no includes/substitutions). Each agent:
   unique `name`, `function.description`, JSON-Schema `parameters`, `instructions`, `tools`
   (local agents, peer-network URLs, or MCP descriptors).
2. **Browser execution & site composition** — JS runtime parses/validates, runs the agent loop,
   streams, dispatches tool calls, enforces **bounded execution** (steps/depth/time), fail-closed.
   Peer loading protocol: URL `https://peer.example/agents/transit` → fetch
   `https://peer.example/agents/agent-manifest.json` → exact-name match (else fail) → fetch
   manifest's `hocon` → validate → run **locally in the caller's browser** on the **caller's**
   router/key. Consent card before each third-party contact; per-hop policy repeats.
   Minimum public files: `agent-manifest.json`, the network `.network.json`, `links.json`
   (peer bindings). Optional: A2A card at `/.well-known/agent-card.json`, coded-tool bundles.
3. **Pluggable inference** — site default router/model and/or visitor **BYOK**. Key lives only
   in caller's browser `localStorage`, sent only to the chosen router, never to peers, never
   in URLs/manifests/prompts. Peer manifests cannot override the caller's router.

Cross-cutting: peer definitions are **untrusted input** (prompt-injection surface);
**private context (`sly_data`) is deny-by-default** across boundaries, allow-listed by named
field; writes need runtime-owned confirmation bound to origin+args (idempotency, receipts);
unknown outcome after a write must be reported as unknown, never silently retried.

**§6 interoperability checks** (what "conforming" demonstrably means): publish a 2-agent
network from HTTPS; run with default and/or BYOK router; call one internal agent + one grounded
capability (MCP or site action); after approval load an exact named network from a second
origin and run it locally; prove the second site never receives the user key and cannot change
the router; prove private context absent at peer unless explicitly allowed; stop invalid
network / cycle / over-budget / denied origin with visible errors.

§7 extensions explicitly invited: MIT NANDA Index registration, A2A discovery, WebMCP,
registries/search, identity/reputation, conformance tests, **mobile app integration
(Android): "A mobile app or embedded browser runtime could load agent networks and expose app
capabilities through permission-bound actions"** — this legitimises an Android companion app
as a differentiator.

## 4. Judging criteria (Stage 2, equally weighted) → how to win each

| Criterion | What judges reward | Our design response |
|---|---|---|
| **Technological Implementation** | How well built; effective use of the OAWeb spec | Official runtime unchanged; `build_network.mjs --check` clean; 2-agent network (front + specialist); ≥1 peer composition cross-origin with consent card; deny-by-default `sly_data` (no private fields cross); bounded steps; A2A card; deterministic code-owned checks; test suite |
| **Design** | Complete coherent product, not a PoC | Real product surface (registry search, check panel, compare, question builder, receipt export) usable **zero-key**; assistant is one part of the page, not the whole page; mobile-responsive; accessible (labels, focus mgmt) |
| **Potential Impact** | Credible specific problem + real audience; shared tools/services | Indian homebuyers vs dense RERA registry (real, personal motivating case); ship reusable tools: (a) deterministic check engine, (b) registry-text parser, (c) hash-chained receipt format/verifier doc, (d) the Clause Desk peer any site can call. Register on NANDA Index + PR to agentic_websites.md |
| **Quality of the Idea** | Creative, non-obvious; genuine problem understanding | "Code computes, model explains, **no verdict**" — findings are evidence rows with sources, never a score; privacy story: your agreement text never leaves the tab; two-origin composition is the user's own clause desk |

Tie-break order = criteria order above, so Technological Implementation first.

## 5. Competitive landscape (live `docs/agentic_websites.md`, 50+ sites)

Crowded: trust/security auditors & conformance tools (~15), "desk" clones (deadline, flight,
recall, spend, bounty, solar…), pizza/guesthouse clones, agent directories.
**Notably empty:** Indian civic/consumer-rights data desks; homebuyer due-diligence; mobile
(Android) companions; paperwork-understanding flows for Indian regulatory documents.
Winning entries so far share: zero-key deterministic workbench + optional BYOK assistant,
bridge-shared read actions (`callerOrigins: ["*"]`), sealed/hash-chained receipts,
"no score/no verdict" honesty, consent-card peer calls, demo data labelled as demo.

## 6. Concept scoring (idea selection)

Scored /5 per judging criterion + buildability in-session.

| Idea | Tech | Design | Impact | Idea | Buildable | Verdict |
|---|---|---|---|---|---|---|
| A. Pizza/tiffin agentify clone | 3 | 4 | 2 | 1 | 5 | Familiar but crowded, generic story |
| B. Hackathon deadline desk | 3 | 4 | 3 | 2 | 4 | Crowded (Deadline Desk, Rulecard, Spare Hours) |
| C. **RERA homebuyer due-diligence desk + clause peer + Android app** | 5 | 5 | 5 | 5 | 4 | **Chosen** — real personal case (KK Tathastu, Pune), untouched niche, §7 mobile extension, deterministic-grounded |
| D. Trust auditor | 3 | 3 | 3 | 2 | 4 | Saturated (~15 live) |
| E. Generic business agentify (salon/clinic) | 3 | 4 | 3 | 3 | 5 | Solid fallback if RERA data proves brittle |

### Chosen concept: **RERA Saathi** (र-era साथी, "RERA companion")

A zero-backend agentic site that helps a Maharashtra homebuyer check a project **before**
booking: look up a MahaRERA registration in a labelled public snapshot (or paste registry-page
text and parse it locally), run deterministic checks (completion extension months, possession
proximity, registration age, penalty-on-record), compare two projects, build a question list
for the promoter/RTI, and seal a hash-chained receipt — while a front agent (on the visitor's
own key) explains findings and, after a consent card, asks the **Clause Desk peer site** (second
origin, same repo under `/peer/`) to explain agreement clauses in plain words. Verdicts and
scores deliberately absent; every finding carries its evidence values and source. Plus an
Android companion app (WebView + native share) tested with Maestro, per spec §7.

Motivating real case (public registry facts only, zero personal data): KK Tathastu,
Reg. **P52100080148** (Moshi, Pune; Vrunda Skyscrapers), registered 02/05/2025, Active,
proposed completion **31/12/2035 → revised 30/04/2036** (+4 months), 25,412 m² layout.
The site presents dated evidence rows an ordinary buyer would miss.

## 7. Risks & mitigations

| Risk | Mitigation |
|---|---|
| Judges have no API key → chat dead | Zero-key deterministic workbench is first-class; runtime BYOK UI + Otari default model in manifest; optional scripted-demo answers labelled as demo |
| Demo registry data accuracy | KK Tathastu row sourced from the public MahaRERA PDF (facts §6); other built-ins are **labelled fictional demo projects** (Marrow-Point precedent); "verify at maharera.maha.gov.in" on every row; paste-parser for any real project |
| Legal sensitivity (naming a real promoter/project) | Public facts only, no allegations, no verdict/score, disclaimer "general information, not legal advice"; user reviews before submitting (can flip to fictional) |
| Peer cross-origin on one host | Subpath peer (`/peer/<network>`) works with the URL-derivation protocol on GitHub Pages; locally two ports = two origins for the demo and for `check_partner.mjs` |
| Deployment/public URL | GitHub Pages from this repo (static, CORS headers via `_headers`/Pages defaults + `serve_site.mjs` locally); submission needs the live URL |
| Video (entrant must explain on camera) | Cannot be fabricated: ship a timed 90-second script/storyboard/screenshot set; **user records** it (flagged as the one human-blocked item) |
| Otari credits | First 100 claimants, $10 (Devpost update 3 days ago): https://otari.ai/dashboard/subscribe?region=us&invite=h4nx-u3d2-ztp8-xhm9 — claim early; not required (any OpenAI-compatible BYOK works) |

## 8. Link inventory (everything found)

**Hackathon:** overview https://cognizant-agenticweb.devpost.com/ · resources
https://cognizant-agenticweb.devpost.com/resources · rules
https://cognizant-agenticweb.devpost.com/rules · updates
https://cognizant-agenticweb.devpost.com/updates · discussions
https://cognizant-agenticweb.devpost.com/forum_topics · register
https://cognizant-agenticweb.devpost.com/register?flow%5Bdata%5D%5Bchallenge_id%5D=32026

**Official repo & spec:** https://github.com/cognizant-ai-labs/agentic-web ·
spec `docs/worldwide_agentic_web_mvp_spec.md` · quickstart `docs/quickstart.md` ·
providers `docs/providers/providers.md` · Otari doc `docs/providers/otari.md` ·
contributed sites `docs/agentic_websites.md` · agentify skill `skills/agentify-website/`
(runtime/, scripts/ build_network/serve_site/check_partner, references/linking.md,
site_actions.md, network_design.md, bundle_and_hosting.md) · examples
`examples/{guesthouse,marrow_point_pizza,harbor_tours}[_agentified]`

**Reference implementations:** nsDeploy https://github.com/cognizant-ai-lab/nsdeploy ·
Neuro SAN https://github.com/cognizant-ai-lab/neuro-san (HOCON ref) · Neuro SAN Studio
https://github.com/cognizant-ai-labs/neuro-san-studio · MAUI
https://github.com/cognizant-ai-lab/neuro-san-ui

**Partners/platforms:** Otari https://otari.ai/ (+ claim link §7) · NANDA Index
https://nandaindex.org/ · MIT NANDA https://www.media.mit.edu/groups/nanda/overview/ ·
Worldwide Agentic Web https://worldwideagenticweb.org (+ Substack
https://worldwideagenticweb.substack.com/p/what-is-the-world-wide-agentic-web) ·
MahaRERA https://maharerait.maharashtra.gov.in/ · Cognizant AI Lab blog
https://www.cognizant.com/us/en/ai-lab/blog/open-agentic-web-challenge

**Support:** Slack https://join.slack.com/t/openagenticwe-llj6028/shared_invite/zt-4gfqlwz2t-FTCfpZ8zWlbPGCLxDZ9rIQ ·
GitHub issues/discussions (github.com/cognizant-ai-labs/agentic-web/issues|discussions) ·
office hours Zoom (Devpost updates) · email hackathon manager via Devpost

**Adjacent standards:** MCP https://modelcontextprotocol.io · A2A
https://a2a-protocol.org/latest/specification/ · AgentFacts/NANDA Index · ARD
https://agenticresourcediscovery.org/
