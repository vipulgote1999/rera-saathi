// Clause Desk library: plain-word explainers for clauses commonly found in
// Maharashtra flat agreements. General information only — each entry says
// what such a clause usually means and what to ask, never what a specific
// reader's agreement legally does. Dependency-free; importable in Node.
export const CLAUSES = [
  {
    id: "possession_date",
    title: "Possession date",
    keywords: ["possession", "handover", "delivery date", "24 months"],
    plainWords:
      "This clause promises when the builder will hand over your flat. It usually counts months from a trigger event (such as execution of the agreement or a commencement certificate), not from the day you sign by default — find the trigger words.",
    watchFor:
      "A long grace period after the promised date, vague 'endeavour' language, or a possession month that disagrees with the RERA completion date for the project.",
    sourceNote: "General explainer. Compare with the project's MahaRERA completion dates.",
  },
  {
    id: "extension_clause",
    title: "Extension for delays beyond the builder's control",
    keywords: ["extension", "force majeure", "delay", "rere completion", "rera extension"],
    plainWords:
      "Many agreements let the builder extend the possession date for events called force majeure (for example approval delays or rains). Well-drafted clauses say the builder must inform buyers and cannot extend indefinitely.",
    watchFor:
      "An open-ended extension right, or extension wording that would also excuse ordinary construction slowness. Ask how many extensions have already been used on this project.",
    sourceNote: "General explainer. Extensions on the public record are visible via MahaRERA.",
  },
  {
    id: "carpet_area",
    title: "Carpet area",
    keywords: ["carpet", "area", "sq ft", "square feet", "built up"],
    plainWords:
      "Carpet area is the net usable floor area inside your own flat's walls, excluding external walls, terrace and ducts. Under RERA, marketing should use carpet area consistently so buyers can compare prices per sq ft fairly.",
    watchFor:
      "Prices quoted on 'super built-up' or 'saleable' area without the carpet area stated — always ask for carpet area and the price per carpet sq ft in writing.",
    sourceNote: "General explainer.",
  },
  {
    id: "payment_schedule",
    title: "Payment schedule (construction-linked plans)",
    keywords: ["payment", "schedule", "installment", "instalment", "demand", "ppc"],
    plainWords:
      "A construction-linked plan asks for money only as stages complete (plinth, slabs, brickwork). The safer pattern is money following certified progress, not calendar dates.",
    watchFor:
      "Large amounts due before the commencement certificate, or a down-payment plan with steep discounts instead of linking payments to construction stages.",
    sourceNote: "General explainer.",
  },
  {
    id: "cancellation_refund",
    title: "Cancellation and refund",
    keywords: ["cancel", "cancellation", "refund", "exit", "withdraw"],
    plainWords:
      "This clause says what happens if you cancel, or if the builder cancels. Read who gets what back, what deductions apply, and within how many days money must return — and whether interest is promised on refunds.",
    watchFor:
      "Forfeiture of large sums, refund timelines measured in many months, or asymmetric terms where the builder's delay has no stated consequence for the builder.",
    sourceNote: "General explainer, not legal advice.",
  },
  {
    id: "delay_interest",
    title: "Delay interest and compensation",
    keywords: ["interest", "delay compensation", "penalty", "compensation"],
    plainWords:
      "RERA aligns penalties: if possession is delayed, the builder owes interest to buyers; if a buyer pays late, the buyer owes interest to the builder — typically at the same benchmark-based rate. Your agreement should state the rate plainly.",
    watchFor:
      "Long 'grace' periods before interest starts, or a possession-date extension clause that quietly cancels the interest you would otherwise expect.",
    sourceNote: "General explainer. Rates are notified by the regulator from time to time.",
  },
  {
    id: "maintenance_charges",
    title: "Maintenance charges and society formation",
    keywords: ["maintenance", "society", "corpus", "charges"],
    plainWords:
      "Until the housing society is formed and conveyed, the builder usually maintains the project and charges buyers. The agreement should say the rate, what it covers, and when the society takes over.",
    watchFor:
      "Undated maintenance charges continuing long after possession, or no mention of forming the society and transferring common areas.",
    sourceNote: "General explainer.",
  },
  {
    id: "parking",
    title: "Car parking",
    keywords: ["parking", "car park", "garage"],
    plainWords:
      "Parking is sold separately from the flat in many projects. The clause should identify the exact parking space (number/level), its price, and whether it is open, covered, or tandem.",
    watchFor:
      "A price for 'parking' without an identified space, or including parking area in carpet-area calculations.",
    sourceNote: "General explainer.",
  },
  {
    id: "common_areas",
    title: "Common areas and amenities",
    keywords: ["common", "amenities", "amenity", "clubhouse", "title"],
    plainWords:
      "Common areas (lifts, lobby, clubhouse, gardens) belong proportionately to all flat owners once conveyed. The brochure's amenity list and the agreement's common-area schedule should match.",
    watchFor:
      "Fewer amenities in the agreement than in marketing material, or a right to sell/transfer common areas retained by the builder.",
    sourceNote: "General explainer.",
  },
  {
    id: "default_clause",
    title: "Default by the buyer",
    keywords: ["default", "non payment", "termination by builder", "forfeit"],
    plainWords:
      "The default clause lists what the builder may do if instalments are missed: interest, notices, and in serious cases termination and forfeiture subject to notice. RERA and case law limit forfeiture; the clause should still be read closely.",
    watchFor:
      "Termination without written notice and cure period, or forfeiture percentages that look far beyond booking amounts.",
    sourceNote: "General explainer, not legal advice.",
  },
];

/**
 * Parse a shareable deep link: ?clause=<id> -> clause id or null.
 * Unknown ids return null (never a guessed clause).
 */
export function clauseIdFromSearch(search) {
  if (!search || typeof search !== "string") return null;
  let params;
  try {
    params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  } catch {
    return null;
  }
  const id = params.get("clause");
  if (!id) return null;
  return CLAUSES.some((c) => c.id === id) ? id : null;
}

/** List the library (titles + ids), optionally filtered by text. */
export function listClauses() {
  return CLAUSES.map(({ id, title, keywords }) => ({ id, title, keywords }));
}

/**
 * Find clauses matching a free-text topic.
 * @returns {{ok:boolean, matched:Array, topic:string, note:string}}
 */
export function explainClause(topic) {
  const q = String(topic ?? "").toLowerCase().trim();
  if (!q) {
    return { ok: false, matched: [], topic: q, note: "Give a clause topic such as possession date, carpet area, cancellation, or parking." };
  }
  const scored = CLAUSES.map((c) => {
    let score = 0;
    if (c.title.toLowerCase().includes(q) || q.includes(c.id.replace(/_/g, " "))) score += 3;
    for (const k of c.keywords) {
      if (q.includes(k) || k.includes(q)) score += 2;
    }
    if (score === 0 && q.split(/\W+/).some((w) => w.length > 3 && c.title.toLowerCase().includes(w))) score += 1;
    return { c, score };
  }).filter((s) => s.score > 0).sort((x, y) => y.score - x.score);
  if (scored.length === 0) {
    return {
      ok: false,
      matched: [],
      topic: q,
      note: `No library clause matches "${topic}". Available topics: ${CLAUSES.map((c) => c.title).join(", ")}.`,
    };
  }
  return {
    ok: true,
    matched: scored.slice(0, 3).map((s) => s.c),
    topic: q,
    note: "General information about what such clauses usually mean — not legal advice about any specific agreement.",
  };
}
