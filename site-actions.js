// Registers this website's operations with the agent runtime.
// agent-manifest.json loads this module through "actions.module". Only the
// names in "actions.agentTools" become model tools, called website_<name>.
//
// Each action wraps a method of the running page (App.page in js/app.js), so
// the assistant and the manual UI share one set of rules. Operations return
// {ok: false, reason} when they refuse input, before changing anything.
import { App } from "./js/app.js";

/**
 * Describes the RERA Saathi page's operations as actions the agents can call.
 * The runtime validates arguments against inputSchema before execute runs,
 * and asks the visitor to confirm "irreversible" actions first.
 */
class SiteActions {
  static registerActions(actions) {
    actions.register(SiteActions.readStateAction());
    actions.register(SiteActions.searchProjectsAction());
    actions.register(SiteActions.checkProjectAction());
    actions.register(SiteActions.compareProjectsAction());
    actions.register(SiteActions.parseAndAddProjectAction());
    actions.register(SiteActions.getAreaGuidanceAction());
    actions.register(SiteActions.getCityPriceTrendAction());
    actions.register(SiteActions.getLocalityPulseAction());
    actions.register(SiteActions.findSimilarProjectsAction());
    actions.register(SiteActions.getBuilderProfileAction());
    actions.register(SiteActions.getProjectInternalsAction());
    actions.register(SiteActions.quotePricePerSqftAction());
    actions.register(SiteActions.getQuestionListAction());
    actions.register(SiteActions.updateQuestionListAction());
    actions.register(SiteActions.sealReceiptAction());
  }

  static textField(description, maxLength = 300) {
    return { type: "string", maxLength, description };
  }

  static readStateAction() {
    return {
      name: "get_registry_state",
      description: "Read the page state: today's date, the snapshot note, every project on the page (built-in snapshot plus projects the visitor pasted, with completion dates, status, land area and demo flags), the currently checked project, and how many receipts are sealed. Call it first when you need project IDs or today's date. Changes nothing.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => App.page.readState(),
    };
  }

