import { test } from "node:test";
import assert from "node:assert/strict";
import {
  perSqmToPerSqft,
  findAreas,
  guidanceForArea,
  guidanceForProject,
} from "../js/area-rates.js";
import { ASR_AREAS } from "../js/asr-data.js";

test("shipped ASR data contains Moshi, Borhadewadi, Wakad with sane ordering", () => {
  const names = ASR_AREAS.map((a) => a.area);
  for (const n of ["Moshi", "Borhadewadi", "Wakad", "Baner"]) assert.ok(names.includes(n), n);
  for (const a of ASR_AREAS) {
    assert.ok(a.rows.length >= 1, a.area);
    for (const r of a.rows) {
      if (r.residentialFlatsPerSqm && r.openLandPerSqm) {
        assert.ok(r.residentialFlatsPerSqm > r.openLandPerSqm, `${a.area}: residential > open land`);
      }
      if (r.shopsPerSqm && r.residentialFlatsPerSqm) {
        assert.ok(r.shopsPerSqm >= r.residentialFlatsPerSqm, `${a.area}: shops >= residential`);
      }
    }
  }
});

test("perSqmToPerSqft converts and validates", () => {
  assert.equal(perSqmToPerSqft(53030), 4927);
  assert.equal(perSqmToPerSqft(null), null);
  assert.equal(perSqmToPerSqft("x"), null);
});

test("findAreas matches area names and taluka, case-insensitive", () => {
  assert.deepEqual(findAreas("moshi").map((a) => a.area), ["Moshi"]);
  assert.ok(findAreas("MOSHI").length >= 1);
  assert.ok(findAreas("हवेली").length >= 5);
  assert.deepEqual(findAreas(""), []);
  assert.deepEqual(findAreas("nowherexyz"), []);
});

test("guidanceForArea returns per-sqft range and disclaimer", () => {
  const g = guidanceForArea("Moshi");
  assert.ok(g);
  assert.equal(g.area, "Moshi");
  assert.ok(g.residentialFlatsPerSqft.min >= 4800 && g.residentialFlatsPerSqft.max <= 6200);
  assert.equal(g.residentialFlatsPerSqm.min, 52240);
  assert.match(g.disclaimer, /NOT|not a market price|guidance/i);
  assert.equal(guidanceForArea("nowherexyz"), null);
});

test("guidanceForProject matches KK Tathastu to Borhadewadi/Moshi locality", () => {
  const kkLike = { name: "K K Tathastu", locality: "Borhadewadi, Moshi", taluka: "Haveli" };
  const g = guidanceForProject(kkLike);
  assert.ok(g);
  assert.ok(["Borhadewadi", "Moshi"].includes(g.area), g.area);
  assert.equal(guidanceForProject({ name: "Unrelated", locality: "Nowhere", taluka: "Elsewhere" }), null);
  assert.equal(guidanceForProject(null), null);
});
