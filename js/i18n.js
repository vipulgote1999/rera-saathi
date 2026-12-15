// Lean UI localisation: navigation + headings in English / हिंदी / मराठी.
// Scope is deliberately honest: chrome text localises, while evidence rows,
// findings and agent answers stay in English (the language of the public
// registry record). The toggle says so in the header.
const LS_LANG = "reraSaathi.lang.v1";

export const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "hi", label: "हिंदी" },
  { code: "mr", label: "मराठी" },
];

export const STRINGS = {
  en: {
    "nav.check": "Check a project",
    "nav.add": "Paste registry text",
    "nav.compare": "Compare",
    "nav.assistant": "Ask the assistant",
    "nav.receipts": "Receipts",
    "nav.complaint": "Draft complaint",
    "nav.calculators": "Calculators",
    "calculators.heading": "Home-loan EMI calculator",
    "builder.heading": "Builder history",
    "builder.label": "Builder / promoter name",
    "builder.button": "Show builder profile",
    "caution.heading": "Watch-outs before you book",
    "persqft.heading": "Price per carpet sq ft",
    "trend.heading": "City price trend (NHB RESIDEX)",
    "asr.heading": "Area guidance values (Ready Reckoner)",
    "complaint.heading": "Draft a MahaRERA complaint",
    "hero.title": "Before you book, read what the registry actually says.",
    "hero.lead": "MahaRERA pages bury two dates that matter — the original and the revised completion date — inside dense PDFs. RERA Saathi pulls them out, computes the difference in code, and shows you the evidence rows with their source. No score. No verdict. Just the facts a buyer should ask about.",
    "check.heading": "Check a project",
    "check.label": "Project name, locality, or registration number",
    "add.heading": "Check any real project: paste its registry text",
    "compare.heading": "Compare two projects",
    "questions.heading": "Questions to ask the promoter",
    "receipts.heading": "Sealed check receipts",
    "assistant.heading": "Ask RERA Saathi",
    "integrity.heading": "Verify this site's published agent files",
    "lang.toggle": "Language / भाषा / भाषा",
    "chips.label": "Try an example:",
    "chip.kk": "Example: KK Tathastu",
    "chip.extended": "Extended completion",
    "chip.overdue": "Overdue possession",
    "chip.penalty": "Penalty on record",
    "hero.statBefore": "In the shipped snapshot,",
    "hero.statOf": "of",
    "hero.statProjects": "projects had their completion date revised — median shift of +",
    "hero.statMonths": "months.",
    "hero.statSource": "Source: AskRera MahaRERA dataset (CC BY 4.0), as of",
    "pill.nokey": "No API key needed to check",
    "pill.langs": "English · हिंदी · मराठी",
    "pill.android": "Android app",
    "pill.print": "Print-ready evidence",
    "pill.mcp": "Hosted MCP for agents",
    "hero.limits": "General information, not legal advice — verify anything that matters at maharera.maha.gov.in.",
    "flow.b1": "Your tab",
    "flow.b2": "Code checks",
    "flow.b3": "Agent explains",
    "flow.caption": "Pasted documents never leave this tab; the peer Clause Desk receives only the clause topic.",
    "locality.heading": "Locality pulse",
    "verify.heading": "Verify a receipt",
    "verify.lead": "Paste a receipt JSON exported from any browser — verification runs locally in this tab.",
    "verify.label": "Receipt JSON",
    "verify.button": "Verify receipt",
    "verify.honesty": "Hash-chain tamper-evidence — anyone can verify; this is not a signature.",
    "judges.heading": "For judges & developers:",
  },
  hi: {
    "nav.check": "प्रोजेक्ट जांचें",
    "nav.add": "रजिस्ट्री टेक्स्ट पेस्ट करें",
    "nav.compare": "तुलना करें",
    "nav.assistant": "सहायक से पूछें",
    "nav.receipts": "रसीदें",
    "nav.complaint": "शिकायत का मसौदा",
    "nav.calculators": "कैलकुलेटर",
    "calculators.heading": "होम लोन EMI कैलकुलेटर",
    "builder.heading": "बिल्डर इतिहास",
    "builder.label": "बिल्डर / प्रवर्तक का नाम",
    "builder.button": "बिल्डर प्रोफ़ाइल दिखाएँ",
    "caution.heading": "बुकिंग से पहले ध्यान दें",
    "persqft.heading": "कीमत प्रति कार्पेट वर्ग फुट",
    "trend.heading": "शहर मूल्य प्रवृत्ति (NHB RESIDEX)",
    "asr.heading": "क्षेत्र मार्गदर्शक मूल्य (रेडी रेकनर)",
    "complaint.heading": "MahaRERA शिकायत का मसौदा तैयार करें",
    "hero.title": "बुकिंग से पहले पढ़ें — रजिस्ट्री में सच में क्या लिखा है।",
    "hero.lead": "MahaRERA पेजों में दो महत्वपूर्ण तारीखें — मूल और संशोधित पूर्णता तारीख — घने PDF में छिपी होती हैं। RERA Saathi उन्हें निकालता है, कोड में अंतर निकालता है, और स्रोत के साथ प्रमाण दिखाता है। कोई स्कोर नहीं। कोई फैसला नहीं। केवल वे तथ्य जिनके बारे में खरीदार को पूछना चाहिए।",
    "check.heading": "प्रोजेक्ट जांचें",
    "check.label": "प्रोजेक्ट का नाम, इलाका, या पंजीकरण संख्या",
    "add.heading": "किसी भी असली प्रोजेक्ट की जांच करें: उसकी रजिस्ट्री टेक्स्ट पेस्ट करें",
    "compare.heading": "दो प्रोजेक्टों की तुलना करें",
    "questions.heading": "प्रवर्तक से पूछने के प्रश्न",
    "receipts.heading": "सीलबंद जांच रसीदें",
    "assistant.heading": "RERA Saathi से पूछें",
    "integrity.heading": "इस साइट की प्रकाशित एजेंट फ़ाइलें सत्यापित करें",
    "lang.toggle": "Language / भाषा / भाषा",
    "chips.label": "उदाहरण आज़माएँ:",
    "chip.kk": "उदाहरण: KK Tathastu",
    "chip.extended": "बढ़ी हुई पूर्णता तिथि",
    "chip.overdue": "समय बीता कब्ज़ा",
    "chip.penalty": "रिकॉर्ड पर जुर्माना",
    "hero.statBefore": "शिप किए गए स्नैपशॉट में,",
    "hero.statOf": "में से",
    "hero.statProjects": "प्रोजेक्टों की पूर्णता तिथि संशोधित हुई — माध्यिका बदलाव +",
    "hero.statMonths": "माह।",
    "hero.statSource": "स्रोत: AskRera MahaRERA डेटासेट (CC BY 4.0), दिनांक",
    "pill.nokey": "जांच के लिए API key की ज़रूरत नहीं",
    "pill.langs": "English · हिंदी · मराठी",
    "pill.android": "Android ऐप",
    "pill.print": "प्रिंट-तैयार साक्ष्य",
    "pill.mcp": "एजेंटों के लिए होस्टेड MCP",
    "hero.limits": "सामान्य जानकारी, कानूनी सलाह नहीं — महत्वपूर्ण बातें maharera.maha.gov.in पर जांचें।",
    "flow.b1": "आपका टैब",
    "flow.b2": "कोड जांचता है",
    "flow.b3": "एजेंट समझाता है",
    "flow.caption": "पेस्ट किए दस्तावेज़ इस टैब से बाहर नहीं जाते; सहकर्मी Clause Desk को केवल विषय जाता है।",
    "locality.heading": "इलाक़ा पल्स",
    "verify.heading": "रसीद सत्यापित करें",
    "verify.lead": "किसी भी ब्राउज़र से निर्यातित रसीद JSON पेस्ट करें — सत्यापन इस टैब में स्थानीय रूप से चलता है।",
    "verify.label": "रसीद JSON",
    "verify.button": "रसीद जांचें",
    "verify.honesty": "हैश-श्रृंखला छेड़छाड़-प्रमाण — कोई भी सत्यापित कर सकता है; यह हस्ताक्षर नहीं है।",
    "judges.heading": "न्यायाधीशों और डेवलपर्स के लिए:",
  },
  mr: {
    "nav.check": "प्रकल्प तपासा",
    "nav.add": "रजिस्ट्री मजकूर चिकटवा",
    "nav.compare": "तुलना करा",
    "nav.assistant": "सहाय्यकाला विचारा",
    "nav.receipts": "पावत्या",
    "nav.complaint": "तक्रारीचा मसुदा",
    "nav.calculators": "कॅल्क्युलेटर",
    "calculators.heading": "गृहकर्ज EMI कॅल्क्युलेटर",
    "builder.heading": "बिल्डर इतिहास",
    "builder.label": "बिल्डर / प्रवर्तकाचे नाव",
    "builder.button": "बिल्डर प्रोफाइल दाखवा",
    "caution.heading": "बुकिंगपूर्वी लक्षात घ्या",
    "persqft.heading": "किंमत प्रति कार्पेट चौरस फूट",
    "trend.heading": "शहर किंमत कल (NHB RESIDEX)",
    "asr.heading": "क्षेत्र मार्गदर्शक मूल्ये (रेडी रेकनर)",
    "complaint.heading": "MahaRERA तक्रारीचा मसुदा तयार करा",
    "hero.title": "बुकिंग करण्यापूर्वी वाचा — रजिस्ट्रीमध्ये खरोखर काय लिहिले आहे.",
    "hero.lead": "MahaRERA पृष्ठांवर दोन महत्त्वाच्या तारखा — मूळ आणि सुधारित पूर्णता तारीख — दाट PDF मध्ये लपलेल्या असतात. RERA Saathi त्या बाहेर काढतो, कोडमध्ये फरक मोजतो आणि स्रोतासह पुरावा दाखवतो. गुण नाहीत. निकाल नाही. फक्त खरेदीदाराने विचारायला हवे असे तथ्य.",
    "check.heading": "प्रकल्प तपासा",
    "check.label": "प्रकल्पाचे नाव, परिसर किंवा नोंदणी क्रमांक",
    "add.heading": "कोणताही खरा प्रकल्प तपासा: त्याचा रजिस्ट्री मजकूर चिकटवा",
    "compare.heading": "दोन प्रकल्पांची तुलना करा",
    "questions.heading": "प्रवर्तकाला विचारायचे प्रश्न",
    "receipts.heading": "सीलबंद तपासणी पावत्या",
    "assistant.heading": "RERA Saathi ला विचारा",
    "integrity.heading": "या साइटच्या प्रकाशित एजंट फायली तपासा",
    "lang.toggle": "Language / भाषा / भाषा",
    "chips.label": "उदाहरण वापरून पहा:",
    "chip.kk": "उदाहरण: KK Tathastu",
    "chip.extended": "वाढवलेली पूर्णता तारीख",
    "chip.overdue": "मुदत उलटलेला ताबा",
    "chip.penalty": "नोंदीवर दंड",
    "hero.statBefore": "शिप केलेल्या स्नॅपशॉटमध्ये,",
    "hero.statOf": "पैकी",
    "hero.statProjects": "प्रकल्पांची पूर्णता तारीख सुधारली — मध्यक बदल +",
    "hero.statMonths": "महिने.",
    "hero.statSource": "स्रोत: AskRera MahaRERA डेटासेट (CC BY 4.0), दिनांक",
    "pill.nokey": "तपासणीसाठी API key लागत नाही",
    "pill.langs": "English · हिंदी · मराठी",
    "pill.android": "Android ॲप",
    "pill.print": "छापण्यासाठी तयार पुरावा",
    "pill.mcp": "एजंटांसाठी होस्टेड MCP",
    "hero.limits": "सामान्य माहिती, कायदेशीर सल्ला नाही — महत्त्वाच्या गोष्टी maharera.maha.gov.in वर पडताळा.",
    "flow.b1": "तुमचा टॅब",
    "flow.b2": "कोड तपासतो",
    "flow.b3": "एजंट समजावतो",
    "flow.caption": "पेस्ट केलेली कागदपत्रे या टॅबबाहेर जात नाहीत; Clause Desk ला फक्त विषय जातो.",
    "locality.heading": "स्थानिक पल्स",
    "verify.heading": "पावती तपासा",
    "verify.lead": "कोणत्याही ब्राउझरमधून निर्यात केलेले पावती JSON पेस्ट करा — पडताळणी या टॅबमध्ये स्थानिकपणे चालते.",
    "verify.label": "पावती JSON",
    "verify.button": "पावती तपासा",
    "verify.honesty": "हॅश-साखळी छेडछाड-पुरावा — कोणीही तपासू शकतो; हे स्वाक्षरी नाही.",
    "judges.heading": "परीक्षकांसाठी व विकसकांसाठी:",
  },
};

export function normalizeLang(value) {
  return LANGUAGES.some((l) => l.code === value) ? value : "en";
}

/**
 * Apply a language to all [data-i18n] elements in a document.
 * @returns {string} the applied language code
 */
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

/** Persist + apply. Storage failures are ignored (in-memory only). */
export function setLang(lang, doc) {
  const code = applyI18n(doc, lang);
  try {
    globalThis.localStorage?.setItem(LS_LANG, code);
  } catch {
    /* private mode: language applies for this visit only */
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

/** Browser boot helper: apply stored language + wire toggle buttons. */
export function initI18n(doc = globalThis.document) {
  if (!doc) return "en";
  const code = applyI18n(doc, storedLang());
  doc.querySelectorAll?.("[data-lang-toggle]").forEach((btn) => {
    btn.addEventListener?.("click", () => setLang(btn.dataset.langToggle, doc));
  });
  return code;
}
