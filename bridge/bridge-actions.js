// The read actions this site shares with other agent sites, through its
// action bridge. Privacy boundary: only the built-in public snapshot is
// shared. Projects a visitor pasted (kept in this origin's localStorage)
// are never exposed to callers — search and check here read PROJECTS only.
// Each action has the same name and schema as the page's own action.
import { PROJECTS, SNAPSHOT_NOTE, findIn, searchSnapshot } from "../js/registry-data.js";
import { runChecks } from "../js/check-engine.js";

function summary(p) {
  return {
    regNo: p.regNo,
    name: p.name,
    locality: p.locality,
    district: p.district,
    promoter: p.promoter,
    status: p.status,
    registeredOn: p.registeredOn,
    completionOriginal: p.completionOriginal,
    completionRevised: p.completionRevised,
    landAreaSqm: p.landAreaSqm,
    penaltyOnRecord: p.penaltyOnRecord,
    demo: p.demo === true,
    source: p.source?.label ?? null,
  };
}

class BridgeActions {
  // Public registry facts: any calling origin may use these two reads.
  static CALLERS = ["*"];

  static registerActions(actions) {
    actions.register(BridgeActions.searchAction());
    actions.register(BridgeActions.checkAction());
  }

  static searchAction() {
    return {
      name: "search_projects",
      description: "Search the public snapshot registry (built-in records only) by name fragment, locality, district, promoter, or registration number. Read-only; changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.CALLERS,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["query"],
        properties: {
          query: {
            type: "string",
            maxLength: 120,
            description: "A name fragment, locality, or registration number such as P52100080148.",
          },
        },
      },
      execute: (args) => {
        const hits = searchSnapshot(PROJECTS, args.query ?? "");
        return { ok: true, count: hits.length, snapshotNote: SNAPSHOT_NOTE, projects: hits.map(summary) };
      },
    };
  }

  static checkAction() {
    return {
      name: "check_project",
      description: "Run the deterministic checks on one built-in snapshot project: completion extension, overdue or within-12-months possession, registration age, penalty-on-record, status notes — each finding with evidence values and source. No score, no verdict. Read-only; projects pasted by a visitor on the page are not shared with callers.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.CALLERS,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["regNo"],
        properties: {
          regNo: {
            type: "string",
            maxLength: 20,
            description: "Registration number from the shared search_projects, e.g. P52100080148.",
          },
        },
      },
      execute: (args) => {
        const p = findIn(PROJECTS, args.regNo);
        if (!p) {
          return { ok: false, reason: `No built-in snapshot record matches "${args.regNo}". Visitor-pasted projects are private to that tab and are not shared.` };
        }
        return {
          ok: true,
          project: summary(p),
          checkedOn: new Date().toISOString().slice(0, 10),
          findings: runChecks(p, new Date().toISOString().slice(0, 10)),
        };
      },
    };
  }
}

export const registerActions = BridgeActions.registerActions;
