// Area-wise official guidance values (Maharashtra ASR / Ready Reckoner).
// Data lives in the generated js/asr-data.js (tools/extract-asr.py, from
// the official eASR portal). These are GOVERNMENT GUIDANCE values for
// stamp duty per zone — not market prices, and labelled as such in UI.
import { ASR_AREAS, ASR_META } from "./asr-data.js";

const SQM_PER_SQFT = 10.7639;

// Real zone guidance runs in the tens of thousands of Rs/sq m. The eASR grid
// also ships a demo row (open land 3, flats 4, shops 6); anything under this
// floor is the portal sample row or an unparsed cell, never guidance.
const MIN_PLAUSIBLE_FLATS_PER_SQM = 1000;

/** Convert a Rs-per-sq-metre guidance rate to Rs per sq ft (rounded). */
export function perSqmToPerSqft(perSqm) {
  if (typeof perSqm !== "number" || !Number.isFinite(perSqm)) return null;
  return Math.round(perSqm / SQM_PER_SQFT);
}

/**
 * Find ASR areas matching a free-text place (area name or taluka substring,
 * case-insensitive). Returns [] when nothing matches.
 */
export function findAreas(query) {
  const q = String(query ?? "").trim().toLowerCase();
  if (!q) return [];
  return ASR_AREAS.filter(
    (a) =>
      a.area.toLowerCase().includes(q) ||
      String(a.taluka ?? "").toLowerCase().includes(q),
  );
}

/**
 * Guidance summary for one area: per-sqft residential/flats range across
 * its published sub-zones, plus the raw per-sqm rows.
 */
export function guidanceForArea(query) {
  const matches = findAreas(query);
  if (matches.length === 0) return null;
  // Prefer an exact area-name match when several areas match a taluka query.
  const exact = matches.find((a) => a.area.toLowerCase() === String(query).trim().toLowerCase());
  const area = exact ?? matches[0];
  const rows = area.rows.filter(
    (r) =>
      typeof r.residentialFlatsPerSqm === "number" &&
      Number.isFinite(r.residentialFlatsPerSqm) &&
      r.residentialFlatsPerSqm >= MIN_PLAUSIBLE_FLATS_PER_SQM,
  );
  if (rows.length === 0) return null;
  const flatRates = rows.map((r) => r.residentialFlatsPerSqm);
  const minSqm = Math.min(...flatRates);
  const maxSqm = Math.max(...flatRates);
  return {
    area: area.area,
    taluka: area.taluka,
    subZones: rows.length,
    residentialFlatsPerSqm: { min: minSqm, max: maxSqm },
    residentialFlatsPerSqft: { min: perSqmToPerSqft(minSqm), max: perSqmToPerSqft(maxSqm) },
    rows,
    meta: ASR_META,
    disclaimer:
      "Official ASR guidance value (Ready Reckoner) for stamp duty — not a market price. Verify on the eASR portal before relying on it.",
  };
}

/**
 * Best guidance match for a registry record: its locality/name tokens
 * against known ASR areas. Returns guidanceForArea result or null.
 */
export function guidanceForProject(project) {
  if (!project) return null;
  const haystacks = [project.locality, project.name, project.taluka]
    .filter(Boolean)
    .map((s) => String(s).toLowerCase());
  for (const area of ASR_AREAS) {
    const needle = area.area.toLowerCase();
    if (haystacks.some((h) => h.includes(needle))) return guidanceForArea(area.area);
  }
  return null;
}

export { ASR_META };
