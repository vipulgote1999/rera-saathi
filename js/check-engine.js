// Deterministic RERA checks. Code computes; models only explain.
// Dependency-free and importable in Node so any site/tool can reuse it.
//
// A finding is an evidence row, never a verdict:
// { code, severity: "info"|"note", title, evidence: {...}, source }
// Checks whose inputs are unknown (null) are skipped, never guessed.

function parseISO(iso) {
  if (!iso || typeof iso !== "string") return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  return { y: +m[1], mo: +m[2], d: +m[3] };
}

/** Whole calendar months from a to b (month-end aware). Negative if b<a. */
export function monthsBetween(a, b) {
  const pa = parseISO(a);
  const pb = parseISO(b);
  if (!pa || !pb) return null;
  let months = (pb.y - pa.y) * 12 + (pb.mo - pa.mo);
  if (pb.d < pa.d) {
    // Short target month (e.g. Jan31 -> Feb28) still counts as reaching it.
    const lastDay = new Date(Date.UTC(pb.y, pb.mo, 0)).getUTCDate();
    if (!(pb.d === lastDay && pa.d > lastDay)) months -= 1;
  }
  return months;
}

/** True when b is at most the same calendar date 12 months after a. */
function isWithin12Months(a, b) {
  const pa = parseISO(a);
  const pb = parseISO(b);
  if (!pa || !pb) return false;
  const cy = pa.y + 1;
  const lastDay = new Date(Date.UTC(cy, pa.mo, 0)).getUTCDate();
  const cutoff = { y: cy, mo: pa.mo, d: Math.min(pa.d, lastDay) };
  const ord = (p) => p.y * 10000 + p.mo * 100 + p.d;
  return ord(pb) <= ord(cutoff);
}

function daysBetween(a, b) {
  const pa = parseISO(a);
  const pb = parseISO(b);
  if (!pa || !pb) return null;
  const da = Date.UTC(pa.y, pa.mo - 1, pa.d);
  const db = Date.UTC(pb.y, pb.mo - 1, pb.d);
  return Math.round((db - da) / 86400000);
}

/**
 * Run all deterministic checks for one project.
 * @param {object} project registry record (see registry-data.js)
 * @param {string} todayISO YYYY-MM-DD
 * @returns {Array<object>} findings (may be empty)
 */
export function runChecks(project, todayISO) {
  const findings = [];
  if (!project) return findings;
  const source = project.source?.label ?? "Project record";

  const orig = project.completionOriginal;
  const rev = project.completionRevised;
  if (orig && rev) {
    const added = monthsBetween(orig, rev);
    if (added !== null && added > 0) {
      findings.push({
        code: "completion_extended",
        severity: "note",
        title: "Proposed completion date was extended",
        evidence: { original: orig, revised: rev, monthsAdded: added },
        source,
      });
    }
  }
  if (rev) {
    const delta = daysBetween(todayISO, rev);
    if (delta !== null && delta < 0) {
      findings.push({
        code: "possession_overdue",
        severity: "note",
        title: "Revised completion date is already past",
        evidence: { revised: rev, daysOverdue: -delta },
        source,
      });
    } else if (delta !== null && delta >= 0 && isWithin12Months(todayISO, rev)) {
      findings.push({
        code: "possession_within_12m",
        severity: "info",
        title: "Revised completion is within 12 months",
        evidence: { revised: rev, daysFromToday: delta },
        source,
      });
    }
  }
  if (project.registeredOn) {
    const ageMonths = monthsBetween(project.registeredOn, todayISO);
    if (ageMonths !== null && ageMonths >= 36) {
      findings.push({
        code: "registration_older_than_3y",
        severity: "info",
        title: "Registration is more than 3 years old",
        evidence: { registeredOn: project.registeredOn, ageMonths },
        source,
      });
    }
  }
  if (project.penaltyOnRecord === true) {
    findings.push({
      code: "penalty_on_record",
      severity: "note",
      title: "A penalty payment is shown on the record you provided",
      evidence: { penaltyOnRecord: true },
      source,
    });
  }
  if (project.status && project.status !== "Active") {
    findings.push({
      code: "status_not_active",
      severity: "note",
      title: `Registration status is "${project.status}", not Active`,
      evidence: { status: project.status },
      source,
    });
  }
  return findings;
}

