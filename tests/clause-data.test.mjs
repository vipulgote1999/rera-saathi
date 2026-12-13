import { test } from "node:test";
import assert from "node:assert/strict";
import { CLAUSES, listClauses, explainClause } from "../peer/js/clause-data.js";

test("library has at least 10 clauses, every entry complete", () => {
  assert.ok(CLAUSES.length >= 10);
  for (const c of CLAUSES) {
    assert.ok(c.id && c.title && c.plainWords && c.watchFor && c.sourceNote, c.id);
    assert.ok(c.keywords.length >= 2, c.id);
  }
});

test("listClauses exposes titles and ids only", () => {
  const list = listClauses();
  assert.equal(list.length, CLAUSES.length);
  assert.ok(list.every((c) => c.id && c.title));
});

test("explainClause matches possession, carpet area, parking topics", () => {
  assert.equal(explainClause("possession date").matched[0].id, "possession_date");
  assert.ok(explainClause("What does carpet area mean?").matched.some((c) => c.id === "carpet_area"));
  assert.ok(explainClause("car parking charges").matched.some((c) => c.id === "parking"));
  for (const t of ["possession date", "carpet area"]) {
    const r = explainClause(t);
    assert.equal(r.ok, true);
    assert.match(r.note, /not legal advice/i);
  }
});

test("explainClause refuses unknown topics and empty input with reasons", () => {
  const unknown = explainClause("quantum flux capacitor indemnity");
  assert.equal(unknown.ok, false);
  assert.match(unknown.note, /Available topics/);
  assert.equal(explainClause("").ok, false);
  assert.equal(explainClause(null).ok, false);
});

test("explainClause can return multiple matches, capped at 3", () => {
  const r = explainClause("possession delay interest and extension");
  assert.ok(r.ok);
  assert.ok(r.matched.length <= 3);
});
