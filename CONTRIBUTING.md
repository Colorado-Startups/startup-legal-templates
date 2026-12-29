# Contributing to startup-legal-templates

Thank you for helping founders with clear, open legal templates and tools.

> Legallas is an AI-powered Hero Agent for legal work, not a lawyer or law firm. Using it creates no attorney-client relationship. AI can be wrong. Have your own lawyer review before you sign, file or rely on anything.

## Licensing Rules

| Contribution | License | Requirement |
| --- | --- | --- |
| Code, types, validators, MCP, tests, CI | `Apache-2.0` | Keep root [`LICENSE`](LICENSE) headers (`SPDX-License-Identifier: Apache-2.0`) |
| Original templates under `templates/` | `CC0-1.0` | Draft from statutes and first principles; never adapt restricted third-party forms |
| Third-party public forms (`bundled-forms.md`) | Exact upstream license | Keep exact upstream attribution and SHA-256 pins; never re-license under CC0 |

## Pull Request Workflow

```mermaid
flowchart LR
  B["Branch off main"] --> E["Edit + regenerate catalog"] --> C["Local checks"] --> S["git commit -s (DCO)"] --> P["Draft PR -> Ready"] --> R["CI + exact-SHA review"] --> M["Squash merge"]
```

1. Branch from `main` (`feat/*`, `fix/*`, or `docs/*`). Never push directly to `main`.
2. Preserve verbatim legal notices from [`docs/legal/product-notices.md`](docs/legal/product-notices.md).
3. If you change anything under `templates/` or `bundled-forms.md`, run `npm run generate:catalog`.
4. Commit with Developer Certificate of Origin sign-off (`git commit -s`).
5. Use plain English, tables and diagrams first, and zero Unicode em dashes or spaced en dashes.
6. Never include secrets, tokens, personal data, private paths, or Hero Agent brand/3D assets.
7. Open the pull request as a draft, mark it ready once checks pass, and wait for green CI and exact-SHA review.

## Local Checks

```bash
npm run generate:catalog
npm run check:dashes
npm run typecheck
npm run build
npm test
npm run check:pack
```
