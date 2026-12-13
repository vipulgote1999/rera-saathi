// Audit an Open Agentic Web site against MVP Profile 0.3 (§§2–3, §6).
//
// Usage: node tools/audit-agentic-site.mjs <siteBaseUrl> [--json]
//   e.g. node tools/audit-agentic-site.mjs https://vipulgote1999.github.io/rera-saathi/
//
// Fetches only public artifacts (manifest, network, links, bridge, A2A card)
// and checks them the way a calling site's runtime would: exact front_man
// resolution, agent schema minimums, tool-reference resolution, CORS on the
// public files. Exit 0 = no FAILs (WARNs allowed), 1 = FAILs present.
// Zero dependencies; the core auditSite() is importable for tests/reuse.
import { pathToFileURL } from "node:url";

const pass = (id, detail) => ({ id, level: "PASS", detail });
const warn = (id, detail) => ({ id, level: "WARN", detail });
const fail = (id, detail) => ({ id, level: "FAIL", detail });

async function fetchText(fetchFn, url, init) {
  const res = await fetchFn(url, init);
  const text = await res.text();
  return { status: res.status, headers: res.headers, text };
}

function resolveUrl(base, rel) {
  return new URL(rel, base).href;
}

/**
 * Audit one site base URL.
 * @param {string} baseUrl site base ending with the folder holding agent-manifest.json
 * @param {typeof fetch} [fetchFn]
 * @returns {Promise<{checks: Array<{id:string,level:string,detail:string}>, summary:object}>}
 */
