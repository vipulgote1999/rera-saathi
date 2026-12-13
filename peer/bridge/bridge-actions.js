// The read actions this peer site shares with other agent sites, through
// its action bridge. The bridge frame has no Clause Desk page, so this
// module imports the pure library (js/clause-data.js) directly. Each action
// has the same name and schema as the page's own action in site-actions.js.
import { listClauses, explainClause } from "../js/clause-data.js";

class BridgeActions {
  // Public library: any calling origin may use these two reads.
  static CALLERS = ["*"];

  static registerActions(actions) {
    actions.register(BridgeActions.libraryAction());
    actions.register(BridgeActions.explainAction());
  }

  static libraryAction() {
    return {
      name: "get_clause_library",
      description: "List the Clause Desk library: every agreement clause it can explain in plain words, with ids and keywords. Read-only; changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.CALLERS,
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => ({
        ok: true,
        today: new Date().toISOString().slice(0, 10),
        note: "General information about common agreement clauses. Not legal advice.",
        clauses: listClauses(),
      }),
    };
  }

  static explainAction() {
    return {
      name: "explain_clause",
      description: "Explain one agreement-clause topic in plain words from the Clause Desk library: what such a clause usually means, what to watch for, and its source note. General information, not legal advice. Read-only; returns ok false with the available topics when nothing matches.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.CALLERS,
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
      execute: (args) => explainClause(args.topic),
    };
  }
}

export const registerActions = BridgeActions.registerActions;
