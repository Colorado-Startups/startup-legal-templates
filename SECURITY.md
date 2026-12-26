# Security

## Report a Vulnerability

| Channel | Use for |
| --- | --- |
| [Report a vulnerability](https://github.com/Colorado-Startups/startup-legal-templates/security/advisories/new) (GitHub private advisory) | Any vulnerability in `@colorado-startups/startup-legal-templates` |

Do not open a public issue for a security vulnerability. A maintainer will respond privately.

## Controls

| Control | Where |
| --- | --- |
| Verbatim non-lawyer notices | `test/notices.test.mjs` verifies every exported notice string against `docs/legal/product-notices.md` |
| Third-party form integrity | `bundled-forms.md` records `10` pinned SHA-256 hashes; no third-party form bytes are copied into Git |
| License boundary enforcement | `validateTemplateHeader()` rejects CC0 re-licensing of third-party forms and requires `YYYY-MM-DD` `date_checked` |
| Immutable notice exports | `PRODUCT_NOTICES` and `THIRD_PARTY_FORM_LICENSES` are deeply frozen |
| Fork PR isolation | `pull_request` trigger only; no secrets exposed to forks |
| Secret scanning | CI `secret-scan` runs pinned `gitleaks 8.30.1` with SHA-256 verification and `--self-test` |
