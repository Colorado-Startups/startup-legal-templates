---
id: raise/venture-debt/warrant-coverage-dilution-guide
title: Venture Debt Warrant Coverage & Dilution Guide
kind: explainer
path: startup-raises
level: [colorado, delaware, federal]
entity: [colorado-corporation, delaware-corporation]
statutes:
  - 8 Del. C. 157
  - C.R.S. 7-106-205
  - 26 U.S.C. 1273(c)(2)
  - 26 CFR 1.1273-2(h)
source: Original drafting from the statutes listed and first principles. No restricted form was read or adapted.
licence: CC0-1.0
date_checked: 2026-12-29
---

# Venture Debt Warrant Coverage & Dilution Guide

> Legallas is an AI-powered Hero Agent for legal work, not a lawyer or law firm. Using it creates no attorney-client relationship. AI can be wrong. Have your own lawyer review before you sign, file or rely on anything.
>
> This shows the tax law with its source, read by AI. You aren't receiving tax advice from a licensed tax professional. Have your own tax professional review before you file, elect or pay.
>
> No lawyer has reviewed this template.

## How warrant coverage works

Lenders often ask for a warrant alongside a venture term loan. Warrant coverage is usually quoted as a percentage of the **total committed loan amount** divided by the **strike (exercise) price per share**.

```mermaid
flowchart LR
  C["Committed facility<br/>(e.g. USD 2,000,000)"] --> W["Warrant dollar value<br/>(e.g. 10% = USD 200,000)"]
  W --> S["Warrant shares<br/>= value / strike price"]
  S --> D["Fully diluted impact<br/>(cash or net exercise)"]
```

## Dilution calculation table (illustrative example)

Assume a USD 2,000,000 facility, 10,000,000 fully diluted shares before the loan, and a USD 1.00 preferred share price.

| Warrant coverage % | Warrant dollar value | Exercise price | Warrant shares issued | % of post-warrant cap table |
| --- | --- | --- | --- | --- |
| 5% | USD 100,000 | USD 1.00 | 100,000 | 0.99% |
| 8% | USD 160,000 | USD 1.00 | 160,000 | 1.57% |
| 10% | USD 200,000 | USD 1.00 | 200,000 | 1.96% |
| 15% | USD 300,000 | USD 1.00 | 300,000 | 2.91% |

> This is arithmetic on the numbers you entered. It doesn't say whether the price is fair.

## Key clauses to check before signing

| Clause | Founder-favorable framing | Watch out for |
| --- | --- | --- |
| Coverage base | Tied to **funded** tranches (or step-up on each draw) | Full coverage vested on day one even if tranche 2 is never drawn |
| Warrant class | Common stock or last priced preferred round | Option to pick the **next** round at a discount |
| Exercise price | Most recent priced preferred round price | Lower of last round or next round |
| Term | 5 to 10 years, terminating cleanly on M&A | Automatic survival past an exit |
| Cashless (net) exercise | Standard, avoids unexpected cash transfer | Mandatory cash exercise on change of control |
| Anti-dilution | Broad-based weighted average matching charter | Full-ratchet protection |
| Registration / info rights | Piggyback rights only after IPO, no extra audits | Ongoing standalone audited financial statement demand |

## Tax allocation note (OID)

Under `26 U.S.C. 1273(c)(2)` and `26 CFR 1.1273-2(h)`, a debt instrument and a warrant issued together are generally treated as an **investment unit**. Part of the loan issue price is allocated to the warrant based on fair market value, which can create original issue discount (OID) on the loan. Coordinate the allocation statement with your CPA or tax counsel at closing.

## Sources

- `8 Del. C. 157`, Delaware General Corporation Law
- `C.R.S. 7-106-205`, Colorado Revised Statutes
- `26 U.S.C. 1273(c)(2)` and `26 CFR 1.1273-2(h)`, eCFR
