// RERA Saathi MCP server (zero dependencies, Node >= 18).
//
// Exposes the same public, read-only registry operations as the website's
// action bridge over Streamable-HTTP-style JSON-RPC 2.0 (POST /mcp):
// initialize, ping, tools/list, tools/call. Snapshot records only —
// visitor-pasted projects stay private to the tab that pasted them.
//
// Run:  node mcp/server.mjs            (PORT env, default 8787)
//       PORT=9000 HOST=0.0.0.0 node mcp/server.mjs   (for a deployed host)
//
// Hosting note: GitHub Pages cannot run this server. Deploy it on any Node
// host (Render/Fly/Railway/a VPS/Cloudflare Tunnel), then point clients at
// https://<host>/mcp. Until it is hosted, agent-mcp.json on the static site
// honestly reports available:false.
import { createServer as createHttpServer } from "node:http";
import { createHmac, randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { PROJECTS, SNAPSHOT_NOTE, decodeSnapshotRow, findIn, searchSnapshot } from "../js/registry-data.js";
import { SNAPSHOT_META, SNAPSHOT_ROWS } from "../js/snapshot-data.js";
import { runChecks } from "../js/check-engine.js";
import { listClauses, explainClause } from "../peer/js/clause-data.js";

const PROTOCOL_VERSION = "2025-06-18";
const SUPPORTED_PROTOCOLS = ["2025-06-18", "2025-03-26", "2024-11-05"];
const SERVER_INSTRUCTIONS =
  "Read-only access to a public MahaRERA snapshot (CC BY 4.0 dataset, snapshot records only — visitor-pasted projects are never exposed). " +
  "check_project returns deterministic evidence rows with sources — no score or verdict. explain_clause sends the topic only; general information, not legal advice.";
const BODY_LIMIT_BYTES = 64 * 1024;
const DEFAULT_ALLOWED_ORIGINS = ["https://vipulgote1999.github.io", "http://127.0.0.1:8090", "http://localhost:8090"];
const todayISO = () => new Date().toISOString().slice(0, 10);

export function allowedOrigins() {
  const fromEnv = (process.env.MCP_ALLOWED_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  return fromEnv.length > 0 ? fromEnv : DEFAULT_ALLOWED_ORIGINS;
}

// Opt-in outbound webhook: one HMAC-signed event per executed tools/call.
// Unset WEBHOOK_URL ⇒ fully inert. Never throws; bounded to 1 s so a dead
// receiver can neither fail nor meaningfully delay the tool response.
export async function dispatchWebhook(event) {
  const url = process.env.WEBHOOK_URL;
  if (!url) return false;
  try {
    const raw = JSON.stringify(event);
    const headers = {
      "content-type": "application/json",
      "x-rera-event": event.event,
      "x-rera-delivery": event.id,
    };
    if (process.env.WEBHOOK_SECRET) {
      headers["x-rera-signature"] = `sha256=${createHmac("sha256", process.env.WEBHOOK_SECRET).update(raw).digest("hex")}`;
    }
    await fetch(url, { method: "POST", headers, body: raw, signal: AbortSignal.timeout(1000) });
    return true;
  } catch {
    return false;
  }
}

export function webhookSummary(toolName, result) {
  if (toolName === "check_project") return { findings: Array.isArray(result?.findings) ? result.findings.length : 0 };
  if (toolName === "search_projects") return { count: typeof result?.count === "number" ? result.count : 0 };
  return {};
}

// The site lazy-loads this same generated chunk; a Node server can import it
// once at startup and answer over the whole shipped snapshot. Curated rows win
// their regNo (same rule as mergedProjects() in the browser).
const SNAPSHOT_LIST = (() => {
  const byReg = new Map(PROJECTS.map((p) => [p.regNo, p]));
  const label = `AskRera MahaRERA dataset (CC BY 4.0) as of ${SNAPSHOT_META?.asOf ?? "?"}`;
  for (const tuple of SNAPSHOT_ROWS) {
    const record = decodeSnapshotRow(tuple, label);
    if (!byReg.has(record.regNo)) byReg.set(record.regNo, record);
  }
  return [...byReg.values()];
})();

function summary(p) {
  return {
    regNo: p.regNo, name: p.name, locality: p.locality, district: p.district,
    promoter: p.promoter, status: p.status, registeredOn: p.registeredOn,
    completionOriginal: p.completionOriginal, completionRevised: p.completionRevised,
    landAreaSqm: p.landAreaSqm, penaltyOnRecord: p.penaltyOnRecord,
    demo: p.demo === true, source: p.source?.label ?? null,
  };
}

export const TOOLS = [
  {
    name: "search_projects",
    description: "Search the built-in public MahaRERA snapshot by name fragment, locality, district, promoter, or registration number.",
    inputSchema: {
      type: "object",
      properties: { query: { type: "string", description: "Name fragment, locality, or registration number such as P52100080148." } },
      required: ["query"],
    },
    execute: (a) => {
      const hits = searchSnapshot(SNAPSHOT_LIST, a?.query ?? "");
      return { count: hits.length, snapshotNote: SNAPSHOT_NOTE, projects: hits.map(summary) };
    },
  },
  {
    name: "check_project",
    description: "Run deterministic checks on one snapshot project: completion extension months, overdue/within-12-months possession, registration age, penalty-on-record, status notes — evidence with sources, no score or verdict.",
    inputSchema: {
      type: "object",
      properties: { regNo: { type: "string", description: "Registration number, e.g. P52100080148." } },
      required: ["regNo"],
    },
    execute: (a) => {
      const p = findIn(SNAPSHOT_LIST, a?.regNo);
      if (!p) return { ok: false, reason: `No built-in snapshot record matches "${a?.regNo}".` };
      return { ok: true, project: summary(p), checkedOn: todayISO(), findings: runChecks(p, todayISO()) };
    },
  },
  {
    name: "get_clause_library",
    description: "List agreement clauses the Clause Desk can explain in plain words.",
    inputSchema: { type: "object", properties: {} },
    execute: () => ({ ok: true, note: "General information, not legal advice.", clauses: listClauses() }),
  },
  {
    name: "explain_clause",
    description: "Explain one agreement-clause topic (possession, carpet area, cancellation, parking, ...) in plain words from the Clause Desk library. General information, not legal advice.",
    inputSchema: {
      type: "object",
      properties: { topic: { type: "string", description: "Clause topic in a few words. Send the topic only." } },
      required: ["topic"],
    },
    execute: (a) => explainClause(a?.topic),
  },
];

function rpcError(id, code, message) {
  return { jsonrpc: "2.0", id: id ?? null, error: { code, message } };
}

export function handleRpc(msg) {
  const { id, method, params } = msg ?? {};
  const isNotification = id === undefined || id === null;
  switch (method) {
    case "initialize":
      return {
        jsonrpc: "2.0", id,
        result: {
          protocolVersion: SUPPORTED_PROTOCOLS.includes(params?.protocolVersion) ? params.protocolVersion : PROTOCOL_VERSION,
          capabilities: { tools: {} },
          instructions: SERVER_INSTRUCTIONS,
          serverInfo: { name: "rera-saathi", version: "1.0.0" },
        },
      };
    case "notifications/initialized":
    case "notifications/cancelled":
      return null; // notification: no response
    case "ping":
      return { jsonrpc: "2.0", id, result: {} };
    case "tools/list":
      return {
        jsonrpc: "2.0", id,
        result: {
          tools: TOOLS.map(({ name, description, inputSchema }) => ({
            name, description,
            inputSchema: { ...inputSchema, additionalProperties: false },
            annotations: { readOnlyHint: true, openWorldHint: false },
          })),
        },
      };
    case "tools/call": {
      const tool = TOOLS.find((t) => t.name === params?.name);
      if (!tool) return rpcError(id, -32602, `Unknown tool: ${params?.name}`);
      try {
        const result = tool.execute(params?.arguments ?? {});
        return {
          jsonrpc: "2.0", id,
          result: { content: [{ type: "text", text: JSON.stringify(result) }], isError: result?.ok === false },
        };
      } catch (error) {
        return rpcError(id, -32603, `Tool execution failed: ${error.message}`);
      }
    }
    default:
      return isNotification ? null : rpcError(id, -32601, `Method not found: ${method}`);
  }
}

function jsonWriteHead(res, status) {
  res.writeHead(status, { "Content-Type": "application/json" });
}

export function createServer() {
  return createHttpServer(async (req, res) => {
    const origin = req.headers.origin;
    if (origin && !allowedOrigins().includes(origin)) {
      jsonWriteHead(res, 403);
      res.end(JSON.stringify(rpcError(null, -32600, "Origin not allowed.")));
      return;
    }
    res.setHeader("Access-Control-Allow-Origin", origin ?? "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Accept, MCP-Protocol-Version");
    if (req.method === "OPTIONS") { res.writeHead(204); res.end(); return; }
    const url = new URL(req.url ?? "/", "http://localhost");
    if (req.method === "GET" && url.pathname === "/") {
      jsonWriteHead(res, 200);
      res.end(JSON.stringify({ name: "rera-saathi", version: "1.0.0", endpoint: "/mcp", tools: TOOLS.map((t) => t.name) }));
      return;
    }
    if (url.pathname === "/mcp" && req.method !== "POST") {
      jsonWriteHead(res, 405);
      res.end(JSON.stringify(rpcError(null, -32600, "Method not allowed. POST JSON-RPC to /mcp.")));
      return;
    }
    if (url.pathname !== "/mcp" || req.method !== "POST") {
      jsonWriteHead(res, 404);
      res.end(JSON.stringify(rpcError(null, -32601, "Not found. POST JSON-RPC to /mcp.")));
      return;
    }
    const startedAt = Date.now();
    let body = "";
    let tooLarge = false;
    for await (const chunk of req) {
      if (tooLarge) continue;
      body += chunk;
      if (Buffer.byteLength(body) > BODY_LIMIT_BYTES) { tooLarge = true; body = ""; }
    }
    if (tooLarge) {
      jsonWriteHead(res, 400);
      res.end(JSON.stringify(rpcError(null, -32600, "Request body too large.")));
      return;
    }
    let msg;
    try {
      msg = JSON.parse(body || "{}");
    } catch {
      jsonWriteHead(res, 400);
      res.end(JSON.stringify(rpcError(null, -32700, "Parse error")));
      return;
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
    jsonWriteHead(res, 200);
    res.end(JSON.stringify(out));
  });
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const port = Number(process.env.PORT ?? 8787);
  const host = process.env.HOST ?? "127.0.0.1";
  createServer().listen(port, host, () => {
    console.log(`rera-saathi MCP server listening on http://${host}:${port}/mcp`);
  });
}
