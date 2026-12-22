# VSK Research financial inputs and DCF method

The [Research page](https://vemkos.github.io/vskbanken/valuation.html) is an AI-assisted valuation experiment. The [20–22 December review](reviews/2026-12-20.md) revisits the [14 December estimates](reviews/2026-12-14.md). All [77 company results](reviews/2026-12-20.csv) use the **11 December 2026 snapshot**. The browser does not fetch new figures. A later filing, share issue, split or change in corporate structure can invalidate a result. In particular the historical Hafnia estimate includes a distribution that went ex in Oslo on 17 December.

The company's own reference price enters comparisons and reverse calculations only. It never supplies cash flows, the financing mix or a valuation floor. A separately traded holding can have its own observed price. The historical tests below concern revenue and operating margins. They cannot establish the accuracy of equity values or expected returns.

## Reading a result

- Amounts are in millions of the stated currency. Share counts are in millions. Prices are per share. Rates in JavaScript are decimal fractions.
- **DCF value** is the discounted value of operating cash flows plus cash and other assets less debt and other claims, divided by shares.
- **Present value gap** is `(DCF value − closing price) / closing price` for the same date. A −50% gap means the estimate is half the reference price. It says nothing about the next year's return.
- **Uncovered** means the group model left no positive equity. The reconciliation preserves the signed balance. Limited liability, separate project debt, refinancing, liquidation proceeds and options can make recovery very different.
- **Asset residual** means discounted operations are non-positive and net assets leave a positive balance. The headline omits a percentage comparison in both cases.
- **What drives the estimate** shows what each of margin, WACC and sales growth alone would need to do to explain the reference. The interactive curve varies growth and the capital required to fund it. **Test your own assumptions** lets several inputs move together without changing the saved base case.

## Data and provenance

### Starting figures

[Snapshot](js/data/snapshot.js) preserves the project's [earlier data](https://github.com/Vemkos/vskbanken/blob/b4b5d841b80a79f2662c477826830053e22a257a/snapshot.js), attributed to [Stock Analysis](https://stockanalysis.com/), and the dated management inputs below. This is a stored extract. The company links on the site can now show different periods. The three-year sales outlook is treated as an annual compound rate. Verify its period, revenue definition and business scope before extrapolating it. No analyst target price enters the model.

### United States

[US statements](js/data/filings.js) contain 155 annual observations for 31 companies. Fiscal dates and SEC accession numbers identify the underlying statements. The page links to [EDGAR](https://www.sec.gov/edgar/search/) for each year and for interim and balance sheet reconciliations. Comparative statements can restate an earlier year. These series should not be used as a point-in-time backtest.

| Evidence | Archived source used |
| --- | --- |
| Sales, operating cash flow, purchases of fixed assets, stock compensation, accession numbers | [WeightedShares annual ledger](https://github.com/weightedshares/sp500-buybacks-sbc-open-dataset/blob/a01ecad30aac9489391752a107d059d936f21113/data/sp500-full-annual-ledger.csv) · [MIT licence](js/data/WeightedShares-LICENSE.txt) |
| Operating income, interest, capital and interim facts | SEC [Companyfacts](https://www.sec.gov/search-filings/edgar-application-programming-interfaces) from [December](https://github.com/daggerok/fundamentals/tree/c204046280c9c1c82eae9ac8b5a3de8a789c0289/data/fundamentals) and [July](https://github.com/cloud-itonami/app-itonami-gov.sec.edgar/tree/948ab3933bbe1cb47e822a5ece6de5f72c4dd55a/raw/companyfacts) archives |
| Quarterly and comparative flows, including updates for Intel, Cisco and Oracle | [SEC quarterly extract](https://github.com/loosygoosie/sec-dataset/tree/ffffbbff0461226c88a63dbe2499f47f90767918/data/v2/companies) |
| Debt components and lease notes | Archived [10-Q reports](https://github.com/yennanliu/finance_data/tree/d54aa7be1689b1356096451795ce3f0a3ac033ac/10-q), [Apple 10-K](https://github.com/yennanliu/finance_data/blob/d54aa7be1689b1356096451795ce3f0a3ac033ac/10-k/AAPL/AAPL_2026_10-K.pdf), Companyfacts above and [supplementary balance sheet data](https://github.com/Xing-Agent/stock_data/tree/d54086f9811af0b81588218f1267116a9edf17bb/fundamentals_ext) for IBM |

**Period check.** For each flow, take the last fiscal year plus current year to date less the corresponding prior year to date. The fiscal year end must fall between the interim dates, which must be roughly one year apart, allowing for 52 and 53 week calendars. A complete fiscal year alone can qualify. The result must have positive operating income and its sales must match the snapshot within USD 5 million, half the precision of an amount quoted in hundredths of a billion. This is a scale and timing check. It cannot guarantee that all line items are comparable.

Of 22 interim series, 20 pass. Four more match on annual figures alone. ADBE, AVGO, COST, CVX, IBM, NKE and XOM retain the snapshot operating basis. For 12 companies a separate stress uses the combined margin of the last two quarters. All four consecutive quarters must end on the same date as the trailing period and reconcile to sales and operating profit within USD 2 million.

**Debt check.** Under US GAAP, operating lease rent already reduces operating profit. To avoid also deducting the associated liability from equity, reconcile current and long-term borrowings, finance leases, other financing obligations and operating lease liabilities to snapshot debt. Require both debt and trailing revenue to agree within USD 5 million and check the balance date. Retain finance leases in borrowings. Deduct identified preferred capital and minorities separately at book amounts. Fourteen records pass this check. Elsewhere the retained total may include operating leases. A balance sheet is a stock at one date and never enters the year-to-date subtraction.

**Capital and cash checks.** When at least three complete annual observations are available and all observed ratios are positive, use the median of `(net PP&E + inventory + receivables − payables) / sales` as a proxy for capital needed per new sale. It omits intangibles, acquisitions and some commitments. A separate cash margin uses `(operating cash flow − capex − stock-based pay + interest expense × (1 − tax shield)) / sales`. Interest expense approximates interest paid. Charging stock compensation approximates dilution. The median requires three complete years. Missing components stay unavailable. No such adjustment is deducted a second time from forecast EBIT.

### Oslo

[Oslo statements](js/data/esef.js) contain 208 annual observations across 43 of the 46 NOK listings. The source is [Borsagent's data tables](https://github.com/LordBalouch/borsagent/tree/22a0ce8aea0ae5ba7a03779492643e56b9e3f458/data) ([MIT licence](js/data/Borsagent-LICENSE.txt)). Each observation retains the issuer's legal entity identifier, reporting currency, fiscal date and path to the original [ESEF filing](https://filings.xbrl.org/). GENO, KMAR and OKEA have no verified series here.

The comparable set requires five consecutive fiscal years with a consistent revenue tag, positive sales, one currency and no recorded filing warning or material scope break. This leaves 23 sales histories, 18 with operating profit in every year. Changes in reporting currency, acquisitions, demergers and exceptional recovery periods can preclude pooling. Each excluded series remains visible with its original units. Ratios can inform a NOK valuation without mixing absolute currency amounts. Investing cash flow includes acquisitions and disposals and is unsuitable as a capex proxy.

A separate no-growth check divides average five-year profit attributable to owners by the cost of equity and current shares. It requires complete comparable reports in NOK and a positive average. Interest and minority claims have already affected this profit. There is no second deduction for net debt. Actual distributable cash can differ.

### Company reports

- [Nordic Semiconductor Q3 2026](https://www.nordicsemi.com/-/media/Investor-Relations-and-QA/Quartely-Reports/2026/NOD-Q3-2026_Report.pdf) ([archived reports](https://github.com/keresell-coder/oslo-quant/tree/b71a97fb5f23d4aa6eaa7b992bdfb730cd8517c5/data/primary/artifacts)), pages 14–17 and the net working capital reconciliation. Trailing sales are USD 815.987m and EBIT USD 61.305m. The recovery case uses the nine-month margin. Net working capital, fixed assets, right-of-use assets, capitalised development and software supply a capital intensity ratio. Only ratios transfer to the NOK model.
- [Kongsberg Gruppen Q3](https://www.kongsberg.com/investor-relations/financial-calendar/Q-3/2026/) and [research notes](https://vemkos.github.io/vskbanken/research.html#report). The industrials model uses continuing operations, management sales ambitions converted to the IFRS scope, an explicit second growth period and segment margin evidence.
- [Elkem Q3](https://mb.cision.com/Main/16930/4417008/4344420.pdf) and [research notes](https://vemkos.github.io/vskbanken/elkem.html#report). The materials model uses 2% annual sales growth, a segment recovery case and net assets held for sale less minority claims.

The two original prototype reports have their own detailed scenarios. KOG and ELK run through the same directory engine and sector files as their peers.

### Industry and financing data

[Industry inputs](js/data/industries.js) map each listing to one of 40 US or European benchmarks from [Aswath Damodaran, NYU Stern](https://pages.stern.nyu.edu/~adamodar/New_Home_Page/data.html). The [archived January 2026 spreadsheets](https://github.com/Manan-S26/Valuation-Agent/tree/8a532322254d847fb9b5fe678d418ade75f5dd04/data/damodaran) supply the following fields from the US tables and their European counterparts.

| Source | Input |
| --- | --- |
| `betas` and `betaEurope` | Sample size, multi-year average cash-adjusted unlevered beta and industry debt/equity |
| `capex` | Sales divided by invested capital |
| `margin` | Unadjusted pretax operating margin |
| `fundgrEB` | Return on capital |
| `histgr` | Historical five-year compound sales growth |

The US/EU identifiers in each sector file refer to the corresponding industry row. Some are imperfect proxies. Information services stand in for payment networks, transportation for shipping, farming for seafood and general retail for Amazon's industry risk. The site displays the selected industry and assumptions.

The [December 1 implied premium series](https://pages.stern.nyu.edu/~adamodar/pc/implprem/ERPbymonth.xlsx) ([archived observation](https://github.com/c7gzyvh4rk-commits/EZ-Stock-Tool/blob/39f8d31186eb58a89c2b1142fe1fb239a607ef7a/data/damodaran/history/erp-2026-12.json)) supplies 3.97% for the mature-market equity premium and 4.96% for the paired US Treasury yield. NOK retains the project's [Norwegian ten-year yield](https://uk.investing.com/rates-bonds/norway-10-year-bond-yield-historical-data) of 4.209%. These rates have different observation dates from the closing prices.

## Closing prices and market risk

The [dated checks](js/data/market.js) compare all 77 reference prices with archived closes on **11 December 2026**. A matching close checks the ticker, date and price level. The underlying feeds may overlap and do not independently certify the company accounts, growth forecasts or values.

| Archive | Coverage and use |
| --- | --- |
| [US prices and US500](https://github.com/curry1004angel/us-stock-data/tree/dd2c86ce8465da251f17f1c019c96f57b5ccc646/data) and [S&P 500 Pulse](https://github.com/Shimon-Tugeman/sp500-pulse-data/blob/032bacac944eb7033213a0fdc76e6df491ab7b46/data/latest.json) | Both closes match all 31 US listings. The first archive also supplies price histories. |
| [Oslo screener](https://github.com/keresell-coder/oslo-screener/blob/ee2e52212de61d2e330040253691cebd16062c21/report_2026-12-13T131300Z.csv) | 42 current quotes with both observation date and last valid trading date equal to the session. KMAR has only this check. |
| [Oslo market series](https://github.com/junaidhaji-coder/tdn-julekuler/blob/2d27a239a6a0786709356ff31a617278fe1ce661/data/market.json) | 45 matches. BWLPG, HAFNI, SNI and WAWI have only this check. Both Oslo archives agree on the other 41. |
| [Quarterly series](https://github.com/keresell-coder/oslo-market-workspace/blob/dc6be0566d36bc72d6af3a381bf46d2e62848389/docs/data/fundamentals-all.json) | Yahoo Finance via yfinance, collected 2 December 2026. Thirteen Oslo listings have the four quarters from December 2025 through September 2026. |

**Quarterly comparison.** Add revenue and operating income in the reporting currency. Compare absolute amounts only when the listing currency matches. Allow NOK 5m on each line for snapshot rounding. Flag differences for review and preserve the original inputs. A different reporting currency permits a margin comparison. Capital spending keeps its negative cash-flow sign. Cash from operations can include discontinued activities, advances and unusual working capital movements.

**US equity risk.** Regress simple stock price returns on S&P 500 price returns with an intercept. Use the same session for each stock and the index, with no dividend reinvestment. The two windows cover 60 monthly returns through 30 November and 156 weekly returns through 27 November 2026. Neither includes the closing price under review. The monthly coefficients reproduce all 31 stored company betas to two decimal places. The screen also shows the ordinary slope standard error and R². These measures describe the sample and omit structural breaks, differences in leverage and future business risks.

The base case starts with the median of three equity betas, the two measured slopes and the industry equity beta at target financing. This limits the influence of one extreme estimate. The stock samples overlap and may both reflect the same unusual period. The median is a modelling choice, with no claim that it minimises forecast errors. Avoid adjusting the two stock betas for leverage a second time. Industry debt weights remain fixed for comparability. Where both return series are unavailable, including the Norwegian listings, use the regional industry beta throughout. A short history after a separation cannot establish a reliable long-term beta.

The [price check script](scripts/market-check.py) reads the ticker list and reference prices from the [previous frozen comparison](reviews/2026-12-13.csv). Rebuilding only this evidence requires network access, Python 3.11 or later and the Python DuckDB package. No Python dependency is needed to run the site or the models.

```sh
python3 scripts/market-check.py > /tmp/vsk-market.js
cmp /tmp/vsk-market.js js/data/market.js
```

## Analyst comparisons

The [current comparison](reviews/2026-12-20.md) and [export](reviews/2026-12-20-comparisons.csv) use [archived aggregates](js/data/analysts.js). We calculate comparisons after the operating forecast. Individual broker models are unavailable. Do not infer their margins, discount rates, sample weights or publication dates from a price target.

- US listings require an eligible USD issuer in the [Yahoo Finance archive](https://github.com/rogergmg/stock-upside-weekly/blob/5c9d633ab5e976c547481606a71d383110d24448/data/aggregate/2026-12-11.json) with the same ticker, session and close to the cent. The second range comes from [Nasdaq observations](https://github.com/jhyunkn/market-analysis/blob/ae73a3206a68a5a0b8989bc56883fcd5692b5258/config/analyst_targets.json) dated 13 December. The two samples may overlap.
- Oslo requires the exact `.OL` listing and NOK in the [2 December snapshot](https://github.com/keresell-coder/oslo-market-workspace/blob/dc6be0566d36bc72d6af3a381bf46d2e62848389/docs/data/consensus.json). For KOG the [11 December report](research.html#report) takes precedence. The older range remains visible. All ten [peer multiples](https://github.com/keresell-coder/oslo-market-workspace/blob/dc6be0566d36bc72d6af3a381bf46d2e62848389/docs/data/benchmarks/KOG.OL.json) use the provider's forward P/E, excluding KOG. This avoids dividing pence by pounds for BAE Systems. The forward earnings periods are unspecified.
- The column `horizon` distinguishes a reported term from an assumed one. `pv_mean` equals `mean / (1 + initial equity cost)^(months / 12)` with no dividends. The low and high use the same formula. `position` compares the operating DCF per share with this range. Different collection and publication dates limit comparability.
- `end_cash_to_parity` is the positive shortfall of the mean target against the close compounded at the equity cost. When a positive annual dividend rate is available, we also show `(mean + dividend rate) / (1 + equity cost)` for a one-year horizon. The annual rate can include special or past payments. We exclude Hafnia's in-kind distribution from this comparison because the targets predate its confirmation. Missing dividend cases remain blank. No dividend is added to the DCF.
- [Dated US ratings](reviews/2026-12-20-ratings.csv) use the [partial archive](https://github.com/rogergmg/stock-upside-weekly/blob/5c9d633ab5e976c547481606a71d383110d24448/data/weekly/2026-12-11.json) ([MIT licence](js/data/StockUpside-LICENSE.txt)). We take the latest rating per listed company and firm within 0–90 calendar days, aligning Citi, Bank of America, J.P. Morgan and Truist aliases. We count each firm once per stock. `partial_buy` includes relative calls such as Outperform and Overweight. `literal_buy_or_strong_buy` is narrower. For an individual target we require the same firm spelling, analyst and issue date, and a single unwithdrawn active or unspecified-horizon observation. The [prior close](https://github.com/Shimon-Tugeman/sp500-pulse-data/blob/032bacac944eb7033213a0fdc76e6df491ab7b46/data/latest.json) comes from the last session strictly before the date. We do not assume a publication time.
- [Oslo rating labels](https://github.com/keresell-coder/oslo-market-workspace/blob/dc6be0566d36bc72d6af3a381bf46d2e62848389/docs/data/fundamentals-all.json) refer to 2 December. The source does not give an auditable vote count by broker. Its target method, contributors and effective dates are unknown. The displayed aggregates are descriptive.
- The transition test removes the historical growth limit only where it binds. The sector limit and the return on new investment still constrain growth. Funding responds to the new sales path. The combined case also holds the initial WACC fixed. All cases keep stable growth unchanged. The first three sales years and subsequent explicit milestones are preserved. KOG also has a separate margin test returning linearly from the external 2028 margin to the base 2033 margin.

The [beta check](reviews/2026-12-14-beta.csv) compares 156 weekly S&P 500 return pairs ending 2 January with 47 later weekly returns from the 9 January to 4 December 2026 closes. The industry proxy uses the [January averages](https://github.com/Manan-S26/Valuation-Agent/blob/8a532322254d847fb9b5fe678d418ade75f5dd04/data/damodaran/risk_discount_rate/betas.xls) of unlevered cash-adjusted betas, relevered with industry D/E and a uniform 21% statutory tax rate. The raw industry column is the published equity beta. The separate KOG row uses 50 daily KOG and OSEBX return pairs from the [Oslo archive](https://github.com/junaidhaji-coder/tdn-julekuler/blob/2d27a239a6a0786709356ff31a617278fe1ce661/data/market.json). The regression and standard error convention match the price check above.

Rebuild the valuation reports locally with Node.js. For the offline archive tests use Python 3.11+. Reproducing inputs from the pinned archives needs network access. The price and holding checks require DuckDB. The beta script also uses xlrd. The two historical runs share a cache reserved for the specified revision.

```sh
node --test
python3 -B -m unittest discover -s tests
node scripts/valuation-report.js > /tmp/vsk-review.csv
cmp /tmp/vsk-review.csv reviews/2026-12-20.csv
node scripts/order-report.js > /tmp/vsk-orders.csv
cmp /tmp/vsk-orders.csv reviews/2026-12-20-orders.csv
node scripts/theory-report.js > /tmp/vsk-theory.csv
cmp /tmp/vsk-theory.csv reviews/2026-12-20-theory.csv
node scripts/comparison-report.js > /tmp/vsk-comparisons.csv
cmp /tmp/vsk-comparisons.csv reviews/2026-12-20-comparisons.csv

python3 scripts/analyst-check.py --ratings > /tmp/vsk-ratings.csv
cmp /tmp/vsk-ratings.csv reviews/2026-12-20-ratings.csv
python3 scripts/analyst-check.py > /tmp/vsk-analysts.js
cmp /tmp/vsk-analysts.js js/data/analysts.js
python3 -B scripts/beta-check.py > /tmp/vsk-beta.csv
cmp /tmp/vsk-beta.csv reviews/2026-12-14-beta.csv
python3 -B scripts/holding-check.py
python3 scripts/growth-study.py --cache-dir /tmp/vsk-theory > /tmp/vsk-site.csv
python3 scripts/growth-study.py --cache-dir /tmp/vsk-theory --controls > /tmp/vsk-controls.csv
python3 scripts/growth-summary.py /tmp/vsk-site.csv /tmp/vsk-controls.csv > /tmp/vsk-growth.csv
cmp /tmp/vsk-growth.csv reviews/2026-12-20-growth.csv
```

## Calculation

[Financial checks](js/financials.js) precede [assumptions, projection and diagnostics](js/dcf.js). The site and review script load the same [sector files](js/models/).

### Operating forecast

1. Compound the stated annual revenue outlook for three years, preserving negative observations. Specific milestones can extend the explicit forecast. Transition for seven or twelve more years as set by the sector. The transition starts from the last growth assumption constrained to zero or above and a ceiling based on historical sales growth, initial capital returns and a default 15% limit. The ceiling is at least the stable growth rate. Shipping resets to stable growth in year four. The ceiling never truncates the first three years.
2. Move the EBIT margin towards the sector's exit assumption, or a documented company assumption. Keep the initial effective tax rate for cyclical models. Elsewhere it rises to the domestic rate when lower. Missing starting taxes default to 21% for USD and 22% for NOK. After-tax operating profit is `sales × margin × (1 − tax)`.
3. Deduct the investment needed for the following year's growth. Unless explicit investment budgets are available, assume year-one capacity has already been funded. An alternative pays for that investment today. A fall in sales releases no capital automatically.
4. For an asset-based budget, multiply next year's positive sales increment by capital per sale. Prefer documented company capital, then a qualifying historical balance sheet ratio. Fallbacks use the issuer's after-tax margin divided by ROIC, the inverse of industry turnover, or the geometric mean of those two estimates. Earnings-based sectors instead start with the geometric mean of company and industry returns when operating capital is unavailable.
5. During the transition, fade the asset budget into `after-tax operating profit × next growth / stable ROIC`. Earnings-based forecasts use the same expression with a gradually changing incremental ROIC. At maturity new growth still requires capital. Default stable ROIC is the smaller of issuer-derived incremental returns, industry return and the sector cap, with WACC as a floor. Some sectors assume new projects earn exactly WACC. These are modelling choices, as are the horizon and long-run growth rate.

| Models | Main judgement |
| --- | --- |
| [Industrials](js/models/industrials.js) | Blend halfway to peer margins on new volume. Use documented delivery schedules, investment and margin evidence where available. |
| [Engineering](js/models/engineering.js), [infrastructure](js/models/infrastructure.js), [healthcare](js/models/healthcare.js) | Retain the current margin. Expansion budgets differ with capital intensity. |
| [Materials](js/models/materials.js), [offshore](js/models/offshore.js), [shipping](js/models/shipping.js) | Compare the required unlevered return with historical ROIC adjusted for forecast sales declines. Reduce above-cycle margins over seven years. |
| [Oil and gas](js/models/energy.js) | Apply the square root of that normalisation factor. Show finite production alongside the continuing case. |
| [Seafood](js/models/seafood.js) | Move halfway towards the producer's five-year sales-weighted EBIT margin, or use the peer return comparison if operating income is missing. |
| [Semiconductors](js/models/semiconductors.js) | Use company-specific five-year total operating income over total sales, counting loss years. Prefer a documented recovery case where available. |
| [Software](js/models/software.js), [payments](js/models/payments.js), [brands](js/models/consumer.js), [retail](js/models/retail.js) | Retain margins through a longer transition. Retail expansion uses an asset budget. |

### Schedules, guidance and new orders

[Order disclosures](js/data/orders.js) and [delivery checks](js/orders.js) distinguish bookings, revenue and the outstanding balance. The [34 selected announcements](reviews/2026-12-20-orders.csv) identify exchange messages by publication date, project, status and reporting period. They are a partial sample. Never sum these rows as a quarter's intake. A nomination, a signed contract and a contract booked in the preceding quarter each have different implications. Unknown amounts stay blank.

- For the December snapshot only, replace the first year of the offshore sales path with the midpoint of the following calendar year's [Aker Solutions guidance](https://newsweb.oslobors.no/message/684957) or the approximate [Subsea7 stand-alone outlook](https://newsweb.oslobors.no/message/686889). Translate USD at the [11 December mid-rate](https://github.com/AllRates-Today/norges-bank-exchange-rate/blob/ebcfce1ee3befb0cd468345d277fe17685fb9c5c/README.md) of 9.9131 NOK. Keep the original year-three sales endpoint and use the geometric midpoint for year two. The comparison with the former uniform path weights 75% of its first year and 25% of its second under a September year-end approximation. There is no assumed quarterly seasonal pattern. The base uses full-year cash flows starting in 2027 and omits the remaining December stub.
- [Veidekke](https://newsweb.oslobors.no/message/686272) discloses a rolling twelve-month share. Repeat the difference between last September's implied schedule and trailing revenue once as a sensitivity. [AF Gruppen](https://newsweb.oslobors.no/message/686430) reports a year-over-year change in work outstanding. Under constant scope and no other changes, intake for a desired change equals model sales plus that change. [TGS](https://newsweb.oslobors.no/message/684582) gives a quarterly gain. Test the margin after removing it in the first year only. None of these three tests resets the valuation.
- For US remaining performance obligations, require the same filing accession and period as reconciled trailing sales. Use only the stated recognition windows from [archived 10-Qs](https://github.com/yennanliu/finance_data/tree/d54aa7be1689b1356096451795ce3f0a3ac033ac/10-q). Coverage divides scheduled amounts by total company sales over the same model years from the reporting date. It is a comparison to a rolling period. Short-term renewals, cancellation rights and scope affect coverage. An average remaining term alone supplies no annual schedule.

### Kongsberg deliveries and funding

The [industrials model](js/models/industrials.js) uses a delivery schedule when dated order data are available. KOG follows this path using [Q3 note 5 and the original research](research.html#report). The separate [Kongsberg Maritime](https://vemkos.github.io/vskbanken/valuation.html?ticker=KMAR) listing uses its own accounts. Amounts below are in NOK millions.

1. Estimate full-year 2026 sales as `29,670 + 11,488 × 9,593 / 8,266 = 43,002`. The multiplier repeats the previous Q4 conversion of scheduled revenue into reported revenue.
2. Add the prior year's implied unbooked amount of `43,002 − 26,633 = 16,369` to `51,299` scheduled for 2027. The result of 67,668 has 75.81% order cover. The forecast includes an allowance for future business. New contract announcements are never added again at face value.
3. Keep the 2029 and 2033 ambitions of 100,000 and 150,000 on a comparable IFRS basis using the ratio `29,670 / 30,951`. Sales compound evenly from 2027 to 2029 and then from 2029 to 2033. The displayed three-year CAGR uses the September trailing base of 39,263. The step to 2027 spans more than a year of reported activity. Year one approximates the first full year from the December valuation date and omits the small remaining December stub. No separate full Q4 cash flow is added.
4. Net spending for 2027–28 is `(1,918 + 256) / 29,670 − (174 + 110) / 10,842` of each year's sales. This uses nine-month spending and Q3 depreciation. Assume no additional customer funding or working capital change. The initial budget from 2029 uses 1,309 of investment per 7,701 of added sales. Stable returns use the original research's segment-weighted 13.72% proxy.
5. The timing stress defers 5% of scheduled 2027 sales and associated spending to 2028 with full catch-up. A separate stress cuts both milestones by 10%. The external check substitutes the [December operating estimates](research.html#report) for 2027 and 2028, then either restores the original margin in 2029 or maintains the external 2028 margin. Holding the base margins and WACC fixed, the later growth check varies only the 2030–33 rate between zero and 50% before the normal transition.
6. The [thesis workbook](projects/kongsberg-thesis/Kongsberg%20Gruppen.xlsx), sheet `WACC`, cells O10–O19, gives the historical beta, financing inputs and 6.61% WACC for the combined group. The historical Oslo beta and the [European regression](research.html#capital) both span a different business mix. The comparison tests each beta at current inputs, first reverting to the industry after 2033 and then holding the rate constant. No old share price or broker target sets the estimate.

**Intake test.** Start with NOK 174,243m in the [management release](https://newsweb.oslobors.no/message/685054) and the underlying report, including proportional joint ventures. Scale the IFRS sales path back by `30,951 / 29,670`. Each period adds assumed intake and deducts revenue. Start with one quarter from October and continue for seven full years. The first nine months imply annual intake of `67,000 / 0.75`. The slider leaves cash flows unchanged. It assumes no future FX, acquisition, cancellation or scope adjustments. The Q3 change in backlog less intake plus recognised revenue remains a separate residual.

With total sales `S` through 2033 and opening book `B`, average intake to maintain the book is `S / 7.25`. Exhausting the book requires at least `max(0, S − B) / 7.25`. Winning all the necessary orders before 2033 requires at least `max(0, S − B) / 6.25`. On a feasible path, 2033 sales less all outstanding work at the start of that year gives a lower bound on same-year bookings that must turn into revenue, floored at zero. No date is assigned to an individual order by this test.

**Varying intake.** For annualised starting orders `I`, Q4 receives `I / 4`. Orders in each later year are `I × (1 + g)^(year − 2026)`. The second slider sets `g` for bookings only. Divide the required same-year work by that year's intake. Starting at the annualised nine-month pace, solve for two constant rates between −20% and +20%. The first makes the December 2032 book equal to 2033 sales. The second makes the December 2033 book equal to the September 2026 book. Reject paths with an interim shortfall. Both tests are in nominal NOK and leave the dates of individual deliveries, cancellations and the effect of capacity constraints unresolved.

**Segment test.** Normalise the three divisions' gross 2027 and 2028+ shares to their respective IFRS totals after eliminations. Hold each division's nine-month EBIT margin and the group residual against the sales-weighted trailing divisional margin fixed. Model additional sales at the trailing mix. In 2028 fill the required part of the 2028+ bucket in order of ascending or descending margin, subject to each division's balance. The endpoints are conditional on fixed margins, fixed additional sales and no capacity limits. For the two-year EBIT comparison attribute the sales difference at the model margin, then the margin difference on external sales. The two effects sum to the reported gap.

**Advances.** Apply half or all of the absolute September working-capital ratio to additional 2027–28 sales. Reverse the entire incremental release in 2029 or over 2029–33. This tests financing timing. Existing deposits already support operations and do not enter equity again.

### Discounting and residual claims

For industry debt/equity `D/E`, use a tax shield equal to the lower of domestic and starting tax rates. Use the [risk estimates above](#closing-prices-and-market-risk) for initial equity beta. After the explicit outlook, WACC transitions linearly to the industry rate by the last forecast year. The mature WACC governs the stable return floor. All WACC shocks shift the entire discount path by the same number of percentage points.

```text
industry beta   = asset beta × (1 + (1 − shield) × D/E)
cost of equity  = risk-free rate + equity beta × equity premium + country premium
net debt cost   = (risk-free rate + debt spread) × (1 − shield)
WACC            = (cost of equity + D/E × net debt cost) / (1 + D/E)
FCFF            = after-tax operating profit − net investment
terminal value  = final FCFF × (1 + stable growth) / (final WACC − stable growth)
enterprise      = present value of annual FCFF + present value of terminal value
equity          = enterprise + cash − borrowings + other net assets
```

The default debt spread is two percentage points and the default extra country premium is zero. Debt weights are industry estimates. The equity bridge uses company debt. Each year is discounted once. The last explicit year funds stable growth, so the first cash flow of the perpetuity is the following year's FCFF. WACC and stable ROIC must both exceed stable growth. Finite production cases cancel the investment after the last operating year and assume no salvage proceeds or closure costs.

### Other checks on shareholder cash and business mix

[Diagnostics](js/diagnostics.js) run after the model. They do not set the base case.

- **New investment at maturity.** The model funds the first continuing year's growth in the last explicit year. Add that investment back once when comparing against no excess return. Value the last year's after-tax operating profit as a perpetuity at the final WACC. The difference to the base measures the present value of future growth opportunities. For an advantage lasting `n` additional investment years, keep the fraction `1 − ((1 + g) / (1 + WACC))^n` of that difference. Older projects retain their earnings. A separate upper case allows the same growth with zero incremental reinvestment after the explicit forecast. It is conditional on unchanged margins, growth and risk.
- **Sales and investment.** Increase year-two sales by 5% and year-three and all subsequent sales by 10%. Recalculate investment on the new path. Extra discounted after-tax operating profit less extra discounted reinvestment, including continuing amounts, reconciles to the change in value. Separate tests raise the exit margin by two percentage points or lower the entire WACC path by one point. They have different units and no probability weights.
- **Fiscal period.** For a matched US interim series with a three-year outlook and no custom path, apply the annual growth rate to the last fiscal year for three years. To reach the comparable rolling date, multiply by `1 + prior interim sales / last annual sales × year-four growth`. Interpolate from the current rolling base and retain the original growth rates from year four. The starting period of the supplied outlook remains uncertain.
- **Non-operating assets.** The [holdings notes](js/data/review.js) require matching sales dates and accession numbers, with cash plus liquid investments within USD 5m of the snapshot. A carrying-value sensitivity adds only separate holdings. Potential taxes, restricted liquidity, valuation changes and minority claims can affect realisable value.
- **Shipping.** For consecutive comparable USD operating figures with constant model tax and WACC, hold nominal profit flat, assume replacement spending equals depreciation, and translate the historical mean and required earnings using the same dated exchange rate. Both loss years and strong years count. This comparison excludes future growth. Separately, Hafnia's [announced TORM distribution](https://newsweb.oslobors.no/message/688436) enters the equity bridge only between announcement and Oslo ex-date, with matching quote and FX dates. No second dividend is added.

- **Shareholder cash.** Divide total cash from operations less capital spending and stock compensation by total sales over five fiscal years. This charges stock compensation as a cost, assumes no new net borrowing and retains interest expense in operating cash flow. Apply the margin to forecast revenue and discount at each year's cost of equity. Do not add cash, subtract debt or count buybacks again. Changing borrowing, acquisitions, cash balances, working capital or a surge in capital spending can undermine this approximation. Of 31 US companies, 27 have complete inputs and 24 have a positive starting margin.
- **Ten-year growth hurdle.** Multiply the cash margin by trailing sales and divide by current shares. Starting from that amount, solve for a constant annual growth rate over ten years, then apply stable growth. Discount using the same cost of equity path as the cash check. Search between −50% and 100%. Missing data, non-positive starting cash and solutions outside the interval leave the implied growth blank.
- **Business mix.** The [reported lines](js/data/review.js) reconcile to sales in both comparison periods and to operating profit in the latest period. Use Apple's FY 2024–26 product and services results, Amazon's and AMD's nine-month segment earnings, and Tesla's nine-month gross profits by business. For each line multiply latest sales by its historical annual growth factor raised to the forecast year, then divide by the sum across lines. Apply these weights to reported line margins, retaining group costs as a fraction of sales. Apply the resulting margins for three years and hold the final mix thereafter. Compare with a constant margin from the same reporting period. Both cases use base total sales, rates and investment rules. The constant case can differ from the DCF because a nine-month margin can differ from trailing or normalised earnings. Fast growth in a single period can produce implausible long-run shares.
- **Financing.** Discount the same FCFF twice more, once at the industry rate throughout and once at the initial rate throughout. Both tests also change the rate applied to the continuing cash flow. The terminal investment budget stays fixed to isolate the effect of discounting.

### Sensitivities and limitations

- The reverse margin search covers 0–100%. The discount-rate search uses the same base cash flows, a constant rate above perpetual growth up to 100% and checks for ambiguous cash-flow sign changes. No solution is reported outside the supported range.
- The sales scan covers −50% to +100% in half-percentage-point steps and includes the transition boundary. It refines sign changes by bisection. Investment costs can produce multiple answers. A narrow turning point between grid points can escape detection. Where the issuer has multiple explicit growth stages, use the scenario controls instead.
- Equivalent cash margins divide operating value by discounted forecast and continuing sales. The required version uses the market's implied enterprise value. Historical adjusted cash flow is a separate diagnostic.
- Growth shocks use the larger of three percentage points and the median absolute deviation of annual growth. Margin shocks use the larger of 15% of the exit margin and the median absolute annual margin change. The inputs for margins are bounded to 0–100%. Other shocks are ±20% initial investment, ±1 percentage point WACC and ±0.5 percentage point stable growth.
- The 5,000 seeded trials use uniform shocks. Half the margin shock follows the demand shock. P5, median and P95 describe this experiment. They carry no calibrated probabilities.
- This method assumes positive operating profit and a going concern. Banks and insurers require different treatment. Project finance, asset sales, depletion, distressed equity, minority claims, lease treatment, currencies, stock compensation and large changes in business mix need additional review.

## Reviewing a change

1. Check the dated period, units, corporate actions, share count and original filing. Preserve missing fields. A new snapshot needs a fresh reconciliation of flows and balance sheet dates.
2. Edit company inputs in [js/data](js/data/), the appropriate [sector file](js/models/) for rules, or the [shared engine](js/dcf.js) for common mathematics. Keep the rationale alongside the rule. Register a new sector in [valuation.html](valuation.html) before the UI script. A listing must appear in exactly one sector. Update the directory and coverage checks when adding listings.
3. Run `node --test`. Run `node scripts/valuation-report.js` for the full directory or append tickers for a subset. The [loader](scripts/load-models.js) follows the page's script order, so tests exercise the actual models.
4. Compare the cash-flow bridge, required assumptions, signed equity and low/high scenarios. Inspect any material change using the underlying reports. The [13 December CSV](reviews/2026-12-13.csv) and [14 December CSV](reviews/2026-12-14.csv) are historical comparisons. The extra `previous_model` column belongs to the first review. Store future reviews separately.
5. In the new export, `wacc_pct` is the starting WACC, `mature_wacc_pct` is the final WACC and `implied_wacc_pct` is a single constant rate. `price_check` records a matching close date. The fields ending in `_case` show amounts per share, with non-positive and unavailable outcomes left blank. `signed_equity_m` retains a deficit. `gap_pct` requires positive operating and equity values.