const COMPARE_FIELDS = [
  ["name", "Project name"],
  ["locality", "Locality"],
  ["district", "District"],
  ["promoter", "Promoter"],
  ["status", "Status"],
  ["registeredOn", "Registration date"],
  ["completionOriginal", "Completion (original)"],
  ["completionRevised", "Completion (revised)"],
  ["landAreaSqm", "Land area (sq m)"],
  ["penaltyOnRecord", "Penalty on record"],
  ["regNo", "Registration number"],
];

/** Align two projects field-by-field for a comparison table. */
export function compareProjects(a, b) {
  return COMPARE_FIELDS.map(([field, label]) => ({
    field,
    label,
    a: a?.[field] ?? null,
    b: b?.[field] ?? null,
    differs: (a?.[field] ?? null) !== (b?.[field] ?? null),
  }));
}

const QUESTION_TEMPLATES = {
  completion_extended:
    (p, f) =>
      `For ${p.name} (${p.regNo}), the proposed completion moved from ${f.evidence.original} to ${f.evidence.revised}. What is the reason recorded for this extension, and does my agreement's possession clause change with it?`,
  possession_overdue:
    (p, f) =>
      `For ${p.name} (${p.regNo}), the revised completion date ${f.evidence.revised} has passed. What is the current construction status, and what remedy/interest applies under my agreement?`,
  possession_within_12m:
    (p, f) =>
      `For ${p.name} (${p.regNo}), completion is shown as ${f.evidence.revised}, within 12 months. What milestones remain, and how will buyers be notified of the possession schedule?`,
  penalty_on_record:
    (p) =>
      `For ${p.name} (${p.regNo}), a penalty payment appears on the record provided. What was it for, and is it fully paid?`,
  status_not_active:
    (p, f) =>
      `For ${p.name} (${p.regNo}), the registration status shown is "${f.evidence.status}". Can this project legally be marketed/booked in this status, and what should I verify with MahaRERA directly?`,
  registration_older_than_3y:
    (p, f) =>
      `For ${p.name} (${p.regNo}), registration dates to ${f.evidence.registeredOn}. Please share the latest quarterly progress reports filed with MahaRERA.`,
};

/** Turn findings into promoter/RTI-ready questions (deterministic templates). */
export function buildQuestions(findings, project) {
  if (!project) return [];
  const out = [];
  for (const f of findings ?? []) {
    const tpl = QUESTION_TEMPLATES[f.code];
    if (tpl) out.push({ code: f.code, text: tpl(project, f) });
  }
  out.push({
    code: "documents_request",
    text: `For ${project.name} (${project.regNo}), will you share the Commencement Certificate, approved plan number, and the latest quarterly update filed on the MahaRERA portal?`,
  });
  return out;
}

/**
 * Timeline model for the completion dates (pure; rendering is the page's job).
 * state: "unknown" (a date is missing) | "overdue" | "within-12m" | "extended" | "on-track"
 */
export function completionTimeline(project, todayISO) {
  const original = project?.completionOriginal ?? null;
  const revised = project?.completionRevised ?? null;
  const monthsAdded = original && revised ? monthsBetween(original, revised) : null;
  const daysToRevised = revised ? daysBetween(todayISO, revised) : null;
  let state = "unknown";
  if (revised && daysToRevised !== null) {
    if (daysToRevised < 0) state = "overdue";
    else if (isWithin12Months(todayISO, revised)) state = "within-12m";
    else if (monthsAdded !== null && monthsAdded > 0) state = "extended";
    else state = "on-track";
  }
  return { original, revised, today: todayISO, monthsAdded, daysToRevised, state };
}

