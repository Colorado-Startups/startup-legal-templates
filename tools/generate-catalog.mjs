#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Generates packages/catalog/templates.generated.ts from templates/ and bundled-forms.md.
// Plain text, one source line per template line, so diffs stay readable and scans read every line.
// Run `npm run generate:catalog` after any change under templates/ or bundled-forms.md.

import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const OUT_FILE = join(ROOT, "packages", "catalog", "templates.generated.ts");
const TEMPLATE_PART_TOKENS = 10_000;
const EXPECTED_ACTIVE_TEMPLATES = 81;
const EXPECTED_BUNDLED_PINS = 10;

const BREAKS = [
  /(?=^#{1,6} )/m,
  /(?<=\n\n)(?=[^\n])/,
  /(?<=[.!?]["')\]]*\s)(?=[A-Z("'[])/,
];

function isTemplateFile(relPath) {
  if (typeof relPath !== "string" || relPath.length === 0) return false;
  const normalized = relPath.replace(/\\/g, "/");
  if (normalized.startsWith("/")) return false;
  const segments = normalized.split("/");
  if (segments.some((seg) => seg === "..")) return false;
  if (!normalized.endsWith(".md")) return false;
  const cleanSegments = segments.filter((seg) => seg && seg !== ".");
  if (cleanSegments[cleanSegments.length - 1] === "README.md") return false;
  if (cleanSegments.join("/") === "bundled-forms.md") return false;
  if (cleanSegments.includes("held-back")) return false;
  return true;
}

function splitPieces(text, max, level = 0) {
  if (text.length <= max || level === BREAKS.length) return [text];
  return text.split(BREAKS[level]).flatMap((piece) => splitPieces(piece, max, level + 1));
}

function countTemplateParts(text, maxTokens = TEMPLATE_PART_TOKENS) {
  const max = maxTokens * 4;
  let count = 0;
  let partLen = 0;
  for (const piece of splitPieces(text, max)) {
    if (partLen > 0 && partLen + piece.length > max) {
      count += 1;
      partLen = 0;
    }
    partLen += piece.length;
  }
  return count + 1;
}

function unquoteScalar(raw) {
  const trimmed = raw.trim();
  if (trimmed.length >= 2) {
    if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
      return trimmed.slice(1, -1).replace(/\\(["\\])/g, "$1");
    }
    if (trimmed.startsWith("'") && trimmed.endsWith("'")) {
      return trimmed.slice(1, -1).replace(/''/g, "'");
    }
  }
  return trimmed;
}

function isEscaped(text, index) {
  let backslashes = 0;
  for (let i = index - 1; i >= 0 && text[i] === "\\"; i -= 1) {
    backslashes += 1;
  }
  return backslashes % 2 === 1;
}

function parseInlineArray(raw) {
  const inner = raw.slice(1, -1).trim();
  if (!inner) return [];
  const items = [];
  let current = "";
  let quote = null;
  for (let i = 0; i < inner.length; i += 1) {
    const ch = inner[i];
    if (quote) {
      if (ch === quote && (quote === "'" || !isEscaped(inner, i))) {
        quote = null;
      }
      current += ch;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      current += ch;
      continue;
    }
    if (ch === ",") {
      const cleaned = unquoteScalar(current);
      if (cleaned.length > 0) items.push(cleaned);
      current = "";
      continue;
    }
    current += ch;
  }
  const tail = unquoteScalar(current);
  if (tail.length > 0) items.push(tail);
  return items;
}

function parseFrontMatter(markdown, label) {
  const normalized = markdown.replace(/\r\n/g, "\n");
  if (!normalized.startsWith("---\n")) {
    throw new Error(`${label}: missing leading YAML front matter delimiter`);
  }
  const endIdx = normalized.indexOf("\n---\n", 4);
  if (endIdx === -1) {
    throw new Error(`${label}: unclosed YAML front matter block`);
  }
  const lines = normalized.slice(4, endIdx).split("\n");
  const data = {};
  let i = 0;
  while (i < lines.length) {
    const line = lines[i] ?? "";
    if (!line.trim() || line.trimStart().startsWith("#")) {
      i += 1;
      continue;
    }
    const keyMatch = /^([A-Za-z_][A-Za-z0-9_-]*):(.*)$/.exec(line);
    if (!keyMatch) {
      i += 1;
      continue;
    }
    const key = keyMatch[1];
    const rest = keyMatch[2].trim();
    if (rest.startsWith("[") && rest.endsWith("]")) {
      data[key] = parseInlineArray(rest);
      i += 1;
      continue;
    }
    if (rest.length > 0) {
      data[key] = unquoteScalar(rest);
      i += 1;
      continue;
    }
    const blockLines = [];
    i += 1;
    while (i < lines.length) {
      const sub = lines[i] ?? "";
      if (!sub.trim()) {
        i += 1;
        continue;
      }
      if (/^[ \t]+/.test(sub)) {
        blockLines.push(sub.trim());
        i += 1;
        continue;
      }
      break;
    }
    if (blockLines.length === 0) {
      data[key] = [];
    } else if (blockLines.every((entry) => entry.startsWith("- ") || entry === "-")) {
      data[key] = blockLines.map((entry) => unquoteScalar(entry.slice(1)));
    } else {
      const map = {};
      for (const entry of blockLines) {
        if (entry.startsWith("#")) continue;
        const colon = entry.indexOf(":");
        if (colon === -1) continue;
        const entryKey = entry.slice(0, colon).trim();
        const entryVal = unquoteScalar(entry.slice(colon + 1));
        if (entryKey) map[entryKey] = entryVal;
      }
      data[key] = map;
    }
  }
  return { frontMatter: data, text: normalized };
}

function asStringArray(value) {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item).trim()).filter(Boolean);
}

function parseBundledFormsSummary(rootDir) {
  const raw = readFileSync(join(rootDir, "bundled-forms.md"), "utf8");
  const { frontMatter, text } = parseFrontMatter(raw, "bundled-forms.md");
  const pinnedFiles = [];
  const sectionMatch = /## Pinned files\n([\s\S]*?)(?:\n## |\n```|$)/.exec(text);
  const searchArea = sectionMatch ? sectionMatch[1] : text;
  for (const line of searchArea.split("\n")) {
    if (!line.startsWith("|")) continue;
    const cols = line.split("|").map((col) => col.trim()).filter(Boolean);
    if (cols.length < 4) continue;
    const shaMatch = /^`([0-9a-f]{64})`$/.exec(cols[3] ?? "");
    if (!shaMatch) continue;
    const fileLabel = (cols[2] ?? "").replace(/^\[([^\]]+)\](?:\[[^\]]*\]|\([^)]*\))$/, "$1");
    pinnedFiles.push({
      form: cols[0] ?? "",
      version: cols[1] ?? "",
      file: fileLabel,
      sha256: shaMatch[1],
    });
  }
  if (pinnedFiles.length !== EXPECTED_BUNDLED_PINS) {
    throw new Error(`bundled-forms.md: expected ${EXPECTED_BUNDLED_PINS} SHA-256 pins, found ${pinnedFiles.length}`);
  }
  return {
    id: String(frontMatter.id ?? "bundled-forms"),
    title: String(frontMatter.title ?? ""),
    path: String(frontMatter.path ?? ""),
    licence: String(frontMatter.licence ?? frontMatter.license ?? ""),
    dateChecked: String(frontMatter.date_checked ?? ""),
    pinnedFiles,
  };
}

