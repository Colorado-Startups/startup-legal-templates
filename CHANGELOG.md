# Changelog

All notable changes to `@colorado-startups/startup-legal-templates` are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.2.3] - 2026-12-30

### Changed

- Pinned active `docs/legal/product-notices.md` Brand citation to `Colorado-Startups/brand@v6.1.0` (Brand Decisions 147 and 151 to 154), `61797e5` (Brand Decisions 155 and 156), and docs head `f52e518` (`#27`, `f7f7216`).

## [0.2.2] - 2026-12-29

### Fixed

- Converted declared front-matter fields in the three fillable venture debt templates (`board-consent-debt-warrant`, `debt-covenant-reporting-calendar`, `term-sheet-comparison`) from backticked names to `{{FIELD}}` placeholders with `<!-- TEMPLATE START -->` / `<!-- TEMPLATE END -->` markers and A5 removable footers.
- Restored a Markdown link target `[templates/raise/series-seed-colorado.md](templates/raise/series-seed-colorado.md)` in `bundled-forms.md` under `## May ship`.
- Exported `./package.json` in `package.json` `"exports"` for consumer tooling resolution.

## [0.2.1] - 2026-12-29

### Changed

- Initial live `npmjs.org` OIDC Trusted Publishing release (83 template docs and 123 baseline checklist items, including `SLT-13`), superseding staged version `0.2.0`.

## [0.2.0] - 2026-12-29

### Added

- Five original `CC0-1.0` venture debt, equipment financing, and credit facility templates under `templates/raise/venture-debt/` (`term-sheet-comparison`, `board-consent-debt-warrant`, `warrant-coverage-dilution-guide`, `subordination-negative-pledge-checklist`, `debt-covenant-reporting-calendar`) and five matching baseline checklist rows (`118 -> 123`), with regenerated `./catalog` (`76 -> 81` active, `78 -> 83` total docs) (`SLT-13`).
- `CHANGELOG.md`, `CONTRIBUTING.md`, and `CODE_OF_CONDUCT.md`.
- `test/pack.test.mjs` verifying `npm pack --dry-run --json` exports coverage, dual-license files, and forbidden-path exclusions (`npm run check:pack`).
- Tag-triggered `.github/workflows/release.yml` with pinned action SHAs, gitleaks history scan, dry-run checks, OIDC Trusted Publishing (`id-token: write`, `--provenance`), and GitHub Release creation.
- `publishConfig.access`, `homepage`, and `bugs` package metadata in `package.json`.

## [0.1.0] - 2026-12-26

### Added

- Dual licensing (`Apache-2.0` code in root `LICENSE`, `CC0-1.0` original templates in `templates/LICENSE`) and verbatim non-lawyer and non-tax-adviser notices (`./notices`, `docs/legal/product-notices.md`) (`SLT-1`).
- 78 YAML-front-matter template documents (76 active CC0 templates, 1 `held-back/`, 10 SHA-256 pinned third-party forms in `bundled-forms.md`), 118-item baseline startup legal checklist (`./checklist`, `docs/checklist/baseline.toml`), and Colorado vs Delaware entity matrix (`./entity-matrix`) (`SLT-2`).
- Pure IRC Section 83(b) / 7503 30-day deadline calculator (`./section-83b`) (`SLT-3`).
- Zero-FS template catalog, deterministic search, and 10,000-token chunker (`./catalog`) (`SLT-4a`).
- Pure read-only JSON-RPC 2.0 MCP core (`./mcp`), stdio server (`npm run mcp:stdio`), and contract tests (`SLT-4b`).
