# startup-legal-templates

> Legallas is an AI-powered Hero Agent for legal work, not a lawyer or law firm. Using it creates no attorney-client relationship. AI can be wrong. Have your own lawyer review before you sign, file or rely on anything.

Open-source dual-licensed library providing **verbatim non-lawyer and non-tax-adviser notices**, third-party form license pinning (`bundled-forms.md`), CC0 1.0 startup legal templates (83 docs), zero-FS template catalog and 10k-token chunker (`./catalog`), 123-item baseline checklist, Colorado vs Delaware entity matrix, IRC Section 83(b) deadline calculator, pure read-only MCP core and local stdio server (`./mcp`, `mcp:stdio`), and upcoming Streamable HTTP `/mcp` Worker.

```mermaid
flowchart LR
  CODE["Code & validators<br/>Apache-2.0 (root LICENSE)"] --> PKG["@colorado-startups/<br/>startup-legal-templates"]
  ORIG["Original templates<br/>CC0 1.0 (templates/LICENSE)"] --> PKG
  THIRD["Third-party forms<br/>bundled-forms.md (SHA-256 pinned)"] -.->|"keep upstream license"| PKG
```

## Dual Licensing Boundary

| Surface | License | Location | Notes |
| --- | --- | --- | --- |
| Code, types, validators, tests, CI | `Apache-2.0` | [`LICENSE`](LICENSE), `packages/`, `mcp/` | Zero runtime dependencies; zero `node:*` imports in `packages/` and `mcp/core.ts` (`mcp/stdio-server.ts` is the local Node stdio wrapper) |
| Original legal templates | `CC0-1.0` | [`templates/LICENSE`](templates/LICENSE) | Public-domain dedication by Colorado Startups, LTD; no lawyer has reviewed this license choice |
| Third-party public forms | Exact upstream license | [`bundled-forms.md`](bundled-forms.md) | YC SAFE (`CC BY-ND 4.0`), Common Paper MNDA (`CC BY 4.0`), Series Seed (`CC0` README grant), IRS forms (`17 U.S.C. 105`). Never re-licensed under CC0 |

## What Ships Now (`SLT-1`, `SLT-2`, `SLT-3`, `SLT-4a`, `SLT-4b`)

