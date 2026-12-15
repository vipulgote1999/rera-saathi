// Regenerate the hero impact stat in index.html from the shipped snapshot.
//
// The hero claims one dated statistic computed from js/snapshot-data.js
// (share of projects whose completion date was revised, median shift in
// months). This script rewrites ONLY the values inside the
// <!-- hero-stat:start --> … <!-- hero-stat:end --> block, by span id, so
// the scheduled data refresh (which rebuilds the snapshot every three
// days) can keep the claim true without hand-editing HTML. Wording lives
// in js/i18n.js keys (hero.stat*); numbers are language-independent spans.
//
// Usage: node tools/update-hero-stat.mjs [--check]
//   --check: exit 1 if the shipped block differs from computed values.

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { SNAPSHOT_ROWS, SNAPSHOT_META } from "../js/snapshot-data.js";

/** Pure computation over snapshot tuples: [regNo, name, promoter, status,
 *  district, taluka, regDate, originalCompletion, revisedCompletion, ...]. */
export function computeHeroStat(rows, asOf) {
  const list = Array.isArray(rows) ? rows : [];
  const shifts = [];
  for (const r of list) {
    if (r?.[7] && r?.[8] && r[8] > r[7]) {
      shifts.push((Date.parse(r[8]) - Date.parse(r[7])) / 86400000 / 30.44);
    }
  }
  shifts.sort((a, b) => a - b);
  const total = list.length;
  const revised = shifts.length;
  return {
    total,
    revised,
    pct: total > 0 ? (Math.round((1000 * revised) / total) / 10).toFixed(1) : "0.0",
    medianMonths: revised > 0 ? Math.round(shifts[Math.floor(revised / 2)]) : 0,
    asOf: asOf ?? SNAPSHOT_META?.asOf ?? "",
  };
}

const SPANS = [
  ["hero-stat-pct", (s) => `${s.pct}%`],
  ["hero-stat-count", (s) => s.total.toLocaleString("en-IN")],
  ["hero-stat-median", (s) => String(s.medianMonths)],
  ["hero-stat-asof", (s) => s.asOf],
];

export function applyHeroStat(html, stat) {
  let out = String(html);
  if (!out.includes("hero-stat:start") || !out.includes("hero-stat:end")) {
    throw new Error("hero-stat markers not found in index.html");
  }
  for (const [id, value] of SPANS) {
    const re = new RegExp(`(id="${id}"[^>]*>)[^<]*(</span>)`);
    if (!re.test(out)) throw new Error(`hero-stat span #${id} not found`);
    out = out.replace(re, `$1${value(stat)}$2`);
  }
  return out;
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const indexPath = new URL("../index.html", import.meta.url);
  const html = readFileSync(indexPath, "utf8");
  const stat = computeHeroStat(SNAPSHOT_ROWS, SNAPSHOT_META?.asOf);
  const updated = applyHeroStat(html, stat);
  const changed = updated !== html;
  if (process.argv.includes("--check")) {
    console.log(`hero-stat: ${stat.pct}% of ${stat.total.toLocaleString("en-IN")} revised, median +${stat.medianMonths} months, as of ${stat.asOf} — ${changed ? "STALE" : "current"}`);
    process.exit(changed ? 1 : 0);
  }
  if (changed) writeFileSync(indexPath, updated);
  console.log(`hero-stat: ${stat.pct}% of ${stat.total.toLocaleString("en-IN")} revised, median +${stat.medianMonths} months, as of ${stat.asOf}${changed ? " (updated)" : " (already current)"}`);
}
