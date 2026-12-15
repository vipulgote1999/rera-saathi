# SPEC — RERA Saathi product film (storyline A "Four Months")

74 s · 1920×1080 · 30 fps · no voiceover · silent (no BGM/SFX assets available offline;
HeyGen signed out — see REVIEW.md). Built with `--skill=hyperframes` launch workflow.

## Tokens (from styles.css, verified in capture tokens.json)

- paper `#fdfcf8` (ground), ink `#14201d`, teal `#0e4f4a`, teal-dark `#093b37`
- amber `#f5c044` — rationed: f01 underlines+stamp, f06 extension segment only
- line `#dde5e0`, muted `#5b6b66`, card `#ffffff`, note-bg `#fdf3d7`
- sans: `"Avenir Next","Segoe UI",system-ui,sans-serif` · serif (registry text only):
  `"Iowan Old Style",Palatino,Georgia,serif` · mono for hashes: ui-monospace stack
- radius 14px cards; content column feel 1020–1060px on paper ground

## BANNED (launch.md + film.md + anti-slop)

No invented UI/buttons/dashboards; no mock government registry UI (only the site's own
sample paste text); no dark void, glow, particles, purple gradients; no title over a
dimmed screenshot as the main event; no three-card feature row; no docked corner logo;
no fabricated numbers — every value on screen comes from `assets/data/kk-data.json`
(real engine output) or a real plate. Missing screens (consent card, agent answer)
are labelled placeholder cards, drawn as plain labelled cards — never fake product UI.

## Scenes (time-coded; handoffs where an element continues)

| id | t | dur | Shot | Copy on screen | Motion (hyperframes-animation) |
|---|---|---|---|---|---|
| f01-dates | 0 | 6 | Macro serif registry lines; amber sweep under both date lines; "4 months" stamp | sample paste text (site's own) | wrapper scale 1.34→1.12 · lines stagger · underline scaleX · stamp back.out pop |
| f02-wall | 6 | 5 | Same text block now a wall; scale continues 1.12→0.55 | "Two dates, three screens apart" | viewport-change (continuous take handoff from f01) |
| f03-workbench | 11 | 5 | Real home plate (1920) settles; headline slams | "Check a MahaRERA project / before you book" | plate scale settle · kinetic-beat-slam ×2 |
| f04-pick | 16 | 7 | Rebuilt search row (real labels+rows): type regNo, list collapses to KK, cursor clicks | typed `P52100080148` | discrete typing (object tween) · row collapse · cursor-click-ripple |
| f05-check | 23 | 8 | Rebuilt finding row assembles cell by cell; monthsAdded counts 0→4 | real finding values | waterfall-entry ×3 · counting-dynamic-scale |
| f06-gap | 31 | 10 | Live SVG timeline (600×104; today x=40, original 542, revised 560): baseline draws, amber segment draws, punch-in ×3.2 on segment, pull back | "Four months, hidden in the record" / "+4 months" | svg-path-draw (pathLength) · coordinate-target-zoom · count pop |
| f07-ask | 41 | 6 | Question cards (real engine strings) accumulate | "Drafted from the findings" | waterfall-entry ×2 |
| f08-seal | 47 | 6 | Findings plate background; cursor clicks Seal; receipt card pops with REAL sealed hash | "Sealed, tamper-evident" | cursor-click-ripple · spring-pop-entrance |
| f09-peer | 53 | 8 | Labelled consent placeholder card → morph to real Clause Desk plate crop | "Only the topic crosses" | card-morph · viewport dive |
| f10-mobile | 61 | 7 | Real Android emulator plate in phone frame, slow push | "Evidence, not verdicts." + surfaces line | spring-pop · slow push 1→1.06 |
| f11-endcard | 68 | 6 | Real favicon mark clicked, wordmark wipes, URL+CTA hold | "RERA Saathi" / URL / "Check before you book" | cursor-click · clip-path wipe · hold 2.5s |

Hand-off f01→f02: same text block, wrapper scale 1.12 at cut, same origin (50% 42%).
Hand-off f09 internal: placeholder card exits left as plate enters right (clean cut shape, no shared element).

## Plates (all real, captured 2026-12-15 from local servers serving merged master)

- `assets/plates/home-1920.png` — hero/workbench/search/chips (f03 plate, f04 reference)
- `assets/plates/check-findings.png` — crop: KK header + finding row + site timeline + caution (f08 bg)
- `assets/plates/peer-possession.png` — crop: Clause Desk "Possession date" card (f09)
- `assets/android-signed.png` — signed release APK emulator plate (f10)
- `assets/favicon.svg` — the site's own mark (f11)
- Rebuilt components (moving pieces only, real labels/values): search row f04, finding row f05,
  timeline SVG f06, question cards f07, receipt card f08 (values from kk-data.json, real seal).
