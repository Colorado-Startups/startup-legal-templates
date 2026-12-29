// SPDX-License-Identifier: Apache-2.0
// Pure, zero-dependency, read-only Startup Legal Templates MCP core (JSON-RPC 2.0).
// Supports protocol versions 2026-07-28 down to 2024-11-05, server/discover, and 5 read-only tools.
// Zero node:* imports, zero storage, zero network calls: compatible with Node >=24, Cloudflare Workers, and browsers.

import {
  BUNDLED_FORMS_SUMMARY,
  TEMPLATE_PART_TOKENS,
  getTemplatePart,
  isTemplateFile,
  searchTemplates,
  type CatalogTemplateEntry,
  type SearchTemplatesFilter,
} from "../packages/catalog/index.js";
import {
  BASELINE,
  buildChecklist,
  checklistSummary,
  companyFacts,
  isDay,
  isMonth,
  itemExists,
  type ChecklistStatus,
  type MatchRow,
  type NotApplicableRow,
  type SignedState,
} from "../packages/checklist/index.js";
import {
  ENTITY_FORMS,
  ENTITY_MATRIX,
  type EntityForm,
  type MatrixFactor,
} from "../packages/entity-matrix/index.js";
import {
  PRODUCT_NOTICES,
  checkBannedLookupTerms,
} from "../packages/notices/index.js";
import {
  calculateSection83bDeadline,
  parseIsoDayMs,
} from "../packages/section-83b/index.js";

export const SERVER_INFO = Object.freeze({
  name: "startup-legal-templates",
  version: "0.1.0",
  title: "Startup Legal Templates by Colorado Startups",
});

export const INSTRUCTIONS = [
  PRODUCT_NOTICES.shortLine,
  PRODUCT_NOTICES.connectorInstructions[0],
  PRODUCT_NOTICES.connectorInstructions[1],
].join("\n\n");

export const PROTOCOL_VERSIONS = [
  "2026-07-28",
  "2025-11-25",
  "2025-06-18",
  "2025-03-26",
  "2024-11-05",
] as const;

export type ProtocolVersion = (typeof PROTOCOL_VERSIONS)[number];

export const CATALOG_PATHS = Object.freeze([
  "angels-create-groups",
  "angels-invest",
  "fights",
  "startup-forms",
  "startup-raises",
  "vcs-invest",
] as const);

export const CATALOG_KINDS = Object.freeze([
  "checklist",
  "comparison",
  "explainer",
  "outline",
  "record",
  "template",
] as const);

export const CATALOG_LEVELS = Object.freeze([
  "colorado",
  "delaware",
  "federal",
] as const);

export const CATALOG_ENTITIES = Object.freeze([
  "angel-group-llc",
  "angel-group-network",
  "colorado-corporation",
  "colorado-llc",
  "delaware-corporation",
  "delaware-llc",
  "delaware-series",
  "fund-llc",
  "fund-lp",
  "general-partner",
  "management-company",
  "natural-person",
  "spv-llc",
  "spv-lp",
] as const);

export const CHECKLIST_STATUSES: readonly ChecklistStatus[] = Object.freeze([
  "in_place",
  "check",
  "missing",
  "if_applies",
  "not_applicable",
  "not_yet",
] as const);

export const SIGNED_STATES: readonly SignedState[] = Object.freeze([
  "yes",
  "no",
  "not_needed",
] as const);

export const ENTITY_FORM_IDS: readonly EntityForm[] = Object.freeze(
  ENTITY_FORMS.map((form) => form.id),
);

export const ENTITY_FACTOR_IDS: readonly string[] = Object.freeze(
  ENTITY_MATRIX.map((factor) => factor.id),
);

export const MAX_TEMPLATE_LIMIT = 81;
export const DEFAULT_TEMPLATE_LIMIT = 20;
export const MIN_TEMPLATE_PART_TOKENS = 250;
export const MAX_CHECKLIST_ITEMS_LIMIT = 50;
export const DEFAULT_CHECKLIST_ITEMS_LIMIT = 25;

