import { test } from "node:test";
import assert from "node:assert/strict";
import { STRINGS, LANGUAGES, applyI18n, normalizeLang } from "../peer/js/i18n.js";
import { STRINGS as MAIN_STRINGS } from "../js/i18n.js";

test("peer locales have identical non-empty key sets", () => {
  const enKeys = Object.keys(STRINGS.en).sort();
  assert.ok(enKeys.length >= 8);
  for (const lang of ["hi", "mr"]) {
    assert.deepEqual(Object.keys(STRINGS[lang]).sort(), enKeys, lang);
  }
  for (const dict of Object.values(STRINGS)) {
    for (const [k, v] of Object.entries(dict)) assert.ok(v.trim().length > 0, k);
  }
});

test("peer Hindi/Marathi hero titles differ from English and each other", () => {
  assert.notEqual(STRINGS.hi["hero.title"], STRINGS.en["hero.title"]);
  assert.notEqual(STRINGS.mr["hero.title"], STRINGS.en["hero.title"]);
  assert.notEqual(STRINGS.hi["hero.title"], STRINGS.mr["hero.title"]);
});

test("peer applyI18n sets text, lang attr, toggle state", () => {
  const nodes = [{ dataset: { i18n: "hero.title" }, textContent: "old" }];
  const toggles = [
    { dataset: { langToggle: "en" }, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } },
    { dataset: { langToggle: "mr" }, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } },
  ];
  const doc = {
    documentElement: {},
    querySelectorAll(sel) {
      if (sel === "[data-i18n]") return nodes;
      if (sel === "[data-lang-toggle]") return toggles;
      return [];
    },
  };
  assert.equal(applyI18n(doc, "mr"), "mr");
  assert.equal(nodes[0].textContent, STRINGS.mr["hero.title"]);
  assert.equal(doc.documentElement.lang, "mr");
  assert.equal(toggles[1].attrs["aria-pressed"], "true");
});

test("main and peer share the same language codes", () => {
  assert.deepEqual(LANGUAGES.map((l) => l.code), ["en", "hi", "mr"]);
  assert.ok(MAIN_STRINGS.en["hero.title"]);
  assert.equal(normalizeLang("xx"), "en");
});
