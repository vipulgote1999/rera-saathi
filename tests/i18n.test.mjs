import { test } from "node:test";
import assert from "node:assert/strict";
import { STRINGS, LANGUAGES, applyI18n, normalizeLang } from "../js/i18n.js";

test("all locales have identical, non-empty key sets", () => {
  const enKeys = Object.keys(STRINGS.en).sort();
  assert.ok(enKeys.length >= 12);
  for (const lang of ["hi", "mr"]) {
    assert.deepEqual(Object.keys(STRINGS[lang]).sort(), enKeys, lang);
  }
  for (const dict of Object.values(STRINGS)) {
    for (const [k, v] of Object.entries(dict)) assert.ok(v.trim().length > 0, k);
  }
});

test("Hindi and Marathi are actually translated (not copies of English)", () => {
  assert.notEqual(STRINGS.hi["hero.title"], STRINGS.en["hero.title"]);
  assert.notEqual(STRINGS.mr["hero.title"], STRINGS.en["hero.title"]);
  assert.notEqual(STRINGS.hi["hero.title"], STRINGS.mr["hero.title"]);
});

test("applyI18n sets text, lang attr, and toggle pressed state", () => {
  const nodes = [
    { dataset: { i18n: "hero.title" }, textContent: "old" },
    { dataset: { i18n: "nav.check" }, textContent: "old" },
  ];
  const toggles = [
    { dataset: { langToggle: "en" }, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } },
    { dataset: { langToggle: "hi" }, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } },
  ];
  const doc = {
    documentElement: {},
    querySelectorAll(sel) {
      if (sel === "[data-i18n]") return nodes;
      if (sel === "[data-lang-toggle]") return toggles;
      return [];
    },
  };
  assert.equal(applyI18n(doc, "hi"), "hi");
  assert.equal(nodes[0].textContent, STRINGS.hi["hero.title"]);
  assert.equal(doc.documentElement.lang, "hi");
  assert.equal(toggles[1].attrs["aria-pressed"], "true");
  assert.equal(toggles[0].attrs["aria-pressed"], "false");
});

test("normalizeLang falls back to en for unknown codes", () => {
  assert.equal(normalizeLang("mr"), "mr");
  assert.equal(normalizeLang("fr"), "en");
  assert.equal(normalizeLang(undefined), "en");
  assert.deepEqual(LANGUAGES.map((l) => l.code), ["en", "hi", "mr"]);
});
