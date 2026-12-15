// Public-registry snapshot for the RERA Saathi workbench.
//
// One record (KK Tathastu) is copied from the project's public MahaRERA
// registration page (facts only: registration number, status, dates, area,
// locality, promoter organisation). The remaining records are fictional
// demonstration projects in the spirit of the official repo's "Marrow Point"
// examples and are flagged demo:true so the UI can label them. Every record
// carries a source; verify anything that matters at maharera.maha.gov.in.
//
// This module is dependency-free and importable in Node (tests, CLI reuse).

export const SNAPSHOT_NOTE =
  "Snapshot of public MahaRERA registration pages. Demo rows are labelled. " +
  "Expanded snapshot (Pune, Thane, Mumbai Suburban, Raigarh, Nashik): AskRera MahaRERA registered-projects dataset (CC BY 4.0), as of 2026-12-11 — see footer credit. " +
  "Always verify on maharera.maha.gov.in before you book.";

export const PROJECTS = [
  {
    regNo: "P52100080148",
    name: "K K Tathastu",
    locality: "Borhadewadi, Moshi",
    district: "Pune",
    promoter: "Vrunda Skyscrapers",
    status: "Active",
    registeredOn: "2025-05-02",
    completionOriginal: "2035-12-31",
    completionRevised: "2036-04-30",
    landAreaSqm: 25412,
    projectType: "Others",
    penaltyOnRecord: false,
    demo: false,
    source: {
      label: "MahaRERA public project page P52100080148",
      url: "https://maharerait.maharashtra.gov.in/public/project/view/55280",
    },
  },
  {
    regNo: "P52100070001",
    name: "Green Acres Enclave (Demo)",
    locality: "Wagholi",
    district: "Pune",
    promoter: "Demo Constructions LLP",
    status: "Active",
    registeredOn: "2024-02-11",
    completionOriginal: "2027-06-30",
    completionRevised: "2028-06-30",
    landAreaSqm: 18200,
    projectType: "Residential",
    penaltyOnRecord: true,
    demo: true,
    source: { label: "Demo record — verify at MahaRERA", url: "https://maharera.maha.gov.in/" },
  },
  {
    regNo: "P51900070002",
    name: "Lakeview Heights (Demo)",
    locality: "Powai",
    district: "Mumbai",
    promoter: "Demo Homes Ltd",
    status: "Active",
    registeredOn: "2023-09-19",
    completionOriginal: "2026-11-30",
    completionRevised: "2026-11-30",
    landAreaSqm: 9400,
    projectType: "Residential",
    penaltyOnRecord: false,
    demo: true,
    source: { label: "Demo record — verify at MahaRERA", url: "https://maharera.maha.gov.in/" },
  },
  {
    regNo: "P52100070003",
    name: "Old Mill Residency (Demo)",
    locality: "Kothrud",
    district: "Pune",
    promoter: "Demo Builders",
    status: "Expired",
    registeredOn: "2019-04-02",
    completionOriginal: "2023-12-31",
    completionRevised: "2024-12-31",
    landAreaSqm: 6100,
    projectType: "Residential",
    penaltyOnRecord: null,
    demo: true,
    source: { label: "Demo record — verify at MahaRERA", url: "https://maharera.maha.gov.in/" },
  },
  {
    regNo: "P52100070004",
    name: "Station Road Plaza (Demo)",
    locality: "Chinchwad",
    district: "Pune",
    promoter: "Demo Developers LLP",
    status: "Active",
    registeredOn: "2025-01-27",
    completionOriginal: null,
    completionRevised: null,
    landAreaSqm: 7300,
    projectType: "Commercial",
    penaltyOnRecord: null,
    demo: true,
    source: { label: "Demo record — verify at MahaRERA", url: "https://maharera.maha.gov.in/" },
  },
];

/**
 * Escape a registry string for safe interpolation into innerHTML / attributes.
 * Registry names and promoter strings come from public filings and pasted text,
 * so they are treated as untrusted at every render seam.
 * @param {unknown} value
 * @returns {string}
 */
export function escHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Find a project by registration number (case/space-insensitive) or name fragment.
 * @param {Array} list projects to search
 * @param {string} query regNo or partial name
 * @returns {object|null}
 */
export function findIn(list, query) {
  if (!query) return null;
  const q = String(query).trim().toUpperCase().replace(/\s+/g, "");
  const byReg = list.find((p) => p.regNo.toUpperCase() === q);
  if (byReg) return byReg;
  const frag = String(query).trim().toLowerCase();
  return list.find((p) => p.name.toLowerCase().includes(frag)) ?? null;
}

