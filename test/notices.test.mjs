// SPDX-License-Identifier: Apache-2.0

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  PRODUCT_NOTICES,
  THIRD_PARTY_FORM_LICENSES,
  checkBannedLookupTerms,
  formatTemplateFooter,
  isDisallowedAssistantName,
  validateTemplateHeader,
} from "../dist/packages/index.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PRODUCT_NOTICES_MD = fs.readFileSync(
  path.join(ROOT, "docs/legal/product-notices.md"),
  "utf8",
);
const TEMPLATES_LICENSE = fs.readFileSync(
  path.join(ROOT, "templates/LICENSE"),
  "utf8",
);
const BUNDLED_FORMS_MD = fs.readFileSync(
  path.join(ROOT, "bundled-forms.md"),
  "utf8",
);

test("every exported notice appears verbatim inside docs/legal/product-notices.md", () => {
  const strings = [
    PRODUCT_NOTICES.shortLine,
    PRODUCT_NOTICES.compactLabel,
    PRODUCT_NOTICES.notALawyerReply,
    ...Object.values(PRODUCT_NOTICES.fullNoticeSections),
    PRODUCT_NOTICES.taxLawDisclosure,
    PRODUCT_NOTICES.investmentAdviceDisclosure,
    PRODUCT_NOTICES.arithmeticDisclosure,
    PRODUCT_NOTICES.templateFooterPattern,
    PRODUCT_NOTICES.templateLicenceLine,
    PRODUCT_NOTICES.nonCompeteWarning,
    PRODUCT_NOTICES.deadlineWarning,
    ...PRODUCT_NOTICES.connectorInstructions,
  ];
  for (const snippet of strings) {
    assert.ok(
      PRODUCT_NOTICES_MD.includes(snippet),
      `Notice snippet not found verbatim in product-notices.md: ${snippet}`,
    );
  }
});

test("exported notices and third-party license records are deeply frozen", () => {
  assert.throws(() => {
    PRODUCT_NOTICES.shortLine = "mutated";
  }, TypeError);
  assert.throws(() => {
    PRODUCT_NOTICES.fullNoticeSections.whatItIs = "mutated";
  }, TypeError);
  assert.throws(() => {
    PRODUCT_NOTICES.connectorInstructions.push("extra");
  }, TypeError);
  assert.throws(() => {
    THIRD_PARTY_FORM_LICENSES["yc-safe"].allowCc0Relicensing = true;
  }, TypeError);
  for (const entry of Object.values(THIRD_PARTY_FORM_LICENSES)) {
    assert.equal(entry.allowCc0Relicensing, false);
  }
});

