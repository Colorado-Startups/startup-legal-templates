// SPDX-License-Identifier: Apache-2.0
// Zero-FS, Worker-safe startup legal template catalog, search/filter API, and 10k-token chunker.
// Zero node:* imports: compatible with Node >=24, Cloudflare Workers (workerd), and browsers.

import { PRODUCT_NOTICES } from "../notices/index.js";
import {
  TEMPLATE_PART_TOKENS,
  isTemplateFile,
  splitText,
  templateParts,
  tokensOf,
} from "./template-parts.js";
import {
  BUNDLED_FORMS_SUMMARY,
  TEMPLATES,
  TEMPLATE_TEXT,
  type BundledFormPinSummary,
  type BundledFormsMetadata,
  type CatalogTemplateEntry,
} from "./templates.generated.js";

export {
  BUNDLED_FORMS_SUMMARY,
  TEMPLATES,
  TEMPLATE_PART_TOKENS,
  TEMPLATE_TEXT,
  isTemplateFile,
  splitText,
  templateParts,
  tokensOf,
  type BundledFormPinSummary,
  type BundledFormsMetadata,
  type CatalogTemplateEntry,
};

export interface SearchTemplatesFilter {
  readonly query?: string;
  readonly path?: string;
  readonly entity?: string;
  readonly level?: string;
  readonly kind?: string;
  readonly limit?: number;
}

export interface TemplatePartResult {
  readonly template: CatalogTemplateEntry;
  readonly part: number;
  readonly parts: number;
  readonly nextPart: number | null;
  readonly tokens: number;
  readonly text: string;
  readonly notice: string;
  readonly licenceNotice: string;
}

const BY_ID = new Map<string, CatalogTemplateEntry>();
const BY_FILE_PATH = new Map<string, CatalogTemplateEntry>();
const TEXT_BY_FILE_PATH = new Map<string, string>();
const SEARCH_INDEX = new Map<
  string,
  {
    readonly idLower: string;
    readonly filePathLower: string;
    readonly titleLower: string;
    readonly metaLower: string;
    readonly bodyLower: string;
  }
>();
const PARTS_CACHE = new Map<string, readonly string[]>();

for (const entry of TEMPLATES) {
  BY_ID.set(entry.id, entry);
  BY_FILE_PATH.set(entry.filePath, entry);
  const text = Object.hasOwn(TEMPLATE_TEXT, entry.filePath)
    ? (TEMPLATE_TEXT[entry.filePath] ?? "")
    : "";
  TEXT_BY_FILE_PATH.set(entry.filePath, text);
  const idLower = entry.id.toLowerCase();
  const filePathLower = entry.filePath.toLowerCase();
  const titleLower = entry.title.toLowerCase();
  const metaLower = [
    idLower,
    filePathLower,
    titleLower,
    entry.path.toLowerCase(),
    entry.kind.toLowerCase(),
    ...entry.entity.map((e) => e.toLowerCase()),
    ...entry.level.map((l) => l.toLowerCase()),
    ...entry.statutes.map((s) => s.toLowerCase()),
  ].join(" ");
  SEARCH_INDEX.set(entry.filePath, {
    idLower,
    filePathLower,
    titleLower,
    metaLower,
    bodyLower: text.toLowerCase(),
  });
}

function rankTemplate(
  indexed: {
    readonly idLower: string;
    readonly filePathLower: string;
    readonly titleLower: string;
    readonly metaLower: string;
    readonly bodyLower: string;
  },
  queryLower: string,
  terms: readonly string[],
): number {
  if (indexed.idLower === queryLower || indexed.filePathLower === queryLower) {
    return 0;
  }
  if (terms.every((term) => indexed.titleLower.includes(term))) {
    return 1;
  }
  if (terms.every((term) => indexed.metaLower.includes(term))) {
    return 2;
  }
  return 3;
}

/**
 * Deterministically searches and filters the 76 active CC0 templates.
 * Matches `path` and `kind` exactly (case-insensitive), `entity` and `level` by
 * membership (case-insensitive), and `query` whitespace terms across metadata and body text.
 */
