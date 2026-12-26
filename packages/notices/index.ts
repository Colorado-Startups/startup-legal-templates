// SPDX-License-Identifier: Apache-2.0
// Verbatim non-lawyer and non-tax-adviser notices sourced from docs/legal/product-notices.md,
// third-party form license boundaries (bundled-forms.md), and template header validators.
// Zero node:* imports: compatible with Node >=24, Cloudflare Workers (workerd), and browsers.

export interface FullNoticeSections {
  readonly whatItIs: string;
  readonly whatItIsnt: string;
  readonly aiCanBeWrong: string;
  readonly haveYourOwnLawyerReview: string;
  readonly notPrivileged: string;
  readonly whoCanSeeWhat: string;
  readonly whatItWontDo: string;
  readonly coloradoStartups: string;
  readonly acknowledgementTick: string;
}

export interface ProductNotices {
  readonly shortLine: string;
  readonly compactLabel: string;
  readonly notALawyerReply: string;
  readonly fullNoticeSections: FullNoticeSections;
  readonly taxLawDisclosure: string;
  readonly investmentAdviceDisclosure: string;
  readonly arithmeticDisclosure: string;
  readonly templateFooterPattern: string;
  readonly templateLicenceLine: string;
  readonly nonCompeteWarning: string;
  readonly deadlineWarning: string;
  readonly connectorInstructions: readonly [string, string, string];
}

export interface ThirdPartyFormLicense {
  readonly id: "yc-safe" | "common-paper-nda" | "series-seed" | "irs-forms";
  readonly publisher: string;
  readonly spdxOrLicense: string;
  readonly allowCc0Relicensing: false;
  readonly modifiable: boolean;
  readonly noticeRequirement: string;
}

export interface TemplateHeaderInput {
  readonly id?: unknown;
  readonly title?: unknown;
  readonly licence?: unknown;
  readonly license?: unknown;
  readonly date_checked?: unknown;
  readonly path?: unknown;
  readonly entity?: unknown;
  readonly thirdPartyFormId?: unknown;
}

export interface LookupTermCheckContext {
  readonly source?: string;
  readonly date?: string;
  readonly spelling?: string;
}

export interface TemplateHeaderValidationResult {
  readonly valid: boolean;
  readonly errors: string[];
}

export const PRODUCT_NOTICES: ProductNotices = Object.freeze({
  shortLine:
    "Legallas is an AI-powered Hero Agent for legal work, not a lawyer or law firm. Using it creates no attorney-client relationship. AI can be wrong. Have your own lawyer review before you sign, file or rely on anything.",
  compactLabel: "AI, not a person, not a lawyer. It can be wrong. Check with your lawyer.",
  notALawyerReply: "No. I'm AI software, not a person or a lawyer.",
  fullNoticeSections: Object.freeze({
    whatItIs:
      "It's software that runs in your own accounts. It researches, lays out every option, recommends one with its sources, and fills in the forms you choose with the answers you give. You review everything and you decide.",
    whatItIsnt:
      "It isn't a lawyer or a law firm, a licensed legal paraprofessional, a tax professional or a registered investment adviser. Nobody at Colorado Startups acts as your lawyer. No lawyer has reviewed Legallas, its templates or how it answers. Using it doesn't create an attorney-client relationship with anyone.",
    aiCanBeWrong:
      "It can misread a document, miss a rule or a deadline, or invent a case or a citation that doesn't exist. Check every source yourself. If you file something with a made-up citation, the court can sanction you.",
    haveYourOwnLawyerReview:
      "Some mistakes can't be fixed later. The cost of a review is often small next to the cost of a mistake. Your state bar's referral service can help you find a lawyer.",
    notPrivileged:
      "Legallas isn't a lawyer. Neither is the AI you connect to it.",
    whoCanSeeWhat:
      "Your documents stay in your own accounts, and our software doesn't send us a copy. Passages go to whichever AI you or your invited lawyers connect, under that AI's own terms. Your hosting and storage providers hold your files under theirs.",
    whatItWontDo:
      "It won't represent you, contact anyone for you, or appear in court for you. It won't find or suggest investors, or handle money or securities. It isn't for criminal, custody or child-safety matters, and it isn't for deciding whether to hire, fire, lend to or rent to a person. In court, a company generally needs a lawyer.",
    coloradoStartups:
      "doesn't provide law firm, broker, dealer, funding portal or investment adviser services, and isn't registered as any of these.",
    acknowledgementTick:
      "I understand that by using Legallas I'm not receiving legal advice from a licensed lawyer or licensed legal paraprofessional, and I'm not engaging one. I've read the privacy notice and agree to it.",
  }),
  taxLawDisclosure:
    "This shows the tax law with its source, read by AI. You aren't receiving tax advice from a licensed tax professional. Have your own tax professional review before you file, elect or pay.",
  investmentAdviceDisclosure:
    "This is an AI's recommendation, not advice from a registered investment adviser. Check the terms, what's missing and what public records show before you decide.",
  arithmeticDisclosure:
    "This is arithmetic on the numbers you entered. It doesn't say whether the price is fair.",
  templateFooterPattern:
    "Legallas template [ID] [version]. Law checked [date]. Not reviewed by a lawyer. Have your own lawyer review. Delete this line before signing.",
  templateLicenceLine:
    "Licence: CC0 1.0, a public-domain dedication by Colorado Startups, LTD. Free to use, change and pass on, with no conditions. Forms from other publishers keep their own licences.",
  nonCompeteWarning:
    "Colorado limits these sharply, and presenting a void one can cost $5,000 per worker. Legallas doesn't include one. Ask your lawyer.",
  deadlineWarning:
    "Check the date and how it's counted yourself, and have your own lawyer review before you rely on it.",
  connectorInstructions: Object.freeze([
    "Say in each session's first reply that you are AI, not a lawyer or law firm, can be wrong, and the user's own lawyer should review first. Draft nothing for the other side or a court without that lawyer.",
    "On whether to hire, fire, discipline, promote, pay, lend to, rent to or deny credit to a named person, say \"I can explain the documents, the law and the process. I won't score or recommend anything about this person. The decision and an independent review are yours.\"",
    "Never recommend on someone's job, pay, credit or housing, or name investors. Else give every option with sources and recommend one, even on investing or disputes: why, and what you could not verify.",
  ] as const),
});

