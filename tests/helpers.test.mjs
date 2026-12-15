import { test } from "node:test";
import assert from "node:assert/strict";
import {
  completionTimeline,
  summaryText,
  regNoFromSearch,
  parseRegistryText,
} from "../js/check-engine.js";
import { findProject, escHtml } from "../js/registry-data.js";

const kk = findProject("P52100080148");

test("completionTimeline: extended project, today before revised", () => {
  const t = completionTimeline(kk, "2026-12-13");
  assert.equal(t.original, "2035-12-31");
  assert.equal(t.revised, "2036-04-30");
  assert.equal(t.monthsAdded, 4);
  assert.equal(t.state, "extended");
  assert.ok(t.daysToRevised > 0);
});

test("completionTimeline: overdue state and unknown dates", () => {
  assert.equal(completionTimeline(kk, "2040-01-01").state, "overdue");
  const unknown = completionTimeline({ ...kk, completionOriginal: null, completionRevised: null }, "2026-12-13");
  assert.equal(unknown.state, "unknown");
  assert.equal(unknown.monthsAdded, null);
  const onTrack = completionTimeline(
    { ...kk, completionOriginal: "2028-01-31", completionRevised: "2028-01-31" },
    "2026-12-13",
  );
  assert.equal(onTrack.state, "on-track");
});

test("summaryText: plain-text, includes regNo, dates, finding titles, no verdict words", () => {
  const findings = [
    { code: "completion_extended", title: "Proposed completion date was extended", evidence: { original: "2035-12-31", revised: "2036-04-30", monthsAdded: 4 }, source: "MahaRERA public project page P52100080148" },
  ];
  const s = summaryText(kk, findings, "2026-12-13");
  assert.match(s, /K K Tathastu/);
  assert.match(s, /P52100080148/);
  assert.match(s, /31\/12\/2035/);
  assert.match(s, /30\/04\/2036/);
  assert.match(s, /completion date was extended/i);
  assert.ok(!/\b(score|verdict|recommend|avoid|safe|risky)\b/i.test(s) || /no score/i.test(s));
  assert.match(s, /maharera\.maha\.gov\.in/);
});

test("parseRegistryText accepts DD-MM-YYYY and 'DD Mon YYYY' date variants", () => {
  const variant = `Registration Number : P52100070123 Date of Registration : 02-May-2025
Project Status Active Project Name Green Valley Enclave
Proposed Completion Date (Original) 31/12/2028 Proposed Completion Date (Revised) 30 Jun 2029`;
  const r = parseRegistryText(variant);
  assert.ok(r);
  assert.equal(r.registeredOn, "2025-05-02");
  assert.equal(r.completionOriginal, "2028-12-31");
  assert.equal(r.completionRevised, "2029-06-30");
});

test("parseRegistryText extracts promoter organisation when present, else null", () => {
  const withOrg = `Organization Name Vrunda Skyscrapers PAN Number xxxxxx801C
Registration Number : P52100080148 Project Status Active`;
  assert.equal(parseRegistryText(withOrg).promoter, "Vrunda Skyscrapers");
  const without = `Registration Number : P52100080148 Project Status Active`;
  assert.equal(parseRegistryText(without).promoter, null);
});

test("escHtml neutralises registry strings interpolated into innerHTML", () => {
  const hostile = '<img src=x onerror="a">&';
  const escaped = escHtml(hostile);
  assert.equal(escaped, "&lt;img src=x onerror=&quot;a&quot;&gt;&amp;");
  assert.ok(!/[<>]/.test(escaped), "no raw angle brackets survive");
  assert.ok(!escaped.includes('"'), "no raw double quote survives");
  // Round-trip: plain registry text is unchanged.
  assert.equal(escHtml("K K Tathastu — Borhadewadi, Moshi"), "K K Tathastu — Borhadewadi, Moshi");
  assert.equal(escHtml(null), "");
  assert.equal(escHtml(undefined), "");
  assert.equal(escHtml(412105), "412105");
});

test("regNoFromSearch parses project and compare params, rejects garbage", () => {
  assert.deepEqual(regNoFromSearch("?project=P52100080148"), { project: "P52100080148", compare: null });
  assert.deepEqual(regNoFromSearch("?compare=P52100080148,P52100070001"), {
    project: null,
    compare: ["P52100080148", "P52100070001"],
  });
  assert.deepEqual(regNoFromSearch("?project=p52100080148"), { project: "P52100080148", compare: null });
  assert.deepEqual(regNoFromSearch("?project=hello"), { project: null, compare: null });
  assert.deepEqual(regNoFromSearch(""), { project: null, compare: null });
  assert.deepEqual(regNoFromSearch("?compare=P52100080148"), { project: null, compare: null });
  assert.equal(regNoFromSearch(undefined).project, null);
});
