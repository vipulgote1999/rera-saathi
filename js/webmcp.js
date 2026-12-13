// WebMCP progressive enhancement (spec section 7 extension).
//
// When the browser exposes WebMCP (navigator.modelContext.registerTool, as
// proposed for Chrome/Edge agent mode), this page registers two of its own
// read operations as native browser tools so external agents driving the
// tab can call them directly. Where WebMCP is absent this module is a
// no-op: the same operations remain available through the site's own
// agent runtime (site-actions.js) and manual UI.
import { App } from "./app.js";

/**
 * Build WebMCP tool definitions bound to a page object.
 * @param {object} page App.page-shaped object with searchProjects/checkProject
 * @returns {Array<object>} tool definitions with execute(args) -> WebMCP content
 */
export function webmcpTools(page) {
  const wrap = (fn) => async (args) => {
    const result = await fn(args ?? {});
    return {
      content: [{ type: "text", text: JSON.stringify(result) }],
    };
  };
  return [
    {
      name: "search_projects",
      description:
        "Search this RERA Saathi page's MahaRERA snapshot by project name, locality, district, promoter, or registration number. Read-only.",
      inputSchema: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description: "Name fragment, locality, or registration number such as P52100080148.",
          },
        },
        required: ["query"],
      },
      execute: wrap((a) => page.searchProjects(a.query)),
    },
    {
      name: "check_project",
      description:
        "Run deterministic MahaRERA checks on one project (completion extension, possession timing, status notes) with evidence values and sources. No score or verdict. Read-only except showing the check on the page.",
      inputSchema: {
        type: "object",
        properties: {
          regNo: {
            type: "string",
            description: "Registration number, e.g. P52100080148.",
          },
        },
        required: ["regNo"],
      },
      execute: wrap((a) => page.checkProject(a.regNo)),
    },
  ];
}

/**
 * Register the tools with navigator.modelContext when available.
 * @param {object} [page] defaults to App.page
 * @param {object} [modelContext] defaults to navigator.modelContext
 * @returns {Promise<number>} how many tools were registered (0 when unsupported)
 */
export async function registerWebmcp(page = App.page, modelContext = globalThis.navigator?.modelContext) {
  if (!page || !modelContext || typeof modelContext.registerTool !== "function") return 0;
  let registered = 0;
  for (const tool of webmcpTools(page)) {
    try {
      await modelContext.registerTool(tool);
      registered += 1;
    } catch (error) {
      console.warn("WebMCP registerTool failed for", tool.name, error);
    }
  }
  return registered;
}

// Browser boot: register only in a real page with a started App.page.
if (typeof window !== "undefined" && App.page) {
  registerWebmcp().catch((error) => console.warn("WebMCP registration skipped:", error));
}
