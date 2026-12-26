# AGENTS.md: startup-legal-templates

Instructions for coding agents and contributors working in `Colorado-Startups/startup-legal-templates`.

| Topic | Rule |
| --- | --- |
| Scope | Dual-licensed startup legal templates (`CC0-1.0` original templates in `templates/`), 118-item legal checklist, Colorado vs Delaware entity matrix, IRC 83(b) deadline calculator, and read-only MCP (`Apache-2.0` code) |
| Legal notice | Preserve verbatim notices from `docs/legal/product-notices.md`: not a lawyer or law firm, no legal or tax advice, and no attorney-client relationship |
| Licensing boundary | Never re-license third-party forms (YC SAFE, Series Seed, Common Paper, IRS) under CC0; keep exact upstream licenses and SHA-256 pins in `bundled-forms.md` |
| Public repo hygiene | Zero secrets, tokens, personal data, or Hero Agent brand/3D assets |
| Checks | Run `npm run check:dashes`, `npm run typecheck`, `npm run build`, and `npm test` |
| Shipping | Branch off `main`, commit with `git commit -s` (DCO), push, open a draft PR, get fresh independent exact-SHA review, and merge only with green CI. Never push directly to `main` |
| Security | Report vulnerabilities privately via the repository's **Security** tab |
| Writing | Plain English, visual tables/diagrams first, zero em dashes or spaced en dashes |
