// Home-loan calculators (deterministic formulas, no model involved).
// Dependency-free and importable in Node. Results are estimates for
// planning only — the lender's sanctioned terms govern the real loan.

/**
 * Equated monthly instalment for a reducing-balance loan.
 * @param {number} principal loan amount in rupees (> 0)
 * @param {number} annualRatePct nominal annual rate in percent (>= 0)
 * @param {number} years tenure in years (> 0, may be fractional months via years*12 rounding)
 * @returns {{monthly:number, months:number, totalInterest:number, totalPayable:number}|null}
 *   null when any input is invalid (non-finite, principal<=0, rate<0, years<=0)
 */
export function emi(principal, annualRatePct, years) {
  const P = Number(principal);
  const annual = Number(annualRatePct);
  const n = Math.round(Number(years) * 12);
  if (!Number.isFinite(P) || !Number.isFinite(annual) || !Number.isFinite(n)) return null;
  if (P <= 0 || annual < 0 || n <= 0) return null;
  const r = annual / 1200;
  const monthly = r === 0 ? P / n : (P * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
  const rounded = Math.round(monthly);
  return {
    monthly: rounded,
    months: n,
    totalInterest: Math.round(rounded * n - P),
    totalPayable: rounded * n,
  };
}

/** Format rupees with Indian digit grouping (lakh/crore style). */
export function formatINR(value) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return "—";
  return "₹" + n.toLocaleString("en-IN");
}
