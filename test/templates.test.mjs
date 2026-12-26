// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { test } from "node:test";
import {
  parseTemplateFrontMatter,
  validateTemplateHeader,
  validateTemplateMarkdown,
} from "../dist/packages/index.js";

const ROOT = resolve(import.meta.dirname, "..");
const TEMPLATE_SUBDIRS = ["founders", "held-back", "investors", "raise"];

function collectMarkdown(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      collectMarkdown(full, out);
    } else if (entry.isFile() && entry.name.endsWith(".md") && entry.name !== "README.md") {
      out.push(full);
    }
  }
  return out.sort();
}

test("all 78 template documents carry valid YAML front matter, license, and law-check dates", () => {
  const files = [
    join(ROOT, "bundled-forms.md"),
    ...TEMPLATE_SUBDIRS.flatMap((sub) => collectMarkdown(join(ROOT, "templates", sub))),
  ];
  assert.equal(files.length, 78, `expected 78 front matter documents, found ${files.length}`);

  const ids = new Set();
  for (const file of files) {
    const rel = relative(ROOT, file);
    const raw = readFileSync(file, "utf8");
    const result = validateTemplateMarkdown(raw);
    assert.equal(result.valid, true, `${rel}: ${result.errors.join("; ")}`);
    assert.ok(result.frontMatter, `${rel}: missing parsed front matter`);
    assert.ok(!ids.has(result.frontMatter.id), `${rel}: duplicate id ${result.frontMatter.id}`);
    ids.add(result.frontMatter.id);
    assert.match(result.frontMatter.date_checked, /^\d{4}-\d{2}-\d{2}$/, `${rel}: invalid date_checked`);
    assert.ok(result.body.trim().length > 0, `${rel}: empty body`);
  }
});

test("parseTemplateFrontMatter parses scalars, inline arrays, lists, and maps", () => {
  const doc = [
    "---",
    "id: founders/sample-doc",
    "title: Sample Document",
    "path: startup-forms",
    "level: [colorado, federal]",
    "entity: [colorado-llc, delaware-corporation]",
    "statutes:",
    "  - C.R.S. 7-80-203",
    "  - 8 Del. C. 102",
    "licence: CC0-1.0",
    "date_checked: 2026-11-13",
    "fields:",
    "  company_name: Legal name of the company",
    "---",
    "",
    "# Body",
  ].join("\n");

  const parsed = parseTemplateFrontMatter(doc);
  assert.ok(parsed);
  assert.equal(parsed.frontMatter.id, "founders/sample-doc");
  assert.deepEqual(parsed.frontMatter.level, ["colorado", "federal"]);
  assert.deepEqual(parsed.frontMatter.statutes, ["C.R.S. 7-80-203", "8 Del. C. 102"]);
  assert.deepEqual(parsed.frontMatter.fields, { company_name: "Legal name of the company" });
  assert.equal(validateTemplateHeader(parsed.frontMatter).valid, true);
  assert.equal(parsed.body.trim(), "# Body");
});

test("validateTemplateHeader rejects traversal and malformed path-qualified ids", () => {
  for (const badId of ["../evil", "founders/", "/founders/a", "a/b/c/d/e", "Founders/A", "founders//a"]) {
    const res = validateTemplateHeader({
      id: badId,
      title: "Bad",
      licence: "CC0-1.0",
      date_checked: "2026-11-13",
      path: "startup-forms",
      entity: ["colorado-llc"],
    });
    assert.equal(res.valid, false, `expected ${badId} to fail validation`);
  }
});

test("validateTemplateMarkdown rejects missing front matter and empty bodies", () => {
  assert.equal(validateTemplateMarkdown("# No front matter").valid, false);
  const emptyBody = [
    "---",
    "id: founders/empty",
    "title: Empty",
    "licence: CC0-1.0",
    "date_checked: 2026-11-13",
    "path: startup-forms",
    "entity: [colorado-llc]",
    "---",
    "   ",
  ].join("\n");
  const res = validateTemplateMarkdown(emptyBody);
  assert.equal(res.valid, false);
  assert.ok(res.errors.some((e) => e.includes("non-empty")));
});
