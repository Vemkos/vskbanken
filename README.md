# VSKBank

A portfolio of finance projects, tools, and experiments. [Visit VSKBank](https://vemkos.github.io/vskbanken/).

## [VSK Research](https://vemkos.github.io/vskbanken/valuation.html)

Explore discounted cash flow estimates for 77 companies. The [sector files](js/models/) set the operating assumptions, [financials.js](js/financials.js) checks reported periods and [dcf.js](js/dcf.js) calculates cash flows. The same code runs in the browser and the command-line review.

The 22 December 2026 review uses the 11 December close. Read the [Norwegian report (PDF)](reviews/VSKBank-modellgjennomgang-2026-12-22.pdf), test assumptions in the [Norwegian workbook (Excel)](reviews/VSKBank-ordrer-og-kursmaal-2026-12-22.xlsx) or [download Research for offline use (HTML)](https://github.com/Vemkos/vskbanken/raw/main/reviews/VSKBank-Research-2026-12-22.html).

- [Sources, formulas and model limits](FINANCIALS.md)
- [20–22 December review of orders, margins and analyst ratings](reviews/2026-12-20.md) · [77 valuations](reviews/2026-12-20.csv) · [48 target comparisons](reviews/2026-12-20-comparisons.csv)
- [Contract announcements](reviews/2026-12-20-orders.csv) · [Ratings by firm](reviews/2026-12-20-ratings.csv) · [Capital and delivery checks](reviews/2026-12-20-theory.csv) · [Historical sales tests](reviews/2026-12-20-growth.csv)
- [How our estimates compare with analyst targets](reviews/2026-12-14-comparisons.md) · [Company comparisons](reviews/2026-12-14-comparisons.csv) · [Beta checks](reviews/2026-12-14-beta.csv)
- [14 December 2026 review of Kongsberg, Apple and large gaps](reviews/2026-12-14.md) and [results for all 77 companies](reviews/2026-12-14.csv)
- [Previous review](reviews/2026-12-13.md) and [earlier figures](reviews/2026-12-13.csv)

The closing price is a same-date comparison. It has no role in setting the base valuation. The five Research shortcuts remember successful company views in the current browser's local storage, newest first. Unused positions show suggestions.

The site uses static files. Use Node.js 22 or later for the models and Python 3.11 or later for the optional archive tests. The commands below run offline with standard libraries.

```sh
node --test
python3 -B -m unittest discover -s tests
node scripts/valuation-report.js KOG KMAR AAPL WMT NVDA
node scripts/valuation-report.js > /tmp/vsk-review.csv
node scripts/comparison-report.js > /tmp/vsk-comparisons.csv
node scripts/theory-report.js > /tmp/vsk-theory.csv
node scripts/order-report.js > /tmp/vsk-orders.csv
```

To edit a sector, open its file in [js/models](js/models/) and update its assumptions and explanation together. Put dated company facts in [js/data](js/data/). See the [review procedure](FINANCIALS.md#reviewing-a-change) before publishing.

## Projects

### [Kongsberg Gruppen ASA — Bachelor’s Thesis](https://vemkos.github.io/vskbanken/#kongsberg-thesis)

Equity valuation using a two-stage discounted cash flow model, a sum-of-the-parts cross-check based on peer multiples, and Monte Carlo simulation.

### [Elkem ASA — Valuation Model](https://vemkos.github.io/vskbanken/#elkem-valuation)

A financial modelling project focused on the equity valuation of Elkem ASA. The workbook is not publicly available.

## Nordic Drift

[Play on the Games page](games.html) or read about [controls, profiles and hosting the shared leaderboard](DRIFT.md).