/** Find a project in the built-in snapshot. */
export function findProject(query) {
  return findIn(PROJECTS, query);
}

// --- Expanded district snapshot (lazy-loaded chunk) ---
// Tuple layout is owned by tools/build-snapshot.mjs; status codes there:
// 0 ongoing, 1 ongoing_extended, 2 completed, 3 lapsed, 4 abeyance, 5 deregistered.
export const STATUS_LABELS = ["Active", "Active", "Completed", "Lapsed", "Abeyance", "Deregistered"];

/** Decode one snapshot tuple into a registry record. */
export function decodeSnapshotRow(tuple, sourceLabel) {
  const [regNo, name, promoter, statusCode, district, taluka, registeredOn, orig, prop, projectType, units, pincode] = tuple;
  return {
    regNo,
    name,
    locality: taluka,
    taluka: taluka ?? null,
    pincode: pincode ?? null,
    district,
    promoter: promoter || null,
    status: STATUS_LABELS[statusCode] ?? "Unknown",
    statusCode: typeof statusCode === "number" ? statusCode : null,
    units: typeof units === "number" ? units : null,
    registeredOn: registeredOn ?? null,
    completionOriginal: orig ?? null,
    completionRevised: prop ?? null,
    landAreaSqm: null,
    projectType: projectType ?? null,
    penaltyOnRecord: null,
    demo: false,
    source: { label: sourceLabel, url: "https://askrera.com/data/maharera-registered-projects/" },
    expanded: true,
  };
}

let snapshotPromise = null;
let snapshotRecords = [];
let snapshotMeta = null;

/** Lazy-load the generated snapshot chunk exactly once. Returns records. */
export function loadSnapshot() {
  if (!snapshotPromise) {
    snapshotPromise = import("./snapshot-data.js")
      .then((mod) => {
        snapshotMeta = mod.SNAPSHOT_META ?? null;
        const label = `AskRera MahaRERA dataset (CC BY 4.0) as of ${snapshotMeta?.asOf ?? "?"}`;
        snapshotRecords = (mod.SNAPSHOT_ROWS ?? []).map((t) => decodeSnapshotRow(t, label));
        return snapshotRecords;
      })
      .catch(() => {
        snapshotRecords = [];
        return snapshotRecords;
      });
  }
  return snapshotPromise;
}

export function snapshotLoaded() {
  return snapshotMeta !== null;
}

export function getSnapshotMeta() {
  return snapshotMeta;
}

/** Built-in records plus expanded snapshot (built-ins win regNo collisions). */
export function mergedProjects(extra = []) {
  const byReg = new Map();
  for (const p of [...PROJECTS, ...snapshotRecords, ...extra]) {
    if (!byReg.has(p.regNo)) byReg.set(p.regNo, p);
  }
  return [...byReg.values()];
}

/**
 * Scenario presets for the one-click example chips, resolved from the given
 * project list (never hard-coded regNos except the KK example). A preset
 * whose predicate matches nothing is omitted — chips are never fabricated.
 * Presets may share a regNo (one project can show two finding kinds).
 */
export function findExampleProjects(list, today) {
  const records = Array.isArray(list) ? list : [];
  const presets = [];
  const kk = records.find((p) => p.regNo === "P52100080148");
  if (kk) presets.push({ id: "kk", regNo: kk.regNo });
  const extended = records.find(
    (p) =>
      p.completionOriginal &&
      p.completionRevised &&
      Date.parse(p.completionRevised) - Date.parse(p.completionOriginal) >= 365 * 86400000,
  );
  if (extended) presets.push({ id: "extended", regNo: extended.regNo });
  const overdue = records.find((p) => p.completionRevised && p.completionRevised < today);
  if (overdue) presets.push({ id: "overdue", regNo: overdue.regNo });
  const penalty = records.find((p) => p.penaltyOnRecord === true);
  if (penalty) presets.push({ id: "penalty", regNo: penalty.regNo });
  return presets;
}

/** Search the snapshot by free text (name, locality, district, regNo). */
export function searchSnapshot(list, text) {
  const q = String(text ?? "").trim().toLowerCase();
  if (!q) return list.slice();
  return list.filter((p) =>
    [p.regNo, p.name, p.locality, p.district, p.promoter]
      .join(" ")
      .toLowerCase()
      .includes(q),
  );
}
