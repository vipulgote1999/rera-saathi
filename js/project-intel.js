// Project intelligence over the registry snapshot: builder profiles,
// per-sqft pricing from user-supplied numbers, and a determinstic
// caution sheet. Pure functions over registry records — no model, no
// invented market data. Anything not in the record stays absent.

const STATUS_KEY_BY_CODE = ["ongoing", "ongoing_extended", "completed", "lapsed", "abeyance", "deregistered"];

/**
 * Aggregate every snapshot record for one promoter (case-insensitive
 * substring match, trimmed). Status counts use the snapshot statusCode
 * when present (extended is distinguishable), else the display status.
 */
export function builderProfile(records, promoterQuery) {
  const q = String(promoterQuery ?? "").trim().toLowerCase();
  if (!q) return null;
  const mine = (records ?? []).filter((r) =>
    String(r.promoter ?? "").toLowerCase().includes(q),
  );
  if (mine.length === 0) return null;
  const byStatus = {};
  let extended = 0;
  let withUnits = 0;
  let totalUnits = 0;
  for (const r of mine) {
    const key = r.statusCode !== undefined ? STATUS_KEY_BY_CODE[r.statusCode] : (r.status ?? "unknown").toLowerCase();
    byStatus[key] = (byStatus[key] ?? 0) + 1;
    if (r.statusCode === 1) extended++;
    if (typeof r.units === "number") { withUnits++; totalUnits += r.units; }
  }
  // Canonical promoter spelling: the most frequent exact value.
  const freq = new Map();
  for (const r of mine) freq.set(r.promoter, (freq.get(r.promoter) ?? 0) + 1);
  const canonical = [...freq.entries()].sort((a, b) => b[1] - a[1])[0][0];
  return {
    promoter: canonical,
    totalProjects: mine.length,
    byStatus,
    extendedCount: extended,
    unitsKnown: withUnits,
    totalUnits: withUnits > 0 ? totalUnits : null,
    projects: mine.map((r) => ({
      regNo: r.regNo,
      name: r.name,
      locality: r.locality,
      district: r.district,
      status: r.status,
      completionRevised: r.completionRevised ?? null,
      demo: r.demo === true,
    })),
  };
}

/**
 * Price per carpet square foot from buyer-supplied numbers.
 * Returns null on invalid input (non-finite, price/carpet <= 0).
 */
export function pricePerSqft(totalPriceRupees, carpetSqft) {
  const price = Number(totalPriceRupees);
  const area = Number(carpetSqft);
  if (!Number.isFinite(price) || !Number.isFinite(area) || price <= 0 || area <= 0) return null;
  return { perSqft: Math.round(price / area), totalPriceRupees: price, carpetSqft: area };
}

/**
 * Deterministic caution sheet: watch-outs derived from the record and the
 * check findings. Deliberately NOT a score or buy/avoid verdict — each
 * line is a fact or a question to verify, with its evidence attached.
 */
export function cautionSheet(project, findings) {
  const out = [];
  const list = Array.isArray(findings) ? findings : [];
  const byCode = new Map(list.map((f) => [f.code, f]));
  if (byCode.has("completion_extended")) {
    const f = byCode.get("completion_extended");
    out.push(`Completion was extended by ${f.evidence.monthsAdded} months (${f.evidence.original} → ${f.evidence.revised}). Ask for the extension order and what your agreement says about delays.`);
  }
  if (byCode.has("possession_overdue")) {
    out.push(`The revised completion date (${byCode.get("possession_overdue").evidence.revised}) is already past. Ask for current construction status in writing.`);
  }
  if (byCode.has("possession_within_12m")) {
    out.push("Completion is shown within 12 months — verify the possession schedule and how buyers will be notified.");
  }
  if (byCode.has("penalty_on_record")) {
    out.push("A penalty payment appears on the record provided. Ask what it was for and whether it is fully paid.");
  }
  if (byCode.has("status_not_active")) {
    out.push(`Registration status is "${project.status}", not Active. Verify with MahaRERA whether this project can be marketed before you pay anything.`);
  }
  if (project.statusCode === 1 && !byCode.has("completion_extended")) {
    out.push("The register marks this project as extended. Ask for the extension reason and revised-date order.");
  }
  if (project.penaltyOnRecord === null && project.expanded) {
    out.push("Penalty history is not in this snapshot — check the full record on the official portal before booking.");
  }
  if (typeof project.units === "number") {
    out.push(`Project size on record: ${project.units} units. Sold inventory is not in this snapshot — see InspectRERA for sales data.`);
  }
  if (out.length === 0) {
    out.push("No watch-outs on the record provided. Absence of a flag is not a promise — still verify the agreement, title and approvals yourself.");
  }
  return out;
}
