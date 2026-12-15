import { test } from "node:test";
import assert from "node:assert/strict";
import { findExampleProjects, PROJECTS } from "../js/registry-data.js";

const TODAY = "2026-12-15";

test("KK example preset resolves from the curated list", () => {
  const presets = findExampleProjects(PROJECTS, TODAY);
  const kk = presets.find((p) => p.id === "kk");
  assert.ok(kk, "kk preset present");
  assert.equal(kk.regNo, "P52100080148");
});

test("each resolved preset satisfies its own predicate", () => {
  const byReg = new Map(PROJECTS.map((p) => [p.regNo, p]));
  for (const preset of findExampleProjects(PROJECTS, TODAY)) {
    const p = byReg.get(preset.regNo);
    assert.ok(p, `${preset.id} regNo in list`);
    if (preset.id === "extended") {
      assert.ok(p.completionRevised > p.completionOriginal, "revised after original");
    }
    if (preset.id === "overdue") assert.ok(p.completionRevised < TODAY, "revised completion is past");
    if (preset.id === "penalty") assert.equal(p.penaltyOnRecord, true);
  }
});

test("extended preset means at least 12 months added", () => {
  const preset = findExampleProjects(PROJECTS, TODAY).find((p) => p.id === "extended");
  assert.ok(preset);
  const p = PROJECTS.find((x) => x.regNo === preset.regNo);
  const days = (Date.parse(p.completionRevised) - Date.parse(p.completionOriginal)) / 86400000;
  assert.ok(days >= 365, `extension days: ${days}`);
});

test("unresolvable presets are omitted, never fabricated", () => {
  const bare = [{ regNo: "P52000000001", name: "Plain", completionOriginal: null, completionRevised: null, penaltyOnRecord: null }];
  const presets = findExampleProjects(bare, TODAY);
  assert.deepEqual(presets, []);
});