const READ_ONLY_ANNOTATIONS = Object.freeze({
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const);

export const toolDefinitions = Object.freeze([
  {
    name: "search_templates",
    title: "Search startup legal templates",
    description:
      "Search and filter the 76 active CC0 startup legal template records by keyword, path, entity type, law level, or document kind. Excludes held-back files and READMEs.",
    annotations: {
      title: "Search Startup Legal Templates",
      ...READ_ONLY_ANNOTATIONS,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        query: {
          type: "string",
          description: "Space-separated search terms matched against template metadata and body text.",
        },
        path: {
          type: "string",
          enum: [...CATALOG_PATHS],
          description: "Exact template collection path filter.",
        },
        entity: {
          type: "string",
          enum: [...CATALOG_ENTITIES],
          description: "Filter to templates written for the specified entity type.",
        },
        level: {
          type: "string",
          enum: [...CATALOG_LEVELS],
          description: "Filter by jurisdiction level (colorado, delaware, or federal).",
        },
        kind: {
          type: "string",
          enum: [...CATALOG_KINDS],
          description: "Filter by document kind (checklist, comparison, explainer, outline, record, or template).",
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: MAX_TEMPLATE_LIMIT,
          default: DEFAULT_TEMPLATE_LIMIT,
          description: "Maximum number of template entries to return (1 to 76).",
        },
      },
    },
  },
  {
    name: "get_template",
    title: "Get one startup legal template part",
    description:
      "Retrieve one active CC0 startup legal template by id or filePath, paginated into token-bounded parts (up to 10,000 tokens per part). Rejects held-back files and path traversal.",
    annotations: {
      title: "Get Startup Legal Template",
      ...READ_ONLY_ANNOTATIONS,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["id"],
      properties: {
        id: {
          type: "string",
          description: "Template id (for example founders/founders-agreement) or relative filePath.",
        },
        part: {
          type: "integer",
          minimum: 1,
          default: 1,
          description: "1-indexed part number to return when a document spans multiple parts.",
        },
        maxTokens: {
          type: "integer",
          minimum: MIN_TEMPLATE_PART_TOKENS,
          maximum: TEMPLATE_PART_TOKENS,
          default: TEMPLATE_PART_TOKENS,
          description: "Approximate maximum tokens per part (250 to 10,000).",
        },
      },
    },
  },
  {
    name: "evaluate_checklist",
    title: "Evaluate the 118-item startup legal checklist",
    description:
      "Evaluate the baseline 118-item startup legal checklist statelessly from caller-provided company facts, match records, and not-applicable item IDs. Returns summary counts and upcoming dates by default, with optional paginated item details.",
    annotations: {
      title: "Evaluate Startup Legal Checklist",
      ...READ_ONLY_ANNOTATIONS,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        entityType: {
          type: "string",
          enum: [...BASELINE.vocabulary.entity_types],
          description: "Entity type used to scope applicable checklist items.",
        },
        formationDate: {
          type: "string",
          pattern: "^\\d{4}-\\d{2}-\\d{2}$",
          description: "Company formation date in YYYY-MM-DD format.",
        },
        reportMonth: {
          type: "integer",
          minimum: 1,
          maximum: 12,
          description: "Colorado periodic report month (1 to 12).",
        },
        today: {
          type: "string",
          pattern: "^\\d{4}-\\d{2}-\\d{2}$",
          description: "Reference date in YYYY-MM-DD format (defaults to current UTC date).",
        },
        stage: {
          type: "string",
          enum: [...BASELINE.vocabulary.stages],
          description: "Filter returned items to one checklist stage.",
        },
        relationship: {
          type: "string",
          enum: [...BASELINE.vocabulary.relationships],
          description: "Filter returned items to one relationship group.",
        },
        status: {
          type: "string",
          enum: [...CHECKLIST_STATUSES],
          description: "Filter returned items to one evaluated status.",
        },
        notApplicableItemIds: {
          type: "array",
          items: { type: "string" },
          description: "Checklist item IDs marked not applicable by the caller.",
        },
        matches: {
          type: "array",
          description: "Optional caller-supplied document matches to evaluate statelessly.",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["itemId"],
            properties: {
              itemId: { type: "string", description: "Baseline checklist item ID." },
              documentId: { type: "string", description: "Caller document reference ID." },
              name: { type: "string", description: "Display label for the matched document." },
              signed: {
                type: "string",
                enum: [...SIGNED_STATES],
                description: "Signature state reported by the caller.",
              },
              date: {
                type: "string",
                pattern: "^\\d{4}-\\d{2}-\\d{2}$",
                description: "Document or filing date in YYYY-MM-DD format.",
              },
              nextDate: {
                type: "string",
                pattern: "^\\d{4}-\\d{2}-\\d{2}$",
                description: "Manual follow-up date in YYYY-MM-DD format.",
              },
              parties: { type: "string", description: "Optional parties text." },
              amount: { type: "string", description: "Optional amount text." },
            },
          },
        },
        includeItems: {
          type: "boolean",
          default: false,
          description: "Include paginated checklist items in the output (defaults to true when stage, relationship, or status is supplied).",
        },
        offset: {
          type: "integer",
          minimum: 0,
          default: 0,
          description: "Zero-based offset for paginated checklist items.",
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: MAX_CHECKLIST_ITEMS_LIMIT,
          default: DEFAULT_CHECKLIST_ITEMS_LIMIT,
          description: "Maximum number of checklist items to return per page (1 to 50).",
        },
      },
    },
  },
  {
    name: "compare_entities",
    title: "Compare Colorado and Delaware entity forms",
    description:
      "Compare Colorado LLC, Colorado C corp, and Delaware C corp across 12 statutory factors with citations. Lists tax-related statutory rules with sources and a non-tax-advice disclosure.",
    annotations: {
      title: "Compare Colorado and Delaware Entities",
      ...READ_ONLY_ANNOTATIONS,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        forms: {
          type: "array",
          minItems: 1,
          uniqueItems: true,
          items: { type: "string", enum: [...ENTITY_FORM_IDS] },
          description: "Subset of entity form IDs to include (defaults to all three).",
        },
        factors: {
          type: "array",
          minItems: 1,
          uniqueItems: true,
          items: { type: "string", enum: [...ENTITY_FACTOR_IDS] },
          description: "Subset of comparison factor IDs to include (defaults to all 12).",
        },
      },
    },
  },
  {
    name: "calculate_83b_deadline",
    title: "Calculate IRC Section 83(b) 30-day deadline",
    description:
      "Compute the 30-day IRC Section 83(b) mailing deadline from an equity event date using 26 U.S.C. 7503 and 26 CFR 301.7503-1(b) weekend and federal/D.C. holiday shifting, plus optional statewide service-center holidays.",
    annotations: {
      title: "Calculate IRC 83(b) Deadline",
      ...READ_ONLY_ANNOTATIONS,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["eventDate"],
      properties: {
        eventDate: {
          type: "string",
          pattern: "^\\d{4}-\\d{2}-\\d{2}$",
          description: "Equity transfer, purchase, or issuance date in YYYY-MM-DD format.",
        },
        extraHolidays: {
          type: "array",
          items: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
          description: "Optional YYYY-MM-DD statewide legal holidays at the applicable IRS Service Center.",
        },
      },
    },
  },
] as const);

