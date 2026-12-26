// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ENTITY_FORMS,
  ENTITY_MATRIX,
  matrixCites,
  normalizeCitation,
  resolveMatrix,
  unitIdFor,
} from "../dist/packages/index.js";

function makeEntry(id, track, over = {}) {
  return {
    id,
    cite: id,
    title: `Title for ${id}`,
    url: "https://content.leg.colorado.gov/example",
    retrieved: "2026-10-01",
    track,
    kind: "statute",
    source: "Official statute",
    ...over,
  };
}

test("every cell cites at least one statute in canonical spelling with zero em or en dashes", () => {
  assert.equal(ENTITY_FORMS.length, 3);
  assert.equal(ENTITY_MATRIX.length, 12);
  for (const factor of ENTITY_MATRIX) {
    for (const form of ENTITY_FORMS) {
      const cell = factor.cells[form.id];
      assert.ok(cell.cites.length > 0, `${factor.id} / ${form.id} cites nothing`);
      assert.doesNotMatch(cell.text, /[\u2013\u2014]/, `${factor.id} / ${form.id} has a dash`);
      for (const cite of cell.cites) {
        assert.equal(normalizeCitation(cite), cite, `${cite} is not canonical`);
        assert.ok(unitIdFor(cite), `${cite} has no unit id`);
      }
    }
  }
  assert.equal(new Set(ENTITY_MATRIX.map((factor) => factor.id)).size, ENTITY_MATRIX.length);
});

test("resolveMatrix leaves statutes undated when off and picks first part when on", () => {
  const off = resolveMatrix(null, "off");
  assert.equal(off.law, "off");
  assert.equal(off.total, matrixCites().length);
  assert.equal(off.cited, 0);
  assert.ok(
    off.factors.every((factor) =>
      ENTITY_FORMS.every((form) => factor.cells[form.id].cites.every((cite) => cite.law === null)),
    ),
  );

  const entries = [
    makeEntry("crs-7-90-501~2", "civil", { retrieved: "2026-10-09" }),
    makeEntry("crs-7-90-501~1", "civil", {
      retrieved: "2026-10-08",
      url: "https://content.leg.colorado.gov/crs-2025-title-07",
    }),
    makeEntry("usc-26-1202", "both", { retrieved: "2026-10-07" }),
    makeEntry("crs-7-80-714", "civil"),
  ];
  const on = resolveMatrix(new Map(entries.map((entry) => [entry.id, entry])), "on");
  assert.equal(on.cited, 2);
  const filings = on.factors.find((factor) => factor.id === "yearly-filings").cells["co-llc"].cites[0];
  assert.deepEqual([filings.cite, filings.law?.retrieved, filings.law?.url], [
    "C.R.S. § 7-90-501",
    "2026-10-08",
    entries[1].url,
  ]);
  const qsbs = on.factors.find((factor) => factor.id === "qsbs").cells["de-corp"].cites[0];
  assert.equal(qsbs.law?.retrieved, "2026-10-07");
  assert.deepEqual(
    on.forms.map((form) => form.name),
    ["Colorado LLC", "Colorado C corp", "Delaware C corp"],
  );
});