function collectActiveTemplates(rootDir) {
  const templatesDir = join(rootDir, "templates");
  const relPaths = readdirSync(templatesDir, { recursive: true, encoding: "utf8" })
    .map((entry) => entry.split("\\").join("/"))
    .filter(isTemplateFile)
    .sort();

  if (relPaths.length !== EXPECTED_ACTIVE_TEMPLATES) {
    throw new Error(`expected ${EXPECTED_ACTIVE_TEMPLATES} active templates, found ${relPaths.length}`);
  }
  if (relPaths.some((p) => p.includes("held-back") || p.endsWith("README.md"))) {
    throw new Error("held-back or README.md file leaked into active template list");
  }

  return relPaths.map((filePath) => {
    const raw = readFileSync(join(templatesDir, filePath), "utf8");
    const { frontMatter, text } = parseFrontMatter(raw, `templates/${filePath}`);
    const id = typeof frontMatter.id === "string" ? frontMatter.id.trim() : "";
    const title = typeof frontMatter.title === "string" ? frontMatter.title.trim() : "";
    const kind = typeof frontMatter.kind === "string" ? frontMatter.kind.trim() : "";
    const pathValue = typeof frontMatter.path === "string" ? frontMatter.path.trim() : "";
    const source = typeof frontMatter.source === "string" ? frontMatter.source.trim() : "";
    const licence = typeof frontMatter.licence === "string"
      ? frontMatter.licence.trim()
      : typeof frontMatter.license === "string"
        ? frontMatter.license.trim()
        : "";
    const dateChecked = typeof frontMatter.date_checked === "string" ? frontMatter.date_checked.trim() : "";
    const entity = asStringArray(frontMatter.entity);
    const level = asStringArray(frontMatter.level);
    const statutes = asStringArray(frontMatter.statutes);

    if (!id || !title || !pathValue || !licence || !dateChecked || entity.length === 0) {
      throw new Error(`templates/${filePath}: missing required front matter field`);
    }

    const tokens = Math.ceil(text.length / 4);
    const parts = countTemplateParts(text, TEMPLATE_PART_TOKENS);

    return {
      entry: {
        id,
        filePath,
        title,
        kind,
        path: pathValue,
        level,
        entity,
        statutes,
        source,
        licence,
        dateChecked,
        tokens,
        parts,
      },
      text,
    };
  });
}

function formatStringArray(values) {
  return `[${values.map((v) => JSON.stringify(v)).join(", ")}]`;
}