export interface ToolCallOutcome {
  readonly ok: boolean;
  readonly data: Record<string, unknown>;
  readonly headerLines: readonly string[];
}

export interface RpcSessionContext {
  protocolVersion: string;
}

export interface McpHandlers {
  search_templates(args?: Record<string, unknown>): ToolCallOutcome;
  get_template(args?: Record<string, unknown>): ToolCallOutcome;
  evaluate_checklist(args?: Record<string, unknown>): ToolCallOutcome;
  compare_entities(args?: Record<string, unknown>): ToolCallOutcome;
  calculate_83b_deadline(args?: Record<string, unknown>): ToolCallOutcome;
}

/**
 * Checks MCP-authored copy against the A9 banned lookup term list.
 * Call this on metadata, titles, descriptions, and framing/error strings (never on raw CC0 template bodies
 * or verbatim PRODUCT_NOTICES strings that intentionally state refusals).
 */
export function validateMcpCopy(text: string): string[] {
  return checkBannedLookupTerms(text);
}

/**
 * Collects all MCP-authored metadata strings (server title, tool titles, descriptions, and schema property descriptions).
 */
export function collectMcpMetadataStrings(): string[] {
  const strings: string[] = [SERVER_INFO.title];
  const visitSchema = (schema: Record<string, unknown>): void => {
    if (typeof schema.description === "string") strings.push(schema.description);
    const props = schema.properties;
    if (isPlainObject(props)) {
      for (const value of Object.values(props)) {
        if (isPlainObject(value)) visitSchema(value);
      }
    }
    const items = schema.items;
    if (isPlainObject(items)) visitSchema(items);
  };
  for (const tool of toolDefinitions) {
    strings.push(tool.title, tool.description, tool.annotations.title);
    visitSchema(tool.inputSchema as unknown as Record<string, unknown>);
  }
  return strings;
}

/**
 * Returns every A9 banned term hit discovered across MCP-authored metadata strings.
 */
