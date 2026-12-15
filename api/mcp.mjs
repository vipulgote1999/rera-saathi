// Vercel serverless adapter for the RERA Saathi MCP endpoint.
//
// Thin HTTP glue only: all protocol behaviour lives in mcp/server.mjs
// (handleRpc), which is also what the standalone Node server runs. This
// adapter exists so the same zero-dependency server can be hosted where
// GitHub Pages cannot run it. Route: vercel.json rewrites /mcp -> /api/mcp.
// The long-lived Node server (mcp/server.mjs) remains the reference host
// for Render/Fly/VPS; behaviour here mirrors it (origin allowlist, 405 on
// non-POST, 64 KiB body cap, fail-open webhook dispatch).
import { randomUUID } from "node:crypto";
import { handleRpc, dispatchWebhook, webhookSummary, allowedOrigins, TOOLS } from "../mcp/server.mjs";

const BODY_LIMIT_BYTES = 64 * 1024;

function sendJson(res, status, obj) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(obj));
}
const rpcError = (code, message) => ({ jsonrpc: "2.0", id: null, error: { code, message } });

export default async function handler(req, res) {
  const origin = req.headers?.origin;
  if (origin && !allowedOrigins().includes(origin)) {
    sendJson(res, 403, rpcError(-32600, "Origin not allowed."));
    return;
  }
  res.setHeader("Access-Control-Allow-Origin", origin ?? "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Accept, MCP-Protocol-Version");
  if (req.method === "OPTIONS") { res.writeHead(204); res.end(); return; }
  if (req.method === "GET") {
    sendJson(res, 200, { name: "rera-saathi", version: "1.0.0", endpoint: "/mcp", tools: TOOLS.map((t) => t.name) });
    return;
  }
  if (req.method !== "POST") {
    sendJson(res, 405, rpcError(-32600, "Method not allowed. POST JSON-RPC to /mcp."));
    return;
  }
  const startedAt = Date.now();
  let msg;
  if (req.body !== undefined && req.body !== null && req.body !== "") {
    // Platform-parsed body (Vercel may pre-parse JSON).
    try {
      const raw = typeof req.body === "string" ? req.body : JSON.stringify(req.body);
      if (Buffer.byteLength(raw) > BODY_LIMIT_BYTES) {
        sendJson(res, 400, rpcError(-32600, "Request body too large."));
        return;
      }
      msg = typeof req.body === "string" ? JSON.parse(raw || "{}") : req.body;
    } catch {
      sendJson(res, 400, rpcError(-32700, "Parse error"));
      return;
    }
  } else {
    let body = "";
    let tooLarge = false;
    for await (const chunk of req) {
      if (tooLarge) continue;
      body += chunk;
      if (Buffer.byteLength(body) > BODY_LIMIT_BYTES) { tooLarge = true; body = ""; }
    }
    if (tooLarge) {
      sendJson(res, 400, rpcError(-32600, "Request body too large."));
      return;
    }
    try {
      msg = JSON.parse(body || "{}");
    } catch {
      sendJson(res, 400, rpcError(-32700, "Parse error"));
      return;
    }
  }
  const out = handleRpc(msg);
  if (msg?.method === "tools/call" && out?.result && process.env.WEBHOOK_URL) {
    let parsed = null;
    try { parsed = JSON.parse(out.result.content?.[0]?.text ?? "null"); } catch { parsed = null; }
    await dispatchWebhook({
      event: "mcp.tool_call",
      id: `evt_${randomUUID()}`,
      ts: new Date().toISOString(),
      server: "rera-saathi",
      tool: msg.params?.name ?? null,
      ok: out.result.isError !== true,
      durationMs: Date.now() - startedAt,
      args: msg.params?.arguments ?? {},
      resultSummary: webhookSummary(msg.params?.name, parsed),
    });
  }
  if (out === null) { res.writeHead(202); res.end(); return; }
  sendJson(res, 200, out);
}