test("validateTemplateHeader enforces exact licenses and law-check dates", () => {
  const valid = validateTemplateHeader({
    id: "colorado-llc-articles",
    title: "Colorado LLC articles of organization",
    licence: "CC0-1.0",
    date_checked: "2026-11-02",
    path: "founders",
    entity: ["colorado-llc"],
  });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, []);

  const missingDate = validateTemplateHeader({
    id: "safe-note",
    title: "SAFE note",
    licence: "CC0-1.0",
    path: "raise",
    entity: ["delaware-corporation"],
  });
  assert.equal(missingDate.valid, false);
  assert.ok(missingDate.errors.some((e) => e.includes("date_checked")));

  const badDate = validateTemplateHeader({
    id: "safe-note",
    title: "SAFE note",
    licence: "CC0-1.0",
    date_checked: "11/02/2026",
    path: "raise",
    entity: ["delaware-corporation"],
  });
  assert.equal(badDate.valid, false);

  const relicenseYc = validateTemplateHeader({
    id: "yc-safe-cap",
    title: "YC Post-Money SAFE",
    licence: "CC0-1.0",
    date_checked: "2026-11-02",
    path: "raise",
    entity: ["delaware-corporation"],
    thirdPartyFormId: "yc-safe",
  });
  assert.equal(relicenseYc.valid, false);
  assert.ok(relicenseYc.errors.some((e) => e.includes("cannot be re-licensed under CC0")));

  const validThirdParty = validateTemplateHeader({
    id: "common-paper-mnda",
    title: "Common Paper Mutual NDA",
    licence: "CC-BY-4.0",
    date_checked: "2026-11-02",
    path: "founders",
    entity: ["colorado-llc", "delaware-corporation"],
    thirdPartyFormId: "common-paper-nda",
  });
  assert.equal(validThirdParty.valid, true);

  const seriesSeedNoAttribution = validateTemplateHeader({
    id: "series-seed-co",
    title: "Series Seed Colorado",
    licence: "CC0-1.0",
    date_checked: "2026-11-02",
    path: "raise",
    entity: ["colorado-corporation"],
    thirdPartyFormId: "series-seed",
  });
  assert.equal(seriesSeedNoAttribution.valid, false);

  const seriesSeedWrongLicense = validateTemplateHeader({
    id: "series-seed-co",
    title: "Series Seed Colorado",
    licence: "MIT (Series Seed)",
    date_checked: "2026-11-02",
    path: "raise",
    entity: ["colorado-corporation"],
    thirdPartyFormId: "series-seed",
  });
  assert.equal(seriesSeedWrongLicense.valid, false);

  const unknownThirdParty = validateTemplateHeader({
    id: "yc-safe-typo",
    title: "YC SAFE typo",
    licence: "CC0-1.0",
    date_checked: "2026-11-02",
    path: "raise",
    entity: ["delaware-corporation"],
    thirdPartyFormId: "yc-safes",
  });
  assert.equal(unknownThirdParty.valid, false);
  assert.ok(unknownThirdParty.errors.some((e) => e.includes("unknown thirdPartyFormId")));

  const impossibleDate = validateTemplateHeader({
    id: "safe-note",
    title: "SAFE note",
    licence: "CC0-1.0",
    date_checked: "2026-02-30",
    path: "raise",
    entity: ["delaware-corporation"],
  });
  assert.equal(impossibleDate.valid, false);
});

test("validateTemplateHeader enforces exact upstream licenses for every known thirdPartyFormId", () => {
  const base = {
    id: "third-party-form",
    title: "Third-Party Form",
    date_checked: "2026-11-02",
    path: "raise",
    entity: ["delaware-corporation"],
  };

  for (const entry of Object.values(THIRD_PARTY_FORM_LICENSES)) {
    const res = validateTemplateHeader({
      ...base,
      licence: entry.spdxOrLicense,
      thirdPartyFormId: entry.id,
    });
    assert.equal(res.valid, true, `${entry.id} canonical spdxOrLicense failed: ${res.errors.join("; ")}`);
  }

  const accepted = [
    ["yc-safe", "CC-BY-ND-4.0"],
    ["yc-safe", "CC BY-ND 4.0"],
    ["common-paper-nda", "CC-BY-4.0"],
    ["common-paper-nda", "CC BY 4.0"],
    ["irs-forms", "17 U.S.C. 105"],
    ["irs-forms", "17 U.S.C. 105 (federal work, no copyright)"],
    ["series-seed", "CC0-1.0 (upstream README grant)"],
    ["series-seed", "CC0 (Series Seed 3.2)"],
  ];
  for (const [thirdPartyFormId, licence] of accepted) {
    const res = validateTemplateHeader({ ...base, thirdPartyFormId, licence });
    assert.equal(res.valid, true, `expected ${thirdPartyFormId} + ${licence} to pass: ${res.errors.join("; ")}`);
  }

  const rejected = [
    ["yc-safe", "MIT"],
    ["yc-safe", "CC-BY-4.0"],
    ["yc-safe", "CC0-1.0"],
    ["common-paper-nda", "Proprietary"],
    ["common-paper-nda", "CC-BY-ND-4.0"],
    ["common-paper-nda", "CC0-1.0"],
    ["irs-forms", "Apache-2.0"],
    ["irs-forms", "MIT"],
    ["irs-forms", "CC0-1.0"],
    ["series-seed", "CC0-1.0"],
    ["series-seed", "CC0-2.0 (Series Seed)"],
    ["series-seed", "CC0-1.1 (Series Seed)"],
    ["series-seed", "MIT (Series Seed)"],
  ];
  for (const [thirdPartyFormId, licence] of rejected) {
    const res = validateTemplateHeader({ ...base, thirdPartyFormId, licence });
    assert.equal(res.valid, false, `expected ${thirdPartyFormId} + ${licence} to fail`);
  }
});