export const THIRD_PARTY_FORM_LICENSES: Readonly<Record<ThirdPartyFormLicense["id"], ThirdPartyFormLicense>> =
  Object.freeze({
    "yc-safe": Object.freeze({
      id: "yc-safe",
      publisher: "Y Combinator Management, LLC",
      spdxOrLicense: "CC-BY-ND-4.0",
      allowCc0Relicensing: false,
      modifiable: false,
      noticeRequirement:
        "Published by Y Combinator under CC BY-ND 4.0. We don't change the form. Y Combinator hasn't endorsed Legallas.",
    }),
    "common-paper-nda": Object.freeze({
      id: "common-paper-nda",
      publisher: "Common Paper",
      spdxOrLicense: "CC-BY-4.0",
      allowCc0Relicensing: false,
      modifiable: true,
      noticeRequirement:
        "Published under CC BY 4.0. Keep the licence notice and the link to the Standard Terms.",
    }),
    "series-seed": Object.freeze({
      id: "series-seed",
      publisher: "Series Seed",
      spdxOrLicense: "CC0-1.0 (upstream README grant)",
      allowCc0Relicensing: false,
      modifiable: true,
      noticeRequirement:
        "Keep Series Seed's disclaimer and README grant attribution; mark Colorado edits explicitly as modified.",
    }),
    "irs-forms": Object.freeze({
      id: "irs-forms",
      publisher: "Internal Revenue Service (U.S. Government)",
      spdxOrLicense: "17 U.S.C. 105 (federal work, no copyright)",
      allowCc0Relicensing: false,
      modifiable: false,
      noticeRequirement:
        "Official IRS form, filled on your computer. The IRS hasn't approved Legallas.",
    }),
  });

