# RERA Saathi MCP server

Zero-dependency Node (>=18) JSON-RPC 2.0 server (Streamable-HTTP style, `POST /mcp`)
exposing the same public read operations as the website:

| Tool | What it does |
|---|---|
| `search_projects {query}` | Search the built-in MahaRERA snapshot |
| `check_project {regNo}` | Deterministic checks with evidence + sources |
| `get_clause_library` | List explainable agreement clauses |
| `explain_clause {topic}` | Plain-word clause explanation (Clause Desk library) |

Snapshot records only — visitor-pasted projects are never exposed.

## Run locally

```bash
node mcp/server.mjs                 # http://127.0.0.1:8787/mcp
curl -s localhost:8787/             # tool list
```

Tests: `node --test tests/mcp-server.test.mjs` (spawns the server on an ephemeral port).

## Deploy (makes `agent-mcp.json` available:true)

GitHub Pages cannot run this server (static files only — no `POST /mcp`
handler). Three supported hosts, all running the same zero-dependency code:

### Vercel (primary path)

`api/mcp.mjs` is a thin serverless adapter over the same `handleRpc`; it
does not change server behaviour. From the repo root, once:

```bash
npx vercel login          # one-time, browser/device-code flow (human step)
npx vercel --prod         # creates the project, serves /mcp via vercel.json rewrite
```

The static site duplicates harmlessly on the Vercel domain; GitHub Pages
stays canonical. Hobby plan is free for personal/non-commercial use —
right for this hackathon demo, not for a paid product. Cold start is
sub-second after idle.

Verify before advertising anything (must all pass):

```bash
curl -s https://<project>.vercel.app/        # tool list JSON
curl -s -X POST https://<project>.vercel.app/mcp -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"search_projects","arguments":{"query":"Wakad"}}}'
```

### Render (Blueprint) / self-hosted Node

`render.yaml` at the root pins the free plan (Blueprint default would be a
paid tier; free instances spin down after ~15 min idle, so expect a slow
first handshake — Vercel avoids this). Or anywhere Node ≥18 runs:

```bash
PORT=8787 HOST=0.0.0.0 node mcp/server.mjs
docker build -f mcp/Dockerfile -t rera-saathi-mcp .   # repo-root build context
docker run --rm -p 8787:8787 rera-saathi-mcp
```

### After the endpoint answers 200

1. In `rera_saathi.hocon`, add an MCP descriptor to the front agent's `tools`:
   `{"url": "https://<host>/mcp", "tools": ["search_projects", "check_project", "explain_clause"]}`
   (spec §2.1 external capabilities; the runtime asks visitor approval before
   third-party MCP contact).
2. Set `available: true` + `endpoint` in `agent-mcp.json`, `agent_mcp.available: true`
   and `deployment.public_mcp_facade: true` in `agent-manifest.json`, rebuild with
   `tools/build_network.mjs`, re-run `--check`, redeploy the site.

Status: **hosted and verified live** at `https://open-agentic-web-rera.vercel.app/mcp`
(deployed 2026-12-15; tools/list, Wakad search → 19, and KK check_project all answer
publicly on the stable production alias — the hashed deployment URL stays behind
Vercel Authentication by default, so clients must use the stable alias).
`agent-mcp.json` and `agent-manifest.json` were flipped to `available: true` only
after those curls passed, and the front agent's network gained the MCP descriptor.

## Webhooks (outbound, opt-in)

The hosted server can POST one event per executed `tools/call` to your
receiver. This is outbound-only by design: a static site cannot receive
webhooks, and a serverless inbound buffer would be per-instance fiction.

| Env | Meaning |
|---|---|
| `WEBHOOK_URL` | Receiver URL. Unset ⇒ feature fully inert, zero behaviour change. |
| `WEBHOOK_SECRET` | Optional HMAC secret; header `x-rera-signature: sha256=<hex>` over the raw body. |
| `MCP_ALLOWED_ORIGINS` | Comma list replacing the default Origin allowlist (site origin + loopback dev). Absent Origin (curl/MCP clients) always allowed. |

Headers per delivery: `x-rera-event: mcp.tool_call`, `x-rera-delivery: evt_<uuid>`.
Payload carries tool name, ok flag, duration, args, and a *summary*
(`{findings:n}` / `{count:n}`) — never project arrays or visitor data.
Delivery is best-effort: 1 s timeout, failures never fail the tool response,
no retries or ordering promised. Verify signatures with a constant-time
compare; the demo tests in `tests/mcp-server.test.mjs` show the receiver side.
