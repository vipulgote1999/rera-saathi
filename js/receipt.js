// Hash-chained check receipts, sealed in the visitor's browser.
//
// Each receipt binds the exact findings shown (payload) to the previous
// receipt's hash, so a later edit to any receipt breaks verification.
// The hasher is injectable: browsers pass a WebCrypto SHA-256 function,
// Node tests pass node:crypto. Receipts contain only public registry facts
// and finding codes — never names, contacts, or pasted document text.

/** Deterministic JSON: object keys sorted recursively. */
export function canonical(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  const keys = Object.keys(value).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`).join(",")}}`;
}

/** Default browser hasher (WebCrypto SHA-256 hex). */
export async function webCryptoSha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Seal one receipt.
 * @param {object} payload must include non-empty findings[]
 * @param {object|null} prevReceipt previous receipt or null
 * @param {(s:string)=>Promise<string>} hashFn
 * @returns {Promise<{payload, prevHash, hash, sealedOn}>}
 */
export async function sealReceipt(payload, prevReceipt, hashFn = webCryptoSha256) {
  if (!payload || !Array.isArray(payload.findings) || payload.findings.length === 0) {
    throw new Error("Cannot seal a receipt with no findings: run a project check first.");
  }
  const prevHash = prevReceipt?.hash ?? null;
  const hash = await hashFn(canonical({ payload, prevHash }));
  return {
    payload: structuredClone(payload),
    prevHash,
    hash,
    sealedOn: payload.checkedOn ?? null,
  };
}

/**
 * Verify a chain of receipts in order.
 * @returns {Promise<{ok:boolean, checked:number, problems:string[]}>}
 */
export async function verifyChain(receipts, hashFn = webCryptoSha256) {
  const problems = [];
  let prevHash = null;
  let checked = 0;
  for (const [i, r] of (receipts ?? []).entries()) {
    checked += 1;
    if (r.prevHash !== prevHash) {
      problems.push(`receipt ${i + 1}: prevHash does not link to the previous receipt`);
    }
    const expect = await hashFn(canonical({ payload: r.payload, prevHash: r.prevHash }));
    if (expect !== r.hash) {
      problems.push(`receipt ${i + 1}: hash mismatch — contents were changed after sealing`);
    }
    prevHash = r.hash;
  }
  return { ok: problems.length === 0, checked, problems };
}
