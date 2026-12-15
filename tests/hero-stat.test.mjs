import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { computeHeroStat, applyHeroStat } from "../tools/update-hero-stat.mjs";
import { SNAPSHOT_ROWS, SNAPSHOT_META } from "../js/snapshot-data.js";

function row(original, revised) {
  const r = new Array(12).fill(null);
  r[7] = original;
  r[8] = revised;
  return r;
}

test("computeHeroStat counts revised rows and medians the shift", () => {
  const rows = [
    row("2020-01-01", "2021-01-01"), // +12mo
    row("2020-01-01", "2022-01-01"), // +24mo
    row("2020-01-01", "2020-07-01"), // +6mo
    row("2020-01-01", "2020-01-01"), // unchanged
    row(null, null), // unknown
  ];
  const s = computeHeroStat(rows, "2026-01-01");
  assert.equal(s.total, 5);
  assert.equal(s.revised, 3);
  assert.equal(s.pct, "60.0");
  assert.equal(s.medianMonths, 12);
  assert.equal(s.asOf, "2026-01-01");
});

test("applyHeroStat rewrites only the marked span values", () => {
  const html = `<!-- hero-stat:start --><span id="hero-stat-pct">0%</span><span id="hero-stat-count">0</span><span id="hero-stat-median">0</span><span id="hero-stat-asof">?</span><!-- hero-stat:end --><span id="hero-stat-pct">keep</span>`;
  const out = applyHeroStat(html, { pct: "44.5", total: 12963, medianMonths: 12, asOf: "2026-12-11" });
  assert.ok(out.includes('id="hero-stat-pct">44.5%</span>'));
  assert.ok(out.includes('id="hero-stat-count">12,963</span>'));
  assert.ok(out.includes('id="hero-stat-median">12</span>'));
  assert.ok(out.includes('id="hero-stat-asof">2026-12-11</span>'));
  assert.ok(out.endsWith('<span id="hero-stat-pct">keep</span>'), "outside-block span untouched");
});

test("shipped hero block matches the computed stat for the current snapshot", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const stat = computeHeroStat(SNAPSHOT_ROWS, SNAPSHOT_META.asOf);
  assert.equal(applyHeroStat(html, stat), html, "run node tools/update-hero-stat.mjs to refresh the hero stat");
});
