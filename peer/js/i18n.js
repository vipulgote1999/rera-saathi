// Clause Desk UI localisation: EN / हिंदी / मराठी for chrome text (nav +
// headings), same honest scope as the main site — clause explainers and
// agent answers stay in English. Kept in the peer bundle so the peer site
// is self-contained when served as its own origin.
const LS_LANG = "clauseDesk.lang.v1";

export const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "hi", label: "हिंदी" },
  { code: "mr", label: "मराठी" },
];

export const STRINGS = {
  en: {
    "nav.library": "Clause library",
    "nav.ask": "Ask the desk",
    "nav.caller": "RERA Saathi (caller site)",
    "hero.title": "Agreement clauses, in plain words.",
    "hero.lead": "Clause Desk is the peer site of RERA Saathi. Any agentic site can ask it — after the visitor agrees on a consent card — what a common clause usually means. It answers only from the library below, sends no verdicts, and never asks for your agreement, name, or contacts.",
    "library.heading": "Clause library",
    "library.filter": "Filter clauses",
    "assistant.heading": "Ask the Clause Desk",
  },
  hi: {
    "nav.library": "क्लॉज़ लाइब्रेरी",
    "nav.ask": "डेस्क से पूछें",
    "nav.caller": "RERA Saathi (कॉलर साइट)",
    "hero.title": "समझौते की शर्तें, सरल शब्दों में।",
    "hero.lead": "Clause Desk, RERA Saathi की peer साइट है। कोई भी agentic साइट — आगंतुक की सहमति कार्ड पर सहमति के बाद — इससे पूछ सकती है कि कोई आम शर्त आमतौर पर क्या मायने रखती है। यह केवल नीचे की लाइब्रेरी से उत्तर देती है, कोई फैसला नहीं सुनाती, और आपका समझौता, नाम या संपर्क कभी नहीं माँगती।",
    "library.heading": "क्लॉज़ लाइब्रेरी",
    "library.filter": "शर्तें खोजें",
    "assistant.heading": "Clause Desk से पूछें",
  },
  mr: {
    "nav.library": "कलम लायब्ररी",
    "nav.ask": "डेस्कला विचारा",
    "nav.caller": "RERA Saathi (कॉलर साइट)",
    "hero.title": "करारातील कलमे, सोप्या शब्दांत.",
    "hero.lead": "Clause Desk ही RERA Saathi ची peer साइट आहे. कोणतीही agentic साइट — अभ्यागताने संमती कार्डावर संमती दिल्यानंतर — एखादे नेहमीचे कलम साधारणपणे काय म्हणते ते तिला विचारू शकते. ती केवळ खालील लायब्ररीमधून उत्तरे देते, निकाल देत नाही आणि तुमचा करार, नाव किंवा संपर्क कधीच मागत नाही.",
    "library.heading": "कलम लायब्ररी",
    "library.filter": "कलमे शोधा",
    "assistant.heading": "Clause Desk ला विचारा",
  },
};

export function normalizeLang(value) {
  return LANGUAGES.some((l) => l.code === value) ? value : "en";
}

export function applyI18n(doc, lang) {
  const code = normalizeLang(lang);
  const dict = STRINGS[code];
  if (!doc) return code;
  doc.querySelectorAll?.("[data-i18n]").forEach((node) => {
    const key = node.dataset?.i18n;
    if (key && dict[key] !== undefined) node.textContent = dict[key];
  });
  if (doc.documentElement) doc.documentElement.lang = code;
  doc.querySelectorAll?.("[data-lang-toggle]").forEach((btn) => {
    btn.setAttribute?.("aria-pressed", String(btn.dataset.langToggle === code));
  });
  return code;
}

export function setLang(lang, doc) {
  const code = applyI18n(doc, lang);
  try {
    globalThis.localStorage?.setItem(LS_LANG, code);
  } catch {
    /* private mode: applies for this visit only */
  }
  return code;
}

export function storedLang() {
  try {
    return normalizeLang(globalThis.localStorage?.getItem(LS_LANG));
  } catch {
    return "en";
  }
}

export function initI18n(doc = globalThis.document) {
  if (!doc) return "en";
  const code = applyI18n(doc, storedLang());
  doc.querySelectorAll?.("[data-lang-toggle]").forEach((btn) => {
    btn.addEventListener?.("click", () => setLang(btn.dataset.langToggle, doc));
  });
  return code;
}
