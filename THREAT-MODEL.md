# Threat Model

## Scope

`@colorado-startups/startup-legal-templates` (`SLT-1`) provides verbatim non-lawyer and non-tax-adviser notices, dual-licensing files, third-party form license pinning (`bundled-forms.md`), and pure template header validators with zero runtime dependencies.

## Trust Boundaries & Mitigations

| Threat | Mitigation |
| --- | --- |
| Silent drift in non-lawyer / non-tax-adviser notices | `test/notices.test.mjs` asserts every exported string in `PRODUCT_NOTICES` appears verbatim in `docs/legal/product-notices.md` |
| Accidental CC0 re-licensing of third-party forms (YC SAFE, Common Paper, IRS) | `validateTemplateHeader()` rejects CC0 on third-party forms and `bundled-forms.md` pins upstream licenses and SHA-256 hashes |
| Runtime tampering with exported notices or license rules | `PRODUCT_NOTICES`, `THIRD_PARTY_FORM_LICENSES`, and regex arrays are deeply frozen via `Object.freeze()` |
| Judgmental lookup claims or lawyer-implying assistant names | `checkBannedLookupTerms()` enforces A9 banned terms and `isDisallowedAssistantName()` enforces A1 naming rules |
| Secret leakage or private customer data in public Git history | Zero customer data; CI `secret-scan` runs SHA-256-verified `gitleaks 8.30.1` on every PR and push |

## Residual Risks

- No lawyer has reviewed the CC0 license choice, `bundled-forms.md` license readings, or `docs/legal/product-notices.md`.
- Templates (`SLT-2`), the IRC 83(b) calculator (`SLT-3`), and the read-only MCP server (`SLT-4`) arrive in subsequent PRs.
