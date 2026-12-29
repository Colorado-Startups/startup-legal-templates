// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { test } from "node:test";
import {
  BUNDLED_FORMS_SUMMARY,
  PRODUCT_NOTICES,
  TEMPLATES,
  TEMPLATE_PART_TOKENS,
  TEMPLATE_TEXT,
  getTemplate,
  getTemplatePart,
  isTemplateFile,
  searchTemplates,
  splitText,
  templateParts,
  tokensOf,
} from "../dist/packages/index.js";
import { generateCatalogSource } from "../tools/generate-catalog.mjs";

const ROOT = resolve(import.meta.dirname, "..");

test("templates.generated.ts matches generator output byte-for-byte", () => {
  const generatedPath = join(ROOT, "packages", "catalog", "templates.generated.ts");
  const current = readFileSync(generatedPath, "utf8");
  const expected = generateCatalogSource(ROOT);
  assert.equal(current, expected, "packages/catalog/templates.generated.ts is stale; run npm run generate:catalog");
});

test("catalog holds exactly 81 active templates, excludes held-back/README/bundled-forms, and pins 10 forms separately", () => {
  assert.equal(TEMPLATES.length, 81);
  for (const entry of TEMPLATES) {
    assert.ok(!entry.filePath.includes("held-back"), `leaked held-back: ${entry.filePath}`);
    assert.ok(!entry.filePath.includes("equity-incentive-plan"), `leaked held-back doc: ${entry.filePath}`);
    assert.ok(!entry.filePath.endsWith("README.md"), `leaked README: ${entry.filePath}`);
    assert.notEqual(entry.filePath, "bundled-forms.md");
    assert.ok(entry.tokens > 0, `${entry.filePath}: tokens must be > 0`);
    assert.ok(entry.parts >= 1, `${entry.filePath}: parts must be >= 1`);
  }

  assert.equal(getTemplate("held-back/equity-incentive-plan"), null);
  assert.equal(getTemplate("held-back/equity-incentive-plan.md"), null);
  assert.equal(getTemplate("bundled-forms"), null);
  assert.equal(getTemplate("README.md"), null);

  assert.equal(BUNDLED_FORMS_SUMMARY.id, "bundled-forms");
  assert.equal(BUNDLED_FORMS_SUMMARY.pinnedFiles.length, 10);
  for (const pin of BUNDLED_FORMS_SUMMARY.pinnedFiles) {
    assert.match(pin.sha256, /^[0-9a-f]{64}$/);
  }
});

test("isTemplateFile and splitText match Legallas chunking semantics", () => {
  for (const p of ["founders/founders-agreement.md", "raise/safe.md", "investors/groups/x.md"]) {
    assert.ok(isTemplateFile(p), p);
  }
  for (const p of [
    "README.md",
    "founders/README.md",
    "bundled-forms.md",
    "./bundled-forms.md",
    ".\\bundled-forms.md",
    "held-back/x.md",
    "founders/held-back/x.md",
    "../escape.md",
    "/abs/x.md",
    "LICENSE",
    "founders/x.html",
  ]) {
    assert.equal(isTemplateFile(p), false, p);
  }

  const sample = "# A\n\nOne.\n\n## B\n\nTwo.\n";
  assert.deepEqual(templateParts(sample), [sample]);
  assert.deepEqual(splitText(sample, 12), ["# A\n\nOne.\n\n", "## B\n\nTwo.\n"]);

  const section = `## A\n\n${"Para one is here. ".repeat(3)}\n\n${"Para two is here. ".repeat(3)}\n`;
  const parts = splitText(section, 70);
  assert.equal(parts.join(""), section);
  assert.ok(parts.every((part) => part.length <= 70));
  for (const part of parts.slice(0, -1)) {
    assert.match(part, /(\n\n|\. )$/);
  }

  const sentence = `A sentence with no end ${"word ".repeat(40)}`;
  assert.deepEqual(splitText(sentence, 50), [sentence]);
  assert.deepEqual(
    splitText("See U.S.C. 77l and Inc. the rest. Next one.", 20),
    ["See U.S.C. 77l and Inc. the rest. ", "Next one."],
  );

  const wire = (t) => JSON.stringify(JSON.stringify(t)).length - 2;
  const quoted = `# A\n\n${'"Quoted" line.\n\n'.repeat(20)}# B\n\nplain\n`;
  const packed = splitText(quoted, 200, wire);
  assert.equal(packed.join(""), quoted);
  assert.ok(packed.every((part) => wire(part) <= 200));

  assert.throws(() => splitText("x", 0), RangeError);
  assert.throws(() => templateParts("x", -1), RangeError);
});

