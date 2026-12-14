# What explains the differences with analyst targets?

[Company comparisons](2026-12-14-comparisons.csv) · [Risk estimates](2026-12-14-beta.csv) · [Base valuations](2026-12-14.csv) · [Sources and method](../FINANCIALS.md#analyst-comparisons)

**Review date 14 December 2026. Valuation date 11 December.** The closing price exceeded our estimate for 49 of the 75 companies with positive operating and equity value. Of 20 prices outside the bear and bull scenarios, 19 exceeded the bull case. These samples reflect the companies selected for this site. Neither prices nor targets establish the true value.

## Comparing the same horizon

We have aggregate targets for 48 companies. We use the starting cost of **equity** to discount a hypothetical payment one year ahead with no dividends. Operating free cash flow in the DCF continues to use WACC. A dividend would increase the comparison amount. Analyst targets need not represent expected future cash flows. The conversion is a way to test the size of the timing difference.

| Market | Comparisons | DCF below discounted low | Inside range | Above high | Below discounted mean |
| --- | ---: | ---: | ---: | ---: | ---: |
| United States | 29 | 17 | 11 | 1 | 26 |
| Oslo | 19 | 11 | 8 | 0 | 16 |

The first US archive used the 11 December close and was collected on 12 December. The [second archive](https://github.com/jhyunkn/market-analysis/blob/ae73a3206a68a5a0b8989bc56883fcd5692b5258/config/analyst_targets.json) is dated 13 December. Using it alone puts 19 US estimates below the low. The two archives can contain overlapping contributors. The [Oslo observations](https://github.com/keresell-coder/oslo-market-workspace/blob/dc6be0566d36bc72d6af3a381bf46d2e62848389/docs/data/consensus.json) were collected on 2 December. KOG uses the more recent 11 December snapshot with an explicit 12-month horizon. Individual note dates and horizons are unavailable for the other aggregates. As a stress test, treating all targets as 18 months ahead leaves 16 US and 11 Oslo values below the discounted low. This is a retrospective comparison, with no claim that every observation was available at the close.

Intel has non-positive operating value and Scatec has no residual equity in this DCF. Nike's row was marked unverified by the US archive. Missing observations stay blank. The 77-company file still includes the operating assumptions for those listings.

## Kongsberg Gruppen

The [original comparison](../research.html#report) reported 11 targets averaging **NOK 414.45**, with a range of 320–554. At a 9.12% cost of equity the average corresponds to **379.79** including zero dividends. Timing accounts for 34.66 of the 165.91 difference from our 248.54. The remaining gap is **131.25**. The 11 December close was 387.80. These are three different comparisons.

The 2027 sales forecast of NOK 67.67bn is already slightly above the external 67.29bn. By 2028 our sales are 80.54bn against 88.36bn. The bigger shortfall is in EBIT at 13.26bn against 16.24bn, a difference of 18.34%. The external operating forecasts come from [MarketScreener](https://www.marketscreener.com/quote/stock/KONGSBERG-GRUPPEN-ASA-1413189/finances/) as recorded in the project. The target aggregate comes from [S&P Global via Stock Analysis](https://stockanalysis.com/quote/osl/KOG/forecast/). We cannot assign either set of assumptions to an individual bank.

| Conditional scenario | 2029 EBIT (NOK bn) | Value (NOK) |
| --- | ---: | ---: |
| Base operating forecast, 8.76% WACC | 15.77 | 248.54 |
| External sales and EBIT in 2027–28 only | 15.77 | 251.00 |
| External years, then return to the base margin gradually by 2033 | 17.23 | 253.62 |
| External years, then hold the 18.38% margin | 17.62 | 281.85 |
| Hold that margin and start at 7.41% WACC, moving to 8.76% over years 8–14 | 17.62 | 312.03 |
| Hold that margin and 7.41% WACC indefinitely | 17.62 | 360.90 |
| Hold that margin and 6.82% WACC indefinitely | 17.62 | 409.65 |

Reverting immediately in 2029 makes EBIT fall 2.93% while sales rise 8.49%. This is a consequence of isolating two forecast years. The base path itself has rising EBIT. Gradually removing that margin advantage adds only NOK 2.63 versus the immediate reset. Keeping the advantage indefinitely adds 30.85. Reaching the closing price with a lasting 18.38% margin would require a constant WACC of 7.07%. Both lower discount rates in the table use beta samples covering the former combined group.

The company receives substantial customer advances. The base forecast charges net capex of 4.71% of revenue for the first two years and assumes no incremental working capital benefit. Mechanically replacing those two FCFF amounts of 5.75bn and 6.80bn with the external FCF figures of 12.18bn and 17.94bn adds 17.43 per share. The definitions of financing, working capital and leases have not been reconciled, and any later reversal would reduce the gain. This isolated test must not be added to the EBIT cases above.

### How large a premium would be needed?

On the same [2 December forward earnings estimate](https://github.com/keresell-coder/oslo-market-workspace/blob/dc6be0566d36bc72d6af3a381bf46d2e62848389/docs/data/benchmarks/KOG.OL.json) of NOK 11.44352, the DCF implies 21.72× and the discounted average 33.19×. The provider's ten European peers excluding KOG had a median of 21.43× and a range of 16.56–92.61×. The implied premium of roughly 55% to the median would need support from growth, margins or risk. The comparison mixes business models, and the provider does not identify the exact earnings period. It cannot resolve the valuation on its own.

## Growth and risk across companies

Holding the initial WACC fixed for the entire forecast and continuing value leaves the operating cash flows unchanged. This reduces the number of US values below the discounted low from 17 to 13. The direction depends on the business.

| Company | Initial → mature WACC | DCF (USD) | Fixed initial WACC | Discounted low | Discounted mean |
| --- | --- | ---: | ---: | ---: | ---: |
| McDonald's | 6.32% → 9.00% | 147.01 | 254.41 | 215.87 | 279.66 |
| Walmart | 6.87% → 9.10% | 46.13 | 67.39 | 75.72 | 127.88 |
| Coca-Cola | 5.96% → 8.26% | 47.62 | 74.86 | 83.02 | 94.94 |
| Apple | 9.06% → 9.74% | 155.21 | 165.42 | 228.92 | 319.94 |
| NVIDIA | 13.79% → 10.59% | 309.49 | 250.40 | 118.42 | 204.53 |

Apple's annual sales growth drops from 8.21% to 4.81% in year four because the model caps the transition using historical sales growth. Removing that historical ceiling gives 7.78% in year four and a DCF of 171.51. Doing so while holding the starting WACC constant gives 183.57. Both cases retain reinvestment and 3% stable growth. The remaining gap warrants a review of the duration and profitability of growth. NVIDIA illustrates the opposite problem. Its 62.16% outlook compounds from an already elevated trailing period. Verifying which fiscal year the forecast starts from matters before extrapolating it.

### A separate check on beta

Across the 31 US listings, each stock's prior 156-week beta was closer to its observed beta over 47 later weeks in 24 cases than the industry proxy was. Mean absolute errors were 0.36 and 0.65 respectively. The raw January industry equity betas scored 0.54. These results test short-term co-movement with the index. They cannot validate a perpetual rate or forecast accuracy. The sample is small and selected with hindsight.

For KOG the 50 daily returns from 1 October to 10 December imply a slope of 1.60 against OSEBX with a standard error of 0.44 and R² of 21.53%. This is a short sample following the separation. The result is sensitive to the index, frequency and reporting events. It provides little support for substituting the historical combined group's low beta automatically. The models retain their original forecasts and discount rates.
