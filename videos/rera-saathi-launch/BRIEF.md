# BRIEF — RERA Saathi product film

**Storyline A — "Four Months"** (pre-approved ruling: storyline A adopted; KK Tathastu stays the real public record).

- **Length / canvas:** 74 s, 1920×1080, 30 fps. Root `data-duration="74"`.
- **Sound:** no voiceover (signed out of HeyGen — no voice, no catalog music). SFX-only from the 19 bundled HyperFrames effects. No BGM unless authorised later.
- **The one thing:** MahaRERA publishes a completion date and then quietly revises it. Four months can hide there. RERA Saathi reads the record and shows you the pair — sealed, repeatable, and answerable by other agents.
- **Real data spine:** K K TATHASTU, P52100080148, Moshi, Pune; original completion `31/12/2035`, revised `30/04/2036` (+4 months). Dates and labels are the site's own; nothing derived that the source does not say.
- **Plates:** live site and `/peer/` captured with `hyperframes capture` plus a driven Playwright walkthrough (lane-local, system Chrome). Agent-chat answers, peer answers and the consent card that need a BYOK key are labelled placeholder cards, never drawn UI.
- **Frames (11):** f01 dates hook → f02 wall → f03 workbench → f04 pick → f05 check → f06 timeline payoff (live rebuilt SVG, xo=542 xr=560 xt=40, viewBox 600×104) → f07 ask → f08 seal → f09 peer consent → f10 Android plate → f11 end card.
- **Gates:** G1 posed stills reviewed in the lane report (heads-up, not a pause); G2 `check --json` + `snapshot --review` heads-up in the lane report.

Source of truth: `styles.css` tokens (paper #fdfcf8, ink #14201d, teal #0e4f4a, amber #f5c044 rationed), `js/rera-page.js` for the timeline geometry, `docs/shots/` for the Android plate.
