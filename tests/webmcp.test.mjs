import { test } from "node:test";
import assert from "node:assert/strict";
import { webmcpTools, registerWebmcp } from "../js/webmcp.js";

const stubPage = {
  searchProjects: (q) => ({ ok: true, count: 1, projects: [{ regNo: "P52100080148", q }] }),
  checkProject: (regNo) => ({ ok: true, project: { regNo }, findings: [{ code: "completion_extended" }] }),
};

test("webmcpTools defines search_projects and check_project with schemas", () => {
  const tools = webmcpTools(stubPage);
  assert.deepEqual(tools.map((t) => t.name), ["search_projects", "check_project"]);
  for (const t of tools) {
    assert.ok(t.description.length > 10);
    assert.equal(t.inputSchema.type, "object");
    assert.ok(typeof t.execute === "function");
  }
});

test("execute returns WebMCP text content wrapping the JSON result", async () => {
  const tools = webmcpTools(stubPage);
  const search = await tools[0].execute({ query: "KK" });
  assert.equal(search.content[0].type, "text");
  assert.equal(JSON.parse(search.content[0].text).projects[0].regNo, "P52100080148");
  const check = await tools[1].execute({ regNo: "P52100080148" });
  assert.equal(JSON.parse(check.content[0].text).findings[0].code, "completion_extended");
});

test("registerWebmcp is a no-op without modelContext, registers 2 with it", async () => {
  assert.equal(await registerWebmcp(stubPage, undefined), 0);
  assert.equal(await registerWebmcp(stubPage, {}), 0);
  const seen = [];
  const fake = { registerTool: async (tool) => { seen.push(tool.name); } };
  assert.equal(await registerWebmcp(stubPage, fake), 2);
  assert.deepEqual(seen, ["search_projects", "check_project"]);
});

test("a failing registerTool does not stop the other tool", async () => {
  const fake = {
    registerTool: async (tool) => {
      if (tool.name === "search_projects") throw new Error("boom");
    },
  };
  assert.equal(await registerWebmcp(stubPage, fake), 1);
});
