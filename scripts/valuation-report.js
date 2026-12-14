// Run with Node to review every sector, or supply a list of tickers.
const { DCF, listings, closeDate } = require('./load-models')

const decimal = n => n == null ? '' : n.toFixed(4)
const percentage = n => n == null ? '' : decimal(100 * n)
const value = n => n > 0 ? decimal(n) : ''
const escape = v => /[",\n]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v

function review(ticker) {
  const m = DCF.assumptions(ticker, listings)
  const { mid, bear, bull, checks, implied, sim } = DCF.evaluate(m)
  const gap = mid.enterprise > 0 && mid.equity > 0 ? mid.px / m.price - 1 : null
  const market = m.market
  const { cashCheck, orderCheck, quarters } = checks
  const flags = []
  if (mid.equity <= 0) flags.push('Uncovered')
  else if (gap != null && Math.abs(gap) >= .5) flags.push('Gap >= 50%')
  if (mid.enterprise <= 0) flags.push('Non-positive operating value')
  if (m.price < bear.px || m.price > bull.px) flags.push('Outside scenarios')
  if (mid.forecastPV < 0) flags.push('Negative forecast PV')
  else if (mid.terminal > .8 * mid.enterprise) flags.push('Terminal > 80%')
  if (quarters?.status === 'Review') flags.push('Check quarterly totals')
  if (implied == null) flags.push('No margin solution')
  if (checks.requiredRate != null && checks.requiredRate < m.rf) flags.push('Implied WACC below risk-free')
  return {
    ticker, company: m.name, sector: m.sector.id, industry: m.industry.name, currency: m.ccy, date: m.date,
    reference: decimal(m.price), model: value(mid.px), gap_pct: percentage(gap),
    price_check: market?.close === m.price ? closeDate : '',
    price_archives: market ? (market.sources ?? 'US and Pulse') : '',
    flags: flags.join(' | '), bear: value(bear.px), bull: value(bull.px),
    p05: value(sim[249]), p50: value((sim[2499] + sim[2500]) / 2), p95: value(sim[4749]),
    sales_m: decimal(m.sales), operating_m: decimal(m.ebit), sales_growth_pct: percentage(m.initialGrowth),
    year1_sales_m: decimal(mid.rows[0].sales), year2_sales_m: decimal(mid.rows[1].sales),
    year3_sales_m: decimal(mid.rows[2].sales),
    growth_solutions: checks.growthTest ? String(checks.growthTest.crossings.length) : '',
    implied_growth_pct: checks.growthTest?.crossings.map(r => percentage(r.growth)).join(' | ') ?? '',
    current_margin_pct: percentage(m.margin),
    exit_margin_pct: percentage(m.exitMargin), implied_margin_pct: percentage(implied),
    wacc_pct: percentage(m.rate), mature_wacc_pct: percentage(m.finalRate),
    implied_wacc_pct: percentage(checks.requiredRate), industry_beta: decimal(m.finalBeta),
    monthly_beta: decimal(market?.monthly?.[0]), weekly_beta: decimal(market?.weekly?.[0]),
    starting_beta: decimal(m.initialBeta), industry_risk_case: value(checks.industryRiskPx),
    persistent_risk_case: value(checks.persistentRiskPx),
    terminal_growth_pct: percentage(m.stableGrowth), terminal_roic_pct: percentage(m.stableReturn),
    year1_fcff_m: decimal(mid.rows[0].cashFlow), forecast_pv_m: decimal(mid.forecastPV),
    terminal_pv_m: decimal(mid.terminal), enterprise_m: decimal(mid.enterprise),
    operating_leases_excluded_m: decimal(m.bridge?.operatingLeases),
    net_claims_m: decimal(m.debt - m.cash - (m.notes.otherAssets ?? 0)),
    signed_equity_m: decimal(mid.equity), shares_m: decimal(m.shares),
    model_cash_margin_pct: percentage(checks.conversion.model),
    required_cash_margin_pct: percentage(checks.conversion.required),
    adjusted_cash_margin_pct: percentage(checks.conversion.observed),
    industry_growth_case: value(checks.benchmarkPx), five_year_margin_case: value(checks.historicalPx),
    recent_margin_case: value(checks.recentPx), parent_earnings_case: value(checks.ownerPx),
    shareholder_cash_margin_pct: percentage(cashCheck?.margin), shareholder_cash_case: value(cashCheck?.px),
    required_10y_cash_growth_pct: percentage(cashCheck?.growth),
    mix_constant_case: value(checks.mix?.keepPx), mix_change_case: value(checks.mix?.shiftPx),
    mix_year3_margin_pct: percentage(checks.mix?.final),
    quarterly_check: quarters?.status ?? '', quarterly_margin_pct: percentage(quarters?.margin),
    external_orders_case: value(orderCheck?.externalPx), sustained_margin_case: value(orderCheck?.sustainedPx),
    sustained_implied_wacc_pct: percentage(orderCheck?.sustainedRate),
    implied_later_growth_pct: percentage(orderCheck?.laterGrowth),
    annual_reports: String((m.filings ?? m.esef)?.annual.length ?? 0),
    operating_basis: m.history?.matched ? 'SEC' : m.notes.source ? 'Company report' : 'Snapshot'
  }
}

function csv(rows) {
  return [Object.keys(rows[0]), ...rows.map(Object.values)].map(r => r.map(escape).join(',')).join('\n')
}

if (require.main === module) {
  const tickers = process.argv.slice(2).map(t => t.toUpperCase())
  console.log(csv((tickers.length ? tickers : Object.keys(listings).sort()).map(review)))
}
module.exports = { review, csv }
