// Project intelligence over the registry snapshot: builder profiles,
// delay analytics, locality aggregates, similar projects, per-sqft
// pricing from user-supplied numbers, and a determinstic caution sheet.
// Pure functions over registry records — no model, no invented market
// data. Anything not in the record stays absent.
import { monthsBetween } from "./check-engine.js";

/**
 * Delay statistics over a record set (definitions printed in UI):
 * - dated: records with both completion dates
 * - extended: revised completion after original (monthsAdded > 0)
 * - overdue: revised completion already past today, excluding completed/
 *   deregistered records (finished projects can't be "overdue" however
 *   late they were — their delay shows in extended instead)
 */
export function delayStats(records, todayISO) {
  let dated = 0;
  let extended = 0;
  let overdue = 0;
  let monthsSum = 0;
  let monthsMax = 0;
  for (const r of records ?? []) {
    const orig = r.completionOriginal;
    const rev = r.completionRevised;
    if (orig && rev) {
      dated++;
      const added = monthsBetween(orig, rev);
      if (added !== null && added > 0) {
        extended++;
        monthsSum += added;
        if (added > monthsMax) monthsMax = added;
      }
    }
    const finished = r.statusCode === 2 || r.statusCode === 5 || /completed|deregistered/i.test(r.status ?? "");
    if (rev && todayISO && rev < todayISO && !finished) overdue++;
  }
  const pct = (n, d) => (d > 0 ? Math.round((n / d) * 1000) / 10 : null);
  return {
    dated,
    extended,
    extendedSharePct: pct(extended, dated),
    avgMonthsAdded: extended > 0 ? Math.round((monthsSum / extended) * 10) / 10 : null,
    maxMonthsAdded: extended > 0 ? monthsMax : null,
    overdue,
    overdueSharePct: pct(overdue, records?.length ?? 0),
    definitions:
      "extended = revised completion after original (among dated records); overdue = revised date already past among records not marked completed/deregistered.",
  };
}

/**
 * Aggregate a place (district, taluka or pincode substring) over records.
 * Returns null when nothing matches.
 */
export function localityPulse(records, placeQuery, todayISO) {
  const q = String(placeQuery ?? "").trim().toLowerCase();
  if (!q) return null;
  const mine = (records ?? []).filter((r) =>
    [r.district, r.locality, r.taluka, r.pincode].some((v) => String(v ?? "").toLowerCase().includes(q)),
  );
  if (mine.length === 0) return null;
  const byStatus = {};
  for (const r of mine) {
    const key = r.statusCode !== undefined && r.statusCode !== null ? STATUS_KEY_BY_CODE[r.statusCode] : (r.status ?? "unknown").toLowerCase();
    byStatus[key] = (byStatus[key] ?? 0) + 1;
  }
  return {
    query: placeQuery,
    totalProjects: mine.length,
    byStatus,
    delay: delayStats(mine, todayISO),
    coverageNote: "Counts over this snapshot's records only (Pune district expanded snapshot + built-ins + your pasted records).",
  };
}

/**
 * Projects similar to a target: same district, revised completion within
 * ±18 months of the target's. Sorted by closest completion, then name.
 */
export function similarProjects(records, regNo, limit = 5) {
  const list = records ?? [];
  const target = list.find((r) => r.regNo === regNo);
  if (!target || !target.completionRevised) return [];
  const scored = [];
  for (const r of list) {
    if (r.regNo === target.regNo) continue;
    if ((r.district ?? "").toLowerCase() !== (target.district ?? "").toLowerCase()) continue;
    if (!r.completionRevised) continue;
    const diff = monthsBetween(target.completionRevised, r.completionRevised);
    if (diff === null || Math.abs(diff) > 18) continue;
    scored.push({ r, diff });
  }
  scored.sort((a, b) => Math.abs(a.diff) - Math.abs(b.diff) || a.r.name.localeCompare(b.r.name));
  return scored.slice(0, limit).map(({ r, diff }) => ({
    regNo: r.regNo,
    name: r.name,
    locality: r.locality,
    district: r.district,
    status: r.status,
    completionRevised: r.completionRevised,
    monthsFromTarget: diff,
    units: typeof r.units === "number" ? r.units : null,
  }));
}

const STATUS_KEY_BY_CODE = ["ongoing", "ongoing_extended", "completed", "lapsed", "abeyance", "deregistered"];

/**
 * Aggregate every snapshot record for one promoter (case-insensitive
 * substring match, trimmed). Status counts use the snapshot statusCode
 * when present (extended is distinguishable), else the display status.
 */
export function builderProfile(records, promoterQuery, todayISO = new Date().toISOString().slice(0, 10)) {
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
    delay: delayStats(mine, todayISO),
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
