# VSKBank

A portfolio of finance projects, tools, and experiments. [Visit VSKBank](https://vemkos.github.io/vskbanken/).

## [VSK Research](https://vemkos.github.io/vskbanken/valuation.html)

Explore discounted cash flow estimates for 77 companies. The [sector files](js/models/) set the operating assumptions, [financials.js](js/financials.js) checks reported periods and [dcf.js](js/dcf.js) calculates cash flows. The same code runs in the browser and the command-line review.

- [Sources, formulas and model limits](FINANCIALS.md)
- [How our estimates compare with analyst targets](reviews/2026-12-14-comparisons.md) · [Company comparisons](reviews/2026-12-14-comparisons.csv) · [Beta checks](reviews/2026-12-14-beta.csv)
- [14 December 2026 review of Kongsberg, Apple and large gaps](reviews/2026-12-14.md) and [results for all 77 companies](reviews/2026-12-14.csv)
- [Previous review](reviews/2026-12-13.md) and [earlier figures](reviews/2026-12-13.csv)

The closing price is a same-date comparison. It has no role in setting the base valuation. The five Research shortcuts remember successful company views in the current browser's local storage, newest first. Unused positions show suggestions.

The site uses static files. To test the models and inspect selected companies locally, use Node.js 22 or later. No dependency install is required.

```sh
node --test
node scripts/valuation-report.js KOG KMAR AAPL WMT NVDA
node scripts/valuation-report.js > /tmp/vsk-review.csv
node scripts/comparison-report.js > /tmp/vsk-comparisons.csv
```

To edit a sector, open its file in [js/models](js/models/) and update its assumptions and explanation together. Put dated company facts in [js/data](js/data/). See the [review procedure](FINANCIALS.md#reviewing-a-change) before publishing.

## Projects

### [Kongsberg Gruppen ASA — Bachelor’s Thesis](https://vemkos.github.io/vskbanken/#kongsberg-thesis)

Equity valuation using a two-stage discounted cash flow model, a sum-of-the-parts cross-check based on peer multiples, and Monte Carlo simulation.

### [Elkem ASA — Valuation Model](https://vemkos.github.io/vskbanken/#elkem-valuation)

A financial modelling project focused on the equity valuation of Elkem ASA. The workbook is not publicly available.
