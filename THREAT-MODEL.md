# Threat Model

## Scope

`@colorado-startups/startup-legal-templates` (`SLT-1`, `SLT-2`, `SLT-3`, `SLT-4a`) provides verbatim non-lawyer and non-tax-adviser notices, dual-licensing files, third-party form license pinning (`bundled-forms.md`), template validation (`./templates`), a zero-FS template catalog and 10k-token chunker (`./catalog`), the 118-item baseline checklist (`./checklist`), the Colorado vs Delaware entity matrix (`./entity-matrix`), and the pure IRC 83(b) / 7503 deadline calculator (`./section-83b`), with zero runtime dependencies and zero `node:*` imports.

## Trust Boundaries & Mitigations

| Threat | Mitigation |
| --- | --- |
| Silent drift in non-lawyer / non-tax-adviser notices | `test/notices.test.mjs` asserts every exported string in `PRODUCT_NOTICES` appears verbatim in `docs/legal/product-notices.md` |
| Accidental CC0 re-licensing of third-party forms (YC SAFE, Common Paper, IRS) | `validateTemplateHeader()` rejects CC0 on third-party forms and `bundled-forms.md` pins upstream licenses and SHA-256 hashes |
| Runtime tampering with exported notices or license rules | `PRODUCT_NOTICES`, `THIRD_PARTY_FORM_LICENSES`, and regex arrays are deeply frozen via `Object.freeze()` |
| Judgmental lookup claims or lawyer-implying assistant names | `checkBannedLookupTerms()` enforces A9 banned terms and `isDisallowedAssistantName()` enforces A1 naming rules |
| Secret leakage or private customer data in public Git history | Zero customer data; CI `secret-scan` runs SHA-256-verified `gitleaks 8.30.1` on every PR and push |
| `held-back/` leakage, prototype-key lookups, or stale catalog data in `./catalog` | `isTemplateFile()` and `tools/generate-catalog.mjs` exclude `held-back/`, `README.md`, and `bundled-forms.md`; `packages/catalog/index.ts` uses `Map` indexes and rejects invalid `limit`/`part` inputs; `test/catalog.test.mjs` enforces byte-for-byte parity with `generate-catalog --check` |
| IRC 83(b) arithmetic presented as licensed tax advice | `calculateSection83bDeadline()` attaches verbatim `PRODUCT_NOTICES.shortLine`, `taxLawDisclosure`, and `deadlineWarning` |

## Residual Risks

- No lawyer has reviewed the CC0 license choice, `bundled-forms.md` license readings, or `docs/legal/product-notices.md`.
- The read-only MCP server (`SLT-4b` stdio core, `SLT-4c` Streamable HTTP Worker and `server.json`) and downstream pinning in `Legallas` (`SLT-5`) arrive in subsequent PRs.
