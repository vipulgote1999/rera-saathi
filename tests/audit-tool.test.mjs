import { test } from "node:test";
import assert from "node:assert/strict";
import { auditSite } from "../tools/audit-agentic-site.mjs";

const GOOD_MANIFEST = {
  networks: [{ name: "demo_net", front_man: "demo_front", hocon: "./demo_net.network.json" }],
  llm_router: { base_url: "https://api.otari.ai/api/v1" },
  peer_policy: { mode: "closed" },
  allowed_peers: ["https://peer.example"],
  actions: { bridge: "./bridge/action-bridge.html", agentTools: ["check_project"] },
};
const GOOD_NETWORK = {
  llm_config: { model_name: "alibaba/qwen3.8-flash" },
  metadata: { sample_queries: ["Check the demo project"] },
  tools: [
    {
      name: "demo_front",
      function: { description: "Front", parameters: { type: "object" } },
      instructions: "Be helpful.",
      tools: ["website_check_project", "https://peer.example/demo_net"],
    },
    {
      // Official build shape for toolbox agents: name + toolbox only; the
      // runtime expands function.* from site-actions.js at load time.
      name: "website_check_project",
      toolbox: "website_check_project",
    },
  ],
};

function fakeFetch(routes) {
  return async (url) => {
    const key = Object.keys(routes).find((k) => String(url).includes(k));
    if (!key) return new Response("not found", { status: 404 });
    const r = routes[key];
    return new Response(typeof r === "string" ? r : JSON.stringify(r), {
      status: 200,
      headers: { "access-control-allow-origin": "*", "content-type": "application/json" },
    });
  };
}

const goodRoutes = {
  "agent-manifest.json": GOOD_MANIFEST,
  "demo_net.network.json": GOOD_NETWORK,
  "links.json": { version: 1, networks: {} },
  "action-bridge.html": "<html>bridge</html>",
  "agent-card.json": { name: "Demo", url: "https://demo.example/demo_net", skills: [{ id: "s1", name: "Skill One" }] },
};

test("conforming site passes all checks", async () => {
  const { checks, summary } = await auditSite("https://demo.example/", fakeFetch(goodRoutes));
  assert.equal(summary.fail, 0, JSON.stringify(checks.filter((c) => c.level === "FAIL")));
  assert.ok(checks.some((c) => c.id === "cors.manifest" && c.level === "PASS"));
  assert.ok(checks.some((c) => c.id === "a2a.agent-card" && c.level === "PASS"));
});

test("missing front agent and unresolved tool ref fail with ids", async () => {
  const bad = {
    ...goodRoutes,
    "demo_net.network.json": {
      tools: [
        {
          name: "someone_else",
          function: { description: "x", parameters: { type: "object" } },
          instructions: "hi",
          tools: ["ghost_tool"],
        },
      ],
    },
  };
  const { checks, summary } = await auditSite("https://demo.example/", fakeFetch(bad));
  assert.ok(summary.fail >= 2);
  assert.ok(checks.some((c) => c.level === "FAIL" && /front_man/.test(c.detail)));
  assert.ok(checks.some((c) => c.level === "FAIL" && /ghost_tool/.test(c.detail)));
});

test("missing manifest fails fast with a single FAIL", async () => {
  const { summary } = await auditSite("https://demo.example/", fakeFetch({}));
  assert.equal(summary.fail, 1);
  assert.equal(summary.pass, 0);
});

test("optional artifacts missing produce WARNs, not FAILs", async () => {
  const routes = {
    "agent-manifest.json": GOOD_MANIFEST,
    "demo_net.network.json": GOOD_NETWORK,
  };
  const { checks, summary } = await auditSite("https://demo.example/", fakeFetch(routes));
  assert.equal(summary.fail, 0);
  assert.ok(checks.some((c) => c.id === "links.json" && c.level === "WARN"));
  assert.ok(checks.some((c) => c.id === "a2a.agent-card" && c.level === "WARN"));
});

test("unresolved ${} substitution in network fails (spec S2 resolved form)", async () => {
  const bad = {
    ...goodRoutes,
    "demo_net.network.json": {
      tools: [
        {
          name: "demo_front",
          function: { description: "x", parameters: { type: "object" } },
          instructions: "Key is ${API_KEY}",
          tools: [],
        },
      ],
    },
  };
  const { checks, summary } = await auditSite("https://demo.example/", fakeFetch(bad));
  assert.ok(summary.fail >= 1);
  assert.ok(checks.some((c) => c.level === "FAIL" && /unresolved/.test(c.detail)));
});

test("malformed A2A card fails; card without endpoint warns", async () => {
  const badJson = { ...goodRoutes, "agent-card.json": "{not json" };
  const r1 = await auditSite("https://demo.example/", fakeFetch(badJson));
  assert.ok(r1.checks.some((c) => c.id === "a2a.agent-card" && c.level === "FAIL"));

  const noEndpoint = { ...goodRoutes, "agent-card.json": { name: "Demo", skills: [{ id: "s" }] } };
  const r2 = await auditSite("https://demo.example/", fakeFetch(noEndpoint));
  assert.ok(r2.checks.some((c) => c.id === "a2a.agent-card" && c.level === "WARN"));

  const noSkills = { ...goodRoutes, "agent-card.json": { name: "Demo", url: "https://x.example/", skills: [] } };
  const r3 = await auditSite("https://demo.example/", fakeFetch(noSkills));
  assert.ok(r3.checks.some((c) => c.id === "a2a.agent-card" && c.level === "FAIL"));
});

