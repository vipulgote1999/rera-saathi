import { test } from "node:test";
import assert from "node:assert/strict";
import {
  runChecks,
  compareProjects,
  buildQuestions,
  parseRegistryText,
  monthsBetween,
} from "../js/check-engine.js";
import { PROJECTS, findProject } from "../js/registry-data.js";

const kk = findProject("P52100080148");

test("KK Tathastu snapshot: real record present, completion extended by 4 months", () => {
  assert.ok(kk, "KK Tathastu record exists");
  assert.equal(kk.demo, false);
  assert.equal(kk.completionOriginal, "2035-12-31");
  assert.equal(kk.completionRevised, "2036-04-30");
  const findings = runChecks(kk, "2026-12-13");
  const ext = findings.find((f) => f.code === "completion_extended");
  assert.ok(ext, "extension finding present");
  assert.equal(ext.evidence.monthsAdded, 4);
  assert.equal(ext.evidence.original, "2035-12-31");
  assert.equal(ext.evidence.revised, "2036-04-30");
});

test("no verdict/score fields on any finding", () => {
  for (const f of runChecks(kk, "2026-12-13")) {
    assert.equal(f.verdict, undefined);
    assert.equal(f.score, undefined);
    assert.ok(f.evidence && typeof f.evidence === "object");
    assert.ok(f.source, "every finding carries a source");
  }
});

test("overdue possession when revised date is before today", () => {
  const findings = runChecks(kk, "2040-01-01");
  assert.ok(findings.some((f) => f.code === "possession_overdue"));
});

test("possession within 12 months: exactly 12 months counts, 12m+1d does not", () => {
  const p = { ...kk, completionOriginal: "2027-12-13", completionRevised: "2027-12-13" };
  assert.ok(runChecks(p, "2026-12-13").some((f) => f.code === "possession_within_12m"));
  const p2 = { ...p, completionRevised: "2027-12-14" };
  assert.ok(!runChecks(p2, "2026-12-13").some((f) => f.code === "possession_within_12m"));
});

test("unknown completion dates produce no completion findings (never guessed)", () => {
  const p = { ...kk, completionOriginal: null, completionRevised: null };
  const codes = runChecks(p, "2026-12-13").map((f) => f.code);
  assert.ok(!codes.includes("completion_extended"));
  assert.ok(!codes.includes("possession_overdue"));
  assert.ok(!codes.includes("possession_within_12m"));
});

test("revised earlier than original does not claim an extension", () => {
  const p = { ...kk, completionOriginal: "2030-01-31", completionRevised: "2029-01-31" };
  assert.ok(!runChecks(p, "2026-12-13").some((f) => f.code === "completion_extended"));
});

test("monthsBetween handles month ends", () => {
  assert.equal(monthsBetween("2035-12-31", "2036-04-30"), 4);
  assert.equal(monthsBetween("2026-01-31", "2026-02-28"), 1);
  assert.equal(monthsBetween("2026-02-28", "2026-01-31"), -1);
});

test("penalty_on_record only when true; status note only when not Active", () => {
  const p = { ...kk, penaltyOnRecord: true, status: "Expired" };
  const codes = runChecks(p, "2026-12-13").map((f) => f.code);
  assert.ok(codes.includes("penalty_on_record"));
  assert.ok(codes.includes("status_not_active"));
  const codes2 = runChecks(kk, "2026-12-13").map((f) => f.code);
  assert.ok(!codes2.includes("penalty_on_record"));
  assert.ok(!codes2.includes("status_not_active"));
});

test("compareProjects aligns rows and flags differing completion", () => {
  const a = PROJECTS[0];
  const b = PROJECTS.find((p) => p.regNo !== a.regNo);
  const rows = compareProjects(a, b);
  assert.ok(rows.some((r) => r.field === "completionRevised" && r.differs === true));
  assert.ok(rows.every((r) => "field" in r && "a" in r && "b" in r && "differs" in r));
});

test("buildQuestions emits one question per finding code, with project name", () => {
  const qs = buildQuestions(runChecks(kk, "2026-12-13"), kk);
  const ext = qs.find((q) => q.code === "completion_extended");
  assert.ok(ext && ext.text.includes(kk.name));
  assert.ok(qs.every((q) => q.text.endsWith("?")));
});

const SAMPLE = `Project Details Registration Number : P52100080148 Date of Registration : 02/05/2025
Project Status Active Project Name K K TATHASTU
Proposed Completion Date (Original) 31/12/2035 Proposed Completion Date (Revised) 30/04/2036
Total Land Area of Approved Layout (Sq. Mts.) 25412 District Pune`;

test("parseRegistryText extracts regNo, dates, status, area, name", () => {
  const r = parseRegistryText(SAMPLE);
  assert.ok(r);
  assert.equal(r.regNo, "P52100080148");
  assert.equal(r.completionOriginal, "2035-12-31");
  assert.equal(r.completionRevised, "2036-04-30");
  assert.equal(r.status, "Active");
  assert.equal(r.landAreaSqm, 25412);
  assert.ok(r.name.toUpperCase().includes("TATHASTU"));
});

test("parseRegistryText returns null on garbage and never invents dates", () => {
  assert.equal(parseRegistryText("hello world no registry here"), null);
  const partial = parseRegistryText("Registration Number : P52100080148 Project Status Active");
  assert.ok(partial);
  assert.equal(partial.completionOriginal, null);
  assert.equal(partial.completionRevised, null);
});

test("registry data: every record has source; demo records flagged", () => {
  for (const p of PROJECTS) {
    assert.ok(p.source?.label && p.source?.url, `${p.regNo} has source`);
    assert.match(p.regNo, /^P5\d{10}$/);
  }
  assert.ok(PROJECTS.some((p) => p.demo === true), "at least one labelled demo record");
});
