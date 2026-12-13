// Registers the Clause Desk's read operations with the agent runtime.
// Both actions are listed in agent-manifest.json "actions.agentTools", so
// the action bridge shares them with any calling agentic site (read-only).
import { App } from "./js/app.js";

class SiteActions {
  static registerActions(actions) {
    actions.register(SiteActions.libraryAction());
    actions.register(SiteActions.explainAction());
  }

  static libraryAction() {
    return {
      name: "get_clause_library",
      description: "List the Clause Desk library: every agreement clause it can explain in plain words, with ids and keywords. Read-only; changes nothing.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => App.page.getClauseLibrary(),
    };
  }

  static explainAction() {
    return {
      name: "explain_clause",
      description: "Explain one agreement-clause topic in plain words from the Clause Desk library: what such a clause usually means, what to watch for, and its source note. General information, not legal advice. Read-only; returns ok false with the available topics when nothing matches.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["topic"],
        properties: {
          topic: {
            type: "string",
            maxLength: 140,
            description: "The clause topic in a few words, e.g. 'possession date' or 'carpet area'. Send the topic only — never names, contacts, or document text.",
          },
        },
      },
      execute: (args) => App.page.explainClauseAction(args.topic),
    };
  }
}

export const registerActions = SiteActions.registerActions;
