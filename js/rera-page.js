// The RERA Saathi page: registry snapshot, deterministic checks, questions,
// receipts — and the state object (App.page) that site-actions.js exposes to
// the agent runtime. Manual UI and agent actions share these methods, so the
// rules exist in exactly one place.
import {
  PROJECTS,
  SNAPSHOT_NOTE,
  findIn,
  searchSnapshot,
  loadSnapshot,
  mergedProjects,
  getSnapshotMeta,
  findExampleProjects,
  escHtml,
} from "./registry-data.js";
import {
  runChecks,
  compareProjects,
  buildQuestions,
  parseRegistryText,
  completionTimeline,
  summaryText,
  regNoFromSearch,
  buildComplaintDraft,
  diffCheckSnapshots,
} from "./check-engine.js";
import { sealReceipt as sealReceiptHash, verifyChain } from "./receipt.js";
import { fetchIntegrityReport } from "./integrity.js";
import { emi, formatINR, cityTrend } from "./calculators.js";
import { RESIDEX_SERIES, RESIDEX_META } from "./residex-data.js";
import { guidanceForArea, guidanceForProject } from "./area-rates.js";
import { builderProfile, pricePerSqft, cautionSheet, localityPulse, similarProjects } from "./project-intel.js";
import { initI18n, STRINGS, storedLang } from "./i18n.js";

const LS_PROJECTS = "reraSaathi.userProjects.v1";
const LS_QUESTIONS = "reraSaathi.questions.v1";
const LS_RECEIPTS = "reraSaathi.receipts.v1";
const LS_HISTORY = "reraSaathi.checkHistory.v1";

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}
function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}
function saveJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full/blocked: page keeps working in-memory */
  }
}
function el(html) {
  const t = document.createElement("template");
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}
function fmtDate(iso) {
  if (!iso) return "Not on the record provided";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}
function fmtVal(v) {
  if (v === null || v === undefined) return "—";
  if (v === true) return "Yes";
  if (v === false) return "No";
  return String(v);
}

export class ReraPage {
  constructor(doc) {
    this.doc = doc;
    this.userProjects = loadJSON(LS_PROJECTS, []);
    this.questions = loadJSON(LS_QUESTIONS, {});
    this.receipts = loadJSON(LS_RECEIPTS, []);
    this.history = loadJSON(LS_HISTORY, {});
    this.lastDiff = null;
    this.selectedRegNo = null;
    this.lastFindings = [];
  }

