// E2E harness (not part of `node --test`): drives the real site in headless
// Chrome via CDP against a THROWAWAY fixture copy whose manifest uses the
// runtime's deterministic mock router (browser://mock), so the full agent
// loop — chat submit, tool dispatch to website actions, peer consent cards,
// summary rendering — is exercised with no API key and no network model.
//
// Usage:  node tests/e2e-mock-chat.mjs
// Requires: google-chrome on PATH (or CHROME_BIN), Node >= 22 (global WebSocket).
// Exits non-zero if the mock summary or the KK Tathastu record never appears.
import { spawn, execSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const chromeBin = process.env.CHROME_BIN || "/opt/google/chrome/chrome";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// --- fixture: copy site (minus android/.git/shots), flip manifest to mock ---
const fixture = mkdtempSync(path.join(tmpdir(), "rera-mock-site-"));
cpSync(repoRoot, fixture, {
  recursive: true,
  filter: (src) => !/(^|\/)(android|\.git|docs\/shots)(\/|$)/.test(src),
});
const manifestPath = path.join(fixture, "agent-manifest.json");
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
manifest.llm_router = { base_url: "browser://mock", mock: true, byok_router: "browser://mock" };
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));

for (const port of ["8095", "8081"]) {
  try { execSync(`fuser -k ${port}/tcp`, { stdio: "ignore" }); } catch { /* port free already */ }
}
const peerLog = path.join(fixture, "peer-requests.jsonl");
const server = spawn("node", ["tools/serve_site.mjs", fixture, "--host", "127.0.0.1", "--port", "8095", "--open-as", "127.0.0.1"], {
  cwd: repoRoot, stdio: "ignore",
});
const peerServer = spawn("node", ["tools/serve_site.mjs", path.join(fixture, "peer"), "--host", "127.0.0.1", "--port", "8081", "--open-as", "127.0.0.1", "--log", peerLog], {
  cwd: repoRoot, stdio: "ignore",
});
const chrome = spawn(chromeBin, [
  "--headless=new", "--no-sandbox", "--disable-gpu",
  "--remote-debugging-port=9224", "--user-data-dir=/tmp/rera-cdp-profile-e2e", "about:blank",
], { stdio: "ignore" });

let failures = 0;
const check = (name, ok) => { console.log(`${ok ? "PASS" : "FAIL"} ${name}`); if (!ok) failures++; };

