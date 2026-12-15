import { test } from "node:test";
import assert from "node:assert/strict";
import { statSync } from "node:fs";
import { parseCsv, mapRow, selectRows, parseBuildArgs } from "../tools/build-snapshot.mjs";

import {
  decodeSnapshotRow,
  loadSnapshot,
  mergedProjects,
  findIn,
  PROJECTS,
} from "../js/registry-data.js";
import { SNAPSHOT_META } from "../js/snapshot-data.js";

const EXPECTED_DISTRICTS = ["Pune", "Thane", "Mumbai Suburban", "Raigarh", "Nashik"];


const CSV = [
  "rera_id,project_name,promoter_name,project_type,status,district,taluka,pincode,registration_date,original_completion,proposed_completion,total_units,as_of",
  'P52100000168,"DWARKA PROJECT2, PHASE B",Some Builders LLP,Residential,ongoing_extended,Pune,Haveli,411001,2019-12-31,2019-12-31,2027-12-31,120,2026-12-11',
  "P52100080148,K K TATHASTU,Vrunda Skyscrapers,Others,ongoing,Pune,Haveli,412105,2025-05-02,2035-12-31,2036-04-30,455,2026-12-11",
  "PC1260002400070,Some PC Project,X,Residential,ongoing,Pune,Haveli,411001,2024-01-01,2026-01-01,2027-01-01,10,2026-12-11",
  "P51900070002,Lakeview Heights,Y,Residential,completed,Mumbai Suburban,Andheri,400053,2020-01-01,2022-01-01,2022-06-01,50,2026-12-11",
].join("\n");

test("parseCsv handles quoted commas", () => {
  const { objects } = parseCsv(CSV);
  assert.equal(objects.length, 4);
  assert.equal(objects[0].project_name, "DWARKA PROJECT2, PHASE B");
});

test("mapRow maps statuses and rejects PC-prefixed ids", () => {
  const { objects } = parseCsv(CSV);
  const t = mapRow(objects[0]);
  assert.equal(t[0], "P52100000168");
  assert.equal(t[3], 1); // ongoing_extended
  assert.equal(mapRow(objects[2]), null); // PC126... not a P5 registration
  assert.equal(mapRow({ ...objects[0], status: "mystery" }), null);
});

test("selectRows filters district and excludes curated regNos", () => {
  const { objects } = parseCsv(CSV);
  const { rows, skippedExcluded } = selectRows(objects, ["Pune"], new Set(["P52100080148"]));
  assert.equal(rows.length, 1);
  assert.equal(rows[0][0], "P52100000168");
  assert.equal(skippedExcluded, 1);
});

test("parseBuildArgs accepts both --districts <list> and --districts=<list>", () => {
  const space = parseBuildArgs(["/tmp/x.csv", "--districts", "Pune,Thane", "--out", "/tmp/out.js"]);
  assert.equal(space.csvPath, "/tmp/x.csv");
  assert.deepEqual(space.districts, ["Pune", "Thane"]);
  assert.equal(space.out, "/tmp/out.js");

  const equals = parseBuildArgs(["--districts=Pune,Thane", "/tmp/y.csv"]);
  assert.equal(equals.csvPath, "/tmp/y.csv");
  assert.deepEqual(equals.districts, ["Pune", "Thane"]);
  assert.equal(equals.out, "js/snapshot-data.js");

  // A flag with no value keeps its default and does not eat the CSV path.
  const noValue = parseBuildArgs(["/tmp/z.csv", "--out"]);
  assert.equal(noValue.csvPath, "/tmp/z.csv");
  assert.equal(noValue.out, "js/snapshot-data.js");
});

test("decodeSnapshotRow maps status codes to display labels", () => {
  const rec = decodeSnapshotRow(
    ["P52100000168", "DWARKA", "Some Builders", 1, "Pune", "Haveli", "2019-12-31", "2019-12-31", "2027-12-31", "Residential", 120],
    "src",
  );
  assert.equal(rec.status, "Active"); // ongoing_extended displays Active (dates carry the finding)
  assert.equal(rec.completionRevised, "2027-12-31");
  assert.equal(rec.landAreaSqm, null);
  assert.equal(rec.expanded, true);
  const lapsed = decodeSnapshotRow(["P52100000001", "X", "Y", 3, "Pune", "Haveli", null, null, null, null, null], "src");
  assert.equal(lapsed.status, "Lapsed");
});

test("generated snapshot loads and merges behind built-ins", async () => {
  const records = await loadSnapshot();
  assert.ok(records.length > 10000, `snapshot rows: ${records.length}`);
  assert.equal(records.length, SNAPSHOT_META.count);
  const merged = mergedProjects();
  // KK curated record wins and appears exactly once.
  const kk = merged.filter((p) => p.regNo === "P52100080148");
  assert.equal(kk.length, 1);
  assert.equal(kk[0].landAreaSqm, 25412);
  // A snapshot-only Pune project resolves through the merged list.
  const dwarka = findIn(merged, "P52100000168");
  assert.ok(dwarka, "snapshot project found");
  assert.equal(dwarka.status, "Active");
  assert.equal(merged.length, PROJECTS.length + records.length);
});

test("snapshot meta pins the widened district set and the lazy-chunk budget", async () => {
  const records = await loadSnapshot();
  assert.deepEqual(SNAPSHOT_META.districts, EXPECTED_DISTRICTS);
  assert.equal(SNAPSHOT_META.count, records.length);
  assert.ok(records.length > 12963, `wider than the Pune-only chunk: ${records.length}`);
  const present = new Set(records.map((r) => r.district));
  for (const d of EXPECTED_DISTRICTS) assert.ok(present.has(d), `district present: ${d}`);
  assert.ok(!present.has("Nagpur"), "next district by count stays out to respect the budget");
  const bytes = statSync(new URL("../js/snapshot-data.js", import.meta.url)).size;
  assert.ok(bytes <= 6_000_000, `lazy chunk bytes: ${bytes}`);
});

test("snapshot-only rows from widened districts resolve; KK still supersedes", async () => {
  const merged = mergedProjects();
  await loadSnapshot();
  const thane = findIn(mergedProjects(), "P51700000001"); // Mayfair Vishwaraja, Thane — not curated
  assert.ok(thane, "Thane snapshot record found");
  assert.equal(thane.district, "Thane");
  assert.equal(thane.expanded, true);
  assert.deepEqual(
    merged.filter((p) => p.regNo === "P52100080148").map((p) => p.landAreaSqm),
    [25412],
  );
});