function fmtDMY(iso) {
  if (!iso) return "not on the record provided";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

/** Plain-text summary for copying into a message (family/WhatsApp sharing). */
export function summaryText(project, findings, todayISO) {
  const lines = [
    `${project.name} (${project.regNo}) — MahaRERA check on ${todayISO}`,
    `Locality: ${project.locality}, ${project.district} | Status: ${project.status ?? "unknown"}`,
    `Completion: ${fmtDMY(project.completionOriginal)} (original) -> ${fmtDMY(project.completionRevised)} (revised)`,
  ];
  if (!findings || findings.length === 0) {
    lines.push("Findings: none on the record provided (this is not a promise about the project).");
  } else {
    lines.push("Findings:");
    for (const f of findings) {
      const ev = Object.entries(f.evidence ?? {})
        .map(([k, v]) => `${k}=${v}`)
        .join(", ");
      lines.push(`- ${f.title}${ev ? ` (${ev})` : ""}`);
    }
  }
  lines.push("Evidence rows, no score or verdict. Verify at maharera.maha.gov.in (RERA Saathi).");
  return lines.join("\n");
}

const REGNO_RE = /^P5\d{10}$/;

/** Parse shareable deep-link params: ?project=<regNo>&compare=<regNoA>,<regNoB>. */
export function regNoFromSearch(search) {
  const out = { project: null, compare: null };
  if (!search || typeof search !== "string") return out;
  let params;
  try {
    params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  } catch {
    return out;
  }
  const clean = (v) => {
    const u = String(v ?? "").trim().toUpperCase();
    return REGNO_RE.test(u) ? u : null;
  };
  out.project = clean(params.get("project"));
  const cmp = params.get("compare");
  if (cmp) {
    const parts = cmp.split(",").map(clean);
    if (parts.length === 2 && parts.every(Boolean)) out.compare = parts;
  }
  return out;
}

const MONTHS = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};
// DD/MM/YYYY, DD-MM-YYYY or DD Mon YYYY (e.g. 30 Jun 2029, 02-May-2025).
const DATE_TOKEN = String.raw`(\d{2}[/-]\d{2}[/-]\d{4}|\d{1,2}[- ][A-Za-z]{3,9}[- ]\d{4})`;

function isoFromDMY(s) {
  const str = String(s ?? "").trim();
  const numeric = /^(\d{2})[/-](\d{2})[/-](\d{4})$/.exec(str);
  if (numeric) return `${numeric[3]}-${numeric[2]}-${numeric[1]}`;
  const named = /^(\d{1,2})[- ]([A-Za-z]{3,9})[- ](\d{4})$/.exec(str);
  if (named) {
    const mo = MONTHS[named[2].slice(0, 3).toLowerCase()];
    if (mo) return `${named[3]}-${String(mo).padStart(2, "0")}-${named[1].padStart(2, "0")}`;
  }
  return null;
}

/**
 * Parse text copied from a public MahaRERA project page into a record.
 * Returns null when no registration number is recognisable. Unknown fields
 * stay null — this parser never invents a date, status, or area.
 */