export function assertCleanMcpMetadata(): Array<{ text: string; terms: string[] }> {
  const findings: Array<{ text: string; terms: string[] }> = [];
  for (const text of collectMcpMetadataStrings()) {
    const terms = validateMcpCopy(text);
    if (terms.length > 0) findings.push({ text, terms });
  }
  return findings;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const TOOL_ALLOWED_KEYS = new Map<string, ReadonlySet<string>>(
  toolDefinitions.map((tool) => [
    tool.name,
    new Set(Object.keys((tool.inputSchema as { properties: Record<string, unknown> }).properties)),
  ]),
);

const CHECKLIST_MATCH_ALLOWED_KEYS: ReadonlySet<string> = new Set(
  Object.keys(
    (
      toolDefinitions
        .find((tool) => tool.name === "evaluate_checklist")!
        .inputSchema.properties.matches.items as { properties: Record<string, unknown> }
    ).properties,
  ),
);

function rejectUnknownKeys(
  obj: Record<string, unknown>,
  allowedKeys: ReadonlySet<string>,
  context: string,
): string | null {
  const unknown = Object.keys(obj).filter((key) => !allowedKeys.has(key));
  if (unknown.length === 0) return null;
  const label = context ? ` in ${context}` : "";
  return `Unknown field(s)${label}: ${unknown.join(", ")}. Allowed fields: ${[...allowedKeys].join(", ")}.`;
}

function errorOutcome(
  error: string,
  headerLines: readonly string[] = [PRODUCT_NOTICES.shortLine],
  extraData: Record<string, unknown> = {},
): ToolCallOutcome {
  return {
    ok: false,
    headerLines,
    data: {
      notice: PRODUCT_NOTICES.shortLine,
      ...extraData,
      error,
    },
  };
}

function isExcludedOrTraversalTemplateId(rawId: string): "held-back" | "traversal" | null {
  const normalized = rawId.replace(/\\/g, "/");
  if (normalized.startsWith("/")) return "traversal";
  const segments = normalized.split("/").filter(Boolean);
  if (segments.some((seg) => seg === "..")) return "traversal";
  if (segments.includes("held-back")) return "held-back";
  if (segments.some((seg) => seg === "equity-incentive-plan" || seg === "equity-incentive-plan.md")) {
    return "held-back";
  }
  return null;
}

function readOptionalString(
  args: Record<string, unknown>,
  key: string,
): { ok: true; value: string | undefined } | { ok: false; error: string } {
  const raw = args[key];
  if (raw === undefined) return { ok: true, value: undefined };
  if (typeof raw !== "string") return { ok: false, error: `${key} must be a string.` };
  return { ok: true, value: raw };
}

function readOptionalEnum<T extends string>(
  args: Record<string, unknown>,
  key: string,
  allowed: readonly T[],
): { ok: true; value: T | undefined } | { ok: false; error: string } {
  const raw = args[key];
  if (raw === undefined) return { ok: true, value: undefined };
  if (typeof raw !== "string") return { ok: false, error: `${key} must be a string.` };
  const normalized = raw.trim().toLowerCase();
  const match = allowed.find((item) => item.toLowerCase() === normalized);
  if (!match) {
    return { ok: false, error: `Invalid ${key}: ${raw}. Allowed values: ${allowed.join(", ")}.` };
  }
  return { ok: true, value: match };
}

function readOptionalBoundedInt(
  args: Record<string, unknown>,
  key: string,
  min: number,
  max: number,
  fallback: number,
): { ok: true; value: number } | { ok: false; error: string } {
  const raw = args[key];
  if (raw === undefined) return { ok: true, value: fallback };
  if (typeof raw !== "number" || !Number.isInteger(raw) || raw < min || raw > max) {
    return { ok: false, error: `${key} must be an integer between ${min} and ${max}.` };
  }
  return { ok: true, value: raw };
}

function readUniqueEnumArray<T extends string>(
  raw: unknown,
  key: string,
  allowed: readonly T[],
): { ok: true; value: T[] | undefined } | { ok: false; error: string } {
  if (raw === undefined) return { ok: true, value: undefined };
  if (!Array.isArray(raw) || raw.length === 0) {
    return { ok: false, error: `${key} must be a non-empty array of strings.` };
  }
  const seen = new Set<T>();
  for (const item of raw) {
    if (typeof item !== "string" || !(allowed as readonly string[]).includes(item)) {
      return {
        ok: false,
        error: `Invalid ${key} entry: ${String(item)}. Allowed values: ${allowed.join(", ")}.`,
      };
    }
    if (seen.has(item as T)) {
      return {
        ok: false,
        error: `Duplicate ${key} entry: ${item}. Entries must be unique.`,
      };
    }
    seen.add(item as T);
  }
  return { ok: true, value: [...seen] };
}

function handleSearchTemplates(args: Record<string, unknown> = {}): ToolCallOutcome {
  const unknownError = rejectUnknownKeys(args, TOOL_ALLOWED_KEYS.get("search_templates")!, "");
  if (unknownError) return errorOutcome(unknownError);
  const queryRes = readOptionalString(args, "query");
  if (!queryRes.ok) return errorOutcome(queryRes.error);
  const pathRes = readOptionalEnum(args, "path", CATALOG_PATHS);
  if (!pathRes.ok) return errorOutcome(pathRes.error);
  const entityRes = readOptionalEnum(args, "entity", CATALOG_ENTITIES);
  if (!entityRes.ok) return errorOutcome(entityRes.error);
  const levelRes = readOptionalEnum(args, "level", CATALOG_LEVELS);
  if (!levelRes.ok) return errorOutcome(levelRes.error);
  const kindRes = readOptionalEnum(args, "kind", CATALOG_KINDS);
  if (!kindRes.ok) return errorOutcome(kindRes.error);
  const limitRes = readOptionalBoundedInt(args, "limit", 1, MAX_TEMPLATE_LIMIT, DEFAULT_TEMPLATE_LIMIT);
  if (!limitRes.ok) return errorOutcome(limitRes.error);

  const filter: SearchTemplatesFilter = {
    ...(queryRes.value !== undefined && queryRes.value.trim() ? { query: queryRes.value.trim() } : {}),
    ...(pathRes.value !== undefined ? { path: pathRes.value } : {}),
    ...(entityRes.value !== undefined ? { entity: entityRes.value } : {}),
    ...(levelRes.value !== undefined ? { level: levelRes.value } : {}),
    ...(kindRes.value !== undefined ? { kind: kindRes.value } : {}),
  };

  const allMatches: readonly CatalogTemplateEntry[] = searchTemplates(filter).filter((entry) =>
    isTemplateFile(entry.filePath),
  );
  const templates = allMatches.slice(0, limitRes.value);

  return {
    ok: true,
    headerLines: [PRODUCT_NOTICES.shortLine],
    data: {
      notice: PRODUCT_NOTICES.shortLine,
      templateListNotice: BASELINE.template_notice,
      licenceNotice: PRODUCT_NOTICES.templateLicenceLine,
      totalMatched: allMatches.length,
      returned: templates.length,
      filters: {
        ...filter,
        limit: limitRes.value,
      },
      templates,
      bundledFormsPinnedCount: BUNDLED_FORMS_SUMMARY.pinnedFiles.length,
    },
  };
}

function handleGetTemplate(args: Record<string, unknown> = {}): ToolCallOutcome {
  const unknownError = rejectUnknownKeys(args, TOOL_ALLOWED_KEYS.get("get_template")!, "");
  if (unknownError) return errorOutcome(unknownError);
  const rawId = args.id;
  if (typeof rawId !== "string" || !rawId.trim()) {
    return errorOutcome("id must be a non-empty template id or relative filePath.");
  }
  const trimmedId = rawId.trim();
  const excluded = isExcludedOrTraversalTemplateId(trimmedId);
  if (excluded === "held-back") {
    return errorOutcome("Held-back templates are excluded from this read-only server.");
  }
  if (excluded === "traversal") {
    return errorOutcome("Invalid template identifier.");
  }

  const partRes = readOptionalBoundedInt(args, "part", 1, Number.MAX_SAFE_INTEGER, 1);
  if (!partRes.ok) {
    return errorOutcome("part must be an integer greater than or equal to 1.");
  }
  const maxTokensRes = readOptionalBoundedInt(
    args,
    "maxTokens",
    MIN_TEMPLATE_PART_TOKENS,
    TEMPLATE_PART_TOKENS,
    TEMPLATE_PART_TOKENS,
  );
  if (!maxTokensRes.ok) return errorOutcome(maxTokensRes.error);

  const result = getTemplatePart(trimmedId, partRes.value, maxTokensRes.value);
  if (!result) {
    const firstPart = getTemplatePart(trimmedId, 1, maxTokensRes.value);
    if (firstPart) {
      return errorOutcome(
        `Part ${partRes.value} is out of range for ${firstPart.template.id}. Available parts: 1..${firstPart.parts}.`,
      );
    }
    return errorOutcome(`No active template found for id: ${trimmedId}.`);
  }

  if (!isTemplateFile(result.template.filePath)) {
    return errorOutcome("Held-back templates are excluded from this read-only server.");
  }

  return {
    ok: true,
    headerLines: [PRODUCT_NOTICES.shortLine],
    data: {
      notice: PRODUCT_NOTICES.shortLine,
      templateCardNotice: BASELINE.template_card_notice,
      licenceNotice: result.licenceNotice,
      template: result.template,
      part: result.part,
      parts: result.parts,
      nextPart: result.nextPart,
      tokens: result.tokens,
      text: result.text,
    },
  };
}

function parseChecklistMatchRows(
  rawMatches: unknown,
): { ok: true; value: MatchRow[] } | { ok: false; error: string } {
  if (rawMatches === undefined) return { ok: true, value: [] };
  if (!Array.isArray(rawMatches)) {
    return { ok: false, error: "matches must be an array of match objects." };
  }
  const rows: MatchRow[] = [];
  for (let i = 0; i < rawMatches.length; i += 1) {
    const entry = rawMatches[i];
    if (!isPlainObject(entry)) {
      return { ok: false, error: `matches[${i}] must be an object.` };
    }
    const unknownMatchError = rejectUnknownKeys(entry, CHECKLIST_MATCH_ALLOWED_KEYS, `matches[${i}]`);
    if (unknownMatchError) {
      return { ok: false, error: unknownMatchError };
    }
    const itemId = entry.itemId;
    if (typeof itemId !== "string" || !itemExists(itemId)) {
      return { ok: false, error: `matches[${i}].itemId is not a known checklist item id.` };
    }
    const documentIdRaw = entry.documentId;
    if (documentIdRaw !== undefined && typeof documentIdRaw !== "string") {
      return { ok: false, error: `matches[${i}].documentId must be a string.` };
    }
    const nameRaw = entry.name;
    if (nameRaw !== undefined && typeof nameRaw !== "string") {
      return { ok: false, error: `matches[${i}].name must be a string.` };
    }
    const signedRaw = entry.signed;
    if (signedRaw !== undefined && (typeof signedRaw !== "string" || !(SIGNED_STATES as readonly string[]).includes(signedRaw))) {
      return { ok: false, error: `matches[${i}].signed must be one of: ${SIGNED_STATES.join(", ")}.` };
    }
    const dateRaw = entry.date;
    if (dateRaw !== undefined && !isDay(dateRaw)) {
      return { ok: false, error: `matches[${i}].date must be a valid YYYY-MM-DD calendar date.` };
    }
    const nextDateRaw = entry.nextDate;
    if (nextDateRaw !== undefined && !isDay(nextDateRaw)) {
      return { ok: false, error: `matches[${i}].nextDate must be a valid YYYY-MM-DD calendar date.` };
    }
    const partiesRaw = entry.parties;
    if (partiesRaw !== undefined && typeof partiesRaw !== "string") {
      return { ok: false, error: `matches[${i}].parties must be a string.` };
    }
    const amountRaw = entry.amount;
    if (amountRaw !== undefined && typeof amountRaw !== "string") {
      return { ok: false, error: `matches[${i}].amount must be a string.` };
    }
    const documentId = documentIdRaw?.trim() || `match-${i + 1}`;
    rows.push({
      id: `caller-${i + 1}`,
      item_id: itemId,
      document_id: documentId,
      name: nameRaw?.trim() || documentId,
      folder: "company",
      source: "upload",
      control_seq: null,
      removed_at: null,
      signed: signedRaw !== undefined ? (signedRaw as SignedState) : null,
      doc_date: dateRaw ?? null,
      next_date: nextDateRaw ?? null,
      parties: partiesRaw ?? null,
      amount: amountRaw ?? null,
      matched_by: "caller",
    });
  }
  return { ok: true, value: rows };
}

function handleEvaluateChecklist(args: Record<string, unknown> = {}): ToolCallOutcome {
  const unknownError = rejectUnknownKeys(args, TOOL_ALLOWED_KEYS.get("evaluate_checklist")!, "");
  if (unknownError) return errorOutcome(unknownError);
  const entityTypeRes = readOptionalEnum(args, "entityType", BASELINE.vocabulary.entity_types);
  if (!entityTypeRes.ok) return errorOutcome(entityTypeRes.error);

  const formationDateRaw = args.formationDate;
  if (formationDateRaw !== undefined && !isDay(formationDateRaw)) {
    return errorOutcome("formationDate must be a valid YYYY-MM-DD calendar date.");
  }

  const reportMonthRaw = args.reportMonth;
  if (reportMonthRaw !== undefined && !isMonth(reportMonthRaw)) {
    return errorOutcome("reportMonth must be an integer between 1 and 12.");
  }

  const today = args.today === undefined ? new Date().toISOString().slice(0, 10) : args.today;
  if (!isDay(today)) {
    return errorOutcome("today must be a valid YYYY-MM-DD calendar date.");
  }

  const stageRes = readOptionalEnum(args, "stage", BASELINE.vocabulary.stages);
  if (!stageRes.ok) return errorOutcome(stageRes.error);
  const relationshipRes = readOptionalEnum(args, "relationship", BASELINE.vocabulary.relationships);
  if (!relationshipRes.ok) return errorOutcome(relationshipRes.error);
  const statusRes = readOptionalEnum(args, "status", CHECKLIST_STATUSES);
  if (!statusRes.ok) return errorOutcome(statusRes.error);

  const naIdsRaw = args.notApplicableItemIds;
  const notApplicableRows: NotApplicableRow[] = [];
  if (naIdsRaw !== undefined) {
    if (!Array.isArray(naIdsRaw)) {
      return errorOutcome("notApplicableItemIds must be an array of checklist item IDs.");
    }
    const seen = new Set<string>();
    for (const itemId of naIdsRaw) {
      if (typeof itemId !== "string" || !itemExists(itemId)) {
        return errorOutcome(`Unknown checklist item id in notApplicableItemIds: ${String(itemId)}.`);
      }
      if (!seen.has(itemId)) {
        seen.add(itemId);
        notApplicableRows.push({ item_id: itemId, decided_by: "caller" });
      }
    }
  }

  const matchesRes = parseChecklistMatchRows(args.matches);
  if (!matchesRes.ok) return errorOutcome(matchesRes.error);

  const includeItemsRaw = args.includeItems;
  if (includeItemsRaw !== undefined && typeof includeItemsRaw !== "boolean") {
    return errorOutcome("includeItems must be a boolean.");
  }
  const offsetRes = readOptionalBoundedInt(args, "offset", 0, Number.MAX_SAFE_INTEGER, 0);
  if (!offsetRes.ok) return errorOutcome("offset must be a non-negative integer.");
  const limitRes = readOptionalBoundedInt(
    args,
    "limit",
    1,
    MAX_CHECKLIST_ITEMS_LIMIT,
    DEFAULT_CHECKLIST_ITEMS_LIMIT,
  );
  if (!limitRes.ok) return errorOutcome(limitRes.error);

  const facts = companyFacts({
    entityType: entityTypeRes.value ?? null,
    formationDate: formationDateRaw ?? null,
    reportMonth: reportMonthRaw ?? null,
  });

  const view = buildChecklist(facts, matchesRes.value, notApplicableRows, today);
  const summary = checklistSummary(view);
  const hasItemFilter =
    stageRes.value !== undefined || relationshipRes.value !== undefined || statusRes.value !== undefined;
  const shouldIncludeItems = includeItemsRaw ?? hasItemFilter;

  const data: Record<string, unknown> = {
    notice: PRODUCT_NOTICES.shortLine,
    deadlineWarning: PRODUCT_NOTICES.deadlineWarning,
    checklistStatus: view.status,
    drafted: view.drafted,
    scope: view.scope,
    today: view.today,
    entityLabel: view.entityLabel,
    formationDate: view.formationDate,
    reportMonth: view.reportMonth,
    reachedStageLabels: view.reachedStageLabels,
    counts: view.counts,
    stages: view.stages,
    relationships: view.relationships,
    nextDates: summary.nextDates,
    totalItems: view.items.length,
  };

  if (shouldIncludeItems) {
    const relationshipMap = new Map(BASELINE.items.map((item) => [item.id, item.relationship]));
    const filtered = view.items.filter((item) => {
      if (stageRes.value !== undefined && item.stage !== stageRes.value) return false;
      if (relationshipRes.value !== undefined && relationshipMap.get(item.id) !== relationshipRes.value) {
        return false;
      }
      if (statusRes.value !== undefined && item.status !== statusRes.value) return false;
      return true;
    });
    const page = filtered.slice(offsetRes.value, offsetRes.value + limitRes.value);
    const nextOffset = offsetRes.value + page.length < filtered.length ? offsetRes.value + page.length : null;
    data.totalFilteredItems = filtered.length;
    data.offset = offsetRes.value;
    data.limit = limitRes.value;
    data.nextOffset = nextOffset;
    data.items = page;
  }

  return {
    ok: true,
    headerLines: [PRODUCT_NOTICES.shortLine],
    data,
  };
}

function handleCompareEntities(args: Record<string, unknown> = {}): ToolCallOutcome {
  const headerLines = [PRODUCT_NOTICES.shortLine, PRODUCT_NOTICES.taxLawDisclosure] as const;
  const unknownError = rejectUnknownKeys(args, TOOL_ALLOWED_KEYS.get("compare_entities")!, "");
  if (unknownError) {
    return errorOutcome(unknownError, headerLines, {
      taxLawDisclosure: PRODUCT_NOTICES.taxLawDisclosure,
    });
  }
  const formsRes = readUniqueEnumArray(args.forms, "forms", ENTITY_FORM_IDS);
  if (!formsRes.ok) {
    return errorOutcome(formsRes.error, headerLines, {
      taxLawDisclosure: PRODUCT_NOTICES.taxLawDisclosure,
    });
  }
  const factorsRes = readUniqueEnumArray(args.factors, "factors", ENTITY_FACTOR_IDS);
  if (!factorsRes.ok) {
    return errorOutcome(factorsRes.error, headerLines, {
      taxLawDisclosure: PRODUCT_NOTICES.taxLawDisclosure,
    });
  }

  const selectedFormIds = formsRes.value ?? ENTITY_FORM_IDS;
  const selectedForms = ENTITY_FORMS.filter((form) => selectedFormIds.includes(form.id));
  const selectedFactors: readonly MatrixFactor[] = factorsRes.value
    ? ENTITY_MATRIX.filter((factor) => factorsRes.value!.includes(factor.id))
    : ENTITY_MATRIX;

  const citeSet = new Set<string>();
  const factors = selectedFactors.map(({ id, factor, cells }) => {
    const pickedCells: Record<string, { text: string; cites: readonly string[] }> = {};
    for (const form of selectedForms) {
      const cell = cells[form.id];
      pickedCells[form.id] = cell;
      for (const cite of cell.cites) citeSet.add(cite);
    }
    return {
      id,
      factor,
      cells: pickedCells,
    };
  });

  return {
    ok: true,
    headerLines,
    data: {
      notice: PRODUCT_NOTICES.shortLine,
      taxLawDisclosure: PRODUCT_NOTICES.taxLawDisclosure,
      forms: selectedForms,
      factorCount: factors.length,
      factors,
      citations: [...citeSet],
    },
  };
}

function handleCalculate83bDeadline(args: Record<string, unknown> = {}): ToolCallOutcome {
  const headerLines = [
    PRODUCT_NOTICES.shortLine,
    PRODUCT_NOTICES.taxLawDisclosure,
    PRODUCT_NOTICES.deadlineWarning,
  ] as const;
  const disclosureFields = {
    taxLawDisclosure: PRODUCT_NOTICES.taxLawDisclosure,
    deadlineWarning: PRODUCT_NOTICES.deadlineWarning,
  };

  const unknownError = rejectUnknownKeys(args, TOOL_ALLOWED_KEYS.get("calculate_83b_deadline")!, "");
  if (unknownError) {
    return errorOutcome(unknownError, headerLines, disclosureFields);
  }

  const eventDate = args.eventDate;
  if (typeof eventDate !== "string" || parseIsoDayMs(eventDate) === null) {
    return errorOutcome(
      "eventDate must be a valid YYYY-MM-DD calendar date.",
      headerLines,
      disclosureFields,
    );
  }

  const validatedExtraHolidays: string[] = [];
  if (args.extraHolidays !== undefined) {
    if (!Array.isArray(args.extraHolidays)) {
      return errorOutcome(
        "extraHolidays must be an array of YYYY-MM-DD calendar dates.",
        headerLines,
        disclosureFields,
      );
    }
    for (const day of args.extraHolidays) {
      if (typeof day !== "string" || parseIsoDayMs(day) === null) {
        return errorOutcome(
          `extraHolidays contains an invalid YYYY-MM-DD calendar date: ${String(day)}.`,
          headerLines,
          disclosureFields,
        );
      }
      validatedExtraHolidays.push(day);
    }
  }

  const result = calculateSection83bDeadline(
    eventDate,
    validatedExtraHolidays.length > 0 ? { extraHolidays: validatedExtraHolidays } : undefined,
  );
  if (!result) {
    return errorOutcome(
      "eventDate must be a valid YYYY-MM-DD calendar date.",
      headerLines,
      disclosureFields,
    );
  }

  return {
    ok: true,
    headerLines,
    data: {
      notice: result.notice,
      taxLawDisclosure: result.taxLawDisclosure,
      deadlineWarning: result.deadlineWarning,
      eventDate: result.eventDate,
      rawDay30: result.rawDay30,
      dueDate: result.dueDate,
      shifted: result.shifted,
      shiftDays: result.shiftDays,
      statutoryBasis: result.statutoryBasis,
      extraHolidaysApplied: validatedExtraHolidays,
    },
  };
}

/** Creates the 5 stateless read-only MCP tool handlers. */
export function createHandlers(): McpHandlers {
  return {
    search_templates: handleSearchTemplates,
    get_template: handleGetTemplate,
    evaluate_checklist: handleEvaluateChecklist,
    compare_entities: handleCompareEntities,
    calculate_83b_deadline: handleCalculate83bDeadline,
  };
}

const defaultHandlers: McpHandlers = createHandlers();

export function negotiateProtocolVersion(requested: unknown): ProtocolVersion {
  return typeof requested === "string" && (PROTOCOL_VERSIONS as readonly string[]).includes(requested)
    ? (requested as ProtocolVersion)
    : PROTOCOL_VERSIONS[0];
}

function response(id: unknown, result: unknown): string {
  return JSON.stringify({ jsonrpc: "2.0", id, result });
}

function errorResponse(id: unknown, code: number, message: string): string {
  return JSON.stringify({ jsonrpc: "2.0", id, error: { code, message } });
}

function resolveVersion(versionOrContext?: string | RpcSessionContext): string {
  if (!versionOrContext) return PROTOCOL_VERSIONS[0];
  return typeof versionOrContext === "string" ? versionOrContext : versionOrContext.protocolVersion;
}

function isValidRpcId(id: unknown): id is string | number | null {
  return id === null || typeof id === "string" || (typeof id === "number" && Number.isFinite(id));
}

export function handleRpcMessage(
  message: unknown,
  handlers: McpHandlers = defaultHandlers,
  versionOrContext?: string | RpcSessionContext,
): string | null {
  if (!isPlainObject(message)) {
    return errorResponse(null, -32600, "Invalid request");
  }
  if (message.jsonrpc !== "2.0" || typeof message.method !== "string") {
    return errorResponse(null, -32600, "Invalid request");
  }
  const method = message.method;
  const hasId = Object.prototype.hasOwnProperty.call(message, "id");
  const id = message.id;

  if (
    method === "notifications/initialized" ||
    method === "initialized" ||
    method === "notifications/cancelled"
  ) {
    return null;
  }
  if (!hasId) return null;
  if (!isValidRpcId(id)) {
    return errorResponse(null, -32600, "Invalid request");
  }

  let params: Record<string, unknown> = {};
  if (Object.prototype.hasOwnProperty.call(message, "params") && message.params !== undefined) {
    if (!isPlainObject(message.params)) {
      return errorResponse(id, -32602, "Invalid params");
    }
    params = message.params;
  }

  if (method === "initialize") {
    const negotiated = negotiateProtocolVersion(params.protocolVersion);
    if (versionOrContext && typeof versionOrContext !== "string") {
      versionOrContext.protocolVersion = negotiated;
    }
    return response(id, {
      protocolVersion: negotiated,
      capabilities: { tools: { listChanged: false } },
      serverInfo: SERVER_INFO,
      instructions: INSTRUCTIONS,
    });
  }

  if (method === "server/discover") {
    return response(id, {
      resultType: "complete",
      ttlMs: 300_000,
      cacheScope: "public",
      supportedVersions: PROTOCOL_VERSIONS,
      capabilities: { tools: { listChanged: false } },
      _meta: { "io.modelcontextprotocol/serverInfo": SERVER_INFO },
    });
  }

  const activeVersion = resolveVersion(versionOrContext);
  const isV2026 = activeVersion === "2026-07-28";

  if (method === "ping") {
    return response(id, isV2026 ? { resultType: "complete" } : {});
  }

  if (method === "tools/list") {
    return response(
      id,
      isV2026
        ? { resultType: "complete", ttlMs: 300_000, cacheScope: "public", tools: toolDefinitions }
        : { tools: toolDefinitions },
    );
  }

  if (method === "tools/call") {
    const name = params.name;
    if (typeof name !== "string" || !name.trim()) {
      return errorResponse(id, -32602, "Invalid params: tool name must be a non-empty string");
    }
    if (!Object.hasOwn(handlers, name)) {
      return errorResponse(id, -32602, `Unknown tool: ${name}`);
    }
    let toolArgs: Record<string, unknown> = {};
    if (Object.prototype.hasOwnProperty.call(params, "arguments") && params.arguments !== undefined) {
      if (!isPlainObject(params.arguments)) {
        return errorResponse(id, -32602, "Invalid params: arguments must be an object");
      }
      toolArgs = params.arguments;
    }
    const handler = handlers[name as keyof McpHandlers];
    try {
      const outcome = handler(toolArgs);
      const header = outcome.headerLines.join("\n\n");
      const payload: Record<string, unknown> = {
        structuredContent: outcome.data,
        content: [{ type: "text", text: `${header}\n\n${JSON.stringify(outcome.data, null, 2)}` }],
      };
      if (!outcome.ok) payload.isError = true;
      if (isV2026) payload.resultType = "complete";
      return response(id, payload);
    } catch (error) {
      return errorResponse(id, -32000, `Tool failed: ${(error as Error).message}`);
    }
  }

  return errorResponse(id, -32601, `Method not found: ${method}`);
}

export function handleRpcRaw(
  raw: string,
  handlers: McpHandlers = defaultHandlers,
  versionOrContext?: string | RpcSessionContext,
): string | null {
  let message: unknown;
  try {
    message = JSON.parse(raw);
  } catch {
    return errorResponse(null, -32700, "Parse error");
  }
  if (Array.isArray(message)) {
    if (message.length === 0) return errorResponse(null, -32600, "Invalid JSON-RPC request");
    const answers = message
      .map((entry) => handleRpcMessage(entry, handlers, versionOrContext))
      .filter((entry): entry is string => entry !== null);
    return answers.length > 0 ? `[${answers.join(",")}]` : null;
  }
  return handleRpcMessage(message, handlers, versionOrContext);
}
