// SPDX-License-Identifier: Apache-2.0
// Pure YAML front matter parser and validator for CC0 startup legal templates.
// Zero node:* imports: compatible with Node >=24, Cloudflare Workers (workerd), and browsers.

import {
  validateTemplateHeader,
  type TemplateHeaderInput,
  type TemplateHeaderValidationResult,
} from "../notices/index.js";

export interface TemplateFrontMatter extends TemplateHeaderInput {
  readonly [key: string]: unknown;
  readonly id?: string;
  readonly title?: string;
  readonly kind?: string;
  readonly path?: string;
  readonly level?: string[];
  readonly entity?: string[];
  readonly statutes?: string[];
  readonly source?: string;
  readonly licence?: string;
  readonly license?: string;
  readonly date_checked?: string;
  readonly fields?: string[] | Record<string, string>;
}

export interface ParsedTemplateDocument {
  readonly frontMatter: TemplateFrontMatter;
  readonly body: string;
}

export interface TemplateMarkdownValidationResult extends TemplateHeaderValidationResult {
  readonly frontMatter: TemplateFrontMatter | null;
  readonly body: string;
}

function unquoteScalar(raw: string): string {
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

function isEscaped(text: string, index: number): boolean {
  let backslashes = 0;
  for (let i = index - 1; i >= 0 && text[i] === "\\"; i -= 1) {
    backslashes += 1;
  }
  return backslashes % 2 === 1;
}

function parseInlineArray(raw: string): string[] {
  const inner = raw.slice(1, -1).trim();
  if (!inner) return [];
  const items: string[] = [];
  let current = "";
  let quote: '"' | "'" | null = null;
  for (let i = 0; i < inner.length; i += 1) {
    const ch = inner[i]!;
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

/**
 * Parses the leading YAML front matter block and markdown body of a template document.
 * Supports scalar values, inline arrays (`[a, b]`), multi-line lists (`- item`), and
 * single-level key/value maps (`key: value`).
 */
export function parseTemplateFrontMatter(markdown: string): ParsedTemplateDocument | null {
  if (typeof markdown !== "string") return null;
  const normalized = markdown.replace(/\r\n/g, "\n");
  if (!normalized.startsWith("---\n")) return null;
  const endIdx = normalized.indexOf("\n---\n", 4);
  if (endIdx === -1) return null;

  const yamlBlock = normalized.slice(4, endIdx);
  const body = normalized.slice(endIdx + 5);
  const lines = yamlBlock.split("\n");
  const data: Record<string, unknown> = {};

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
    const key = keyMatch[1]!;
    const rest = keyMatch[2]!.trim();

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

    const blockLines: string[] = [];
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
      const map: Record<string, string> = {};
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

  return {
    frontMatter: data as TemplateFrontMatter,
    body,
  };
}

/**
 * Parses and validates a template markdown document's front matter and non-empty body.
 */
export function validateTemplateMarkdown(markdown: string): TemplateMarkdownValidationResult {
  const parsed = parseTemplateFrontMatter(markdown);
  if (!parsed) {
    return {
      valid: false,
      errors: ["missing or unclosed YAML front matter block"],
      frontMatter: null,
      body: typeof markdown === "string" ? markdown : "",
    };
  }
  const headerCheck = validateTemplateHeader(parsed.frontMatter);
  const errors = [...headerCheck.errors];
  if (parsed.body.trim().length === 0) {
    errors.push("template body must be non-empty");
  }
  return {
    valid: errors.length === 0,
    errors,
    frontMatter: parsed.frontMatter,
    body: parsed.body,
  };
}