export async function auditSite(baseUrl, fetchFn = fetch) {
  const base = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
  const checks = [];

  // §3.3 manifest
  let manifest;
  try {
    const r = await fetchText(fetchFn, resolveUrl(base, "agent-manifest.json"));
    if (r.status !== 200) {
      checks.push(fail("manifest.http", `GET agent-manifest.json -> ${r.status}`));
      return finish(checks);
    }
    manifest = JSON.parse(r.text);
    checks.push(pass("manifest.http", "agent-manifest.json 200 + valid JSON"));
  } catch (error) {
    checks.push(fail("manifest.fetch", `agent-manifest.json: ${error.message}`));
    return finish(checks);
  }

  const networks = manifest.networks ?? [];
  if (!Array.isArray(networks) || networks.length === 0) {
    checks.push(fail("manifest.networks", "manifest has no networks[]"));
    return finish(checks);
  }
  checks.push(pass("manifest.networks", `${networks.length} network(s) declared`));

  const agentTools = new Set(manifest.actions?.agentTools ?? []);
  const results = [];

  for (const net of networks) {
    const id = `network:${net.name ?? "?"}`;
    if (!net.name || !net.front_man || !net.hocon) {
      checks.push(fail(id, "network entry missing name/front_man/hocon"));
      continue;
    }
    let network;
    try {
      const r = await fetchText(fetchFn, resolveUrl(base, net.hocon));
      if (r.status !== 200) {
        checks.push(fail(id, `GET ${net.hocon} -> ${r.status}`));
        continue;
      }
      network = JSON.parse(r.text);
    } catch (error) {
      checks.push(fail(id, `network definition: ${error.message}`));
      continue;
    }
    // §2: published form must be fully resolved — no leaked ${substitutions}.
    if (JSON.stringify(network).includes("${")) {
      checks.push(fail(id, "network definition contains unresolved ${...} substitution (must be fully resolved)"));
      continue;
    }
    const agents = network.tools ?? [];
    const names = new Set(agents.map((a) => a.name));
    const local = [];
    if (!names.has(net.front_man)) local.push(fail(id, `front_man "${net.front_man}" not in tools[]`));
    const seen = new Set();
    for (const a of agents) {
      if (seen.has(a.name)) local.push(fail(id, `duplicate agent name ${a.name}`));
      seen.add(a.name);
      // Build-generated toolbox agents ({name, toolbox}) intentionally omit
      // function.* — the runtime expands them from site-actions.js. They must
      // instead name an action the manifest shares.
      if (a.toolbox) {
        const action = String(a.toolbox).replace(/^website_/, "");
        if (!agentTools.has(action)) {
          local.push(fail(id, `${a.name}: toolbox "${a.toolbox}" not in manifest actions.agentTools`));
        }
        continue;
      }
      if (!a.function?.description) local.push(fail(id, `${a.name}: missing function.description`));
      if (!a.function?.parameters) local.push(fail(id, `${a.name}: missing function.parameters schema`));
      if (a.function && !a.toolbox && !a.instructions && a.name === net.front_man) {
        local.push(warn(id, `${a.name}: front agent has no instructions`));
      }
      for (const t of a.tools ?? []) {
        if (typeof t === "string") {
          if (t === "render_cruse") continue;
          if (agentTools.has(t.replace(/^website_/, ""))) continue;
          if (names.has(t)) continue;
          if (/^https?:\/\//.test(t)) continue; // peer URL: checked at runtime w/ consent
          local.push(fail(id, `${a.name}: unresolved tool reference "${t}"`));
        }
      }
    }
    // §3.2 per-hop policy: every peer-network URL an agent may call must be
    // covered by peer_policy (closed mode: origin in allowed_peers).
    const policy = manifest.peer_policy ?? {};
    if (policy.mode !== "open") {
      const allowed = new Set((manifest.allowed_peers ?? []).map((o) => String(o).replace(/\/$/, "")));
      for (const a of agents) {
        for (const t of a.tools ?? []) {
          if (typeof t === "string" && /^https?:\/\//.test(t)) {
            const origin = new URL(t).origin;
            if (!allowed.has(origin)) {
              local.push(fail(id, `${a.name}: peer ${t} origin ${origin} not in allowed_peers (peer_policy mode=${policy.mode ?? "unset"})`));
            }
          }
        }
      }
    }
    // Manifest vs network sample-query drift (builders keep these in sync;
    // drift means the chat hints and the network disagree).
    const manifestSamples = net.sample_queries;
    const networkSamples = network.metadata?.sample_queries;
    if (Array.isArray(manifestSamples) && Array.isArray(networkSamples)) {
      const a = new Set(manifestSamples);
      const b = new Set(networkSamples);
      const drift = a.size !== b.size || [...a].some((s) => !b.has(s));
      if (drift) local.push(warn(id, "sample_queries differ between manifest and network metadata"));
    }
    // Model hint: without llm_config.model_name the runtime may fall back
    // to its "mock-1" placeholder (builder convention).
    const anyInstructions = agents.some((a) => a.instructions);
    if (anyInstructions && !network.llm_config?.model_name) {
      local.push(warn(id, "no llm_config.model_name — runtime may send its mock-1 placeholder to the visitor's provider"));
    }
    // Builder budget: runtime appends ~2000 chars of CRUSE/tool context;
    // instructions beyond ~5000 chars per agent risk truncation pressure.
    for (const a of agents) {
      if (a.instructions && a.instructions.length > 5000) {
        local.push(warn(id, `${a.name}: instructions ${a.instructions.length} chars exceed the 5000-char build budget`));
      }
    }
    if (local.length === 0) {
      checks.push(pass(id, `${agents.length} agent(s), front "${net.front_man}" resolves, all local tool refs resolve`));
    } else {
      checks.push(...local);
    }
    results.push(net.name);
  }

  if (!manifest.llm_router?.base_url && !manifest.llm_router?.mock) {
    checks.push(warn("manifest.llm_router", "no llm_router.base_url or mock declared (BYOK-only site)"));
  } else {
    checks.push(pass("manifest.llm_router", `router ${manifest.llm_router.base_url ?? "browser://mock"}`));
  }
  if (!manifest.peer_policy) {
    checks.push(warn("manifest.peer_policy", "no peer_policy declared; runtimes default-deny peers when closed, but explicit policy is clearer"));
  } else {
    checks.push(pass("manifest.peer_policy", `mode=${manifest.peer_policy.mode}`));
  }

  // §3.3 links.json (publisher peer bindings) + §3.2 policy consistency:
  // every binding URL's origin must be covered by peer_policy (closed mode).
  try {
    const r = await fetchText(fetchFn, resolveUrl(base, "links.json"));
    if (r.status !== 200) {
      checks.push(warn("links.json", `GET links.json -> ${r.status} (needed only when the network uses symbolic peer names)`));
    } else {
      let links = null;
      try { links = JSON.parse(r.text); } catch { /* handled below */ }
      if (!links || typeof links !== "object") {
        checks.push(fail("links.json", "links.json present but not valid JSON object"));
      } else {
        const bindings = Object.values(links.networks ?? {}).flatMap((v) => Object.values(v ?? {}));
        const policy = manifest.peer_policy ?? {};
        if (policy.mode !== "open") {
          const allowed = new Set((manifest.allowed_peers ?? []).map((o) => String(o).replace(/\/$/, "")));
          const bad = bindings.filter((u) => {
            try { return !allowed.has(new URL(u).origin); } catch { return true; }
          });
          if (bad.length > 0) {
            checks.push(fail("links.json", `binding(s) outside allowed_peers: ${bad.join(", ")}`));
          } else {
            checks.push(pass("links.json", `peer link map present (${bindings.length} binding(s), all within peer policy)`));
          }
        } else {
          checks.push(pass("links.json", `peer link map present (${bindings.length} binding(s), open peer policy)`));
        }
      }
    }
  } catch (error) {
    checks.push(warn("links.json", `links.json: ${error.message}`));
  }

  // §3.3 action bridge (when declared)
  const bridge = manifest.actions?.bridge;
  if (bridge) {
    try {
      const r = await fetchText(fetchFn, resolveUrl(base, bridge));
      checks.push(r.status === 200
        ? pass("actions.bridge", `${bridge} 200`)
        : warn("actions.bridge", `GET ${bridge} -> ${r.status}`));
    } catch (error) {
      checks.push(warn("actions.bridge", `${bridge}: ${error.message}`));
    }
  }

  // §3.2/§3.3: HTTPS required except loopback development.
  {
    const isLoopback = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(base);
    if (base.startsWith("https://") || isLoopback) {
      checks.push(pass("transport.https", isLoopback && !base.startsWith("https://") ? "loopback HTTP (development exception)" : "HTTPS"));
    } else {
      checks.push(warn("transport.https", "public HTTP base — MVP 0.3 requires HTTPS outside loopback"));
    }
  }

  // §3.2 optional A2A card (+ content sanity when present)
  try {
    const r = await fetchText(fetchFn, resolveUrl(base, ".well-known/agent-card.json"));
    if (r.status !== 200) {
      checks.push(warn("a2a.agent-card", `no A2A card (${r.status}); optional per MVP 0.3`));
    } else {
      let card = null;
      try { card = JSON.parse(r.text); } catch { /* handled below */ }
      if (!card || typeof card !== "object") {
        checks.push(fail("a2a.agent-card", "A2A card present but not valid JSON"));
      } else if (!card.name || !Array.isArray(card.skills) || card.skills.length === 0) {
        checks.push(fail("a2a.agent-card", "A2A card missing name or empty skills[]"));
      } else if (!card.url && !card.supportedInterfaces && !card.additionalInterfaces) {
        checks.push(warn("a2a.agent-card", "A2A card present but declares no endpoint (url/supportedInterfaces)"));
      } else {
        checks.push(pass("a2a.agent-card", `valid card: ${card.name}, ${card.skills.length} skill(s)`));
      }
    }
  } catch {
    checks.push(warn("a2a.agent-card", "no A2A card (optional per MVP 0.3)"));
  }

  // §3.4 CORS on public artifacts (cross-origin callers need ACAO)
  try {
    const r = await fetchText(fetchFn, resolveUrl(base, "agent-manifest.json"), {
      headers: { Origin: "https://caller.example" },
    });
    const acao = r.headers.get?.("access-control-allow-origin");
    checks.push(acao
      ? pass("cors.manifest", `Access-Control-Allow-Origin: ${acao}`)
      : warn("cors.manifest", "no ACAO on manifest — same-origin callers fine; cross-origin callers blocked"));
  } catch (error) {
    checks.push(warn("cors.manifest", `CORS probe: ${error.message}`));
  }

  return finish(checks);
}

function finish(checks) {
  const summary = {
    pass: checks.filter((c) => c.level === "PASS").length,
    warn: checks.filter((c) => c.level === "WARN").length,
    fail: checks.filter((c) => c.level === "FAIL").length,
  };
  return { checks, summary };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const url = process.argv[2];
  const asJson = process.argv.includes("--json");
  if (!url) {
    console.error("Usage: node tools/audit-agentic-site.mjs <siteBaseUrl> [--json]");
    process.exit(2);
  }
  const { checks, summary } = await auditSite(url);
  if (asJson) {
    console.log(JSON.stringify({ url, checks, summary }, null, 2));
  } else {
    console.log(`Auditing ${url}`);
    for (const c of checks) console.log(`[${c.level}] ${c.id}: ${c.detail}`);
    console.log(`\n${summary.pass} PASS, ${summary.warn} WARN, ${summary.fail} FAIL`);
  }
  process.exit(summary.fail > 0 ? 1 : 0);
}
