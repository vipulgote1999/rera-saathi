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

## Deploy (optional, makes `agent-mcp.json` available:true)

GitHub Pages cannot run a server. Any Node host works, e.g.:

```bash
# Render / Fly / Railway / a VPS — set env PORT (and HOST=0.0.0.0 if needed):
PORT=8787 HOST=0.0.0.0 node mcp/server.mjs
```

Once hosted at `https://<host>/mcp`:

1. In `rera_saathi.hocon`, add an MCP descriptor to the front agent's `tools`, e.g.
   `{"url": "https://<host>/mcp", "tools": ["search_projects", "check_project"]}`
   (see spec §2.1 external capabilities; the runtime asks visitor approval before
   third-party MCP contact).
2. Set `agent_mcp.available: true` in `agent-manifest.json` (and the peer's if hosted),
   rebuild with `tools/build_network.mjs`, redeploy, re-run `--check`.

Until then the static site's `agent-mcp.json` honestly reports `available: false`.