test("peer URL origin outside allowed_peers fails (closed policy)", async () => {
  const bad = {
    ...goodRoutes,
    "agent-manifest.json": { ...GOOD_MANIFEST, allowed_peers: ["https://other.example"] },
  };
  const { checks, summary } = await auditSite("https://demo.example/", fakeFetch(bad));
  assert.ok(summary.fail >= 1);
  assert.ok(checks.some((c) => c.level === "FAIL" && /not in allowed_peers/.test(c.detail)));
});

test("open peer_policy skips the origin allowlist check", async () => {
  const open = {
    ...goodRoutes,
    "agent-manifest.json": { ...GOOD_MANIFEST, peer_policy: { mode: "open" }, allowed_peers: [] },
  };
  const { summary } = await auditSite("https://demo.example/", fakeFetch(open));
  assert.equal(summary.fail, 0);
});

test("oversized instructions warn", async () => {
  const big = {
    ...goodRoutes,
    "demo_net.network.json": {
      tools: [
        { ...GOOD_NETWORK.tools[0], instructions: "x".repeat(5100) },
        GOOD_NETWORK.tools[1],
      ],
    },
  };
  const { checks, summary } = await auditSite("https://demo.example/", fakeFetch(big));
  assert.equal(summary.fail, 0);
  assert.ok(checks.some((c) => c.level === "WARN" && /5000-char/.test(c.detail)));
});

test("sample-query drift between manifest and network warns", async () => {
  const drifted = {
    ...goodRoutes,
    "agent-manifest.json": {
      ...GOOD_MANIFEST,
      networks: [{ ...GOOD_MANIFEST.networks[0], sample_queries: ["Something else entirely"] }],
    },
  };
  const { checks, summary } = await auditSite("https://demo.example/", fakeFetch(drifted));
  assert.equal(summary.fail, 0);
  assert.ok(checks.some((c) => c.level === "WARN" && /sample_queries differ/.test(c.detail)));
});

test("missing llm_config.model_name warns when agents use instructions", async () => {
  const noModel = {
    ...goodRoutes,
    "demo_net.network.json": { tools: GOOD_NETWORK.tools },
  };
  const { checks, summary } = await auditSite("https://demo.example/", fakeFetch(noModel));
  assert.equal(summary.fail, 0);
  assert.ok(checks.some((c) => c.level === "WARN" && /mock-1/.test(c.detail)));
});

test("public HTTP base warns on transport; loopback HTTP passes", async () => {
  const pub = await auditSite("http://demo.example/", fakeFetch(goodRoutes));
  assert.ok(pub.checks.some((c) => c.id === "transport.https" && c.level === "WARN"));
  const local = await auditSite("http://127.0.0.1:8090/", fakeFetch(goodRoutes));
  assert.ok(local.checks.some((c) => c.id === "transport.https" && c.level === "PASS"));
});

test("multi-network manifest: a broken second network fails independently", async () => {
  const two = {
    ...goodRoutes,
    "agent-manifest.json": {
      ...GOOD_MANIFEST,
      networks: [
        GOOD_MANIFEST.networks[0],
        { name: "broken_net", front_man: "ghost", hocon: "./broken_net.network.json" },
      ],
    },
    "broken_net.network.json": { tools: [] },
  };
  const { checks, summary } = await auditSite("https://demo.example/", fakeFetch(two));
  assert.ok(summary.fail >= 1);
  assert.ok(checks.some((c) => c.id === "network:broken_net" && c.level === "FAIL"));
  assert.ok(checks.some((c) => c.id === "network:demo_net" && c.level === "PASS"));
});

test("links.json binding outside allowed_peers fails; invalid JSON fails", async () => {
  const badOrigin = {
    ...goodRoutes,
    "links.json": { version: 1, networks: { demo_net: { peer: "https://stranger.example/peer_net" } } },
  };
  const r1 = await auditSite("https://demo.example/", fakeFetch(badOrigin));
  assert.ok(r1.checks.some((c) => c.id === "links.json" && c.level === "FAIL" && /outside allowed_peers/.test(c.detail)));

  const badJson = { ...goodRoutes, "links.json": "{oops" };
  const r2 = await auditSite("https://demo.example/", fakeFetch(badJson));
  assert.ok(r2.checks.some((c) => c.id === "links.json" && c.level === "FAIL"));
});

test("links.json bindings inside allowed_peers pass with binding count", async () => {
  const ok = {
    ...goodRoutes,
    "links.json": { version: 1, networks: { demo_net: { peer: "https://peer.example/demo_net" } } },
  };
  const { checks } = await auditSite("https://demo.example/", fakeFetch(ok));
  assert.ok(checks.some((c) => c.id === "links.json" && c.level === "PASS" && /1 binding/.test(c.detail)));
});

test("duplicate agent names fail", async () => {
  const dup = {
    ...goodRoutes,
    "demo_net.network.json": { tools: [GOOD_NETWORK.tools[0], GOOD_NETWORK.tools[0]] },
  };
  const { checks } = await auditSite("https://demo.example/", fakeFetch(dup));
  assert.ok(checks.some((c) => c.level === "FAIL" && /duplicate/.test(c.detail)));
});
