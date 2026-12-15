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
import { fileURLToPath } from "node:url";
import { PROJECTS, SNAPSHOT_NOTE, decodeSnapshotRow, findIn, searchSnapshot } from "../js/registry-data.js";
import { SNAPSHOT_META, SNAPSHOT_ROWS } from "../js/snapshot-data.js";
import { runChecks } from "../js/check-engine.js";
import { listClauses, explainClause } from "../peer/js/clause-data.js";

const PROTOCOL_VERSION = "2025-06-18";
const todayISO = () => new Date().toISOString().slice(0, 10);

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
          protocolVersion: params?.protocolVersion ?? PROTOCOL_VERSION,
          capabilities: { tools: {} },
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
        result: { tools: TOOLS.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })) },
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

export function createServer() {
  return createHttpServer(async (req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Accept, MCP-Protocol-Version");
    if (req.method === "OPTIONS") { res.writeHead(204); res.end(); return; }
    const url = new URL(req.url ?? "/", "http://localhost");
    if (req.method === "GET" && url.pathname === "/") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ name: "rera-saathi", version: "1.0.0", endpoint: "/mcp", tools: TOOLS.map((t) => t.name) }));
      return;
    }
    if (url.pathname !== "/mcp" || req.method !== "POST") {
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify(rpcError(null, -32601, "Not found. POST JSON-RPC to /mcp.")));
      return;
    }
    let body = "";
    for await (const chunk of req) body += chunk;
    let msg;
    try {
      msg = JSON.parse(body || "{}");
    } catch {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify(rpcError(null, -32700, "Parse error")));
      return;
    }
    const out = handleRpc(msg);
    if (out === null) { res.writeHead(202); res.end(); return; }
    res.writeHead(200, { "Content-Type": "application/json" });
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