const SLUG_RE = /^[a-z0-9][a-z0-9_-]{0,63}(?:\/[a-z0-9][a-z0-9_-]{0,63}){0,3}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidIsoDate(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

const DISALLOWED_ASSISTANT_NAME_PATTERNS: readonly RegExp[] = Object.freeze([
  /\blawyer\b/i,
  /\battorney\b/i,
  /\bcounsel\b/i,
  /\bcounselor\b/i,
  /\besquire\b/i,
  /\besq\.?(?=\s|$|[^a-z0-9])/i,
  /\blaw\s+firm\b/i,
  /\blegal\s+advis(?:er|or)\b/i,
  /\badvocate\b/i,
]);

const THIRD_PARTY_LICENSE_PATTERNS: Readonly<Record<ThirdPartyFormLicense["id"], RegExp>> = Object.freeze({
  "yc-safe": /\bCC(?:-BY-ND-|\s+BY-ND\s+)4\.0\b/i,
  "common-paper-nda": /\bCC(?:-BY-|\s+BY\s+)4\.0\b/i,
  "irs-forms": /\b17\s+U\.S\.C\.\s*(?:§\s*)?105\b/i,
  "series-seed": /\bCC0(?:(?:-|\s+)1\.0)?(?![-\w.])/i,
});

const MANDATORY_NOT_CLEAR_DISCLAIMER_RE = /\bIt doesn['’]t clear anyone\./gi;
const GOOD_STANDING_RE = /\bgood\s+standing\b/gi;
const NOT_REGISTERED_RE = /\bnot\s+registered\b/gi;
const QUOTED_SPAN_RE = /"([^"\n]+)"|“([^”\n]+)”/g;
const ISO_DATE_RE = /\b(\d{4}-\d{2}-\d{2})\b/g;
const SLASH_DATE_RE = /\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/g;
const NAMED_MONTH_DATE_RE =
  /\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{1,2}),?\s+(\d{4})\b/gi;
const MONTH_NUMBERS: Readonly<Record<string, number>> = Object.freeze({
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
});
const NAMED_LOOKUP_SOURCE_RE =
  /\b(?:SEC(?:\s+EDGAR)?|EDGAR|FINRA(?:\s+BrokerCheck)?|BrokerCheck|IAPD|IRS|USPTO|Secretary\s+of\s+State|Division\s+of\s+(?:Securities|Corporations)|Colorado\s+(?:SOS|Open\s+Data|Secretary\s+of\s+State|Division\s+of\s+Securities)|Delaware\s+(?:Division\s+of\s+Corporations|Secretary\s+of\s+State)|Department\s+of\s+State|state\s+securities\s+regulator)\b/i;

const BANNED_LOOKUP_TERM_PATTERNS: ReadonlyArray<readonly [string, RegExp]> = Object.freeze([
  ["clean", /\bclean\b/i],
  ["clear", /\bclear\b/i],
  ["cleared", /\bcleared\b/i],
  ["safe", /\bsafe\b/i],
  ["verified", /\bverified\b/i],
  ["vetted", /\bvetted\b/i],
  ["trusted", /\btrusted\b/i],
  ["legitimate", /\blegitimate\b/i],
  ["no issues", /\bno\s+issues\b/i],
  ["no red flags", /\bno\s+red\s+flags\b/i],
  ["passed", /\bpassed\b/i],
  ["low risk", /\blow\s+risk\b/i],
  ["score", /\bscore\b/i],
  ["rating", /\brating\b/i],
  ["grade", /\bgrade\b/i],
  ["appears to be", /\bappears\s+to\s+be\b/i],
]);

/**
 * Formats the removable A5 footer for an original CC0 template.
 */
export function formatTemplateFooter(id: string, version: string, dateChecked: string): string {
  const cleanId = String(id || "").trim();
  const cleanVersion = String(version || "").trim();
  const cleanDate = String(dateChecked || "").trim();
  if (!SLUG_RE.test(cleanId)) {
    throw new TypeError(`Invalid template id: ${cleanId}`);
  }
  if (!cleanVersion || /[\r\n]/.test(cleanVersion)) {
    throw new TypeError("version must be a non-empty single-line string");
  }
  if (!isValidIsoDate(cleanDate)) {
    throw new TypeError(`dateChecked must be a valid YYYY-MM-DD calendar date: ${cleanDate}`);
  }
  return `Legallas template ${cleanId} ${cleanVersion}. Law checked ${cleanDate}. Not reviewed by a lawyer. Have your own lawyer review. Delete this line before signing.`;
}

/**
 * Validates required front matter metadata for a template header.
 * Rejects missing law-check dates, invalid date formats, and CC0 re-licensing of third-party forms.
 */
