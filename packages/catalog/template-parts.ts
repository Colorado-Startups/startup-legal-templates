// SPDX-License-Identifier: Apache-2.0
// Pure template file filtering and 10,000-token chunking helpers.
// Ported from Legallas/web/worker/template-parts.ts.
// Zero node:* imports: compatible with Node >=24, Cloudflare Workers (workerd), and browsers.

/** Maximum tokens per returned part (matches Claude Code's 10,000-token MCP output guidance). */
export const TEMPLATE_PART_TOKENS = 10_000;

/** Approximate token count using the canonical 4-characters-per-token rule. */
export const tokensOf = (text: string): number => Math.ceil(text.length / 4);

/**
 * True for an active CC0 template file under `templates/` (relative POSIX path).
 * Excludes `README.md`, `bundled-forms.md`, non-markdown files, absolute/traversal paths,
 * and anything inside `held-back/`.
 */
export function isTemplateFile(relPath: string): boolean {
  if (typeof relPath !== "string" || relPath.length === 0) return false;
  const normalized = relPath.replace(/\\/g, "/");
  if (normalized.startsWith("/")) return false;
  const segments = normalized.split("/");
  if (segments.some((seg) => seg === "..")) return false;
  if (!normalized.endsWith(".md")) return false;
  const cleanSegments = segments.filter((seg) => seg && seg !== ".");
  const base = cleanSegments[cleanSegments.length - 1] ?? "";
  if (base === "README.md") return false;
  if (cleanSegments.join("/") === "bundled-forms.md") return false;
  if (cleanSegments.includes("held-back")) return false;
  return true;
}

/**
 * Split boundaries tried in order: before a markdown heading, after a paragraph break,
 * then after a sentence end. Never splits inside a single sentence.
 */
const BREAKS: readonly RegExp[] = [
  /(?=^#{1,6} )/m,
  /(?<=\n\n)(?=[^\n])/,
  /(?<=[.!?]["')\]]*\s)(?=[A-Z("'[])/,
];

function pieces(
  text: string,
  max: number,
  cost: (text: string) => number,
  level = 0,
): string[] {
  if (cost(text) <= max || level === BREAKS.length) return [text];
  const splitter = BREAKS[level]!;
  return text.split(splitter).flatMap((piece) => pieces(piece, max, cost, level + 1));
}

/**
 * Splits `text` into parts each with `cost(part) <= max` (characters by default),
 * keeping whole sections where they fit. Joining the returned parts reproduces `text`
 * exactly. A single sentence longer than `max` stays whole as its own part.
 */
export function splitText(
  text: string,
  max: number,
  cost: (text: string) => number = (t) => t.length,
): string[] {
  if (!Number.isFinite(max) || max <= 0) {
    throw new RangeError(`max must be a positive finite number, got ${max}`);
  }
  const parts: string[] = [];
  let part = "";
  let used = 0;
  for (const piece of pieces(text, max, cost)) {
    const size = cost(piece);
    if (part !== "" && used + size > max) {
      parts.push(part);
      part = "";
      used = 0;
    }
    part += piece;
    used += size;
  }
  return [...parts, part];
}

/**
 * Splits a template document into parts of at most `maxTokens` tokens (`tokensOf`).
 */
export function templateParts(
  text: string,
  maxTokens: number = TEMPLATE_PART_TOKENS,
): string[] {
  if (!Number.isFinite(maxTokens) || maxTokens <= 0) {
    throw new RangeError(`maxTokens must be a positive finite number, got ${maxTokens}`);
  }
  return splitText(text, maxTokens * 4);
}
