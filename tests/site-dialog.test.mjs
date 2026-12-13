import { test, before } from "node:test";
import assert from "node:assert/strict";
import { App } from "../js/app.js";
import { PROJECTS, findProject } from "../js/registry-data.js";
import { AssistantMount } from "../site.js";

before(() => {
  // Node has no document, so app.js left App.page null; stub the page
  // surface reviewDetails() reads (allProjects) with the real snapshot.
  App.page = { allProjects: () => PROJECTS };
});

test("dialog registry covers only seal_receipt with named buttons", () => {
  assert.deepEqual(Object.keys(AssistantMount.DIALOGS), ["seal_receipt"]);
  const d = AssistantMount.DIALOGS.seal_receipt;
  assert.ok(d.title && d.sentence && d.confirm && d.decline);
  assert.notEqual(d.confirm, d.decline);
});

test("reviewDetails for KK Tathastu lists the extension finding", () => {
  const details = AssistantMount.reviewDetails("seal_receipt", { regNo: "P52100080148" });
  assert.equal(details.refusal, undefined);
  assert.match(details.Project, /K K Tathastu/);
  assert.match(details.Findings, /extended/);
});

test("reviewDetails refuses unknown registration numbers", () => {
  const details = AssistantMount.reviewDetails("seal_receipt", { regNo: "P59999999999" });
  assert.match(details.refusal, /No project/);
});

test("reviewDetails refuses when the check has no findings", () => {
  // Station Road Plaza (demo) has unknown completion dates, status Active,
  // registered 2025-01-27 (age < 3y at test time 2026-insensitive? use a
  // synthetic record through the stub instead for determinism).
  const kk = findProject("P52100080148");
  const original = App.page.allProjects;
  App.page = {
    allProjects: () => [
      { ...kk, completionOriginal: "2040-01-31", completionRevised: "2040-01-31", registeredOn: "2099-01-01" },
    ],
  };
  try {
    const details = AssistantMount.reviewDetails("seal_receipt", { regNo: kk.regNo });
    assert.match(details.refusal, /no findings/i);
  } finally {
    App.page = { allProjects: original };
  }
});

test("dialogContent bundles title, details and exact call text", () => {
  const content = AssistantMount.dialogContent({
    action: "seal_receipt",
    origin: "http://127.0.0.1:8090",
    effect: "irreversible",
    arguments: { regNo: "P52100080148" },
  });
  assert.equal(content.title, AssistantMount.DIALOGS.seal_receipt.title);
  assert.match(content.exact, /seal_receipt/);
  assert.match(content.exact, /P52100080148/);
  assert.equal(content.refusal, undefined);
});

test("non-seal actions get no custom details", () => {
  assert.deepEqual(AssistantMount.reviewDetails("check_project", { regNo: "P52100080148" }), {});
});
