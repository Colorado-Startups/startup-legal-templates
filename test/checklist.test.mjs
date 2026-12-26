// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import {
  BASELINE,
  buildChecklist,
  checklistSummary,
  parseMatchInput,
} from "../dist/packages/index.js";

const ROOT = resolve(import.meta.dirname, "..");
const CORP = { entityType: "delaware-c-corporation", formationDate: "2026-02-10" };
const NONE = { entityType: null, formationDate: null };
const TODAY = "2026-11-01";

let next = 0;
function match(itemId, over = {}) {
  next += 1;
  return {
    id: `m${next}`,
    item_id: itemId,
    document_id: `doc-${next}`,
    name: `Harbor ${next}.pdf`,
    folder: "Company",
    source: "mirror",
    control_seq: null,
    removed_at: null,
    signed: "yes",
    doc_date: null,
    next_date: null,
    parties: null,
    amount: null,
    matched_by: "founder@example.test",
    ...over,
  };
}

function item(company, id, matches = [], today = TODAY) {
  const found = buildChecklist(company, matches, [], today).items.find((each) => each.id === id);
  assert.ok(found, id);
  return found;
}

const dates = (served) => served.dates.map((date) => date.date);

test("BASELINE carries all 118 items matching docs/checklist/baseline.toml ids", () => {
  assert.equal(BASELINE.items.length, 118);
  const toml = readFileSync(resolve(ROOT, "docs/checklist/baseline.toml"), "utf8");
  const blocks = toml.split(/^\[\[item\]\]\s*$/m).slice(1);
  assert.equal(blocks.length, 118);
  const tomlIds = blocks.map((block) => {
    const m = /^id\s*=\s*"([^"]+)"/m.exec(block);
    assert.ok(m, "missing id in [[item]] block");
    return m[1];
  });
  assert.deepEqual(
    BASELINE.items.map((entry) => entry.id),
    tomlIds,
  );
  assert.equal(new Set(tomlIds).size, 118);
});

test("83(b): 30 days after each transfer, in calendar days", () => {
  const planted = item(
    CORP,
    "founders.section-83b-election",
    [match("founders.stock-purchase-agreement", { doc_date: "2027-01-15" })],
    "2027-01-20",
  );
  assert.deepEqual(dates(planted), ["2027-02-14"]);
  assert.match(planted.dates[0]?.basis ?? "", /^30 days after 2027-01-15, the transfer date/);
  const stock = [
    match("founders.stock-purchase-agreement", { doc_date: "2026-10-20" }),
    match("founders.stock-purchase-agreement", { doc_date: "2026-10-22" }),
  ];
  assert.deepEqual(dates(item(CORP, "founders.section-83b-election", stock)), ["2026-11-19", "2026-11-21"]);
  assert.match(
    item(CORP, "founders.section-83b-election", [match("founders.stock-purchase-agreement")]).dateHint ?? "",
    /Add the date on/,
  );
  assert.match(planted.deadline ?? "", /weekend or legal holiday moves to the next business day/);
});

test("83(b): signed is not filed and late filings are flagged", () => {
  const agreement = match("founders.stock-purchase-agreement", { doc_date: "2026-10-20" });
  const election = (over) =>
    item(CORP, "founders.section-83b-election", [agreement, match("founders.section-83b-election", over)]);
  const undated = election({ signed: "yes" });
  assert.equal(undated.status, "check");
  assert.deepEqual(undated.dates.map((date) => date.state), ["soon"]);
  const filed = election({ signed: "yes", doc_date: "2026-10-25" });
  assert.equal(filed.status, "in_place");
  assert.deepEqual(filed.dates.map((date) => date.state), ["done"]);
  const late = item(CORP, "founders.section-83b-election", [
    match("founders.stock-purchase-agreement", { doc_date: "2026-01-20" }),
    match("founders.section-83b-election", { doc_date: "2026-10-01" }),
  ]);
  assert.equal(late.status, "check");
  assert.equal(late.dates[0]?.state, "late");
  assert.match(late.dates[0]?.basis ?? "", /Filed 2026-10-01, after this date\./);
});

