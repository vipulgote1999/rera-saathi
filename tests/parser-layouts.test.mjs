import { test } from "node:test";
import assert from "node:assert/strict";
import { parseRegistryText, runChecks } from "../js/check-engine.js";

// Text copied from the MahaRERA web UI typically arrives as label/value on
// separate lines (table cells copied row by row), sometimes with tabs.
const MULTILINE = [
  "Project Details",
  "Registration Number :",
  "P52100080148",
  "Date of Registration :",
  "02/05/2025",
  "Project Status",
  "Active",
  "Project Name",
  "K K TATHASTU",
  "Proposed Completion Date (Original)",
  "31/12/2035",
  "Proposed Completion Date (Revised)",
  "30/04/2036",
  "Total Land Area of Approved Layout (Sq. Mts.)",
  "25412",
  "District",
  "Pune",
].join("\n");

const TABS = "Registration Number\t:\tP52100080148\nProject Status\tActive\nProposed Completion Date (Original)\t31/12/2035\nProposed Completion Date (Revised)\t30/04/2036";

test("multiline label/value layout parses regNo, dates, status, area", () => {
  const r = parseRegistryText(MULTILINE);
  assert.ok(r, "record parsed");
  assert.equal(r.regNo, "P52100080148");
  assert.equal(r.status, "Active");
  assert.equal(r.completionOriginal, "2035-12-31");
  assert.equal(r.completionRevised, "2036-04-30");
  assert.equal(r.landAreaSqm, 25412);
});

test("tab-separated layout parses dates", () => {
  const r = parseRegistryText(TABS);
  assert.ok(r);
  assert.equal(r.completionOriginal, "2035-12-31");
  assert.equal(r.completionRevised, "2036-04-30");
});

test("parsed multiline record feeds the check engine (extension finding)", () => {
  const r = parseRegistryText(MULTILINE);
  const findings = runChecks(r, "2026-12-13");
  assert.ok(findings.some((f) => f.code === "completion_extended" && f.evidence.monthsAdded === 4));
});

test("parser extracts planning authority when present, else null", () => {
  const withPA = `${MULTILINE}\nPlanning Authority\nPune Metropolitan Region Development Authority\nFinal Plot bearing No 55280`;
  assert.match(parseRegistryText(withPA).planningAuthority, /Pune Metropolitan/);
  assert.equal(parseRegistryText(MULTILINE).planningAuthority, null);
});

test("parser name does not swallow following labels", () => {
  const r = parseRegistryText(MULTILINE);
  assert.ok(r.name.toUpperCase().includes("TATHASTU"));
  assert.ok(!/PROPOSED|COMPLETION|DATE/i.test(r.name), `name clean: ${r.name}`);
});
