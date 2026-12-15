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

test("guidance excludes the eASR sample row for every shipped area", () => {
  // The portal's grid ships a demo row (rates 3-7). Rendered as guidance it
  // shows up as "Rs 0 / sq ft", so ranges and rows must drop implausible rates.
  for (const name of ["Baner", "Kharadi", "Wakad"]) {
    const g = guidanceForArea(name);
    assert.ok(g, name);
    assert.ok(g.residentialFlatsPerSqft.min > 0, `${name}: min per sqft > 0`);
    assert.ok(g.residentialFlatsPerSqm.min >= 1000, `${name}: min per sqm >= 1000`);
  }
  for (const area of ASR_AREAS) {
    const g = guidanceForArea(area.area);
    if (!g) continue;
    assert.ok(g.residentialFlatsPerSqm.min >= 1000, `${area.area}: min per sqm >= 1000`);
    assert.equal(g.subZones, g.rows.length, `${area.area}: subZones counts sane rows`);
    for (const r of g.rows) {
      assert.ok(
        typeof r.residentialFlatsPerSqm === "number" && r.residentialFlatsPerSqm >= 1000,
        `${area.area}: junk row returned (${r.subdivision})`,
      );
    }
  }
});

test("guidanceForProject matches KK Tathastu to Borhadewadi/Moshi locality", () => {
  const kkLike = { name: "K K Tathastu", locality: "Borhadewadi, Moshi", taluka: "Haveli" };
  const g = guidanceForProject(kkLike);
  assert.ok(g);
  assert.ok(["Borhadewadi", "Moshi"].includes(g.area), g.area);
  assert.equal(guidanceForProject({ name: "Unrelated", locality: "Nowhere", taluka: "Elsewhere" }), null);
  assert.equal(guidanceForProject(null), null);
});