test("formatTemplateFooter produces valid removable A5 footer", () => {
  assert.equal(
    formatTemplateFooter("safe-draft", "v1.0", "2026-11-02"),
    "Legallas template safe-draft v1.0. Law checked 2026-11-02. Not reviewed by a lawyer. Have your own lawyer review. Delete this line before signing.",
  );
  assert.throws(() => formatTemplateFooter("Bad ID", "v1", "2026-11-02"), TypeError);
  assert.throws(() => formatTemplateFooter("safe-draft", "v1", "2026-11"), TypeError);
});

test("checkBannedLookupTerms and isDisallowedAssistantName catch prohibited terms", () => {
  assert.deepEqual(
    checkBannedLookupTerms("This record is clear and safe with no red flags."),
    ["clear", "safe", "no red flags"],
  );
  assert.deepEqual(
    checkBannedLookupTerms("Record listed under the spelling searched on 2026-11-02."),
    [],
  );

  // Approved A9 "Nothing listed." text containing exact mandatory disclaimer
  const nothingListed =
    'Nothing listed. SEC EDGAR showed nothing for "Harbor Labs LLC" on 2026-11-02. That means only that this search of this source, with this spelling, came back empty. It doesn\'t clear anyone.';
  assert.deepEqual(checkBannedLookupTerms(nothingListed), []);

  // Mandatory disclaimer never exempts other judgmental uses of "clear"
  assert.deepEqual(
    checkBannedLookupTerms("It doesn't clear anyone. The founder is clear."),
    ["clear"],
  );
  assert.deepEqual(
    checkBannedLookupTerms("This does not clear anyone."),
    ["clear"],
  );

  // Conditional "good standing"
  assert.deepEqual(
    checkBannedLookupTerms("The company is in good standing."),
    ["good standing"],
  );
  assert.deepEqual(
    checkBannedLookupTerms('Source\'s words: "Good Standing".'),
    ["good standing"],
  );
  assert.deepEqual(
    checkBannedLookupTerms('"Good standing" as of 2026-11-02.'),
    ["good standing"],
  );
  assert.deepEqual(
    checkBannedLookupTerms('Colorado Secretary of State "Good Standing" on 2026-99-99.'),
    ["good standing"],
  );
  assert.deepEqual(
    checkBannedLookupTerms("Colorado SOS shows good standing as of 2026-11-02."),
    ["good standing"],
  );
  assert.deepEqual(
    checkBannedLookupTerms(
      'Colorado Secretary of State lists a record under "Harbor Labs LLC" as of 2026-11-02. Source\'s words: "Good Standing".',
    ),
    [],
  );
  assert.deepEqual(
    checkBannedLookupTerms(
      'Colorado Secretary of State lists a record as of 2026-11-02. Source\'s words: "Good Standing". That means good standing.',
    ),
    ["good standing"],
  );

  // Conditional "not registered"
  assert.deepEqual(
    checkBannedLookupTerms("Harbor Labs is not registered."),
    ["not registered"],
  );
  assert.deepEqual(
    checkBannedLookupTerms("SEC EDGAR shows not registered."),
    ["not registered"],
  );
  assert.deepEqual(
    checkBannedLookupTerms('"Harbor Labs LLC" is not registered.'),
    ["not registered"],
  );
  assert.deepEqual(
    checkBannedLookupTerms('The source says "Harbor Labs LLC" is not registered.'),
    ["not registered"],
  );
  assert.deepEqual(
    checkBannedLookupTerms('In Delaware, "Harbor Labs LLC" is not registered.'),
    ["not registered"],
  );
  assert.deepEqual(
    checkBannedLookupTerms(
      'SEC EDGAR showed not registered for spelling "Harbor Labs LLC". The founder is not registered.',
    ),
    ["not registered"],
  );
  assert.deepEqual(
    checkBannedLookupTerms('SEC EDGAR showed not registered for spelling "Harbor Labs LLC".'),
    [],
  );
  assert.deepEqual(
    checkBannedLookupTerms(
      'Custom Registry showed not registered for "Harbor Labs LLC".',
      { source: "Custom Registry", spelling: "Harbor Labs LLC" },
    ),
    [],
  );
  assert.deepEqual(
    checkBannedLookupTerms(
      "Custom Registry showed not registered.",
      { source: "Custom Registry", spelling: "Harbor Labs LLC" },
    ),
    ["not registered"],
  );

  assert.equal(isDisallowedAssistantName("My Lawyer Bot"), true);
  assert.equal(isDisallowedAssistantName("Acme Legal Adviser"), true);
  assert.equal(isDisallowedAssistantName("Jane Doe, Esq."), true);
  assert.equal(isDisallowedAssistantName("General Counsel"), true);
  assert.equal(isDisallowedAssistantName("Startup Prep Helper"), false);
});

