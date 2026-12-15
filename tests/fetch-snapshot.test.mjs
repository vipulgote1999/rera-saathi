import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  SNAPSHOT_CSV_URL,
  sha256Hex,
  fetchSnapshotCsv,
  PIN_PATH,
} from "../tools/fetch-snapshot.mjs";

test("SNAPSHOT_CSV_URL is the exact AskRera CC BY 4.0 dataset URL", () => {
  assert.equal(SNAPSHOT_CSV_URL, "https://askrera.com/data/maharera-registered-projects.csv");
});

test("sha256Hex matches the known vector for 'abc'", () => {
  assert.equal(
    sha256Hex("abc"),
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  );
  // Buffer and string inputs hash identically.
  assert.equal(sha256Hex(Buffer.from("abc")), sha256Hex("abc"));
});

test("fetchSnapshotCsv returns bytes and their sha256 (no network)", async () => {
  const body = Buffer.from("rera_id,district\nP52100000168,Pune\n");
  const fakeFetch = async (url, opts) => {
    assert.equal(url, SNAPSHOT_CSV_URL);
    assert.equal(opts?.method ?? "GET", "GET");
    return { ok: true, status: 200, arrayBuffer: async () => body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength) };
  };
  const { bytes, sha256 } = await fetchSnapshotCsv(fakeFetch);
  assert.equal(bytes.length, body.length);
  assert.equal(sha256, sha256Hex(body));
});

test("fetchSnapshotCsv fails loudly on a non-200 answer", async () => {
  const fakeFetch = async () => ({ ok: false, status: 503, arrayBuffer: async () => new ArrayBuffer(0) });
  await assert.rejects(() => fetchSnapshotCsv(fakeFetch), /503/);
});

test("pin file holds a single lowercase sha256 hex digest", () => {
  const pin = readFileSync(PIN_PATH, "utf8").trim();
  assert.match(pin, /^[0-9a-f]{64}$/);
});