export function generateCatalogSource(rootDir = ROOT) {
  const templates = collectActiveTemplates(rootDir);
  const bundled = parseBundledFormsSummary(rootDir);

  const lines = [
    "// SPDX-License-Identifier: Apache-2.0",
    "// Generated from templates/ and bundled-forms.md by tools/generate-catalog.mjs (npm run generate:catalog). Never edit this by hand.",
    "",
    "export interface CatalogTemplateEntry {",
    "  readonly id: string;",
    "  readonly filePath: string;",
    "  readonly title: string;",
    "  readonly kind: string;",
    "  readonly path: string;",
    "  readonly level: readonly string[];",
    "  readonly entity: readonly string[];",
    "  readonly statutes: readonly string[];",
    "  readonly source: string;",
    "  readonly licence: string;",
    "  readonly dateChecked: string;",
    "  readonly tokens: number;",
    "  readonly parts: number;",
    "}",
    "",
    "export interface BundledFormPinSummary {",
    "  readonly form: string;",
    "  readonly version: string;",
    "  readonly file: string;",
    "  readonly sha256: string;",
    "}",
    "",
    "export interface BundledFormsMetadata {",
    "  readonly id: string;",
    "  readonly title: string;",
    "  readonly path: string;",
    "  readonly licence: string;",
    "  readonly dateChecked: string;",
    "  readonly pinnedFiles: readonly BundledFormPinSummary[];",
    "}",
    "",
    "/** All 81 active CC0 startup legal templates (excludes held-back/, README.md, and bundled-forms.md). */",
    "export const TEMPLATES: readonly CatalogTemplateEntry[] = Object.freeze([",
  ];

  for (const { entry } of templates) {
    lines.push("  Object.freeze({");
    lines.push(`    id: ${JSON.stringify(entry.id)},`);
    lines.push(`    filePath: ${JSON.stringify(entry.filePath)},`);
    lines.push(`    title: ${JSON.stringify(entry.title)},`);
    lines.push(`    kind: ${JSON.stringify(entry.kind)},`);
    lines.push(`    path: ${JSON.stringify(entry.path)},`);
    lines.push(`    level: Object.freeze(${formatStringArray(entry.level)}),`);
    lines.push(`    entity: Object.freeze(${formatStringArray(entry.entity)}),`);
    lines.push(`    statutes: Object.freeze(${formatStringArray(entry.statutes)}),`);
    lines.push(`    source: ${JSON.stringify(entry.source)},`);
    lines.push(`    licence: ${JSON.stringify(entry.licence)},`);
    lines.push(`    dateChecked: ${JSON.stringify(entry.dateChecked)},`);
    lines.push(`    tokens: ${entry.tokens},`);
    lines.push(`    parts: ${entry.parts},`);
    lines.push("  }),");
  }

  lines.push("]);");
  lines.push("");
  lines.push("/** Full LF-normalized markdown text for each active template, keyed by filePath. */");
  lines.push("export const TEMPLATE_TEXT: Readonly<Record<string, string>> = Object.freeze({");

  for (const { entry, text } of templates) {
    lines.push(`  ${JSON.stringify(entry.filePath)}: [`);
    for (const textLine of text.split("\n")) {
      lines.push(`    ${JSON.stringify(textLine)},`);
    }
    lines.push('  ].join("\\n"),');
  }

  lines.push("});");
  lines.push("");
  lines.push("/** License and SHA-256 pin metadata from root bundled-forms.md (kept separate from TEMPLATES). */");
  lines.push("export const BUNDLED_FORMS_SUMMARY: BundledFormsMetadata = Object.freeze({");
  lines.push(`  id: ${JSON.stringify(bundled.id)},`);
  lines.push(`  title: ${JSON.stringify(bundled.title)},`);
  lines.push(`  path: ${JSON.stringify(bundled.path)},`);
  lines.push(`  licence: ${JSON.stringify(bundled.licence)},`);
  lines.push(`  dateChecked: ${JSON.stringify(bundled.dateChecked)},`);
  lines.push("  pinnedFiles: Object.freeze([");
  for (const pin of bundled.pinnedFiles) {
    lines.push("    Object.freeze({");
    lines.push(`      form: ${JSON.stringify(pin.form)},`);
    lines.push(`      version: ${JSON.stringify(pin.version)},`);
    lines.push(`      file: ${JSON.stringify(pin.file)},`);
    lines.push(`      sha256: ${JSON.stringify(pin.sha256)},`);
    lines.push("    }),");
  }
  lines.push("  ]),");
  lines.push("});");
  lines.push("");

  return lines.join("\n");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const source = generateCatalogSource(ROOT);
  const checkOnly = process.argv.includes("--check");
  if (checkOnly) {
    const existing = readFileSync(OUT_FILE, "utf8");
    if (existing !== source) {
      process.stderr.write("catalog out of date: run `npm run generate:catalog`\n");
      process.exitCode = 1;
    } else {
      process.stdout.write("generate-catalog --check: up to date\n");
    }
  } else {
    writeFileSync(OUT_FILE, source, "utf8");
    process.stdout.write(`generate-catalog: wrote ${OUT_FILE}\n`);
  }
}
