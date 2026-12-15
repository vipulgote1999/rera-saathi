// Fetch the AskRera MahaRERA registered-projects CSV and pin its sha256.
//
// Source dataset: AskRera "MahaRERA registered projects" CSV
// (https://askrera.com/data/maharera-registered-projects.csv), free under
// CC BY 4.0, compiled from MahaRERA public filings. This is the only
// download the data pipeline performs — nothing is scraped.
//
// Usage:
//   node tools/fetch-snapshot.mjs                     # download to the default path, print sha256
//   node tools/fetch-snapshot.mjs /path/out.csv       # download to a chosen path
//   node tools/fetch-snapshot.mjs --check [path]      # compare file sha256 to the pin
//
// --check exits 0 when the digest matches the pin, 3 when it differs (the
// scheduled refresh uses that as its "changed" signal), 2 on usage errors.

import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const SNAPSHOT_CSV_URL = "https://askrera.com/data/maharera-registered-projects.csv";
export const DEFAULT_CSV_PATH = "/tmp/opencode/maharera-projects.csv";
export const PIN_PATH = fileURLToPath(new URL("./snapshot-csv.sha256", import.meta.url));

/** Lowercase hex sha256 of a string or Buffer. */
export function sha256Hex(input) {
  return createHash("sha256").update(input).digest("hex");
}

/** Download the dataset with the given fetch and return its bytes + digest. */
export async function fetchSnapshotCsv(fetchFn = fetch) {
  const res = await fetchFn(SNAPSHOT_CSV_URL, { method: "GET" });
  if (!res.ok) throw new Error(`snapshot CSV answered ${res.status}`);
  const bytes = Buffer.from(await res.arrayBuffer());
  return { bytes, sha256: sha256Hex(bytes) };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const args = process.argv.slice(2);
  const checkIdx = args.findIndex((a) => a === "--check" || a.startsWith("--check="));
  if (checkIdx !== -1) {
    const inline = args[checkIdx].startsWith("--check=") ? args[checkIdx].split("=").slice(1).join("=") : null;
    const target = inline ?? args[checkIdx + 1] ?? DEFAULT_CSV_PATH;
    let pin;
    try {
      pin = readFileSync(PIN_PATH, "utf8").trim();
    } catch {
      console.error(`No sha256 pin at ${PIN_PATH}`);
      process.exit(2);
    }
    const digest = sha256Hex(readFileSync(target));
    console.log(`sha256=${digest}`);
    if (digest === pin) {
      console.log(`matches pin ${pin} (${target})`);
      process.exit(0);
    }
    console.log(`differs from pin ${pin} (${target})`);
    process.exit(3);
  }

  const outPath = args.find((a) => !a.startsWith("--")) ?? DEFAULT_CSV_PATH;
  const { bytes, sha256 } = await fetchSnapshotCsv();
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, bytes);
  console.log(`sha256=${sha256}`);
  console.log(`wrote ${bytes.length} bytes to ${outPath}`);
}
