# VSK Research financial inputs and DCF method

The [Research page](https://vemkos.github.io/vskbanken/valuation.html) is an AI-assisted valuation experiment. The [13 December 2026 review](reviews/2026-12-13.md) explains the largest discrepancies. All [company results](reviews/2026-12-13.csv) use the **11 December 2026 snapshot**. The browser does not fetch new figures. A later filing, share issue, split or change in corporate structure can invalidate a result.

A reference price enters comparisons and reverse calculations only. It never supplies the cash flows, financing mix or base-case valuation. A large discrepancy is a reason to investigate. No historical validation of forecast accuracy is claimed.

## Reading a result

- Amounts are in millions of the stated currency. Share counts are in millions. Prices are per share. Rates in JavaScript are decimal fractions.
- **Model value** is the discounted value of operating cash flows plus cash and other assets less debt and other claims, divided by shares.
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

## Calculation

[Financial checks](js/financials.js) precede [assumptions, projection and diagnostics](js/dcf.js). The site and review script load the same [sector files](js/models/).

### Operating forecast

1. Compound the stated annual revenue outlook for three years, preserving negative observations. Specific milestones can extend the explicit forecast. Transition for seven or twelve more years as set by the sector. The transition starts from the last growth assumption constrained to zero or above and a ceiling based on historical sales growth, initial capital returns and a default 15% limit. The ceiling is at least the stable growth rate. Shipping resets to stable growth in year four. The ceiling never truncates the first three years.
2. Move the EBIT margin towards the sector's exit assumption, or a documented company assumption. Keep the initial effective tax rate for cyclical models. Elsewhere it rises to the domestic rate when lower. Missing starting taxes default to 21% for USD and 22% for NOK. After-tax operating profit is `sales × margin × (1 − tax)`.
3. Deduct the investment needed for the following year's growth. The base case assumes year-one capacity has already been funded. An alternative pays for that investment today. A fall in sales releases no capital automatically.
4. For an asset-based budget, multiply next year's positive sales increment by capital per sale. Prefer documented company capital, then a qualifying historical balance sheet ratio. Fallbacks use the issuer's after-tax margin divided by ROIC, the inverse of industry turnover, or the geometric mean of those two estimates. Earnings-based sectors instead start with the geometric mean of company and industry returns when operating capital is unavailable.
5. During the transition, fade the asset budget into `after-tax operating profit × next growth / stable ROIC`. Earnings-based forecasts use the same expression with a gradually changing incremental ROIC. At maturity new growth still requires capital. Default stable ROIC is the smaller of issuer-derived incremental returns, industry return and the sector cap, with WACC as a floor. Some sectors assume new projects earn exactly WACC. These are modelling choices, as are the horizon and long-run growth rate.

| Models | Main judgement |
| --- | --- |
| [Industrials](js/models/industrials.js) | Blend halfway to peer margins on forecast new volume only. |
| [Engineering](js/models/engineering.js), [infrastructure](js/models/infrastructure.js), [healthcare](js/models/healthcare.js) | Retain the current margin. Expansion budgets differ with capital intensity. |
| [Materials](js/models/materials.js), [offshore](js/models/offshore.js), [shipping](js/models/shipping.js) | Compare the required unlevered return with historical ROIC adjusted for forecast sales declines. Reduce above-cycle margins over seven years. |
| [Oil and gas](js/models/energy.js) | Apply the square root of that normalisation factor. Show finite production alongside the continuing case. |
| [Seafood](js/models/seafood.js) | Move halfway towards the producer's five-year sales-weighted EBIT margin, or use the peer return comparison if operating income is missing. |
| [Semiconductors](js/models/semiconductors.js) | Use company-specific five-year total operating income over total sales, counting loss years. Prefer a documented recovery case where available. |
| [Software](js/models/software.js), [payments](js/models/payments.js), [brands](js/models/consumer.js), [retail](js/models/retail.js) | Retain margins through a longer transition. Retail expansion uses an asset budget. |

### Discounting and residual claims

For industry debt/equity `D/E`, use a tax shield equal to the lower of domestic and starting tax rates. The company beta is displayed for comparison.

```text
equity beta     = asset beta × (1 + (1 − shield) × D/E)
cost of equity  = risk-free rate + equity beta × equity premium + country premium
net debt cost   = (risk-free rate + debt spread) × (1 − shield)
WACC            = (cost of equity + D/E × net debt cost) / (1 + D/E)
FCFF            = after-tax operating profit − net investment
terminal value  = final FCFF × (1 + stable growth) / (final WACC − stable growth)
enterprise      = present value of annual FCFF + present value of terminal value
equity          = enterprise + cash − borrowings + other net assets
```

The default debt spread is two percentage points and the default extra country premium is zero. Debt weights are industry estimates. The equity bridge uses company debt. Each year is discounted once. The last explicit year funds stable growth, so the first cash flow of the perpetuity is the following year's FCFF. WACC and stable ROIC must both exceed stable growth. Finite production cases cancel the investment after the last operating year and assume no salvage proceeds or closure costs.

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
4. Compare the cash-flow bridge, required assumptions, signed equity and low/high scenarios. Inspect any material change using the underlying reports. The dated CSV retains the earlier engine's results in an additional `previous_model` column for comparison. Store future reviews separately.