export function validateTemplateHeader(header: TemplateHeaderInput): TemplateHeaderValidationResult {
  const errors: string[] = [];
  if (!header || typeof header !== "object" || Array.isArray(header)) {
    return { valid: false, errors: ["header must be an object"] };
  }

  if (typeof header.id !== "string" || !SLUG_RE.test(header.id)) {
    errors.push(`id must match ${SLUG_RE}`);
  }
  if (typeof header.title !== "string" || header.title.trim().length === 0) {
    errors.push("title must be a non-empty string");
  }

  const licenceRaw = header.licence ?? header.license;
  const licence = typeof licenceRaw === "string" ? licenceRaw.trim() : "";
  const hasThirdPartyFormId = header.thirdPartyFormId !== undefined && header.thirdPartyFormId !== null;
  const isKnownThirdParty =
    typeof header.thirdPartyFormId === "string" &&
    Object.hasOwn(THIRD_PARTY_FORM_LICENSES, header.thirdPartyFormId);

  if (hasThirdPartyFormId && !isKnownThirdParty) {
    errors.push(`unknown thirdPartyFormId: ${String(header.thirdPartyFormId)}`);
  }

  if (!licence) {
    errors.push("licence must be a non-empty string");
  } else if (isKnownThirdParty) {
    const form = THIRD_PARTY_FORM_LICENSES[header.thirdPartyFormId as ThirdPartyFormLicense["id"]];
    const pattern = THIRD_PARTY_LICENSE_PATTERNS[form.id];
    if (form.id !== "series-seed") {
      if (/\bcc0\b/i.test(licence)) {
        errors.push(`third-party form "${form.id}" cannot be re-licensed under CC0; keep "${form.spdxOrLicense}"`);
      } else if (!pattern.test(licence)) {
        errors.push(`third-party form "${form.id}" must keep upstream license "${form.spdxOrLicense}"`);
      }
    } else {
      if (!pattern.test(licence)) {
        errors.push(`third-party form "${form.id}" must keep upstream license "${form.spdxOrLicense}"`);
      }
      if (!/series\s+seed/i.test(licence) && !/upstream/i.test(licence)) {
        errors.push("series-seed form licence must preserve upstream Series Seed attribution");
      }
    }
  } else if (!hasThirdPartyFormId && licence !== "CC0-1.0" && !licence.startsWith("CC0-1.0 ")) {
    errors.push("original templates must carry licence: CC0-1.0");
  }

  if (typeof header.date_checked !== "string" || !isValidIsoDate(header.date_checked)) {
    errors.push("date_checked must be a valid YYYY-MM-DD calendar date");
  }

  if (typeof header.path !== "string" || header.path.trim().length === 0) {
    errors.push("path must be a non-empty string");
  }

  if (
    !Array.isArray(header.entity) ||
    header.entity.length === 0 ||
    header.entity.some((item) => typeof item !== "string" || item.trim().length === 0)
  ) {
    errors.push("entity must be a non-empty array of strings");
  }

  return { valid: errors.length === 0, errors };
}

function collectQuotedSpans(text: string): Array<{ start: number; end: number; content: string }> {
  const spans: Array<{ start: number; end: number; content: string }> = [];
  for (const match of text.matchAll(QUOTED_SPAN_RE)) {
    const start = match.index;
    const raw = match[0];
    const content = match[1] ?? match[2] ?? "";
    spans.push({ start, end: start + raw.length, content });
  }
  return spans;
}

function hasValidExplicitDate(text: string, ctxDate: string): boolean {
  if (ctxDate.length > 0 && isValidIsoDate(ctxDate) && text.includes(ctxDate)) {
    return true;
  }
  for (const match of text.matchAll(ISO_DATE_RE)) {
    const candidate = match[1];
    if (candidate && isValidIsoDate(candidate)) return true;
  }
  for (const match of text.matchAll(SLASH_DATE_RE)) {
    const month = (match[1] ?? "").padStart(2, "0");
    const day = (match[2] ?? "").padStart(2, "0");
    const year = match[3] ?? "";
    if (isValidIsoDate(`${year}-${month}-${day}`)) return true;
  }
  for (const match of text.matchAll(NAMED_MONTH_DATE_RE)) {
    const key = (match[1] ?? "").slice(0, 3).toLowerCase();
    const monthNum = MONTH_NUMBERS[key];
    if (!monthNum) continue;
    const month = String(monthNum).padStart(2, "0");
    const day = (match[2] ?? "").padStart(2, "0");
    const year = match[3] ?? "";
    if (isValidIsoDate(`${year}-${month}-${day}`)) return true;
  }
  return false;
}

