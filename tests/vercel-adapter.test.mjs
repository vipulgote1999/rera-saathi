import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer as createHttpServer } from "node:http";
import handler from "../api/mcp.mjs";

let server;
let base;

before(async () => {
  delete process.env.WEBHOOK_URL;
  server = createHttpServer((req, res) => { void handler(req, res); });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

async function rpc(method, params, id = 1) {
  const res = await fetch(`${base}/mcp`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
  });
  return { status: res.status, body: res.status === 202 ? null : await res.json() };
}

test("adapter GET advertises the tool list", async () => {
  const res = await fetch(`${base}/mcp`);
  const body = await res.json();
  assert.equal(res.status, 200);
  assert.ok(body.tools.includes("search_projects"));
});

test("adapter answers tools/call over the full snapshot (Wakad > 0)", async () => {
  const { body } = await rpc("tools/call", { name: "search_projects", arguments: { query: "Wakad" } });
  const out = JSON.parse(body.result.content[0].text);
  assert.ok(out.count > 0, `Wakad count: ${out.count}`);
});

test("adapter negotiates protocol like the Node server", async () => {
  const { body } = await rpc("initialize", { protocolVersion: "2999-01-01" });
  assert.equal(body.result.protocolVersion, "2025-06-18");
  assert.ok(body.result.instructions);
});

test("adapter handles OPTIONS preflight and rejects oversized bodies", async () => {
  const pre = await fetch(`${base}/mcp`, { method: "OPTIONS", headers: { Origin: "https://vipulgote1999.github.io" } });
  assert.equal(pre.status, 204);
  const big = await fetch(`${base}/mcp`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "ping", params: { pad: "x".repeat(70_000) } }),
  });
  assert.equal(big.status, 400);
});