  start() {
    initI18n(this.doc);
    const $ = (s) => this.doc.querySelector(s);
    $("#project-search")?.addEventListener("input", (e) => this.renderSearch(e.target.value));
    $("#project-results")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-regno]");
      if (btn) this.checkProject(btn.dataset.regno, { scroll: true });
    });
    $("#example-chips")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-regno]");
      if (btn) this.checkProject(btn.dataset.regno, { scroll: true });
    });
    this.renderExampleChips();
    $("#check-results")?.addEventListener("click", (e) => {
      const regBtn = e.target.closest("[data-regno]");
      if (regBtn) { this.checkProject(regBtn.dataset.regno, { scroll: true }); return; }
      if (e.target.closest("[data-action='copy-summary']")) this.copySummary();
      if (e.target.closest("[data-action='seal']")) this.sealReceipt(this.selectedRegNo);
      if (e.target.closest("[data-action='ask-clause']")) {
        this.doc.querySelector("#assistant")?.scrollIntoView({ behavior: "smooth" });
      }
    });
    $("#sample-btn")?.addEventListener("click", () => {
      const box = $("#registry-text");
      if (box) {
        box.value = [
          "Project Details Registration Number : P52100080148 Date of Registration : 02/05/2025",
          "Project Status Active Project Name K K TATHASTU",
          "Proposed Completion Date (Original) 31/12/2035 Proposed Completion Date (Revised) 30/04/2036",
          "Total Land Area of Approved Layout (Sq. Mts.) 25412 District Pune Village Moshi",
        ].join("\n");
      }
      $("#parse-btn")?.click();
    });
    $("#parse-btn")?.addEventListener("click", () => {
      const text = $("#registry-text")?.value ?? "";
      const r = this.parseAndAddProject(text);
      const status = $("#parse-status");
      if (status) {
        status.textContent = r.ok
          ? `Added ${r.project.name} (${r.project.regNo}) from your pasted text. Nothing left this tab.`
          : r.reason;
      }
      if (r.ok) this.renderSearch("");
    });
    $("#compare-btn")?.addEventListener("click", () => {
      const a = $("#compare-a")?.value;
      const b = $("#compare-b")?.value;
      this.renderCompare(a, b, { scroll: true });
    });
    $("#integrity-btn")?.addEventListener("click", async () => {
      const box = $("#integrity-results");
      if (!box) return;
      try {
        const report = await fetchIntegrityReport(new URL("./", this.doc.location.href).href);
        box.innerHTML = `<table><thead><tr><th>File</th><th>SHA-256</th><th>Bytes</th></tr></thead><tbody>${report
          .map((r) => `<tr><td>${r.name}</td><td class="hash">${r.sha256}</td><td>${r.bytes}</td></tr>`)
          .join("")}</tbody></table>
          <p class="muted">Computed from the bytes served to this tab just now. Compare on a later visit: any change here means the published agent files changed.</p>`;
      } catch (error) {
        box.textContent = `Could not fetch the published files: ${error.message}`;
      }
    });
    $("#asr-btn")?.addEventListener("click", () => {
      const out = $("#asr-result");
      if (!out) return;
      const g = this.getAreaGuidance($("#asr-area")?.value ?? "");
      if (!g.ok) {
        out.innerHTML = `<p role="alert">${g.reason}</p>`;
        return;
      }
      const range = (r) => (r.min === r.max ? formatINR(r.min) : `${formatINR(r.min)}–${formatINR(r.max)}`);
      out.innerHTML = `<p><strong>${escHtml(g.area)} (${escHtml(g.taluka)}):</strong> residential/flats guidance ${range(g.residentialFlatsPerSqft)}/sq ft (${range(g.residentialFlatsPerSqm)}/sqm) across ${g.subZones} sub-zone(s), ASR ${g.meta.year}.</p><p class="muted">${g.disclaimer} Source: ${escHtml(g.meta.source)}.</p>`;
    });
    $("#trend-btn")?.addEventListener("click", () => {
      const out = $("#trend-result");
      if (!out) return;
      const t = this.getCityPriceTrend($("#trend-city")?.value ?? "");
      out.innerHTML = t.ok
        ? `<p class="trend-line">${t.city}: ${t.latestValue} in ${t.latestQuarter} (base 2024-25 = 100)${t.yoyPct !== null ? ` · ${t.yoyPct > 0 ? "+" : ""}${t.yoyPct}% vs year ago` : ""}${t.qoqPct !== null ? ` · ${t.qoqPct > 0 ? "+" : ""}${t.qoqPct}% on last quarter` : ""}</p><p class="muted">${t.note} Source: ${t.source}.</p>`
        : `<p role="alert">${t.reason}</p>`;
    });
    $("#builder-btn")?.addEventListener("click", () => {
      const box = $("#builder-results");
      if (!box) return;
      const profile = this.getBuilderProfile($("#builder-search")?.value ?? "");
      if (!profile.ok) {
        box.innerHTML = `<p role="alert">${profile.reason}</p>`;
        return;
      }
      const counts = Object.entries(profile.byStatus)
        .map(([k, v]) => `${k}: ${v}`)
        .join(" · ");
      box.innerHTML = `<h4>${escHtml(profile.promoter)} — ${profile.totalProjects} project(s)${profile.totalUnits ? `, ${profile.totalUnits.toLocaleString("en-IN")} units known` : ""}</h4>
        <p class="muted">${counts}${profile.extendedCount ? ` · marked extended: ${profile.extendedCount}` : ""}. ${profile.coverageNote}</p>
        <p>Delay record: <strong>${profile.delay.extended}</strong> of ${profile.delay.dated} dated project(s) extended (${profile.delay.extendedSharePct ?? "—"}%)${profile.delay.avgMonthsAdded ? `, averaging +${profile.delay.avgMonthsAdded} months` : ""}; overdue now: <strong>${profile.delay.overdue}</strong>. <span class="muted">${profile.delay.definitions}</span></p>
        <ul class="project-results">${profile.projects
          .slice(0, 50)
          .map(
            (pr) =>
              `<li><button type="button" data-regno="${escHtml(pr.regNo)}" class="project-hit"><strong>${escHtml(pr.name)}</strong><span>${escHtml(pr.regNo)} · ${escHtml(pr.locality)}, ${escHtml(pr.district)} · ${escHtml(pr.status)}</span></button></li>`,
          )
          .join("")}</ul>
        ${profile.projects.length > 50 ? `<p class="muted">Showing first 50 of ${profile.totalProjects}.</p>` : ""}`;
    });
    $("#locality-btn")?.addEventListener("click", () => {
      const box = $("#locality-results");
      if (!box) return;
      const pulse = this.getLocalityPulse($("#locality-search")?.value ?? "");
      if (!pulse.ok) {
        box.innerHTML = `<p role="alert">${pulse.reason}</p>`;
        return;
      }
      const d = pulse.delay;
      const counts = Object.entries(pulse.byStatus).map(([k, v]) => `${k}: ${v}`).join(" · ");
      box.innerHTML = `<h4>${escHtml(pulse.query)} — ${pulse.totalProjects} project(s) in snapshot</h4>
        <p class="muted">${counts}</p>
        <p>Extended (revised after original): <strong>${d.extended}</strong> of ${d.dated} dated (${d.extendedSharePct ?? "—"}%)${d.avgMonthsAdded ? `, averaging +${d.avgMonthsAdded} months (max +${d.maxMonthsAdded})` : ""}. Overdue now: <strong>${d.overdue}</strong>.</p>
        <p class="muted">${d.definitions} ${pulse.coverageNote}</p>`;
    });
    $("#builder-results")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-regno]");
      if (btn) this.checkProject(btn.dataset.regno, { scroll: true });
    });
    $("#persqft-btn")?.addEventListener("click", () => {
      const out = $("#persqft-result");
      if (!out) return;
      const q = this.quotePricePerSqft($("#flat-price")?.value, $("#carpet-area")?.value);
      out.innerHTML = q.ok
        ? `<p><strong>${q.formatted}</strong> <span class="muted">(${formatINR(q.totalPriceRupees)} ÷ ${q.carpetSqft} sq ft). ${q.note}</span></p>`
        : `<p role="alert">${q.reason}</p>`;
    });
    $("#calc-btn")?.addEventListener("click", () => {
      const out = $("#calc-result");
      if (!out) return;
      const r = emi($("#loan-amount")?.value, $("#loan-rate")?.value, $("#loan-years")?.value);
      out.innerHTML = r
        ? `<table><tbody>
            <tr><th>Monthly EMI</th><td><strong>${formatINR(r.monthly)}</strong> × ${r.months} months</td></tr>
            <tr><th>Total interest</th><td>${formatINR(r.totalInterest)}</td></tr>
            <tr><th>Total payable</th><td>${formatINR(r.totalPayable)}</td></tr>
          </tbody></table>
          <p class="muted">Estimate only — your lender's sanctioned rate, fees and tenure govern the real loan.</p>`
        : `<p role="alert">Please enter a loan amount above ₹0, a rate of 0% or more, and a tenure of at least a year.</p>`;
    });
    $("#complaint")?.addEventListener("click", async (e) => {
      if (e.target.closest("[data-action='print-page']")) {
        window.print();
        return;
      }
      if (!e.target.closest("[data-action='copy-complaint']")) return;
      const text = $("#complaint-text")?.value ?? "";
      const status = $("#complaint-status");
      try {
        await navigator.clipboard.writeText(text);
        if (status) status.textContent = "Complaint draft copied — fill the [bracketed] placeholders before filing.";
      } catch {
        if (status) status.textContent = "Copy failed in this browser — select the draft text and copy manually.";
      }
    });
    $("#question-list")?.addEventListener("click", (e) => {
      if (e.target.closest("[data-action='save-questions']")) this.saveQuestionsFromUI();
    });
    $("#receipts")?.addEventListener("click", async (e) => {
      if (e.target.closest("[data-action='verify']")) {
        const v = await verifyChain(this.receipts);
        const line = this.doc.querySelector("#receipt-verify-status");
        if (line) {
          line.textContent = v.ok
            ? `Chain verified: ${v.checked} receipt(s), no tampering detected.`
            : `Chain problem: ${v.problems.join("; ")}`;
        }
      }
      if (e.target.closest("[data-action='export']")) this.exportReceipts();
      if (e.target.closest("#receipt-verify-btn")) {
        const box = this.doc.querySelector("#receipt-verify-input");
        const line = this.doc.querySelector("#receipt-paste-status");
        if (!line) return;
        let parsed;
        try {
          parsed = JSON.parse(box?.value ?? "");
        } catch {
          line.textContent = "Could not parse receipt JSON — paste the exact exported JSON.";
          return;
        }
        const list = Array.isArray(parsed) ? parsed : [parsed];
        const v = await verifyChain(list);
        line.textContent =
          v.ok && v.checked > 0
            ? `Chain verified: ${v.checked} receipt(s), no tampering detected.`
            : `Chain problem: ${v.problems.join("; ") || "no receipts found in the pasted JSON"}`;
      }
    });
    this.fillCompareSelects();
    this.fillTrendCities();
    this.renderSearch("");
    this.renderReceipts();
    // Lazy expanded snapshot (Pune district, CC BY 4.0): loads once in the
    // background; search/compare refresh when it lands. Deep links resolve
    // immediately against built-ins, and again after the snapshot lands
    // only if still unresolved (so snapshot-only registrations work too).
    const deep = regNoFromSearch(this.doc.location?.search ?? "");
    const tryDeep = () => {
      if (deep.compare && !this.doc.querySelector("#compare-results table")) {
        const [a, b] = deep.compare;
        const selA = this.doc.querySelector("#compare-a");
        const selB = this.doc.querySelector("#compare-b");
        if (selA) selA.value = a;
        if (selB) selB.value = b;
        this.renderCompare(a, b, { scroll: true });
      }
      if (deep.project && this.selectedRegNo !== deep.project) this.checkProject(deep.project, { scroll: true });
    };
    tryDeep();
    loadSnapshot().then(() => {
      this.fillCompareSelects();
      const q = this.doc.querySelector("#project-search")?.value ?? "";
      this.renderSearch(q);
      this.renderExampleChips();
      tryDeep();
    });
    return this;
  }

  allProjects() {
    const byReg = new Map();
    // Built-ins + lazy snapshot first (built-ins win), visitor-pasted last (wins).
    for (const p of [...mergedProjects(), ...this.userProjects]) byReg.set(p.regNo, p);
    return [...byReg.values()];
  }

  projectSummary(p) {
    return {
      regNo: p.regNo,
      name: p.name,
      locality: p.locality,
      district: p.district,
      promoter: p.promoter,
      status: p.status,
      registeredOn: p.registeredOn,
      completionOriginal: p.completionOriginal,
      completionRevised: p.completionRevised,
      landAreaSqm: p.landAreaSqm,
      penaltyOnRecord: p.penaltyOnRecord,
      units: typeof p.units === "number" ? p.units : null,
      projectType: p.projectType ?? null,
      planningAuthority: p.planningAuthority ?? null,
      demo: p.demo === true,
      source: p.source?.label ?? null,
    };
  }

  readState() {
    const all = this.allProjects();
    const LIMIT = 120;
    return {
      snapshotNote: SNAPSHOT_NOTE,
      today: todayISO(),
      ok: true,
      projectsTotal: all.length,
      projectsTruncated: all.length > LIMIT,
      projects: all.slice(0, LIMIT).map((p) => this.projectSummary(p)),
      selectedRegNo: this.selectedRegNo,
      receipts: this.receipts.length,
      expandedSnapshot: getSnapshotMeta()
        ? { districts: getSnapshotMeta().districts, count: getSnapshotMeta().count, asOf: getSnapshotMeta().asOf, license: getSnapshotMeta().license }
        : null,
      clauseDesk: {
        label: "Clause Desk (agreement explainer peer site)",
        url: "https://vipulgote1999.github.io/rera-saathi/peer/clause_desk",
        localUrl: "http://127.0.0.1:8081/clause_desk",
      },
      note: "Verify anything important on maharera.maha.gov.in. This site gives general information, not legal advice, and issues no score or verdict.",
    };
  }

  searchProjects(text) {
    const hits = searchSnapshot(this.allProjects(), text ?? "");
    return {
      ok: true,
      count: hits.length,
      truncated: hits.length > 200,
      projects: hits.slice(0, 200).map((p) => this.projectSummary(p)),
    };
  }

  checkProject(regNo, opts = {}) {
    const p = findIn(this.allProjects(), regNo);
    if (!p) return { ok: false, reason: `No project record matches "${regNo}". Search the snapshot or paste its registry text.` };
    const findings = runChecks(p, todayISO());
    this.selectedRegNo = p.regNo;
    this.lastFindings = findings;
    // Watchlist: snapshot this check, diff against the previous one.
    const curr = {
      regNo: p.regNo,
      checkedOn: todayISO(),
      findings: findings.map((f) => ({ code: f.code, evidence: f.evidence })),
    };
    const prevList = this.history[p.regNo] ?? [];
    this.lastDiff = diffCheckSnapshots(prevList[prevList.length - 1] ?? null, curr);
    this.history[p.regNo] = [...prevList.slice(-9), curr];
    saveJSON(LS_HISTORY, this.history);
    if (!this.questions[p.regNo]) {
      this.questions[p.regNo] = buildQuestions(findings, p).map((q) => ({ code: q.code, text: q.text }));
      saveJSON(LS_QUESTIONS, this.questions);
    }
    this.renderCheck(p, findings);
    if (opts.scroll) this.doc.querySelector("#check-results")?.scrollIntoView({ block: "start" });
    this.renderComplaint(p, findings);
    this.renderQuestions(p.regNo);
    const search = this.doc.querySelector("#project-search");
    if (search && document.activeElement !== search) search.value = p.regNo;
    return {
      ok: true,
      project: this.projectSummary(p),
      checkedOn: todayISO(),
      findings,
      questions: this.questions[p.regNo],
    };
  }

  getBuilderProfile(promoterQuery) {
    const profile = builderProfile(this.allProjects(), promoterQuery);
    if (!profile) {
      return {
        ok: false,
        reason: `No snapshot record matches promoter "${promoterQuery}". The expanded snapshot covers Pune district; pasted projects are included when added.`,
      };
    }
    return { ok: true, coverageNote: "Shipped snapshot (Pune, Thane, Mumbai Suburban, Raigarh, Nashik) plus built-in and visitor-added records.", ...profile };
  }

  getProjectInternals(regNo) {
    const p = findIn(this.allProjects(), regNo);
    if (!p) return { ok: false, reason: `No project record matches "${regNo}".` };
    return {
      ok: true,
      internals: {
        ...this.projectSummary(p),
        taluka: p.taluka ?? null,
        pincode: p.pincode ?? null,
        cautionSheet: cautionSheet(p, runChecks(p, todayISO())),
      },
    };
  }

  quotePricePerSqft(totalPriceRupees, carpetSqft) {
    const q = pricePerSqft(totalPriceRupees, carpetSqft);
    if (!q) return { ok: false, reason: "Give a total price above Rs 0 and a carpet area above 0 sq ft (both from the visitor, never invented)." };
    return { ok: true, ...q, formatted: formatINR(q.perSqft) + " per sq ft", note: "Arithmetic on visitor-supplied numbers only; this is not a market-rate benchmark." };
  }

  getLocalityPulse(placeQuery) {
    const pulse = localityPulse(this.allProjects(), placeQuery, todayISO());
    if (!pulse) {
      return {
        ok: false,
        reason: `Nothing in this snapshot matches "${placeQuery}". Coverage is the Pune-district expanded snapshot plus built-in and pasted records.`,
      };
    }
    return { ok: true, ...pulse };
  }

  findSimilarProjects(regNo, limit = 5) {
    const similar = similarProjects(this.allProjects(), regNo, limit);
    return {
      ok: true,
      regNo,
      count: similar.length,
      criteria: "same district, revised completion within ±18 months of the target's",
      similar,
    };
  }

  getCityPriceTrend(city) {
    const key = Object.keys(RESIDEX_SERIES).find(
      (k) => k.toLowerCase() === String(city ?? "").trim().toLowerCase(),
    );
    if (!key) {
      return {
        ok: false,
        reason: `No NHB RESIDEX series for "${city}". ${RESIDEX_META.cities} cities are covered (e.g. Pune, Mumbai, Thane, Nagpur, Nashik).`,
      };
    }
    const t = cityTrend(RESIDEX_SERIES[key]);
    return {
      ok: true,
      city: key,
      ...t,
      source: `${RESIDEX_META.source} (${RESIDEX_META.method}), base ${RESIDEX_META.baseYear}, fetched ${RESIDEX_META.fetchedOn}`,
      note: "City-level index from housing-finance valuations — a trend benchmark, not any project's price or a valuation of a specific flat.",
    };
  }

  getAreaGuidance(areaQuery) {
    const g = guidanceForArea(areaQuery);
    if (!g) {
      return {
        ok: false,
        reason: `No ASR guidance area matches "${areaQuery}". Covered areas: ${["Moshi", "Borhadewadi", "Undri", "Baner", "Kharadi", "Wakad"].join(", ")} (Pune district, Haveli/Mulshi talukas).`,
      };
    }
    return { ok: true, ...g };
  }

  compareProjects(regA, regB) {
    const a = findIn(this.allProjects(), regA);
    const b = findIn(this.allProjects(), regB);
    if (!a || !b) return { ok: false, reason: "Both projects must be chosen from the snapshot to compare." };
    const rows = compareProjects(a, b);
    this.renderCompare(a.regNo, b.regNo);
    return { ok: true, a: this.projectSummary(a), b: this.projectSummary(b), rows };
  }

  parseAndAddProject(text) {
    const rec = parseRegistryText(text);
    if (!rec) {
      return {
        ok: false,
        reason: "No MahaRERA registration number (like P52100080148) found in that text. Copy the project-details page text and try again. Nothing was added.",
      };
    }
    const existing = this.userProjects.findIndex((p) => p.regNo === rec.regNo);
    if (existing >= 0) this.userProjects[existing] = rec;
    else this.userProjects.push(rec);
    saveJSON(LS_PROJECTS, this.userProjects);
    this.fillCompareSelects();
    this.checkProject(rec.regNo);
    return { ok: true, project: this.projectSummary(rec) };
  }

  getQuestions(regNo) {
    const p = findIn(this.allProjects(), regNo ?? this.selectedRegNo);
    if (!p) return { ok: false, reason: "Check a project first, then its questions are built from the findings." };
    return { ok: true, regNo: p.regNo, questions: this.questions[p.regNo] ?? buildQuestions(runChecks(p, todayISO()), p) };
  }

  updateQuestions(regNo, questions) {
    const p = findIn(this.allProjects(), regNo);
    if (!p || !Array.isArray(questions) || questions.length === 0) {
      return { ok: false, reason: "Give a project and at least one question text." };
    }
    const clean = questions
      .map((q) => (typeof q === "string" ? q : q?.text) ?? "")
      .map((s) => String(s).trim())
      .filter(Boolean)
      .slice(0, 20)
      .map((text) => ({ code: "edited", text }));
    if (clean.length === 0) return { ok: false, reason: "No usable question text was given." };
    this.questions[p.regNo] = clean;
    saveJSON(LS_QUESTIONS, this.questions);
    this.renderQuestions(p.regNo);
    return { ok: true, regNo: p.regNo, questions: clean };
  }

  async sealReceipt(regNo) {
    const p = findIn(this.allProjects(), regNo ?? this.selectedRegNo);
    if (!p) return { ok: false, reason: "Check a project before sealing a receipt." };
    const findings = runChecks(p, todayISO());
    if (findings.length === 0) {
      return { ok: false, reason: "This check produced no findings to seal. The receipt binds the findings shown, so there is nothing to seal yet." };
    }
    const payload = {
      regNo: p.regNo,
      name: p.name,
      checkedOn: todayISO(),
      findings: findings.map((f) => ({ code: f.code, evidence: f.evidence })),
      snapshotNote: SNAPSHOT_NOTE,
    };
    const receipt = await sealReceiptHash(payload, this.receipts[this.receipts.length - 1] ?? null);
    this.receipts.push(receipt);
    saveJSON(LS_RECEIPTS, this.receipts);
    this.renderReceipts();
    return { ok: true, receipt };
  }

  exportReceipts() {
    const blob = new Blob([JSON.stringify(this.receipts, null, 2)], { type: "application/json" });
    const a = this.doc.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "rera-saathi-receipts.json";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async copySummary() {
    const p = findIn(this.allProjects(), this.selectedRegNo);
    const status = this.doc.querySelector("#copy-summary-status");
    if (!p) return;
    const text = summaryText(p, this.lastFindings, todayISO());
    try {
      await navigator.clipboard.writeText(text);
      if (status) status.textContent = "Summary copied — paste it into any message.";
    } catch {
      if (status) status.textContent = "Copy failed in this browser. The summary text is:\n" + text;
    }
  }

  timelineSvg(p) {
    const t = completionTimeline(p, todayISO());
    if (!t.original || !t.revised) return "";
    const ms = (iso) => new Date(iso + "T00:00:00Z").getTime();
    const lo = Math.min(ms(t.original), ms(t.today));
    const hi = Math.max(ms(t.revised), ms(t.today));
    const span = Math.max(hi - lo, 1);
    const x = (iso) => Math.round(40 + ((ms(iso) - lo) / span) * 520);
    const overdue = t.state === "overdue";
    const label = `Completion timeline for ${p.name}: original ${t.original}, revised ${t.revised}, today ${t.today}${t.monthsAdded > 0 ? `, extended by ${t.monthsAdded} months` : ""}`;
    const xo = x(t.original);
    const xr = x(t.revised);
    const xt = x(t.today);
    return `<figure class="timeline"><svg viewBox="0 0 600 104" role="img" aria-label="${escHtml(label)}" width="100%">
      <line x1="40" y1="44" x2="560" y2="44" stroke="#0e4f4a" stroke-width="3"/>
      <line x1="${xo}" y1="44" x2="${xr}" y2="44" stroke="#f5c044" stroke-width="7"/>
      <circle cx="${xo}" cy="44" r="6" fill="#0e4f4a"/>
      <circle cx="${xr}" cy="44" r="6" fill="${overdue ? "#b3402a" : "#093b37"}"/>
      <line x1="${xt}" y1="26" x2="${xt}" y2="62" stroke="#14201d" stroke-width="2" stroke-dasharray="3 3"/>
      <text x="${xt}" y="20" text-anchor="middle" font-size="11">today</text>
      <text x="${Math.max(xo - 8, 120)}" y="74" text-anchor="end" font-size="12">Original ${t.original}</text>
      <text x="${xr}" y="92" text-anchor="end" font-size="12" font-weight="bold">Revised ${t.revised}</text>
    </svg><figcaption class="muted">Original → revised completion${t.monthsAdded > 0 ? ` (+${t.monthsAdded} months)` : ""}${overdue ? " — revised date is already past" : ""}. Dashed marker: today.</figcaption></figure>`;
  }

  // ---- rendering ----
  renderExampleChips() {
    const box = this.doc.querySelector("#example-chips");
    if (!box) return;
    const dict = STRINGS[storedLang()] ?? STRINGS.en;
    box.innerHTML = findExampleProjects(this.allProjects(), todayISO())
      .map(
        (p) =>
          `<button type="button" data-regno="${escHtml(p.regNo)}" data-i18n="chip.${p.id}">${escHtml(dict[`chip.${p.id}`] ?? p.id)}</button>`,
      )
      .join("");
  }

  renderSearch(text) {
    const box = this.doc.querySelector("#project-results");
    if (!box) return;
    const hits = searchSnapshot(this.allProjects(), text);
    // Cap DOM nodes: with the expanded snapshot a blank query matches
    // ~13k projects — render the first page and say how to narrow.
    const LIMIT = 50;
    const shown = hits.slice(0, LIMIT);
    box.replaceChildren(
      ...shown.map((p) =>
        el(`<li><button type="button" data-regno="${escHtml(p.regNo)}" class="project-hit">
          <strong>${escHtml(p.name)}</strong>
          <span>${escHtml(p.regNo)} · ${escHtml(p.locality)}, ${escHtml(p.district)} · ${escHtml(p.status ?? "status unknown")}${p.demo ? " · DEMO record" : ""}${p.expanded ? " · snapshot" : ""}</span>
        </button></li>`),
      ),
    );
    if (hits.length === 0) {
      box.append(el(`<li class="empty">No snapshot record matches. Paste registry-page text below to check any real project — it stays in this tab.</li>`));
    } else if (hits.length > LIMIT) {
      box.append(el(`<li class="empty">${hits.length.toLocaleString("en-IN")} matches — showing first ${LIMIT}. Type a name, locality or registration number to narrow.</li>`));
    }
  }

  renderCheck(p, findings) {
    const box = this.doc.querySelector("#check-results");
    if (!box) return;
    const rows = findings.length
      ? findings
          .map(
            (f) => `<tr><td>${escHtml(f.title)}</td><td>${Object.entries(f.evidence)
              .map(([k, v]) => `${escHtml(k)}: <strong>${escHtml(fmtVal(v))}</strong>`)
              .join("<br>")}</td><td>${escHtml(f.source)}</td></tr>`,
          )
          .join("")
      : `<tr><td colspan="3">No findings: on the record provided, the completion date was not extended, is not past, and no penalty or status note applies. Absence of a finding is not a promise about the project.</td></tr>`;
    box.innerHTML = `
      <h3>${escHtml(p.name)} <span class="muted">(${escHtml(p.regNo)})</span></h3>
      <p class="muted">${escHtml(p.locality)}, ${escHtml(p.district)} · Promoter: ${escHtml(p.promoter ?? "not on record provided")} ·
        Registered ${fmtDate(p.registeredOn)} · Status: ${escHtml(p.status ?? "unknown")} ·
        Completion: ${fmtDate(p.completionOriginal)} → ${fmtDate(p.completionRevised)} ·
        Land: ${p.landAreaSqm ?? "—"} sq m ${p.demo ? "· <strong>DEMO record</strong>" : ""}</p>
      ${this.diffBlock()}
      <table><thead><tr><th>Finding (evidence, not a verdict)</th><th>Values</th><th>Source</th></tr></thead>
      <tbody>${rows}</tbody></table>
      ${this.timelineSvg(p)}
      <div class="caution"><h4>Watch-outs before you book</h4><ul>${cautionSheet(p, findings)
        .map((line) => `<li>${line}</li>`)
        .join("")}</ul>
      <p class="muted">Evidence-based flags from this record — not a score or a buy/avoid verdict.</p></div>
      ${this.guidanceBlock(p)}
      ${this.similarBlock(p)}
      <p class="actions">
        <button type="button" data-action="seal">Seal this check as a receipt</button>
        <button type="button" data-action="ask-clause">Ask what a clause means</button>
        <button type="button" data-action="copy-summary">Copy summary</button>
        <a class="button-link" href="https://inspectrera.com/projects?q=${encodeURIComponent(p.regNo)}" target="_blank" rel="noopener">Full record on InspectRERA ↗</a>
      </p>
      <p class="muted">InspectRERA is an independent free public library covering 28 state RERA registers; the link opens its search for this registration number.</p>
      <p id="copy-summary-status" role="status"></p>
      <p class="muted">Questions for the promoter are built below from these findings. The assistant can explain any row — and, after you agree on a consent card, ask the Clause Desk peer site what an agreement clause means (clause topic only, never your documents).</p>`;
  }

  fillTrendCities() {
    const sel = this.doc.querySelector("#trend-city");
    if (!sel) return;
    const cities = Object.keys(RESIDEX_SERIES).sort();
    sel.innerHTML = cities.map((c) => `<option value="${escHtml(c)}"${c === "Pune" ? " selected" : ""}>${escHtml(c)}</option>`).join("");
  }

  fillCompareSelects() {
    // Cap option count: a 13k-option <select> is hostile on mobile and
    // explodes accessibility-tree snapshots. Built-ins + visitor projects
    // always included; snapshot rows beyond the cap stay reachable via
    // search and deep links (compare renders from registration numbers).
    const all = this.allProjects();
    const capped = [
      ...all.slice(0, 205),
      ...this.userProjects.filter((u) => !all.slice(0, 205).some((p) => p.regNo === u.regNo)),
    ];
    const html = capped
      .map((p) => `<option value="${escHtml(p.regNo)}">${escHtml(p.name)} (${escHtml(p.regNo)})</option>`)
      .join("");
    for (const id of ["#compare-a", "#compare-b"]) {
      const sel = this.doc.querySelector(id);
      if (!sel) continue;
      sel.innerHTML = html;
    }
    const a = this.doc.querySelector("#compare-a");
    const b = this.doc.querySelector("#compare-b");
    if (a && b && b.value === a.value) b.selectedIndex = Math.min(1, b.options.length - 1);
  }

  renderCompare(regA, regB, opts = {}) {
    const box = this.doc.querySelector("#compare-results");
    const a = findIn(this.allProjects(), regA);
    const b = findIn(this.allProjects(), regB);
    if (!box || !a || !b) return;
    const rows = compareProjects(a, b)
      .map(
        (r) => `<tr${r.differs ? ' class="differs"' : ""}><th>${escHtml(r.label)}</th><td>${escHtml(fmtVal(r.a))}</td><td>${escHtml(fmtVal(r.b))}</td></tr>`,
      )
      .join("");
    box.innerHTML = `<table><thead><tr><th></th><th>${escHtml(a.name)}</th><th>${escHtml(b.name)}</th></tr></thead><tbody>${rows}</tbody></table>
      <p class="muted">Different values are highlighted. Comparison shows registry facts side by side — it does not rank or recommend.</p>`;
    if (opts.scroll) box.scrollIntoView({ block: "start" });
  }

  humanCode(code) {
    return (code ?? "").replace(/_/g, " ");
  }

  diffBlock() {
    const d = this.lastDiff;
    if (!d) return "";
    const parts = [];
    if (d.added.length) parts.push(`New since ${d.previousCheckedOn}: ${d.added.map((c) => this.humanCode(c)).join(", ")}`);
    if (d.changed.length) {
      parts.push(
        `Changed: ${d.changed
          .map((c) => `${this.humanCode(c.code)} (${Object.values(c.from)[0] ?? ""} → ${Object.values(c.to)[0] ?? ""})`)
          .join(", ")}`,
      );
    }
    if (d.removed.length) parts.push(`No longer on the record: ${d.removed.map((c) => this.humanCode(c)).join(", ")}`);
    if (parts.length === 0) {
      return `<p class="trust">Checked again on ${todayISO()}: no change since ${d.previousCheckedOn} (${d.unchanged} finding(s) unchanged).</p>`;
    }
    return `<p class="trust"><strong>Since your last check (${d.previousCheckedOn}):</strong> ${parts.join("; ") }.</p>`;
  }

  guidanceBlock(p) {
    const g = guidanceForProject(p);
    if (!g) return "";
    const range = (r) => (r.min === r.max ? formatINR(r.min) : `${formatINR(r.min)}–${formatINR(r.max)}`);
    return `<p class="trust"><strong>Official guidance value (ASR ${g.meta.year}) for ${escHtml(g.area)}:</strong> residential/flats ${range(g.residentialFlatsPerSqft)}/sq ft (${range(g.residentialFlatsPerSqm)}/sqm) across ${g.subZones} sub-zone(s). Government stamp-duty guidance — not a market price. <span class="muted">Source: ${escHtml(g.meta.source)}.</span></p>`;
  }

  similarBlock(p) {
    const sims = similarProjects(this.allProjects(), p.regNo, 5);
    if (sims.length === 0) return "";
    return `<div class="similar"><h4>Similar projects to compare</h4>
      <p class="muted">Same district, revised completion within ±18 months of this project:</p>
      <ul class="project-results">${sims
        .map(
          (s) =>
            `<li><button type="button" data-regno="${escHtml(s.regNo)}" class="project-hit"><strong>${escHtml(s.name)}</strong><span>${escHtml(s.regNo)} · ${escHtml(s.locality)}, ${escHtml(s.district)} · completion ${escHtml(s.completionRevised)} (${s.monthsFromTarget >= 0 ? "+" : ""}${s.monthsFromTarget} mo)${s.units ? ` · ${s.units} units` : ""}</span></button></li>`,
        )
        .join("")}</ul></div>`;
  }

  renderComplaint(p, findings) {
    const box = this.doc.querySelector("#complaint-box");
    if (!box) return;
    const draft = buildComplaintDraft(p, findings, todayISO());
    box.innerHTML = `<label for="complaint-text">Your draft (edit the [bracketed] placeholders)</label>
      <textarea id="complaint-text" rows="14">${escHtml(draft)}</textarea>
      <p class="actions"><button type="button" data-action="copy-complaint">Copy complaint draft</button>
      <button type="button" data-action="print-page">Print this report</button></p>
      <p id="complaint-status" role="status"></p>`;
  }

  renderQuestions(regNo) {
    const box = this.doc.querySelector("#question-list");
    if (!box) return;
    const qs = this.questions[regNo] ?? [];
    box.innerHTML = `
      <p class="muted">Built by code from the findings for ${regNo}. Edit freely — saved only in this tab.</p>
      ${qs.map((q, i) => `<label class="q-row">Q${i + 1}<textarea rows="2" data-q="${i}">${escHtml(q.text)}</textarea></label>`).join("")}
      <p><button type="button" data-action="save-questions">Save questions</button></p>`;
  }

  saveQuestionsFromUI() {
    const regNo = this.selectedRegNo;
    if (!regNo) return;
    const texts = [...this.doc.querySelectorAll("#question-list textarea")].map((t) => t.value);
    this.updateQuestions(regNo, texts);
  }

  renderReceipts() {
    const box = this.doc.querySelector("#receipt-list");
    if (!box) return;
    if (this.receipts.length === 0) {
      box.innerHTML = `<li class="empty">No sealed receipts yet. Run a check, then “Seal this check as a receipt”.</li>`;
      return;
    }
    box.innerHTML = this.receipts
      .map(
        (r, i) =>
          `<li><strong>Receipt ${i + 1}</strong> — ${escHtml(r.payload.name)} (${escHtml(r.payload.regNo)}), checked ${escHtml(r.payload.checkedOn)}, ${r.payload.findings.length} finding(s)<br><span class="hash">SHA-256 ${r.hash.slice(0, 16)}…</span></li>`,
      )
      .join("");
  }
}
