import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "../mcp/server.mjs";

let server;
let base;

before(async () => {
  server = createServer();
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
const callToolText = (body) => JSON.parse(body.result.content[0].text);

test("GET / advertises tools", async () => {
  const res = await fetch(`${base}/`);
  const body = await res.json();
  assert.equal(res.status, 200);
  assert.ok(body.tools.includes("check_project"));
});

test("initialize negotiates and identifies the server", async () => {
  const { body } = await rpc("initialize", { protocolVersion: "2025-06-18" });
  assert.equal(body.result.serverInfo.name, "rera-saathi");
  assert.ok(body.result.capabilities.tools);
});

test("tools/list exposes the 4 read tools with schemas", async () => {
  const { body } = await rpc("tools/list", {});
  const names = body.result.tools.map((t) => t.name).sort();
  assert.deepEqual(names, ["check_project", "explain_clause", "get_clause_library", "search_projects"]);
  for (const t of body.result.tools) assert.equal(t.inputSchema.type, "object");
});

test("tools/call check_project returns the extension finding for KK Tathastu", async () => {
  const { body } = await rpc("tools/call", { name: "check_project", arguments: { regNo: "P52100080148" } });
  const out = callToolText(body);
  assert.equal(out.ok, true);
  assert.ok(out.findings.some((f) => f.code === "completion_extended" && f.evidence.monthsAdded === 4));
});

test("tools/call explain_clause returns plain-words explanation", async () => {
  const { body } = await rpc("tools/call", { name: "explain_clause", arguments: { topic: "possession date" } });
  const out = callToolText(body);
  assert.equal(out.ok, true);
  assert.equal(out.matched[0].id, "possession_date");
});

test("unknown tool and method return JSON-RPC errors; notification gets 202", async () => {
  const bad = await rpc("tools/call", { name: "nope", arguments: {} });
  assert.equal(bad.body.error.code, -32602);
  const badMethod = await rpc("nope/method", {});
  assert.equal(badMethod.body.error.code, -32601);
  const notif = await rpc("notifications/initialized", {}, null);
  assert.equal(notif.status, 202);
});

test("unknown project is a tool result with ok:false, not a crash", async () => {
  const { body } = await rpc("tools/call", { name: "check_project", arguments: { regNo: "P59999999999" } });
  assert.equal(callToolText(body).ok, false);
  assert.equal(body.result.isError, true);
});
