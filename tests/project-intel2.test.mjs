import { test } from "node:test";
import assert from "node:assert/strict";
import { delayStats, localityPulse, similarProjects, builderProfile } from "../js/project-intel.js";

function rec(over) {
  return {
    regNo: "P52100000001", name: "X", locality: "Haveli", taluka: "Haveli", pincode: "411001",
    district: "Pune", promoter: "Acme", status: "Active", statusCode: 0,
    registeredOn: "2024-01-01", completionOriginal: "2027-01-31", completionRevised: "2027-01-31",
    penaltyOnRecord: null, demo: false, units: 10, ...over,
  };
}
const TODAY = "2026-12-13";

test("delayStats: extended share, avg/max months, overdue excludes completed", () => {
  const records = [
    rec({ completionOriginal: "2027-01-31", completionRevised: "2028-01-31" }), // +12
    rec({ regNo: "P52100000002", completionOriginal: "2026-01-31", completionRevised: "2026-07-31" }), // +6, revised past but ongoing => overdue
    rec({ regNo: "P52100000003", statusCode: 2, status: "Completed", completionOriginal: "2024-01-31", completionRevised: "2025-01-31" }), // +12 but completed => not overdue
    rec({ regNo: "P52100000004", completionOriginal: null, completionRevised: null }), // undated
  ];
  const d = delayStats(records, TODAY);
  assert.equal(d.dated, 3);
  assert.equal(d.extended, 3);
  assert.equal(d.extendedSharePct, 100);
  assert.equal(d.avgMonthsAdded, 10);
  assert.equal(d.maxMonthsAdded, 12);
  assert.equal(d.overdue, 1);
});

test("delayStats: empty set is nulls, not NaN", () => {
  const d = delayStats([], TODAY);
  assert.equal(d.extendedSharePct, null);
  assert.equal(d.avgMonthsAdded, null);
});

test("builderProfile includes delay stats", () => {
  const p = builderProfile(
    [rec({ completionOriginal: "2027-01-31", completionRevised: "2028-06-30" })],
    "Acme",
    TODAY,
  );
  assert.equal(p.delay.extended, 1);
  assert.equal(p.delay.maxMonthsAdded, 17);
});

test("localityPulse matches district, taluka and pincode; null on no match", () => {
  const records = [
    rec({}),
    rec({ regNo: "P52100000002", locality: "Baramati", taluka: "Baramati", pincode: "413102", completionOriginal: "2026-01-31", completionRevised: "2027-07-31" }),
    rec({ regNo: "P51900000001", district: "Mumbai Suburban", locality: "Andheri", taluka: "Andheri", pincode: "400053" }),
  ];
  const byDistrict = localityPulse(records, "Pune", TODAY);
  assert.equal(byDistrict.totalProjects, 2);
  assert.equal(byDistrict.delay.extended, 1);
  const byPin = localityPulse(records, "413102", TODAY);
  assert.equal(byPin.totalProjects, 1);
  const byTaluka = localityPulse(records, "haveli", TODAY);
  assert.equal(byTaluka.totalProjects, 1);
  assert.equal(localityPulse(records, "nowhere", TODAY), null);
  assert.equal(localityPulse(records, "", TODAY), null);
});

test("similarProjects: same district, ±18mo window, excludes self, sorted", () => {
  const target = rec({ regNo: "P52100000009", completionRevised: "2028-01-31" });
  const records = [
    target,
    rec({ regNo: "P52100000010", completionRevised: "2028-03-31" }), // +2
    rec({ regNo: "P52100000011", completionRevised: "2026-09-30" }), // -16
    rec({ regNo: "P52100000012", completionRevised: "2030-01-31" }), // +24 out of window
    rec({ regNo: "P51900000009", district: "Mumbai Suburban", completionRevised: "2028-02-29" }), // wrong district
    rec({ regNo: "P52100000013", completionRevised: null }), // undated
  ];
  const sims = similarProjects(records, "P52100000009");
  assert.deepEqual(sims.map((s) => s.regNo), ["P52100000010", "P52100000011"]);
  assert.equal(sims[0].monthsFromTarget, 2);
  assert.deepEqual(similarProjects(records, "P52109999999"), []);
  assert.deepEqual(similarProjects([rec({ completionRevised: null })], "P52100000001"), []);
});