test("dual licensing files preserve CC0 1.0 and all 10 pinned third-party SHA-256 hashes", () => {
  assert.ok(TEMPLATES_LICENSE.includes("Creative Commons CC0 1.0 Universal"));
  assert.ok(TEMPLATES_LICENSE.includes("Apache-2.0"));
  assert.ok(TEMPLATES_LICENSE.includes("bundled-forms.md"));

  const expectedHashes = [
    "185d24f5bcf13acdf1419bf1d420771088da5dea3b3f3e0cdc7fa5df643649c4",
    "93d606fc568e39673ab96c581850ece30b4f478972b7b4d4d132df695264b5a5",
    "d3ad99466059b6f4d838e8e5daeeff5752e9866e6b557c6056df772f8509e727",
    "9b769a6a724da0c40e6649df8c774f49cc20dafe7247cc366ce4b98b4c2a3510",
    "b304366541f9373ae5b4c0e8918dcbc9aae91441e4d019b69132ec58fc2f8f43",
    "8b29d7e6136ae5568721e316f9ede9484360bef7b5ad3ded8f7dd5a14a14ea8c",
    "484c72f07c7864c37376e41058b6402dda72d9e1d09ebc49fb497d86796b4f1f",
    "f17eb1ac9a50abe6364b760dea8fc41bd87976fbea9d8ade7d60a2e62259d398",
    "ea6fdd5aede5b918f3d5a4597d4d70440cf6e8d280a2ef1f065737ebfc1d1e9a",
    "51accb97035821280371ff3088871e3866927ef0ce60e64ed5244883f11b6cfe",
  ];
  for (const hash of expectedHashes) {
    assert.ok(BUNDLED_FORMS_MD.includes(hash), `Missing SHA-256 hash in bundled-forms.md: ${hash}`);
  }
});

test("packages/notices stays portable with zero node:* imports", () => {
  const src = fs.readFileSync(path.join(ROOT, "packages/notices/index.ts"), "utf8");
  assert.equal(/from\s+["']node:/.test(src), false);
  assert.equal(/import\s+["']node:/.test(src), false);
  assert.equal(/\bprocess\.(?:env|exit|cwd|argv|platform|nextTick|stdout|stderr)\b/.test(src), false);
  assert.equal(/\bBuffer\.(?:from|alloc|isBuffer)\b/.test(src), false);
});