test("83(b) with two founders never marks done when ambiguous", () => {
  const agreements = [
    match("founders.stock-purchase-agreement", { doc_date: "2026-10-20" }),
    match("founders.stock-purchase-agreement", { doc_date: "2026-10-22" }),
  ];
  const elections = (...days) =>
    item(CORP, "founders.section-83b-election", [
      ...agreements,
      ...days.map((doc_date) => match("founders.section-83b-election", { doc_date })),
    ]);
  const twice = elections("2026-10-25", "2026-10-25");
  assert.equal(twice.status, "check");
  assert.deepEqual(twice.dates.map((date) => date.state), ["check", "soon"]);
  const distinct = elections("2026-10-25", "2026-10-26");
  assert.equal(distinct.status, "check");
  assert.deepEqual(distinct.dates.map((date) => date.state), ["check", "check"]);
  assert.match(distinct.dateHint ?? "", /can't tell whose filing is whose/);
});

test("Form D, 409A, yearly filings, and Colorado periodic report windows", () => {
  const safes = [
    match("financing.safe", { doc_date: "2026-10-22" }),
    match("financing.safe", { doc_date: "2026-10-20" }),
  ];
  assert.deepEqual(dates(item(CORP, "financing.form-d-and-state-notices", safes)), ["2026-11-04"]);

  const valuation = (...days) =>
    item(
      CORP,
      "equity.section-409a-valuation",
      days.map((doc_date) => match("equity.section-409a-valuation", { doc_date })),
    );
  assert.deepEqual(dates(valuation("2025-12-15", "2026-01-31")), ["2027-01-31"]);
  assert.deepEqual(dates(valuation("2024-02-29")), ["2025-02-28"]);

  const tax = (today, matches = []) =>
    item(CORP, "compliance-and-governance.delaware-franchise-tax", matches, today);
  assert.equal(tax("2026-11-01").status, "not_yet");
  assert.deepEqual(dates(tax("2026-11-01")), ["2027-03-01"]);
  assert.equal(tax("2027-03-02").status, "missing");

  const report = (formationDate, today) =>
    item({ entityType: "colorado-corporation", formationDate }, "compliance-and-governance.colorado-periodic-report", [], today);
  assert.deepEqual(
    report("2025-06-15", "2026-05-01").dates.map((date) => [date.opens, date.date]),
    [["2026-04-01", "2026-08-31"]],
  );
  assert.deepEqual(
    report("2024-12-05", "2026-02-10").dates.map((date) => [date.opens, date.date]),
    [["2025-10-01", "2026-02-28"]],
  );
});

test("stage progression, input validation, template filtering, and checklistSummary", () => {
  const status = (id, matches = [], company = NONE) =>
    buildChecklist(company, matches, [], TODAY).items.find((each) => each.id === id)?.status;
  assert.equal(status("founders.founder-agreement"), "missing");
  assert.equal(status("financing.safe"), "not_yet");
  assert.equal(status("formation.bylaws"), "if_applies");
  assert.equal(status("formation.bylaws", [], CORP), "missing");

  const input = (over, itemId = "formation.bylaws") =>
    parseMatchInput({ itemId, documentId: "doc-1", ...over }, TODAY);
  assert.deepEqual(input({ date: "2026-02-30" }), { ok: false, field: "date" });
  assert.deepEqual(input({ date: "2027-10-20" }, "founders.section-83b-election"), { ok: false, field: "date" });
  assert.equal(input({ date: "2026-11-01" }, "founders.section-83b-election").ok, true);

  const view = buildChecklist(CORP, [], [], TODAY);
  const summary = checklistSummary(view);
  assert.equal(summary.entityLabel, "Delaware C corporation");
  assert.ok(summary.nextDates.length <= 5);
});