  static searchProjectsAction() {
    return {
      name: "search_projects",
      description: "Search the page's project snapshot by name fragment, locality, district, promoter, or registration number. Returns matching project summaries. Changes nothing on the page. An empty query returns all projects.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["query"],
        properties: { query: SiteActions.textField("The visitor's words: a name fragment, locality, or registration number such as P52100080148.", 120) },
      },
      execute: (args) => App.page.searchProjects(args.query),
    };
  }

  static checkProjectAction() {
    return {
      name: "check_project",
      description: "Run the deterministic checks on one project and show them on the page: completion extension (months added), overdue or within-12-months possession, registration age, penalty-on-record, and status notes. Each finding carries its evidence values and source. This issues no score and no verdict. Also builds the promoter questions for that project. Changes nothing except showing the check and its questions on the page.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["regNo"],
        properties: { regNo: SiteActions.textField("Registration number from website_get_registry_state or website_search_projects, e.g. P52100080148.", 20) },
      },
      execute: (args) => App.page.checkProject(args.regNo),
    };
  }

  static compareProjectsAction() {
    return {
      name: "compare_projects",
      description: "Compare two projects field by field (dates, status, land area, penalty, registration) and show the table on the page, differing values highlighted. It does not rank or recommend. Changes nothing except showing the comparison.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["regNoA", "regNoB"],
        properties: {
          regNoA: SiteActions.textField("First project registration number.", 20),
          regNoB: SiteActions.textField("Second project registration number.", 20),
        },
      },
      execute: (args) => App.page.compareProjects(args.regNoA, args.regNoB),
    };
  }

  static parseAndAddProjectAction() {
    return {
      name: "parse_and_add_project",
      description: "Parse registry-page text the visitor pasted (copied from maharera.maha.gov.in) into a project record, add it to this tab's projects, and run its check. The text stays in the visitor's browser. Fields the text does not show stay unknown. Returns ok false with a reason when no registration number is recognisable, changing nothing.",
      // "write" runs immediately but only changes this tab's local list.
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["text"],
        properties: { text: SiteActions.textField("The registry page text exactly as the visitor pasted it.", 20000) },
      },
      execute: (args) => App.page.parseAndAddProject(args.text),
    };
  }

  static getAreaGuidanceAction() {
    return {
      name: "get_area_guidance_value",
      description: "Official Maharashtra ASR (Ready Reckoner) guidance value for an area: residential/flats rate per sqm and converted per sq ft, range across published sub-zones, with the source and year. This is the government stamp-duty guidance rate — never present it as a market price. Covered areas are curated Pune zones (Moshi, Borhadewadi, Undri, Baner, Kharadi, Wakad). Read-only.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["area"],
        properties: { area: SiteActions.textField("Area/locality name, e.g. 'Moshi' or 'Wakad'.", 60) },
      },
      execute: (args) => App.page.getAreaGuidance(args.area),
    };
  }

  static getCityPriceTrendAction() {
    return {
      name: "get_city_price_trend",
      description: "NHB RESIDEX quarterly house-price index trend for a city (50 cities, HFC valuations, base 2024-25=100): latest quarter/value, quarter-on-quarter and year-on-year change. A city trend benchmark from official data — never present it as a project's price. Read-only.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["city"],
        properties: { city: SiteActions.textField("City name as in RESIDEX, e.g. 'Pune', 'Mumbai', 'Thane'.", 60) },
      },
      execute: (args) => App.page.getCityPriceTrend(args.city),
    };
  }

  static getLocalityPulseAction() {
    return {
      name: "get_locality_pulse",
      description: "Aggregate a place over the snapshot (district, taluka or pincode substring): project counts by status plus delay statistics (extended share, average/max extension months, overdue count — definitions included). Coverage is the shipped snapshot (Pune, Thane, Mumbai Suburban, Raigarh, Nashik) plus built-ins and pasted records. Read-only.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["place"],
        properties: { place: SiteActions.textField("District, taluka or pincode fragment, e.g. 'Haveli', 'Pune' or '412105'.", 80) },
      },
      execute: (args) => App.page.getLocalityPulse(args.place),
    };
  }

  static findSimilarProjectsAction() {
    return {
      name: "find_similar_projects",
      description: "Find projects similar to a checked one: same district with revised completion within ±18 months, nearest first, with units/status. For shortlisting comparisons. Read-only.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["regNo"],
        properties: { regNo: SiteActions.textField("Registration number of the checked project.", 20) },
      },
      execute: (args) => App.page.findSimilarProjects(args.regNo),
    };
  }

  static getBuilderProfileAction() {
    return {
      name: "get_builder_profile",
      description: "Aggregate the snapshot by promoter/builder name (case-insensitive substring): how many projects they have here, counts by register status, delay statistics (extended share, average/max extension months, overdue count, definitions included), known total units, and the project list with registration numbers. Coverage is the shipped snapshot (Pune, Thane, Mumbai Suburban, Raigarh, Nashik) plus built-in and visitor-added records; say so when reporting. Read-only.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["promoter"],
        properties: { promoter: SiteActions.textField("Builder/promoter name fragment from the visitor, e.g. 'Naiknavare'.", 120) },
      },
      execute: (args) => App.page.getBuilderProfile(args.promoter),
    };
  }

  static getProjectInternalsAction() {
    return {
      name: "get_project_internals",
      description: "Read one project's internal record fields: units, project type, taluka/pincode, planning authority when the pasted record shows it, dates, status, source — plus its deterministic caution sheet (watch-outs from the findings; no score or verdict). Read-only.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["regNo"],
        properties: { regNo: SiteActions.textField("Registration number, e.g. P52100080148.", 20) },
      },
      execute: (args) => App.page.getProjectInternals(args.regNo),
    };
  }

  static quotePricePerSqftAction() {
    return {
      name: "quote_price_per_sqft",
      description: "Divide a visitor-supplied total price by a visitor-supplied carpet area to get rupees per carpet sq ft. Arithmetic only — never invent a price, area, or market rate. Read-only.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["totalPriceRupees", "carpetSqft"],
        properties: {
          totalPriceRupees: { type: "number", minimum: 1, description: "Total flat price in rupees as the visitor gave it." },
          carpetSqft: { type: "number", minimum: 1, description: "Carpet area in square feet as the visitor gave it." },
        },
      },
      execute: (args) => App.page.quotePricePerSqft(args.totalPriceRupees, args.carpetSqft),
    };
  }

  static getQuestionListAction() {
    return {
      name: "get_question_list",
      description: "Read the promoter questions currently saved for one project (built by code from its check findings, unless the visitor edited them). Changes nothing.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["regNo"],
        properties: { regNo: SiteActions.textField("Registration number of the checked project.", 20) },
      },
      execute: (args) => App.page.getQuestions(args.regNo),
    };
  }

  static updateQuestionListAction() {
    return {
      name: "update_question_list",
      description: "Replace the saved questions for one project with the visitor's edited list (kept only in this tab). Use when the visitor asks to add, remove, or reword a question. Returns the saved list, or ok false with a reason.",
      // "write": reversible, stored only in the visitor's browser.
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["regNo", "questions"],
        properties: {
          regNo: SiteActions.textField("Registration number of the project.", 20),
          questions: {
            type: "array",
            maxItems: 20,
            items: { type: "string", maxLength: 600 },
            description: "The full replacement question list, in order, as the visitor wants it.",
          },
        },
      },
      execute: (args) => App.page.updateQuestions(args.regNo, args.questions),
    };
  }

  static sealReceiptAction() {
    return {
      name: "seal_receipt",
      description: "Seal the current deterministic check for one project as a SHA-256 hash-chained receipt in this tab, binding the exact findings shown. The browser asks the visitor to confirm before it runs. Refuses when the check produced no findings. Returns the receipt with its hash.",
      // "irreversible": the runtime opens a confirmation dialog first.
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["regNo"],
        properties: { regNo: SiteActions.textField("Registration number of the project whose check to seal.", 20) },
      },
      execute: (args) => App.page.sealReceipt(args.regNo),
    };
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
