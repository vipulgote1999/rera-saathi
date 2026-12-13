import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildComplaintDraft,
  diffCheckSnapshots,
  runChecks,
} from "../js/check-engine.js";
import { findProject } from "../js/registry-data.js";

const kk = findProject("P52100080148");
const kkFindings = runChecks(kk, "2026-12-13");

test("complaint draft: addressed, factual, with placeholders and disclaimer", () => {
  const draft = buildComplaintDraft(kk, kkFindings, "2026-12-13");
  assert.match(draft, /Maharashtra Real Estate Regulatory Authority/);
  assert.match(draft, /K K Tathastu/);
  assert.match(draft, /P52100080148/);
  assert.match(draft, /31\/12\/2035/);
  assert.match(draft, /30\/04\/2036/);
  assert.match(draft, /extended by 4 months/);
  assert.match(draft, /\[Your full name\]/);
  assert.match(draft, /not legal advice/i);
  assert.match(draft, /maharera\.maha\.gov\.in/);
});

test("complaint draft: findings enumerated, no verdict language", () => {
  const draft = buildComplaintDraft(kk, kkFindings, "2026-12-13");
  assert.match(draft, /Facts from the public register/);
  assert.match(draft, /proposed completion date was extended/i);
  assert.ok(!/\b(guilty|fraud|cheated|illegal builder)\b/i.test(draft));
  assert.match(draft, /Prayer|clarification/i);
});

test("complaint draft with no findings says so plainly", () => {
  const draft = buildComplaintDraft(kk, [], "2026-12-13");
  assert.match(draft, /no findings/i);
  assert.ok(!/extended by/.test(draft));
});

test("diffCheckSnapshots: added, removed, changed, unchanged", () => {
  const prev = {
    regNo: "P52100080148", checkedOn: "2026-01-01",
    findings: [
      { code: "completion_extended", evidence: { monthsAdded: 2 } },
      { code: "penalty_on_record", evidence: { penaltyOnRecord: true } },
    ],
  };
  const curr = {
    regNo: "P52100080148", checkedOn: "2026-12-13",
    findings: [
      { code: "completion_extended", evidence: { monthsAdded: 4 } },
      { code: "possession_within_12m", evidence: { daysFromToday: 30 } },
    ],
  };
  const d = diffCheckSnapshots(prev, curr);
  assert.deepEqual(d.added, ["possession_within_12m"]);
  assert.deepEqual(d.removed, ["penalty_on_record"]);
  assert.equal(d.changed.length, 1);
  assert.equal(d.changed[0].code, "completion_extended");
  assert.equal(d.changed[0].from.monthsAdded, 2);
  assert.equal(d.changed[0].to.monthsAdded, 4);
  assert.equal(d.unchanged, 0);
});

test("diffCheckSnapshots: identical snapshots, null prev, wrong project", () => {
  const snap = { regNo: "P52100080148", checkedOn: "2026-12-13", findings: [{ code: "x", evidence: { a: 1 } }] };
  const same = diffCheckSnapshots(snap, snap);
  assert.deepEqual([same.added, same.removed, same.changed], [[], [], []]);
  assert.equal(same.unchanged, 1);
  assert.equal(diffCheckSnapshots(null, snap), null);
  assert.equal(diffCheckSnapshots({ ...snap, regNo: "P52100070001" }, snap), null);
});
