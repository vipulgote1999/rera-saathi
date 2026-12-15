# Devpost submission pack (draft — paste when ready)

**Project name:** RERA Saathi — Check a MahaRERA project before you book
**Live URL:** https://vipulgote1999.github.io/rera-saathi/
**Peer URL:** https://vipulgote1999.github.io/rera-saathi/peer/

## Text description (paste into Devpost)

**The problem.** In Maharashtra, a homebuyer's most important documents — the MahaRERA
registration page and the flat agreement — are dense PDFs. The two dates that matter most,
the **original** and **revised** completion dates, sit in adjacent columns nobody compares.
Extensions, overdue possession dates, penalty payments and expired registrations hide in
plain sight, and buyers discover them after paying a booking amount.

**RERA Saathi** reads the public registry like a careful friend would:

1. **Find** — search a labelled snapshot of public MahaRERA records, or paste any
   project's registry-page text. Parsing happens locally in the tab; your documents
   never leave your browser, and fields the text doesn't show stay blank.
2. **Check** — deterministic code (not the model) computes the evidence: months added
   by a completion extension, overdue or within-12-months possession, registration age,
   penalty-on-record, status notes. Every finding shows its values and its source.
   There is deliberately **no score and no verdict**.
3. **Ask** — promoter/RTI questions are drafted from the findings, editable in the tab;
   the exact check can be **sealed as a SHA-256 hash-chained receipt** and exported.
4. **Understand clauses** — after a consent card, the assistant asks our second agentic
   site, the **Clause Desk**, to explain an agreement clause in plain words. Only the
   clause topic crosses origins — never your name, registration number, or documents.

**How it meets the Open Agentic Web spec (MVP 0.3).** It publishes resolved Neuro SAN
JSON (`rera_saathi.network.json`) with `agent-manifest.json`, `links.json`, a closed
`peer_policy`, and CORS-enabled static hosting. The official browser runtime (copied
unchanged) runs a two-agent network — front assistant plus a sealing/questions
specialist — on the **visitor's own key** (Otari default; any OpenAI-compatible BYOK),
with tab-local writes and a confirmation-gated irreversible seal. The Clause Desk peer
loads cross-origin after consent and runs locally on the caller's model; its bridge
shares two read-only actions with any caller. RERA Saathi itself is callable the same
way (snapshot-only reads; visitor-pasted projects are never shared), and publishes an
A2A Agent Card. An **Android companion app** (spec §7 mobile extension) wraps the site
with native navigation and a share bridge; all flows are Maestro-tested.

**Try it in 20 seconds:** open the site, tap **K K Tathastu (P52100080148)** — a real
public record whose completion moved 31/12/2035 → 30/04/2036. The extension row appears
with its evidence. Then paste any MahaRERA page yourself. The workbench needs no AI
key; add one in AI model settings to chat.

**Shared with the community:** the dependency-free check engine, registry-text parser,
and hash-chain receipt module (`js/check-engine.js`, `js/receipt.js` — importable in
Node, fully unit-tested), the Clause Desk peer any site can call, and this open-source
repo. General information only — not legal advice; verify at maharera.maha.gov.in.

## 90-second video script (record yourself explaining; browser footage)

| Time | On screen | Say |
|---|---|---|
| 0:00–0:12 | Title/hero | "I nearly booked a flat without noticing its completion date had already slipped. This is RERA Saathi — it reads the public MahaRERA record the way a careful friend would." |
| 0:12–0:30 | Tap K K Tathastu → extension row | "One tap. The registry originally promised 31 Dec 2035; the revised date is 30 April 2036. Code computed the 4-month extension — the model didn't guess it, and there's no score, just evidence with its source." |
| 0:30–0:45 | Questions section + Seal button → confirm → receipt appears | "Questions for the promoter are drafted from the findings. And I can seal this exact check as a tamper-evident receipt." |
| 0:45–1:05 | Paste-registry-text box (paste sample) | "Any real project works: paste its registry page. It never leaves this tab — watch the fields the text doesn't show stay blank instead of being invented." |
| 1:05–1:25 | Assistant: ask what possession clause means → consent card → Clause Desk answer | "With my own AI key, the assistant explains rows — and after I approve a consent card, it asks the Clause Desk, a second agentic site, what a clause means. Only the topic crosses. My documents never do." |
| 1:25–1:45 | Phone/emulator: Android app, tap Ask assistant | "The Android companion wraps the same site with native navigation — the spec's mobile extension. Other sites can call RERA Saathi back, too. Evidence, not verdicts — before you book." |

Record rules: <2 min, you explaining on camera/voice (not AI-generated), browser footage,
no third-party trademarks/music. Upload public to YouTube, paste link in Devpost.

## Submission checklist

- [ ] This repo pushed; Pages live; re-run `node tools/build_network.mjs … --check` (both sites) after any URL change
- [ ] Screenshots: `docs/shots/web-home.png`, `web-check.png`, `android-app.png` (Devpost needs ≥1)
- [ ] Video recorded per script above, public on YouTube
- [ ] Product film (supplement — NOT a substitute for the on-camera video): publish `videos/rera-saathi-launch/renders/video.mp4` (74 s, 19.7 MB; sha256 + provenance in its `REVIEW.md`) as a release/Devpost attachment and link it in the submission as the product intro. Silent by design (no voiceover/music assets were available offline); say so if you describe it.
- [ ] Host the MCP endpoint (one-time, needs your account): `npx vercel login` then `npx vercel --prod` from the repo root, run the verification curls in `mcp/README.md`, then flip `agent-mcp.json` / `agent-manifest.json` + the hocon MCP descriptor, rebuild, re-check. Until then the site honestly declares `available:false`. Optional demo extras: set `WEBHOOK_URL`/`WEBHOOK_SECRET` on the host to show outbound webhooks firing per tool call.
- [ ] Devpost: register ("Join hackathon"), paste text + live URL + video link + screenshots
- [ ] Otari (optional): claim $10 credit while available — https://otari.ai/dashboard/subscribe?region=us&invite=h4nx-u3d2-ztp8-xhm9 (first 100) — then add 1–2 sentences of Otari feedback in the submission + your Otari account email per the Devpost prompt. Fill-in template (edit to match your real experience; do not submit as-is): "Otari's browser-callable OpenAI-compatible endpoint let our static site use `alibaba/qwen3.8-flash` as the manifest default with visitor BYOK. One improvement: <the concrete friction you hit, e.g. key provisioning steps / model availability / error message clarity>."
- [ ] List on NANDA Index (https://nandaindex.org/) and PR this site into cognizant-ai-labs/agentic-web `docs/agentic_websites.md`
- [ ] Decide: keep the real KK Tathastu record (public facts only) or flip it to demo before submitting — current ruling: **keep real** (public registry facts only; the dataset row corroborates it exactly). Flipping means setting `demo:true` in `js/registry-data.js` and re-capturing the film plates that feature it.
- [ ] Deadline: **11 Jan 2027, 16:00 UTC**