| File / Export | Purpose |
| --- | --- |
| [`docs/legal/product-notices.md`](docs/legal/product-notices.md) | Verbatim copy of Legallas non-lawyer, non-tax-adviser, privilege, lookup, and connector notices |
| [`templates/LICENSE`](templates/LICENSE) | CC0 1.0 Universal dedication for original templates |
| `templates/` + [`bundled-forms.md`](bundled-forms.md) | 83 YAML-front-matter documents (`38` founders, `1` held-back, `21` investors, `22` raise including `5` venture debt, `1` `bundled-forms.md` inventory with `10` SHA-256 pins) |
| [`docs/checklist/baseline.toml`](docs/checklist/baseline.toml) | Machine-readable 123-item baseline startup legal checklist |
| `PRODUCT_NOTICES`, `THIRD_PARTY_FORM_LICENSES` | Deeply frozen verbatim notice strings and upstream license rules (`allowCc0Relicensing: false`) |
| `validateTemplateHeader()`, `formatTemplateFooter()`, `checkBannedLookupTerms()`, `isDisallowedAssistantName()` | Header/footer validation (supports flat and path-qualified IDs), A9 banned lookup terms (with conditional `"good standing"` and `"not registered"` checks), and A1 assistant naming checks (`./notices`) |
| `parseTemplateFrontMatter()`, `validateTemplateMarkdown()` | Zero-dep YAML front matter parser and markdown validator (`./templates`) |
| `TEMPLATES`, `TEMPLATE_TEXT`, `BUNDLED_FORMS_SUMMARY`, `searchTemplates()`, `getTemplate()`, `getTemplatePart()`, `templateParts()`, `splitText()`, `tokensOf()`, `isTemplateFile()` | Zero-FS template catalog (81 active CC0 templates, `held-back/` excluded, 10 SHA-256 pins separated), deterministic search/filter, and 10,000-token chunker (`./catalog`) |
| `BASELINE`, `buildChecklist()`, `checklistSummary()`, `parseMatchInput()` | Pure 123-item checklist evaluator and date calculator (`./checklist`) |
| `ENTITY_FORMS`, `ENTITY_MATRIX`, `matrixCites()`, `resolveMatrix()` | Colorado LLC vs Colorado C corp vs Delaware C corp comparison matrix with statute citation helpers (`./entity-matrix`) |
| `section83bDueDate()`, `calculateSection83bDeadline()`, `effective83bDue()` | Pure IRC Section 83(b) / 7503 30-day postmark deadline calculator with historical holidays, service-center `extraHolidays`, and mandatory tax-law disclosure (`./section-83b`) |
| `SERVER_INFO`, `INSTRUCTIONS`, `PROTOCOL_VERSIONS`, `toolDefinitions`, `createHandlers()`, `handleRpcMessage()`, `handleRpcRaw()`, `negotiateProtocolVersion()`, `validateMcpCopy()`, `assertCleanMcpMetadata()` | Pure read-only JSON-RPC 2.0 MCP core (`2024-11-05` to `2026-07-28`, 5 read-only tools with verbatim disclosures, `additionalProperties: false` & `uniqueItems: true` checks, `held-back/` and traversal rejection) plus `npm run mcp:stdio` (`./mcp`) |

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
| `SLT-2` | Extract 78 CC0 legal templates, 118-item baseline checklist, and CO/DE entity matrix | Done |
| `SLT-3` | Extract pure IRC Section 83(b) / 7503 30-day deadline calculator package | Done |
| `SLT-4a` | Build zero-FS template catalog, search, and 10k-token chunking package (`./catalog`) | Done |
| `SLT-4b` | Build pure read-only MCP core, stdio server, and contract tests | Done |
| `SLT-4c` | Deploy zero-storage Streamable HTTP `/mcp` Worker and Official MCP Registry (`server.json`) | Todo |
| `SLT-5` | Pin `startup-legal-templates` in `Legallas` via `product.lock` | Todo |
| `SLT-9` | Publish `@colorado-startups/startup-legal-templates` package and OIDC provenance release workflow | Done |
| `SLT-13` | Add 5 Venture Debt, Equipment Financing & Credit Facility CC0 templates and 5 checklist items | In Progress |

## Releases & OIDC Provenance

Tagged releases (`vX.Y.Z`) run [`.github/workflows/release.yml`](.github/workflows/release.yml): `verify` (metadata, lockfile, `CHANGELOG.md`, gitleaks, build, tests, `npm run check:pack`, `npm publish --dry-run`) -> `publish-npm` (`id-token: write`, `--provenance`, zero stored npm tokens) -> `github-release`.

One-time npmjs.org bootstrap before pushing the first `v*` tag:

1. Create or stage the initial `@colorado-startups/startup-legal-templates` package on npmjs.org.
2. Configure Trusted Publishing (`Colorado-Startups` / `startup-legal-templates` / `release.yml`).
3. Confirm `.github/workflows/release.yml` passes via `workflow_dispatch` on `main`, then push annotated tag `v0.2.0`.

## Local Checks

```bash
node tools/generate-catalog.mjs --check
npm run check:dashes
npm run typecheck
npm run build
npm test
npm run check:pack
```

## Security & License

- Code: `Apache-2.0` ([`LICENSE`](LICENSE)). Original templates: `CC0-1.0` ([`templates/LICENSE`](templates/LICENSE)).
- Zero runtime dependencies, zero secrets, zero Hero Agent brand/3D assets.
- See [`SECURITY.md`](SECURITY.md) and [`THREAT-MODEL.md`](THREAT-MODEL.md).
