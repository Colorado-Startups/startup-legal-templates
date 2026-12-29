// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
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

test("all 83 template documents carry valid YAML front matter, license, and law-check dates", () => {
  const files = [
    join(ROOT, "bundled-forms.md"),
    ...TEMPLATE_SUBDIRS.flatMap((sub) => collectMarkdown(join(ROOT, "templates", sub))),
  ];
  assert.equal(files.length, 83, `expected 83 front matter documents, found ${files.length}`);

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

function collectAllRepoMarkdown(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "node_modules" || entry.name === "dist") continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      collectAllRepoMarkdown(full, out);
    } else if (entry.isFile() && entry.name.endsWith(".md")) {
      out.push(full);
    }
  }
  return out.sort();
}

function headingSlugs(markdown) {
  const slugs = new Set();
  const counts = new Map();
  let inFence = false;
  for (const line of markdown.split(/\r?\n/)) {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const match = /^#{1,6}\s+(.+?)\s*$/.exec(line);
    if (!match) continue;
    const raw = match[1]
      .toLowerCase()
      .replace(/`([^`]*)`/g, "$1")
      .replace(/[^\w\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-");
    const count = counts.get(raw) ?? 0;
    counts.set(raw, count + 1);
    slugs.add(count === 0 ? raw : `${raw}-${count}`);
  }
  return slugs;
}

test("all relative markdown links across the repo resolve on disk and preserve valid anchors", () => {
  const files = collectAllRepoMarkdown(ROOT);
  const bundledFormsSlugs = headingSlugs(readFileSync(join(ROOT, "bundled-forms.md"), "utf8"));
  const bundledFormsAbs = resolve(ROOT, "bundled-forms.md");
  const rootPrefix = `${ROOT}${sep}`;
  const broken = [];

  for (const file of files) {
    const rel = relative(ROOT, file);
    const lines = readFileSync(file, "utf8").split(/\r?\n/);
    let inFence = false;

    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i] ?? "";
      if (/^\s*```/.test(line)) {
        inFence = !inFence;
        continue;
      }
      if (inFence) continue;

      if (rel.startsWith(`templates${sep}`) && rel !== `templates${sep}README.md`) {
        if (/(?<!\.\.\/)\.\.\/bundled-forms\.md/.test(line)) {
          broken.push(`${rel}:${i + 1}: single-parent ../bundled-forms.md link`);
        }
        if (line.includes("../../docs/design/document-set-and-law.md")) {
          broken.push(`${rel}:${i + 1}: broken ../../docs/design/document-set-and-law.md link`);
        }
      }

      const targets = [];
      for (const m of line.matchAll(/\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
        targets.push(m[1]);
      }
      const ref = /^\s*\[[^\]]+\]:\s*(\S+)/.exec(line);
      if (ref) targets.push(ref[1]);

      for (const target of targets) {
        if (/^(?:https?:|mailto:|#|<)/i.test(target)) continue;
        const hashIdx = target.indexOf("#");
        const relPath = hashIdx === -1 ? target : target.slice(0, hashIdx);
        const anchor = hashIdx === -1 ? "" : target.slice(hashIdx + 1);
        if (!relPath) continue;
        const targetAbs = resolve(dirname(file), relPath);
        if (targetAbs !== ROOT && !targetAbs.startsWith(rootPrefix)) {
          broken.push(`${rel}:${i + 1}: link escapes repo root (${target})`);
          continue;
        }
        if (!existsSync(targetAbs)) {
          broken.push(`${rel}:${i + 1}: missing target (${target})`);
          continue;
        }
        if (targetAbs === bundledFormsAbs && anchor && !bundledFormsSlugs.has(anchor)) {
          broken.push(`${rel}:${i + 1}: missing bundled-forms.md anchor (#${anchor})`);
        }
      }
    }
  }

  assert.deepEqual(broken, []);
});