export function parseRegistryText(text) {
  const t = String(text ?? "");
  const reg = /Registration Number\s*:\s*(P5\d{10})/i.exec(t);
  if (!reg) return null;
  const grab = (re) => {
    const m = re.exec(t);
    return m ? m[1].trim() : null;
  };
  const areaMatch = /Total Land Area[^0-9]*([0-9][0-9,]*)/i.exec(t);
  const origMatch =
    new RegExp(`Proposed Completion Date \\(Original\\)\\s*${DATE_TOKEN}`, "i").exec(t) ??
    new RegExp(`Completion Date \\(Original\\)\\s*${DATE_TOKEN}`, "i").exec(t);
  const revMatch =
    new RegExp(`Proposed Completion Date \\(Revised\\)\\s*${DATE_TOKEN}`, "i").exec(t) ??
    new RegExp(`Completion Date \\(Revised\\)\\s*${DATE_TOKEN}`, "i").exec(t);
  const name =
    grab(/Project Name\s+([A-Za-z0-9 .&'-]{3,80})/i) ??
    grab(/Project Name\s*:\s*([A-Za-z0-9 .&'-]{3,80})/i) ??
    "Pasted project";
  return {
    regNo: reg[1].toUpperCase(),
    name: name.replace(/\s+/g, " ").trim(),
    locality: grab(/Village\s+([A-Za-z ]{2,40})/i) ?? "Unknown locality",
    district: grab(/District\s+([A-Za-z ]{2,40})/i) ?? "Unknown district",
    planningAuthority:
      grab(/Planning Authority\s+([A-Za-z][A-Za-z .&-]{1,60}?)(?=\s+(?:Final Plot|Total Land|Land Area|Full Name)\b|\n\s*\n|$)/i) ??
      grab(/Planning Authority\s*:\s*([A-Za-z][A-Za-z .&-]{1,60})/i) ??
      null,
    promoter: (() => {
      const org =
        grab(/Organization Name\s+([A-Za-z0-9 .&'-]{3,80}?)(?=\s+(?:PAN|Address|Organization Type)\b)/i) ??
        grab(/Promoter(?: Name)?\s*:?\s+([A-Za-z0-9 .&'-]{3,80})/i);
      return org ? org.replace(/\s+/g, " ").trim() : null;
    })(),
    status: grab(/Project Status\s+([A-Za-z]+)/i) ?? null,
    registeredOn: (() => {
      const m = new RegExp(`Date of Registration\\s*:\\s*${DATE_TOKEN}`, "i").exec(t);
      return m ? isoFromDMY(m[1]) : null;
    })(),
    completionOriginal: origMatch ? isoFromDMY(origMatch[1]) : null,
    completionRevised: revMatch ? isoFromDMY(revMatch[1]) : null,
    landAreaSqm: areaMatch ? Number(areaMatch[1].replace(/,/g, "")) : null,
    projectType: null,
    penaltyOnRecord: null,
    demo: false,
    source: { label: "Text pasted by you from MahaRERA", url: "https://maharera.maha.gov.in/" },
  };
}

/**
 * Draft a MahaRERA complaint outline from deterministic findings.
 * Facts only (from the record provided), with [bracketed] buyer placeholders.
 * General information — not legal advice, and no allegations beyond the
 * register facts.
 */
export function buildComplaintDraft(project, findings, todayISO) {
  const list = Array.isArray(findings) ? findings : [];
  const ext = list.find((f) => f.code === "completion_extended");
  const lines = [
    "To,",
    "The Maharashtra Real Estate Regulatory Authority (MahaRERA)",
    "",
    `Subject: Complaint regarding project ${project.name} (${project.regNo})` +
      (ext ? " — completion date extension on the public register" : ""),
    "",
    "Respected Sir/Madam,",
    "",
    "I, [Your full name], [residing at ...], [allottee / prospective allottee of Unit No. ...], submit this complaint and request that the Authority take it on record and direct the promoter to clarify the following facts from the public register:",
    "",
    "Facts from the public register:",
    `- Project: ${project.name} (${project.regNo}), ${project.locality}, ${project.district}`,
    `- Promoter: ${project.promoter ?? "[as per MahaRERA registration]"}`,
    `- Registration date: ${fmtDMY(project.registeredOn)}; status shown: ${project.status ?? "unknown"}`,
    `- Proposed completion: ${fmtDMY(project.completionOriginal)} (original) -> ${fmtDMY(project.completionRevised)} (revised)`,
  ];
  if (ext) {
    lines.push(
      `- The proposed completion date was extended by ${ext.evidence.monthsAdded} months (from ${ext.evidence.original} to ${ext.evidence.revised}).`,
    );
  }
  if (list.length === 0) {
    lines.push("- No findings: on the record provided, no extension, overdue date, penalty or status note applies. [If your grievance is different, state it here.]");
  } else {
    for (const f of list) {
      if (f.code === "completion_extended") continue;
      const ev = Object.entries(f.evidence ?? {}).map(([k, v]) => `${k}=${v}`).join(", ");
      lines.push(`- ${f.title}${ev ? ` (${ev})` : ""} — source: ${f.source ?? "project record"}`);
    }
  }
  lines.push(
    "",
    "Prayer / clarifications sought:",
    "1. Direct the promoter to state the reason recorded for the above and the current construction status.",
    "2. Confirm the possession date and the interest/compensation applicable if that date is missed, as per my agreement and the Act.",
    "3. Pass such other orders as deemed fit.",
    "",
    "Documents I will attach: [agreement for sale / booking form], [payment receipts], [correspondence with the promoter], [copy of the MahaRERA registration page relied on].",
    "",
    `[Signature]  [Your full name]  [Phone]  [Email]  Date: ${todayISO}`,
    "",
    "— Draft prepared with RERA Saathi from public registry facts on " +
      `${todayISO}. General information, not legal advice. Verify and file online at maharera.maha.gov.in (Complaint Filing under Registered Project).`,
  );
  return lines.join("\n");
}

/**
 * Diff two check snapshots for the same project (watchlist "what changed").
 * Returns null when there is no usable previous snapshot for this project.
 */
export function diffCheckSnapshots(prev, curr) {
  if (!prev || !curr || prev.regNo !== curr.regNo) return null;
  const byCode = (snap) => new Map((snap.findings ?? []).map((f) => [f.code, f.evidence ?? {}]));
  const a = byCode(prev);
  const b = byCode(curr);
  const added = [...b.keys()].filter((c) => !a.has(c));
  const removed = [...a.keys()].filter((c) => !b.has(c));
  const changed = [];
  let unchanged = 0;
  for (const [code, ev] of b) {
    if (!a.has(code)) continue;
    if (JSON.stringify(ev) === JSON.stringify(a.get(code))) unchanged += 1;
    else changed.push({ code, from: a.get(code), to: ev });
  }
  return { added, removed, changed, unchanged, previousCheckedOn: prev.checkedOn ?? null };
}
