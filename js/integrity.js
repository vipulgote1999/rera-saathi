// Published-file integrity: SHA-256 fingerprints of the exact bytes this
// site serves for its agent manifest and network definition, computed in
// the visitor's browser. Lets a visitor (or a calling agent's human) pin
// what they approved and later detect silent changes to the agent files.
import { webCryptoSha256 } from "./receipt.js";

/**
 * Hash a list of fetched files.
 * @param {Array<{name:string, text:string}>} files
 * @param {(s:string)=>Promise<string>} [hashFn]
 * @returns {Promise<Array<{name:string, sha256:string, bytes:number}>>}
 */
export async function integrityReport(files, hashFn = webCryptoSha256) {
  const out = [];
  for (const f of files ?? []) {
    out.push({
      name: f.name,
      sha256: await hashFn(f.text ?? ""),
      bytes: new TextEncoder().encode(f.text ?? "").length,
    });
  }
  return out;
}

/** Fetch the site's public agent files and fingerprint them. */
export async function fetchIntegrityReport(baseUrl = new URL("../", import.meta.url).href, hashFn) {
  const targets = [
    { name: "agent-manifest.json", url: new URL("agent-manifest.json", baseUrl).href },
    { name: "rera_saathi.network.json", url: new URL("rera_saathi.network.json", baseUrl).href },
  ];
  const files = [];
  for (const t of targets) {
    const res = await fetch(t.url);
    if (!res.ok) throw new Error(`${t.name} answered ${res.status}`);
    files.push({ name: t.name, text: await res.text() });
  }
  return integrityReport(files, hashFn);
}