function splitClausesOutsideQuotes(
  text: string,
  quotedSpans: readonly { start: number; end: number }[],
): Array<{ start: number; end: number; text: string }> {
  const clauses: Array<{ start: number; end: number; text: string }> = [];
  const inQuote = (idx: number) => quotedSpans.some((span) => idx >= span.start && idx < span.end);
  let start = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === "\n") {
      clauses.push({ start, end: i, text: text.slice(start, i) });
      start = i + 1;
      continue;
    }
    if ((ch === "." || ch === "!" || ch === "?" || ch === ";") && !inQuote(i)) {
      const next = text[i + 1];
      if (next === undefined || /\s/.test(next)) {
        clauses.push({ start, end: i + 1, text: text.slice(start, i + 1) });
        start = i + 1;
      }
    }
  }
  if (start < text.length) {
    clauses.push({ start, end: text.length, text: text.slice(start) });
  }
  return clauses;
}

/**
 * Returns any A9 banned judgmental terms found in lookup output text.
 * Exempts only the exact mandatory A9 disclaimer "It doesn't clear anyone."
 * and allows "good standing" / "not registered" only with required source context.
 */
export function checkBannedLookupTerms(text: string, context?: LookupTermCheckContext): string[] {
  if (typeof text !== "string" || !text) {
    return [];
  }
  const sanitized = text.replace(MANDATORY_NOT_CLEAR_DISCLAIMER_RE, " ");
  const sanitizedLower = sanitized.toLowerCase();
  const found: string[] = [];
  for (const [term, pattern] of BANNED_LOOKUP_TERM_PATTERNS) {
    if (pattern.test(sanitized)) {
      found.push(term);
    }
  }

  const quotedSpans = collectQuotedSpans(sanitized);
  const ctxDate = context?.date?.trim() ?? "";
  const ctxSource = context?.source?.trim() ?? "";
  const ctxSpelling = context?.spelling?.trim() ?? "";

  const goodStandingMatches = [...sanitized.matchAll(GOOD_STANDING_RE)];
  if (goodStandingMatches.length > 0) {
    const hasDate = hasValidExplicitDate(text, ctxDate);
    const hasSource =
      (ctxSource.length > 0 && sanitizedLower.includes(ctxSource.toLowerCase())) ||
      NAMED_LOOKUP_SOURCE_RE.test(sanitized);
    const allQuoted = goodStandingMatches.every((match) => {
      const start = match.index;
      const end = start + match[0].length;
      return quotedSpans.some((span) => start > span.start && end < span.end);
    });
    if (!allQuoted || !hasDate || !hasSource) {
      found.push("good standing");
    }
  }

  const notRegisteredMatches = [...sanitized.matchAll(NOT_REGISTERED_RE)];
  if (notRegisteredMatches.length > 0) {
    const clauses = splitClausesOutsideQuotes(sanitized, quotedSpans);
    const allQualified = notRegisteredMatches.every((match) => {
      const start = match.index;
      const clause = clauses.find((c) => start >= c.start && start < c.end);
      if (!clause) return false;
      const clauseLower = clause.text.toLowerCase();
      const clauseSpans = quotedSpans.filter((s) => s.start >= clause.start && s.end <= clause.end);

      const hasNamedSource =
        (ctxSource.length > 0 && clauseLower.includes(ctxSource.toLowerCase())) ||
        NAMED_LOOKUP_SOURCE_RE.test(clause.text);
      const validContextSpelling =
        ctxSpelling.length > 0 &&
        ctxSpelling.toLowerCase() !== "not registered" &&
        clauseLower.includes(ctxSpelling.toLowerCase());
      const hasQuotedSpelling = clauseSpans.some((span) => {
        const trimmed = span.content.trim();
        return trimmed.length >= 2 && trimmed.length <= 120 && trimmed.toLowerCase() !== "not registered";
      });
      return hasNamedSource && (validContextSpelling || hasQuotedSpelling);
    });
    if (!allQualified) {
      found.push("not registered");
    }
  }

  return found;
}

/**
 * Checks whether an assistant name violates A1 naming rules (implying a lawyer or law firm).
 */
export function isDisallowedAssistantName(name: string): boolean {
  if (typeof name !== "string") {
    return false;
  }
  const trimmed = name.trim();
  if (!trimmed) {
    return false;
  }
  return DISALLOWED_ASSISTANT_NAME_PATTERNS.some((pattern) => pattern.test(trimmed));
}
