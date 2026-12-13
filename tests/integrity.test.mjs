import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { integrityReport } from "../js/integrity.js";

const sha256 = async (s) => createHash("sha256").update(s).digest("hex");

test("integrityReport hashes each file and counts UTF-8 bytes", async () => {
  const report = await integrityReport(
    [
      { name: "a.json", text: "{}" },
      { name: "b.json", text: "₹" },
    ],
    sha256,
  );
  assert.equal(report.length, 2);
  assert.match(report[0].sha256, /^[0-9a-f]{64}$/);
  assert.equal(report[0].bytes, 2);
  assert.equal(report[1].bytes, 3); // ₹ is 3 bytes in UTF-8
});

test("integrityReport is deterministic and change-sensitive", async () => {
  const one = await integrityReport([{ name: "a", text: "same" }], sha256);
  const two = await integrityReport([{ name: "a", text: "same" }], sha256);
  const changed = await integrityReport([{ name: "a", text: "sane" }], sha256);
  assert.equal(one[0].sha256, two[0].sha256);
  assert.notEqual(one[0].sha256, changed[0].sha256);
});

test("integrityReport handles empty input", async () => {
  assert.deepEqual(await integrityReport([], sha256), []);
  assert.deepEqual(await integrityReport(undefined, sha256), []);
});
