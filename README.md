# startup-legal-templates

> Legallas is an AI-powered Hero Agent for legal work, not a lawyer or law firm. Using it creates no attorney-client relationship. AI can be wrong. Have your own lawyer review before you sign, file or rely on anything.

Open-source dual-licensed library providing **verbatim non-lawyer and non-tax-adviser notices**, third-party form license pinning (`bundled-forms.md`), and upcoming CC0 1.0 startup legal templates (78 docs), 118-item baseline checklist, Colorado vs Delaware entity matrix, IRC Section 83(b) deadline calculator, and read-only MCP.

```mermaid
flowchart LR
  CODE["Code & validators<br/>Apache-2.0 (root LICENSE)"] --> PKG["@colorado-startups/<br/>startup-legal-templates"]
  ORIG["Original templates<br/>CC0 1.0 (templates/LICENSE)"] --> PKG
  THIRD["Third-party forms<br/>bundled-forms.md (SHA-256 pinned)"] -.->|"keep upstream license"| PKG
```

## Dual Licensing Boundary

| Surface | License | Location | Notes |
| --- | --- | --- | --- |
| Code, types, validators, tests, CI | `Apache-2.0` | [`LICENSE`](LICENSE), `packages/` | Zero runtime dependencies, zero `node:*` imports |
| Original legal templates (planned `SLT-2`) | `CC0-1.0` | [`templates/LICENSE`](templates/LICENSE) | Public-domain dedication by Colorado Startups, LTD; no lawyer has reviewed this license choice |
| Third-party public forms | Exact upstream license | [`bundled-forms.md`](bundled-forms.md) | YC SAFE (`CC BY-ND 4.0`), Common Paper MNDA (`CC BY 4.0`), Series Seed (`CC0` README grant), IRS forms (`17 U.S.C. 105`). Never re-licensed under CC0 |

## What Ships Now (`SLT-1`)

| File / Export | Purpose |
| --- | --- |
| [`docs/legal/product-notices.md`](docs/legal/product-notices.md) | Verbatim copy of Legallas non-lawyer, non-tax-adviser, privilege, lookup, and connector notices |
| [`templates/LICENSE`](templates/LICENSE) | CC0 1.0 Universal dedication for original templates |
| [`bundled-forms.md`](bundled-forms.md) | Third-party form license inventory and `10` pinned SHA-256 hashes (none copied into this repo) |
| `PRODUCT_NOTICES` | Deeply frozen verbatim notice strings verified against `docs/legal/product-notices.md` by tests |
| `THIRD_PARTY_FORM_LICENSES` | Frozen upstream license rules with `allowCc0Relicensing: false` |
| `validateTemplateHeader()` | Enforces slug `id`, `title`, exact license, `YYYY-MM-DD` `date_checked`, `path`, and `entity` |
| `formatTemplateFooter()` | Builds the removable A5 footer carrying template ID, version, and law-check date |
| `checkBannedLookupTerms()` | Flags A9 banned judgmental terms (`clear`, `safe`, `verified`, `no red flags`, etc.) |
| `isDisallowedAssistantName()` | Flags A1 names implying a lawyer, attorney, counsel, Esq., or law firm |

## Quickstart

```ts
import {
  PRODUCT_NOTICES,
  formatTemplateFooter,
  validateTemplateHeader,
} from "@colorado-startups/startup-legal-templates";

console.log(PRODUCT_NOTICES.shortLine);

const check = validateTemplateHeader({
  id: "colorado-llc-articles",
  title: "Colorado LLC articles of organization",
  licence: "CC0-1.0",
  date_checked: "2026-11-02",
  path: "founders",
  entity: ["colorado-llc"],
});

const footer = formatTemplateFooter("colorado-llc-articles", "v1.0", "2026-11-02");
```

## Roadmap ([Board #55](https://github.com/orgs/Colorado-Startups/projects/55))

| Card | Milestone | Status |
| --- | --- | --- |
| `SLT-1` | Dual Apache-2.0/CC0 licensing, verbatim non-lawyer notices, `llms.txt`, and CI | Done |
| `SLT-2` | Extract 78 CC0 legal templates, 118-item baseline checklist, and CO/DE entity matrix | Todo |
| `SLT-3` | Extract pure IRC Section 83(b) / 7503 30-day deadline calculator package | Todo |
| `SLT-4` | Ship read-only Startup Legal Templates MCP server (`/mcp` + `server.json`) | Todo |
| `SLT-5` | Pin `startup-legal-templates` in `Legallas` via `product.lock` | Todo |

## Local Checks

```bash
npm run check:dashes
npm run typecheck
npm run build
npm test
```

## Security & License

- Code: `Apache-2.0` ([`LICENSE`](LICENSE)). Original templates: `CC0-1.0` ([`templates/LICENSE`](templates/LICENSE)).
- Zero runtime dependencies, zero secrets, zero Hero Agent brand/3D assets.
- See [`SECURITY.md`](SECURITY.md) and [`THREAT-MODEL.md`](THREAT-MODEL.md).
