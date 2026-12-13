import { test } from "node:test";
import assert from "node:assert/strict";
import { builderProfile, pricePerSqft, cautionSheet } from "../js/project-intel.js";
import { decodeSnapshotRow, mergedProjects, loadSnapshot } from "../js/registry-data.js";
import { runChecks } from "../js/check-engine.js";

function rec(over) {
  return {
    regNo: "P52100000001", name: "X", locality: "Haveli", district: "Pune",
    promoter: "Acme Builders LLP", status: "Active", statusCode: 0,
    registeredOn: "2024-01-01", completionOriginal: "2027-01-31", completionRevised: "2027-01-31",
    landAreaSqm: null, projectType: "Residential", penaltyOnRecord: null, demo: false, units: 100,
    ...over,
  };
}

test("builderProfile aggregates counts, extended and units", () => {
  const records = [
    rec({ regNo: "P52100000001", statusCode: 0, units: 100 }),
    rec({ regNo: "P52100000002", statusCode: 1, units: 50 }),
    rec({ regNo: "P52100000003", statusCode: 2, units: null, promoter: "ACME BUILDERS LLP" }),
    rec({ regNo: "P52100000004", promoter: "Other Co", statusCode: 0 }),
  ];
  const p = builderProfile(records, "acme");
  assert.equal(p.totalProjects, 3);
  assert.equal(p.byStatus.ongoing, 1);
  assert.equal(p.byStatus.ongoing_extended, 1);
  assert.equal(p.byStatus.completed, 1);
  assert.equal(p.extendedCount, 1);
  assert.equal(p.totalUnits, 150);
  assert.equal(p.unitsKnown, 2);
  assert.ok(p.projects.length === 3);
});

test("builderProfile returns null for blank/unknown promoter", () => {
  assert.equal(builderProfile([rec({})], ""), null);
  assert.equal(builderProfile([rec({})], "nonexistent"), null);
  assert.equal(builderProfile([], "acme"), null);
});

test("pricePerSqft computes and validates", () => {
  assert.deepEqual(pricePerSqft(8500000, 1000), { perSqft: 8500, totalPriceRupees: 8500000, carpetSqft: 1000 });
  assert.equal(pricePerSqft(0, 1000), null);
  assert.equal(pricePerSqft(100, 0), null);
  assert.equal(pricePerSqft("x", 100), null);
});

test("cautionSheet surfaces extension and status watch-outs without a score", () => {
  const p = rec({ statusCode: 1 });
  const findings = runChecks({ ...p, completionOriginal: "2027-01-31", completionRevised: "2028-01-31" }, "2026-12-13");
  const sheet = cautionSheet(p, findings);
  assert.ok(sheet.some((l) => /extended by 12 months/.test(l)));
  assert.ok(sheet.some((l) => /100 units/.test(l)));
  assert.ok(!/\b(score|verdict|buy|avoid)\b.*\b\d+\s*\/\s*100\b/i.test(sheet.join(" ")));
});

test("cautionSheet with no findings still counsels verification", () => {
  const p = rec({ statusCode: 0, expanded: false, units: undefined });
  const sheet = cautionSheet(p, []);
  assert.ok(sheet.some((l) => /not a promise/i.test(l)));
});

test("snapshot decode preserves units and statusCode for intel", () => {
  const r = decodeSnapshotRow(
    ["P52100000168", "DWARKA PROJECT2", "NAIKNAVARE HOUSING", 1, "Pune", "Khed", "2017-07-07", "2019-12-31", "2027-12-31", "Residential", 176],
    "src",
  );
  assert.equal(r.units, 176);
  assert.equal(r.statusCode, 1);
  assert.equal(r.status, "Active");
});

test("builder profile over the real Pune snapshot finds Naiknavare projects", async () => {
  await loadSnapshot();
  const p = builderProfile(mergedProjects(), "Naiknavare");
  assert.ok(p, "profile found");
  assert.ok(p.totalProjects >= 1);
  assert.ok(p.projects.some((x) => x.regNo === "P52100000168"));
});
