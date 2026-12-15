import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { sealReceipt, verifyChain, canonical } from "../js/receipt.js";

const sha256 = async (s) => createHash("sha256").update(s).digest("hex");

const payload = {
  regNo: "P52100080148",
  checkedOn: "2026-12-13",
  findings: [{ code: "completion_extended", evidence: { monthsAdded: 4 } }],
};

test("seal produces hash over canonical payload + previous hash", async () => {
  const r1 = await sealReceipt(payload, null, sha256);
  assert.match(r1.hash, /^[0-9a-f]{64}$/);
  assert.equal(r1.prevHash, null);
  assert.equal(r1.payload.regNo, "P52100080148");
  const expect1 = await sha256(canonical({ payload, prevHash: null }));
  assert.equal(r1.hash, expect1);
});

test("chain of two verifies; second links to first", async () => {
  const r1 = await sealReceipt(payload, null, sha256);
  const r2 = await sealReceipt({ ...payload, checkedOn: "2026-12-14" }, r1, sha256);
  assert.equal(r2.prevHash, r1.hash);
  const v = await verifyChain([r1, r2], sha256);
  assert.equal(v.ok, true);
  assert.equal(v.checked, 2);
});

test("1-byte tamper is detected", async () => {
  const r1 = await sealReceipt(payload, null, sha256);
  const tampered = structuredClone(r1);
  tampered.payload.findings[0].evidence.monthsAdded = 5;
  const v = await verifyChain([tampered], sha256);
  assert.equal(v.ok, false);
  assert.ok(v.problems.length >= 1);
});

test("sealing with no findings is refused", async () => {
  await assert.rejects(
    () => sealReceipt({ ...payload, findings: [] }, null, sha256),
    /no findings/i,
  );
});

test("exported JSON string round-trips through parse + verify (paste-a-receipt path)", async () => {
  const r1 = await sealReceipt(payload, null, sha256);
  const exported = JSON.stringify([r1], null, 2);
  const parsed = JSON.parse(exported);
  const v = await verifyChain(parsed, sha256);
  assert.equal(v.ok, true);
  assert.equal(v.checked, 1);
  const tampered = JSON.parse(exported);
  tampered[0].payload.findings[0].evidence.monthsAdded = 5;
  const bad = await verifyChain(tampered, sha256);
  assert.equal(bad.ok, false);
});

test("canonical JSON is key-order independent", () => {
  assert.equal(
    canonical({ b: 1, a: { d: 4, c: 3 } }),
    canonical({ a: { c: 3, d: 4 }, b: 1 }),
  );
});