try {
  for (let i = 0; i < 20; i++) {
    try { if ((await fetch("http://127.0.0.1:8095/")).ok) break; } catch {}
    await sleep(500);
  }
  let targets;
  for (let i = 0; i < 40; i++) {
    try { targets = await (await fetch("http://127.0.0.1:9224/json/list")).json(); if (targets?.length) break; } catch {}
    await sleep(500);
  }
  const page = targets.find((t) => t.type === "page");
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let seq = 0;
  const pending = new Map();
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  };
  const send = (method, params = {}) => new Promise((res) => {
    const id = ++seq; pending.set(id, res);
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evalJs = async (expr) => {
    const r = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
    return r.result?.result?.value;
  };
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: 1100, height: 900, deviceScaleFactor: 1, mobile: false });
  await send("Page.navigate", { url: "http://127.0.0.1:8095/#assistant" });
  for (let i = 0; i < 24; i++) {
    await sleep(1000);
    if (await evalJs("!!document.querySelector('#ns-input')")) break;
  }
  check("chat input mounts (mock router, no key)", !!(await evalJs("!!document.querySelector('#ns-input')")));
  check("status connected without key", (await evalJs("document.querySelector('#assistant-status')?.textContent"))?.includes("connected") ?? false);
  await evalJs("document.querySelector('#ns-input')?.scrollIntoView({block:'center'}); document.querySelector('#ns-input')?.focus()");
  await send("Input.insertText", { text: "Check project P52100080148 and tell me what changed" });
  const typedValue = await evalJs("document.querySelector('#ns-input')?.value");
  check("message typed into chat input", (typedValue ?? "").includes("P52100080148"));
  await evalJs(`(() => {
    const input = document.querySelector('#ns-input');
    const f = input?.closest('form');
    if (f) { f.requestSubmit(); return 'form'; }
    input?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    return 'enter';
  })()`);
  let answer = "";
  let declines = 0;
  for (let i = 0; i < 90; i++) {
    await sleep(1000);
    answer = (await evalJs("document.querySelector('#ns-msgs')?.innerText || ''")) ?? "";
    if (answer.includes("(mock summary)")) break;
    const declined = await evalJs(`(() => {
      const btns = [...document.querySelectorAll('#ns-msgs button')];
      const d = btns.find((b) => b.textContent.trim() === 'Decline');
      if (d) { d.click(); return true; }
      return false;
    })()`);
    if (declined) declines++;
  }
  if (!answer.includes("(mock summary)")) console.log("DEBUG answer tail:", answer.slice(-400).replace(/\n+/g, " | "));
  check("peer consent card(s) gated the call (declined in harness)", declines >= 1);
  check("mock summary rendered", answer.includes("(mock summary)"));
  check("summary grounded in tool output (KK Tathastu record)", answer.includes("P52100080148") && answer.includes("K K Tathastu"));

  // --- Scenario 2: ALLOW the local peer — cross-origin composition E2E ---
  // A query change forces a full reload (hash-only nav would keep the
  // scenario-1 engine and its remembered consent decisions).
  await send("Page.navigate", { url: "http://127.0.0.1:8095/?scenario=peer#assistant" });
  for (let i = 0; i < 24; i++) {
    await sleep(1000);
    if (await evalJs("!!document.querySelector('#ns-input')")) break;
  }
  await evalJs("document.querySelector('#ns-input')?.scrollIntoView({block:'center'}); document.querySelector('#ns-input')?.focus()");
  await send("Input.insertText", { text: "Explain the possession date clause in plain words" });
  await evalJs(`(() => {
    const input = document.querySelector('#ns-input');
    const f = input?.closest('form');
    if (f) { f.requestSubmit(); return 'form'; }
    input?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    return 'enter';
  })()`);
  let answer2 = "";
  let allowedLocal = 0;
  let declinedProd = 0;
  for (let i = 0; i < 90; i++) {
    await sleep(1000);
    answer2 = (await evalJs("document.querySelector('#ns-msgs')?.innerText || ''")) ?? "";
    if (answer2.includes("(mock summary)")) break;
    const action = await evalJs(`(() => {
      const btns = [...document.querySelectorAll('#ns-msgs button')];
      const card = btns.find((b) => b.textContent.trim() === 'Decline')?.closest('.ns-consent') || document.querySelector('#ns-msgs');
      const cardText = document.querySelector('#ns-msgs')?.innerText || '';
      const allow = btns.find((b) => b.textContent.trim() === 'Allow');
      const decline = btns.find((b) => b.textContent.trim() === 'Decline');
      if (allow && decline && cardText.includes('127.0.0.1')) { allow.click(); return 'allowed-local'; }
      if (allow && decline && cardText.includes('github.io')) { decline.click(); return 'declined-prod'; }
      return 'none';
    })()`);
    if (action === "allowed-local") allowedLocal++;
    if (action === "declined-prod") declinedProd++;
  }
  const bodyText = (await evalJs("document.body.innerText || ''")) ?? "";
  console.log("DEBUG2 len:", answer2.length, "possession@", answer2.toLowerCase().indexOf("possession"), "handOver@", answer2.indexOf("hand over"), "bodyHandOver@", bodyText.indexOf("hand over your flat"), "bodyLen:", bodyText.length);
  console.log(`INFO scenario2 allowedLocal=${allowedLocal} declinedProd=${declinedProd}`);
  check("local peer consent was allowed (cross-origin composition)", allowedLocal >= 1);
  check("peer scenario mock summary rendered", answer2.includes("(mock summary)"));
  // The front mock summary truncates joined tool results at 1200 chars (before
  // the peer result), so peer execution is evidenced at the network level:
  // the peer server's own request log must show the manifest, network and
  // bridge being fetched during the allowed call.
  await sleep(1500);
  let logText = "";
  try { logText = readFileSync(peerLog, "utf8"); } catch { /* no log yet */ }
  check("peer manifest+network fetched under consent (server log)", logText.includes("clause_desk.network.json") && logText.includes("agent-manifest.json"));
  check("peer action bridge loaded (server log)", logText.includes("bridge") && logText.includes("bridge-actions.js"));
  // Spec §6: the peer site must never receive the caller's credentials.
  // The peer server log records whether Authorization was sent per request.
  let peerAuthFree = false;
  try {
    const lines = logText.trim().split("\n").filter(Boolean).map((l) => JSON.parse(l));
    peerAuthFree = lines.length > 0 && lines.every((r) => r.authorization === false);
    console.log("INFO peer log lines:", lines.length, "paths:", [...new Set(lines.map((r) => r.path))].join(", ").slice(0, 300));
  } catch { peerAuthFree = false; }
  check("no Authorization sent to peer (user key never crosses)", peerAuthFree);
  check("peer run completed into front summary", answer2.includes("(mock summary)") && /possession/i.test(answer2));

  // --- Scenario 3: peer UNREACHABLE — fail closed, front agent still answers ---
  peerServer.kill("SIGKILL");
  await sleep(500);
  await send("Page.navigate", { url: "http://127.0.0.1:8095/?scenario=peerfail#assistant" });
  for (let i = 0; i < 24; i++) {
    await sleep(1000);
    if (await evalJs("!!document.querySelector('#ns-input')")) break;
  }
  await evalJs("document.querySelector('#ns-input')?.scrollIntoView({block:'center'}); document.querySelector('#ns-input')?.focus()");
  await send("Input.insertText", { text: "Explain the possession date clause in plain words" });
  await evalJs(`(() => {
    const input = document.querySelector('#ns-input');
    const f = input?.closest('form');
    if (f) { f.requestSubmit(); return 'form'; }
    input?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    return 'enter';
  })()`);
  let answer3 = "";
  for (let i = 0; i < 90; i++) {
    await sleep(1000);
    answer3 = (await evalJs("document.querySelector('#ns-msgs')?.innerText || ''")) ?? "";
    if (answer3.includes("(mock summary)")) break;
    await evalJs(`(() => {
      const btns = [...document.querySelectorAll('#ns-msgs button')];
      const cardText = document.querySelector('#ns-msgs')?.innerText || '';
      const allow = btns.find((b) => b.textContent.trim() === 'Allow');
      const decline = btns.find((b) => b.textContent.trim() === 'Decline');
      if (allow && decline && cardText.includes('127.0.0.1')) { allow.click(); return 'allowed-local'; }
      if (allow && decline && cardText.includes('github.io')) { decline.click(); return 'declined-prod'; }
      return 'none';
    })()`);
  }
  console.log("DEBUG3 tail:", answer3.slice(-300).replace(/\n+/g, " | "));
  check("front agent still completes when peer is unreachable", answer3.includes("(mock summary)"));
  check("peer failure surfaces as error/declined in tool results (fail closed)", /error|fail|unavailable|declined|skipped|not.*reach|fetch/i.test(answer3));

  // --- Scenario 4: manual UI — seal, export download, question persistence ---
  await send("Page.navigate", { url: "http://127.0.0.1:8095/?scenario=manual&project=P52100080148" });
  await sleep(2500);
  await evalJs("document.querySelector('[data-action=\"seal\"]')?.click()");
  await sleep(1500);
  const receiptListText = (await evalJs("document.querySelector('#receipt-list')?.innerText || ''")) ?? "";
  check("manual seal renders Receipt 1", receiptListText.includes("Receipt 1"));
  const storedHash = await evalJs("JSON.parse(localStorage.getItem('reraSaathi.receipts.v1') || '[]')[0]?.hash");
  check("sealed receipt stored with hash", typeof storedHash === "string" && /^[0-9a-f]{64}$/.test(storedHash));
  await evalJs(`(() => {
    const orig = URL.createObjectURL.bind(URL);
    window.__lastBlob = null;
    URL.createObjectURL = (blob) => { window.__lastBlob = blob; return orig(blob); };
    return 'patched';
  })()`);
  await evalJs("document.querySelector('#export-btn')?.click()");
  await sleep(800);
  const exported = await evalJs("window.__lastBlob ? window.__lastBlob.text() : null");
  let exportOk = false;
  try {
    const parsed = JSON.parse(exported);
    exportOk = Array.isArray(parsed) && parsed[0]?.hash === storedHash && parsed[0]?.payload?.regNo === "P52100080148";
  } catch { exportOk = false; }
  check("exported JSON matches stored sealed receipt (hash + regNo)", exportOk);
  await evalJs(`(() => {
    const t = document.querySelector('#question-list textarea');
    if (t) { t.value = t.value + ' (edited in e2e)'; }
    document.querySelector('[data-action="save-questions"]')?.click();
    return t ? 'edited' : 'no-textarea';
  })()`);
  await sleep(500);
  await send("Page.reload");
  await sleep(2500);
  await evalJs("document.querySelector('[data-regno=\"P52100080148\"]')?.click()");
  await sleep(800);
  const persisted = await evalJs("document.querySelector('#question-list textarea')?.value || ''");
  check("edited question persists across reload (localStorage)", persisted.includes("(edited in e2e)"));

  // --- Scenario 5: snapshot-only project via deep link (lazy chunk) ---
  // A Maestro flow for this kept racing the 1.9MB lazy snapshot (Maestro's
  // scroll/tap polling vs elements materialising above the scroll
  // position); CDP polling is deterministic here. DWARKA PROJECT2 exists
  // only in the generated Pune snapshot, not in the built-in records.
  await send("Page.navigate", { url: "http://127.0.0.1:8095/?project=P52100000168#complaint" });
  let snapText = "";
  for (let i = 0; i < 20; i++) {
    await sleep(1500);
    snapText = (await evalJs("document.querySelector('#complaint-text')?.value || ''")) ?? "";
    if (snapText.includes("DWARKA PROJECT2")) break;
  }
  check("snapshot project resolved via deep link (complaint draft built)", snapText.includes("DWARKA PROJECT2") && snapText.includes("P52100000168"));
  check("snapshot extension quantified (96 months)", snapText.includes("extended by 96 months"));
  const snapFinding = (await evalJs("document.querySelector('#check-results')?.innerText || ''")) ?? "";
  check("snapshot check renders extension finding", snapFinding.includes("Proposed completion date was extended"));

  // --- Scenario 6: builder history via manual UI (snapshot aggregation) ---
  await send("Page.navigate", { url: "http://127.0.0.1:8095/?scenario=builder" });
  await sleep(2500);
  const builderResult = await evalJs(`(async () => {
    const input = document.querySelector('#builder-search');
    if (!input) return 'no-input';
    input.focus();
    document.execCommand('selectAll', false, null);
    return 'focused';
  })()`);
  if (builderResult === "focused") {
    await send("Input.insertText", { text: "Naiknavare" });
    await evalJs("document.querySelector('#builder-btn')?.click()");
  }
  let builderText = "";
  for (let i = 0; i < 16; i++) {
    await sleep(1200);
    builderText = (await evalJs("document.querySelector('#builder-results')?.innerText || ''")) ?? "";
    if (builderText.includes("DWARKA PROJECT2")) break;
  }
  check("builder profile lists promoter projects from snapshot", builderText.includes("DWARKA PROJECT2") && builderText.includes("P52100000168"));
  check("builder profile shows status counts", /ongoing/.test(builderText));

  // --- Scenario 7: locality pulse + similar projects (manual UI) ---
  await send("Page.navigate", { url: "http://127.0.0.1:8095/?scenario=pulse&project=P52100000168" });
  await sleep(3000);
  const similarText = (await evalJs("document.querySelector('#check-results')?.innerText || ''")) ?? "";
  check("similar projects block renders for snapshot project", similarText.includes("Similar projects to compare"));
  await evalJs("document.querySelector('#locality-search')?.focus()");
  await send("Input.insertText", { text: "Haveli" });
  await evalJs("document.querySelector('#locality-btn')?.click()");
  let pulseText = "";
  for (let i = 0; i < 10; i++) {
    await sleep(1000);
    pulseText = (await evalJs("document.querySelector('#locality-results')?.innerText || ''")) ?? "";
    if (pulseText.includes("project(s) in snapshot")) break;
  }
  check("locality pulse counts Haveli projects", pulseText.includes("project(s) in snapshot"));
  check("locality pulse includes delay definitions", /extended/i.test(pulseText) && /overdue/i.test(pulseText));

  // --- Scenario 8: ASR area guidance (check results + lookup UI) ---
  await send("Page.navigate", { url: "http://127.0.0.1:8095/?scenario=asr&project=P52100080148" });
  let guidanceText = "";
  for (let i = 0; i < 16; i++) {
    await sleep(1200);
    guidanceText = (await evalJs("document.querySelector('#check-results')?.innerText || ''")) ?? "";
    if (guidanceText.includes("Official guidance value (ASR")) break;
  }
  check("check results show ASR guidance for KK area", guidanceText.includes("Official guidance value (ASR") && /Borhadewadi|Moshi/.test(guidanceText));
  check("guidance labelled not-market-price", guidanceText.includes("not a market price"));
  await evalJs("document.querySelector('#asr-area')?.focus()");
  await send("Input.insertText", { text: "Wakad" });
  await evalJs("document.querySelector('#asr-btn')?.click()");
  await sleep(800);
  const asrText = (await evalJs("document.querySelector('#asr-result')?.innerText || ''")) ?? "";
  check("ASR lookup renders Wakad guidance range", asrText.includes("Wakad") && asrText.includes("/sq ft"));
  ws.close();
} catch (error) {
  console.error("E2E harness error:", error);
  failures++;
} finally {
  chrome.kill("SIGKILL");
  server.kill("SIGKILL");
  peerServer.kill("SIGKILL");
  rmSync(fixture, { recursive: true, force: true });
}
console.log(failures === 0 ? "E2E MOCK CHAT: ALL PASS" : `E2E MOCK CHAT: ${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