export function searchTemplates(
  filter: SearchTemplatesFilter = {},
): readonly CatalogTemplateEntry[] {
  if (filter.limit !== undefined && (!Number.isInteger(filter.limit) || filter.limit < 0)) {
    throw new RangeError(`limit must be a non-negative integer, got ${filter.limit}`);
  }
  const pathFilter = filter.path?.trim().toLowerCase() ?? "";
  const kindFilter = filter.kind?.trim().toLowerCase() ?? "";
  const entityFilter = filter.entity?.trim().toLowerCase() ?? "";
  const levelFilter = filter.level?.trim().toLowerCase() ?? "";
  const queryLower = filter.query?.trim().toLowerCase() ?? "";
  const terms = queryLower ? queryLower.split(/\s+/).filter(Boolean) : [];

  const matched: Array<{ entry: CatalogTemplateEntry; rank: number }> = [];

  for (const entry of TEMPLATES) {
    if (pathFilter && entry.path.toLowerCase() !== pathFilter) continue;
    if (kindFilter && entry.kind.toLowerCase() !== kindFilter) continue;
    if (entityFilter && !entry.entity.some((e) => e.toLowerCase() === entityFilter)) continue;
    if (levelFilter && !entry.level.some((l) => l.toLowerCase() === levelFilter)) continue;

    if (terms.length > 0) {
      const indexed = SEARCH_INDEX.get(entry.filePath);
      if (!indexed) continue;
      const allMatch = terms.every(
        (term) => indexed.metaLower.includes(term) || indexed.bodyLower.includes(term),
      );
      if (!allMatch) continue;
      matched.push({ entry, rank: rankTemplate(indexed, queryLower, terms) });
    } else {
      matched.push({ entry, rank: 0 });
    }
  }

  if (terms.length > 0) {
    matched.sort(
      (a, b) =>
        a.rank - b.rank ||
        (a.entry.filePath < b.entry.filePath ? -1 : a.entry.filePath > b.entry.filePath ? 1 : 0),
    );
  }

  const results = matched.map((item) => item.entry);
  if (filter.limit !== undefined) {
    return results.slice(0, filter.limit);
  }
  return results;
}

function getCachedParts(filePath: string, text: string, maxTokens: number): readonly string[] {
  if (maxTokens === TEMPLATE_PART_TOKENS) {
    const cached = PARTS_CACHE.get(filePath);
    if (cached) return cached;
    const computed = templateParts(text, maxTokens);
    PARTS_CACHE.set(filePath, computed);
    return computed;
  }
  return templateParts(text, maxTokens);
}

/**
 * Retrieves 1-indexed `part` of an active template by `id` or `filePath`, chunked to
 * at most `maxTokens` tokens (default 10,000). Returns `null` for unknown IDs,
 * excluded `held-back/` templates, or out-of-range/non-integer part numbers.
 */
export function getTemplatePart(
  idOrPath: string,
  part = 1,
  maxTokens: number = TEMPLATE_PART_TOKENS,
): TemplatePartResult | null {
  if (!Number.isFinite(maxTokens) || maxTokens <= 0) {
    throw new RangeError(`maxTokens must be a positive finite number, got ${maxTokens}`);
  }
  if (typeof idOrPath !== "string") return null;
  const key = idOrPath.trim();
  if (!key) return null;
  if (!Number.isInteger(part) || part < 1) return null;

  const entry = BY_ID.get(key) ?? BY_FILE_PATH.get(key);
  if (!entry) return null;
  const fullText = TEXT_BY_FILE_PATH.get(entry.filePath);
  if (fullText === undefined) return null;

  const parts = getCachedParts(entry.filePath, fullText, maxTokens);
  const text = parts[part - 1];
  if (text === undefined) return null;

  return {
    template: entry,
    part,
    parts: parts.length,
    nextPart: part < parts.length ? part + 1 : null,
    tokens: tokensOf(text),
    text,
    notice: PRODUCT_NOTICES.shortLine,
    licenceNotice: PRODUCT_NOTICES.templateLicenceLine,
  };
}

/**
 * Retrieves an active template (or a specific 1-indexed part of it) by `id` or `filePath`.
 */
export function getTemplate(
  idOrPath: string,
  part = 1,
  maxTokens: number = TEMPLATE_PART_TOKENS,
): TemplatePartResult | null {
  return getTemplatePart(idOrPath, part, maxTokens);
}
