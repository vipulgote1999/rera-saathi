import { test } from "node:test";
import assert from "node:assert/strict";
import { clauseIdFromSearch, CLAUSES } from "../peer/js/clause-data.js";

test("clauseIdFromSearch returns a valid clause id", () => {
  assert.equal(clauseIdFromSearch("?clause=possession_date"), "possession_date");
  assert.equal(clauseIdFromSearch("clause=carpet_area"), "carpet_area");
  assert.equal(clauseIdFromSearch("?x=1&clause=parking"), "parking");
});

test("clauseIdFromSearch rejects unknown/missing values", () => {
  assert.equal(clauseIdFromSearch("?clause=no_such_clause"), null);
  assert.equal(clauseIdFromSearch("?clause="), null);
  assert.equal(clauseIdFromSearch(""), null);
  assert.equal(clauseIdFromSearch(undefined), null);
  assert.equal(clauseIdFromSearch(null), null);
});

test("every library clause id is addressable by deep link", () => {
  for (const c of CLAUSES) {
    assert.equal(clauseIdFromSearch(`?clause=${c.id}`), c.id);
  }
});
