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
    ...reference(targets?.primary), ...Object.fromEntries(second)
  }
}

if (require.main === module) console.log(csv(Object.keys(listings).sort().map(comparison)))

module.exports = { comparison }