test("every active template reassembles identically with every part <= 10,000 tokens", () => {
  let largest = 0;
  for (const entry of TEMPLATES) {
    const text = TEMPLATE_TEXT[entry.filePath];
    assert.equal(typeof text, "string", `missing text for ${entry.filePath}`);
    const parts = templateParts(text);
    assert.equal(parts.join(""), text, `${entry.filePath}: chunk reassembly mismatch`);
    assert.equal(parts.length, entry.parts, `${entry.filePath}: parts count mismatch`);
    for (const part of parts) {
      const tok = tokensOf(part);
      assert.ok(tok <= TEMPLATE_PART_TOKENS, `${entry.filePath}: ${tok} tokens exceeds limit`);
      largest = Math.max(largest, tok);
    }
  }
  assert.ok(largest > 5_000, `expected largest template part > 5000 tokens, got ${largest}`);
});

test("getTemplate and getTemplatePart paginate cleanly, attach verbatim notices, and reject bad inputs", () => {
  const byId = getTemplate("founders/founders-agreement");
  const byPath = getTemplate("founders/founders-agreement.md");
  assert.ok(byId);
  assert.ok(byPath);
  assert.equal(byId.text, byPath.text);
  assert.equal(byId.notice, PRODUCT_NOTICES.shortLine);
  assert.equal(byId.licenceNotice, PRODUCT_NOTICES.templateLicenceLine);

  const longEntry = TEMPLATES.reduce((best, cur) => (cur.tokens > best.tokens ? cur : best));
  const first = getTemplatePart(longEntry.id, 1, 500);
  assert.ok(first && first.parts > 1);
  const collected = [first.text];
  let next = first.nextPart;
  let lastPart = first;
  while (next !== null) {
    const chunk = getTemplatePart(longEntry.id, next, 500);
    assert.ok(chunk);
    assert.equal(chunk.part, next);
    assert.equal(chunk.parts, first.parts);
    collected.push(chunk.text);
    lastPart = chunk;
    next = chunk.nextPart;
  }
  assert.equal(lastPart.nextPart, null);
  assert.equal(collected.join(""), TEMPLATE_TEXT[longEntry.filePath]);

  for (const badPart of [0, -1, 1.5, first.parts + 1]) {
    assert.equal(getTemplatePart(longEntry.id, badPart, 500), null);
  }
  for (const badKey of ["", "does-not-exist", "__proto__", "constructor", "toString"]) {
    assert.equal(getTemplate(badKey), null);
  }
  assert.throws(() => getTemplatePart(longEntry.id, 1, 0), RangeError);
});

test("searchTemplates filters and ranks deterministically", () => {
  assert.equal(searchTemplates().length, 81);

  const raises = searchTemplates({ path: "startup-raises" });
  assert.equal(raises.length, 22);
  assert.ok(raises.every((t) => t.path === "startup-raises"));

  const coLlc = searchTemplates({ entity: "colorado-llc", level: "colorado", kind: "template" });
  assert.ok(coLlc.length > 0);
  assert.ok(
    coLlc.every(
      (t) =>
        t.entity.includes("colorado-llc") &&
        t.level.includes("colorado") &&
        t.kind === "template",
    ),
  );

  const limited = searchTemplates({ path: "startup-forms", limit: 3 });
  assert.equal(limited.length, 3);
  for (const badLimit of [-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.throws(() => searchTemplates({ limit: badLimit }), RangeError);
  }

  const exactId = searchTemplates({ query: "raise/safe" });
  assert.equal(exactId[0]?.id, "raise/safe");

  const run1 = searchTemplates({ query: "section 83(b) election" }).map((t) => t.id);
  const run2 = searchTemplates({ query: "section 83(b) election" }).map((t) => t.id);
  assert.ok(run1.length > 0);
  assert.deepEqual(run1, run2);
});

test("packages/catalog stays portable with zero node:* imports", () => {
  for (const file of ["template-parts.ts", "templates.generated.ts", "index.ts"]) {
    const src = readFileSync(join(ROOT, "packages", "catalog", file), "utf8");
    assert.equal(/from\s+["']node:/.test(src), false, `${file}: found node: import`);
    assert.equal(/import\s+["']node:/.test(src), false, `${file}: found node: import`);
    assert.equal(
      /\bprocess\.(?:env|exit|cwd|argv|platform|nextTick|stdout|stderr)\b/.test(src),
      false,
      `${file}: found process.* usage`,
    );
    assert.equal(
      /\bBuffer\.(?:from|alloc|isBuffer)\b/.test(src),
      false,
      `${file}: found Buffer.* usage`,
    );
  }
});
