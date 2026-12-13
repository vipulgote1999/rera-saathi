import { test } from "node:test";
import assert from "node:assert/strict";
import { cityTrend } from "../js/calculators.js";
import { parseTrendResponse } from "../tools/build-residex.mjs";
import { RESIDEX_SERIES, RESIDEX_META } from "../js/residex-data.js";

test("cityTrend computes QoQ and YoY from the Pune series", () => {
  const t = cityTrend(RESIDEX_SERIES.Pune);
  assert.equal(t.latestQuarter, "Sep 2026");
  assert.equal(t.latestValue, 108.85);
  assert.equal(t.quarters, 6);
  // YoY vs Sep 2025 (101.02): +7.75%
  assert.ok(Math.abs(t.yoyPct - 7.8) < 0.15, `yoy=${t.yoyPct}`);
  // QoQ vs Jun 2026 (104.9): +3.77%
  assert.ok(Math.abs(t.qoqPct - 3.8) < 0.15, `qoq=${t.qoqPct}`);
});

test("cityTrend handles short/empty series", () => {
  assert.equal(cityTrend([]), null);
  assert.equal(cityTrend(null), null);
  const short = cityTrend([["Jun 2025", 100], ["Sep 2025", 102]]);
  assert.equal(short.yoyPct, null);
  assert.equal(short.qoqPct, 2);
});

test("parseTrendResponse extracts cities and skips non-numeric cells", () => {
  const payload = JSON.stringify({
    status: "Success",
    data: JSON.stringify([
      { QTR_YEAR: "Jun 2025", Pune: 101.13, Mumbai: "n/a" },
      { QTR_YEAR: "Sep 2025", Pune: 101.02, Mumbai: 100.91 },
    ]),
  });
  const cities = parseTrendResponse(payload);
  assert.deepEqual(cities.Pune, [["Jun 2025", 101.13], ["Sep 2025", 101.02]]);
  assert.deepEqual(cities.Mumbai, [["Sep 2025", 100.91]]);
  assert.throws(() => parseTrendResponse(JSON.stringify({ status: "Error", data: "[]" })), /RESIDEX status/);
});

test("shipped RESIDEX data covers Pune and Mumbai with meta", () => {
  assert.ok(RESIDEX_SERIES.Pune?.length >= 4);
  assert.ok(RESIDEX_SERIES.Mumbai?.length >= 4);
  assert.equal(RESIDEX_META.source, "NHB RESIDEX");
  assert.ok(RESIDEX_META.cities >= 40);
});
