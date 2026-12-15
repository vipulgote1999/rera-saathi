// Build js/snapshot-data.js from a MahaRERA registered-projects CSV.
//
// Source dataset: AskRera "MahaRERA registered projects" CSV
// (https://askrera.com/data/maharera-registered-projects/), free under
// CC BY 4.0, compiled from MahaRERA public filings (as_of in the file).
// Attribution is embedded in the generated snapshot header and on the site.
//
// Usage:
//   node tools/build-snapshot.mjs <csvPath> [--districts Pune,Thane] [--out js/snapshot-data.js]
// Defaults: districts=Pune (the snapshot ships as a lazy chunk; keep it lean).
//
// Output rows are compact tuples decoded by js/registry-data.js:
// [rera_id, project_name, promoter_name, statusCode, district, taluka,
//  registration_date, original_completion, proposed_completion, project_type, total_units]
// statusCode: 0 ongoing, 1 ongoing_extended, 2 completed, 3 lapsed, 4 abeyance, 5 deregistered

import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const STATUS_CODES = {
  ongoing: 0,
  ongoing_extended: 1,
  completed: 2,
  lapsed: 3,
  abeyance: 4,
  deregistered: 5,
};

/** Minimal RFC4180-style CSV parser (quoted fields, doubled quotes, CRLF). */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;
  const s = String(text);
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inQuotes) {
      if (ch === '"') {
        if (s[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field); field = "";
    } else if (ch === "\n") {
      row.push(field); field = "";
      rows.push(row); row = [];
    } else if (ch !== "\r") {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) { row.push(field); rows.push(row); }
  const [head, ...body] = rows.filter((r) => r.length > 1 || (r[0] ?? "").trim() !== "");
  const objects = body.map((cells) => {
    const o = {};
    head.forEach((h, idx) => { o[h] = cells[idx] ?? ""; });
    return o;
  });
  return { head, objects };
}

/** Map one CSV row to the compact tuple, or null when unusable. */
export function mapRow(r) {
  const regNo = (r.rera_id ?? "").trim().toUpperCase();
  if (!/^P5\d{10}$/.test(regNo)) return null;
  const code = STATUS_CODES[(r.status ?? "").trim().toLowerCase()];
  if (code === undefined) return null;
  const empty = (v) => { const t = (v ?? "").trim(); return t === "" ? null : t; };
  return [
    regNo,
    (r.project_name ?? "").trim(),
    (r.promoter_name ?? "").trim(),
    code,
    (r.district ?? "").trim(),
    (r.taluka ?? "").trim(),
    empty(r.registration_date),
    empty(r.original_completion),
    empty(r.proposed_completion),
    empty(r.project_type),
    empty(r.total_units) ? Number(r.total_units) : null,
    empty(r.pincode),
  ];
}

/** Select + map rows for the given districts, excluding regNos already curated. */
export function selectRows(objects, districts, excludeRegNos = new Set()) {
  const wanted = new Set(districts.map((d) => d.toLowerCase()));
  const out = [];
  let skippedExcluded = 0;
  for (const r of objects) {
    if (!wanted.has((r.district ?? "").trim().toLowerCase())) continue;
    const regNo = (r.rera_id ?? "").trim().toUpperCase();
    if (excludeRegNos.has(regNo)) { skippedExcluded++; continue; }
    const tuple = mapRow(r);
    if (tuple) out.push(tuple);
  }
  out.sort((a, b) => a[0].localeCompare(b[0]));
  return { rows: out, skippedExcluded };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

/** Parse CLI args: `<csvPath> [--districts <list>|--districts=<list>] [--out <path>]`. */
export function parseBuildArgs(argv) {
  let csvPath = null;
  let districtsRaw = "Pune";
  let out = "js/snapshot-data.js";
  const args = [...argv];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    const isFlag = a.startsWith("--");
    if (isFlag && (a === "--districts" || a === "--out")) {
      const value = args[i + 1];
      const hasValue = value !== undefined && !value.startsWith("--");
      if (a === "--districts") { if (hasValue) { districtsRaw = value; i++; } }
      else if (hasValue) { out = value; i++; }
      continue;
    }
    if (a.startsWith("--districts=")) { districtsRaw = a.slice("--districts=".length); continue; }
    if (a.startsWith("--out=")) { out = a.slice("--out=".length); continue; }
    if (isFlag) continue;
    if (csvPath === null) csvPath = a;
  }
  return {
    csvPath,
    districts: districtsRaw.split(",").map((d) => d.trim()).filter(Boolean),
    out,
  };
}

if (isMain) {
  const { csvPath, districts, out: outPath } = parseBuildArgs(process.argv.slice(2));
  if (!csvPath) {
    console.error("Usage: node tools/build-snapshot.mjs <csvPath> [--districts Pune,Thane] [--out js/snapshot-data.js]");
    process.exit(2);
  }

  const { objects } = parseCsv(readFileSync(csvPath, "utf8"));
  const asOf = objects.find((r) => r.as_of)?.as_of ?? "unknown";
  // The hand-curated KK Tathastu record (with land area + official-page
  // source) supersedes its snapshot row.
  const inDistricts = objects.filter((r) => districts.some((d) => d.toLowerCase() === (r.district ?? "").trim().toLowerCase()));
  const { rows, skippedExcluded } = selectRows(objects, districts, new Set(["P52100080148"]));
  const skippedNonP5 = inDistricts.length - rows.length - skippedExcluded;

  const header = `// GENERATED by tools/build-snapshot.mjs — do not edit by hand.
// Source: AskRera MahaRERA registered-projects dataset (CC BY 4.0),
// https://askrera.com/data/maharera-registered-projects/ (as of ${asOf}).
// Compiled from MahaRERA public filings; verify at maharera.maha.gov.in.
// Tuple layout: see tools/build-snapshot.mjs (status codes there).
`;
  const body = `${header}export const SNAPSHOT_META = ${JSON.stringify({
    source: "AskRera MahaRERA registered-projects dataset",
    license: "CC BY 4.0",
    url: "https://askrera.com/data/maharera-registered-projects/",
    asOf,
    districts,
    count: rows.length,
  })};\n\nexport const SNAPSHOT_ROWS = ${JSON.stringify(rows)};\n`;
  writeFileSync(outPath, body);
  console.log(`Wrote ${rows.length} rows (${districts.join(", ")}) to ${outPath} (${(body.length / 1024).toFixed(0)} KiB), excluded ${skippedExcluded} curated duplicate(s), skipped ${skippedNonP5} non-P5/unknown-status row(s), as of ${asOf}.`);
}
