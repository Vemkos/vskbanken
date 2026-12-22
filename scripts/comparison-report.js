// Export the same diagnostics as Research without replacing the frozen DCF report.
const { DCF, Diagnostics, listings, closeDate } = require('./load-models')
const { csv } = require('./valuation-report')

const decimal = value => value == null ? '' : value.toFixed(4)
const pct = value => value == null ? '' : decimal(100 * value)

function reference(r) {
  return {
    provider: r?.provider ?? '', collected: r?.source.collected ?? '', analysts: String(r?.count ?? ''),
    months: String(r?.months ?? ''), horizon: r ? (r.assumed ? 'assumed' : 'reported') : '',
    low: decimal(r?.low), mean: decimal(r?.mean), high: decimal(r?.high),
    pv_low: decimal(r?.pvLow), pv_mean: decimal(r?.pvMean), pv_high: decimal(r?.pvHigh),
    position: r?.position ?? ''
  }
}

function comparison(ticker) {
  const m = DCF.assumptions(ticker, listings)
  const mid = DCF.project(m, {}, true)
  const valid = mid.enterprise > 0 && mid.equity > 0
  const targets = Diagnostics.targets(m, mid)
  const drivers = Diagnostics.drivers(m, mid, DCF.project)
  const { opinion, primary } = targets ?? {}
  const { Buy, Hold, Sell } = opinion?.ratings ?? {}
  const gap = px => px == null ? '' : pct(px / m.price - 1)
  const test = valid ? Diagnostics.transition(m, mid, DCF.project) : null
  const second = Object.entries(reference(targets?.second)).map(([key, val]) => ['second_' + key, val])
  const fixed = valid ? DCF.project({ ...m, finalRate: m.rate }).px : null
  return {
    ticker, currency: m.ccy, close_date: closeDate, close: decimal(m.price),
    model: valid ? decimal(mid.px) : '', equity_cost_pct: pct(m.equityCost),
    initial_wacc_pct: pct(m.rate), final_wacc_pct: pct(m.finalRate), fixed_initial_wacc: decimal(fixed),
    transition_year: String(m.forecastYears + 1), growth_before_pct: pct(mid.rows[m.forecastYears - 1].salesGrowth),
    growth_after_pct: pct(mid.rows[m.forecastYears].salesGrowth),
    without_history_limit_pct: pct(test?.relaxedNext), without_history_limit: decimal(test?.relaxedPx),
    fixed_and_without_history_limit: decimal(test?.combinedPx),
    ...reference(primary), ...Object.fromEntries(second),
    dcf_gap_pct: valid ? gap(mid.px) : '', mean_vs_close_pct: gap(primary?.mean),
    discounted_mean_vs_close_pct: gap(primary?.pvMean),
    end_cash_to_parity: decimal(primary?.cashToParity),
    annual_dividend_rate_case: decimal(targets?.dividend?.amount),
    dividend_collected: targets?.dividend?.date ?? '',
    pv_mean_plus_dividend: decimal(targets?.dividend?.pv),
    pv_mean_plus_dividend_gap_pct: gap(targets?.dividend?.pv),
    provider_rating: opinion?.label ?? '', rating_collected: opinion?.date ?? '',
    partial_buy: String(Buy ?? ''), partial_hold: String(Hold ?? ''), partial_sell: String(Sell ?? ''),
    literal_buy_or_strong_buy: String(opinion?.literalBuys ?? ''),
    paired_targets: String(opinion?.pairs?.total ?? ''),
    paired_above_close: String(opinion?.pairs?.higher ?? ''),
    positive_among_above: String(opinion?.pairs?.positive ?? ''),
    paired_horizon_12m: String(opinion?.pairs?.year ?? ''),
    sales_plus_10_from_y3: decimal(drivers?.sales),
    added_nopat_pv_per_share: decimal(drivers?.profit), added_investment_pv_per_share: decimal(drivers?.spending),
    exit_margin_plus_2pp: decimal(drivers?.margin),
    wacc_minus_1pp: decimal(drivers?.rate)
  }
}

if (require.main === module) console.log(csv(Object.keys(listings).sort().map(comparison)))

module.exports = { comparison }
