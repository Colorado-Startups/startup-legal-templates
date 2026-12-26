// SPDX-License-Identifier: Apache-2.0
// Minimal pure statute citation helpers for the Colorado vs Delaware entity matrix.
// Extracted from Legallas/web/worker/law-cite.ts. Zero node:* imports.

export type LawTrack = "civil" | "regulator" | "both";
export type LawKind = "statute" | "regulation" | "guidance" | "jury-instruction" | "case";
export type LawOpinion = "majority" | "concurrence" | "dissent" | "concurrence-dissent";

export interface LawChunk {
  id: string;
  cite: string;
  title: string;
  url: string;
  retrieved: string;
  track: LawTrack;
  kind: LawKind;
  source: string;
  opinion?: LawOpinion;
  author?: string;
}

const PIN = String.raw`((?:\s?\([0-9A-Za-z]{1,6}\))*)`;
const SECTION = String.raw`(?:§§?|sec(?:tion|\.)?|s\.)?\s*`;

function pin(raw: string | undefined): string {
  return (raw ?? "").replace(/\s+/g, "");
}

type Reader = (match: RegExpExecArray) => string;

const READERS: readonly (readonly [RegExp, Reader])[] = [
  [
    new RegExp(
      String.raw`^(?:C\.?\s?R\.?\s?S\.?(?:\s?A\.?)?|Colo\.?\s*Rev\.?\s*Stat\.?(?:\s*Ann\.?)?)\s*,?\s*${SECTION}(\d{1,2}(?:\.\d)?)-(\d{1,3}(?:\.\d)?)-(\d{3,4}(?:\.\d{1,2})?)${PIN}`,
      "i",
    ),
    (m) => `C.R.S. § ${m[1]}-${m[2]}-${m[3]}${pin(m[4])}`,
  ],
  [
    new RegExp(
      String.raw`^(\d{1,2})\s*C\.?\s?F\.?\s?R\.?\s*${SECTION}(\d{1,4}[a-z]?)\.(\d{1,4}(?:[a-z]{1,3}\d{0,3})?(?:(?:\([0-9a-z]{1,4}\))+-\d{1,3}[a-z]?|-\d{1,3}[a-z]?)?)${PIN}`,
      "i",
    ),
    (m) => `${m[1]} C.F.R. § ${m[2]!.toLowerCase()}.${m[3]!.toLowerCase()}${pin(m[4])}`,
  ],
  [
    new RegExp(String.raw`^(\d{1,2})\s*U\.?\s?S\.?\s?C\.?(?:\s?A\.?)?\s*${SECTION}(\d{1,5}[a-z]{0,3}(?:-\d{1,3}[a-z]?)?)${PIN}`, "i"),
    (m) => `${m[1]} U.S.C. § ${m[2]}${pin(m[3])}`,
  ],
  [
    new RegExp(
      String.raw`^(\d{1,2})\s*Del\.?\s*C(?:ode)?\.?(?:\s*Ann\.?)?(?!\s*\d{4},)\s*,?\s*${SECTION}(\d{1,4}[a-z]?(?:-\d{1,4}[a-z]?)?)${PIN}`,
      "i",
    ),
    (m) => `${m[1]} Del. C. § ${m[2]}${pin(m[3])}`,
  ],
  [
    new RegExp(String.raw`^Del\.?\s*Code\s*Ann\.?\s*tit\.?\s*(\d{1,2})\s*,?\s*${SECTION}(\d{1,4}[a-z]?(?:-\d{1,4}[a-z]?)?)${PIN}`, "i"),
    (m) => `${m[1]} Del. C. § ${m[2]}${pin(m[3])}`,
  ],
  [new RegExp(String.raw`^DGCL\s*${SECTION}(\d{1,4}[a-z]?)${PIN}`, "i"), (m) => `8 Del. C. § ${m[1]}${pin(m[2])}`],
  [new RegExp(String.raw`^DLLCA\s*${SECTION}(18-\d{1,4}[a-z]?)${PIN}`, "i"), (m) => `6 Del. C. § ${m[1]}${pin(m[2])}`],
];

/** The unit a chunk belongs to: its id without the ~part suffix. */
export function unitOf(id: string): string {
  return id.replace(/~[0-9]+$/, "");
}

/** The canonical spelling of a statute citation, or null when unsupported. */
export function normalizeCitation(raw: string): string | null {
  const text = raw.replace(/[\u00a0\u2009\u202f]/g, " ").replace(/\s+/g, " ").trim();
  for (const [pattern, read] of READERS) {
    const match = pattern.exec(text);
    if (match) return read(match);
  }
  return null;
}

/** A canonical citation without its pinpoint or span. */
export function baseCitation(cite: string): string {
  return cite.replace(/(?:\([0-9A-Za-z]{1,6}\))+(?:-(?:\([0-9A-Za-z]{1,6}\))+)?$/, "");
}

/** The unit id for a canonical statute citation, or null when unsupported. */
export function unitIdFor(cite: string): string | null {
  const base = baseCitation(cite);
  let m = /^C\.R\.S\. § ([0-9.]+)-([0-9.]+)-([0-9.]+)$/.exec(base);
  if (m) return `crs-${m[1]}-${m[2]}-${m[3]}`.replace(/\./g, "-");
  m = /^(\d+) C\.F\.R\. § (\d+[a-z]?)\.([0-9A-Za-z]+(?:\([0-9A-Za-z]+\))*(?:-[0-9A-Za-z]+)?)$/.exec(base);
  if (m) return `cfr-${m[1]}-${m[2]}-${m[3]!.toLowerCase().replace(/\(([0-9a-z]+)\)/g, "-$1")}`;
  m = /^(\d+) U\.S\.C\. § ([0-9A-Za-z-]+)$/.exec(base);
  if (m) return `usc-${m[1]}-${m[2]!.toLowerCase()}`;
  m = /^(\d+) Del\. C\. § ([0-9A-Za-z-]+)$/.exec(base);
  if (m) return `del-${m[1]}-${m[2]!.toLowerCase()}`;
  return null;
}
