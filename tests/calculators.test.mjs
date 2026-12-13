import { test } from "node:test";
import assert from "node:assert/strict";
import { emi, formatINR } from "../js/calculators.js";

test("EMI: standard case Rs10L at 10% for 5 years", () => {
  const r = emi(1000000, 10, 5);
  assert.equal(r.monthly, 21247);
  assert.equal(r.months, 60);
  assert.equal(r.totalPayable, 21247 * 60);
  assert.equal(r.totalInterest, 21247 * 60 - 1000000);
});

test("EMI: zero interest splits principal evenly", () => {
  const r = emi(120000, 0, 1);
  assert.equal(r.monthly, 10000);
  assert.equal(r.totalInterest, 0);
});

test("EMI: invalid inputs return null", () => {
  assert.equal(emi(0, 8, 20), null);
  assert.equal(emi(-5, 8, 20), null);
  assert.equal(emi(1000, -1, 20), null);
  assert.equal(emi(1000, 8, 0), null);
  assert.equal(emi("abc", 8, 20), null);
  assert.equal(emi(1000, 8, NaN), null);
});

test("EMI: larger loan sanity (Rs50L, 8.5%, 20y)", () => {
  const r = emi(5000000, 8.5, 20);
  assert.ok(r.monthly > 43000 && r.monthly < 44000, `monthly=${r.monthly}`);
  assert.equal(r.months, 240);
});

test("formatINR uses Indian grouping", () => {
  assert.equal(formatINR(21247), "₹21,247");
  assert.equal(formatINR(5000000), "₹50,00,000");
  assert.equal(formatINR(0), "₹0");
  assert.equal(formatINR("x"), "—");
});
