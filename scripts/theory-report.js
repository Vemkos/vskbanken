// Export the checks from the same valuation date as the site. Missing evidence
// stays blank. Percentages are in percentage units, monetary flows in millions.
const { DCF, listings, closeDate } = require('./load-models')
const { csv } = require('./valuation-report')
const dec = n => n == null ? '' : n.toFixed(4)
const pct = n => n == null ? '' : dec(100 * n)

function diagnostics(ticker) {
  const m = DCF.assumptions(ticker, listings)
  const { mid, checks } = DCF.analyze(m)
  const { maturity: long, fiscalBasis: fiscal, fleet, investments, contracts, guidance, orderCheck, pipeline } = checks
  const delivery = orderCheck?.deliveries
  const cash = orderCheck?.workingCapital
  const schedule = delivery?.schedule
  const mix = orderCheck?.segmentMix
  return {
    ticker, currency: m.ccy, date: closeDate, close: dec(m.price),
    model: long ? dec(mid.px) : '', years: String(m.years),
    terminal_growth_pct: pct(mid.stableGrowth), terminal_return_pct: pct(mid.stableReturn),
    terminal_wacc_pct: pct(m.finalRate), reinvestment_pct: pct(long?.reinvestment),
    cost_of_capital_only: dec(long?.neutralPx), five_year_edge: dec(long?.fivePx),
    ten_year_edge: dec(long?.tenPx), value_of_future_growth: dec(long?.premium),
    free_growth_after_forecast: dec(long?.limitPx),
    above_limit: long ? (long.aboveLimit ? 'Yes' : 'No') : '',
    sales_m: dec(m.sales), year3_sales_m: dec(mid.rows[2].sales),
    fiscal_end: fiscal ? m.filings.annual.at(-1).end : '', interim_end: fiscal ? m.history.end : '',
    fy3_sales_m: dec(fiscal?.target), alternative_rolling_sales_m: dec(fiscal?.rolling),
    alternative_growth_pct: pct(fiscal?.growth), alternative_model: dec(fiscal?.px),
    in_kind_distribution_m: dec(m.distribution?.value),
    distribution_per_share: m.distribution ? dec(m.distribution.value / m.shares) : '',
    ex_date: m.distribution?.exDate ?? '', separate_book_m: dec(investments?.separate),
    carrying_amount_case: dec(investments?.px), shipping_ebit_years: String(fleet?.years ?? ''),
    shipping_mean_ebit_usd_m: dec(fleet?.average), shipping_required_ebit_usd_m: dec(fleet?.required),
    shipping_year3_ebit_usd_m: dec(fleet?.third), shipping_mean_case: dec(fleet?.px),
    contracts_usd_m: dec(contracts?.total), recognition_years: contracts?.windows.map(w =>
      w.start === w.end ? String(w.start) : w.start + ' to ' + w.end).join(' | ') ?? '',
    scheduled_usd_m: contracts?.windows.map(w => dec(w.amount)).join(' | ') ?? '',
    covered_pct: contracts?.windows.map(w => pct(w.cover)).join(' | ') ?? '',
    guidance_ccy: guidance?.ccy ?? '', total_backlog_m: dec(guidance?.total),
    guide_2027_low_m: dec(guidance?.guidance[0]), guide_2027_high_m: dec(guidance?.guidance[1]),
    scheduled_2027_m: dec(guidance?.scheduled), prior_approx_calendar_2027_m: dec(guidance?.calendar),
    guidance_fx: dec(guidance?.rate), uniform_growth: dec(guidance?.prior),
    guidance_low_case: dec(guidance?.lowPx), guidance_high_case: dec(guidance?.highPx),
    model_net_cash_nok_m: dec(guidance?.cashInModel), reported_net_cash_nok_m: dec(guidance?.disclosedCash),
    net_cash_definition_gap_per_share: dec(guidance?.cashDifference),
    associate_cash_nok_m: dec(guidance?.holding?.cash), associate_1y_pv: dec(guidance?.holding?.year),
    associate_5y_pv: dec(guidance?.holding?.five),
    order_notices: String(checks.notices?.length ?? ''), pipeline_ccy: pipeline?.ccy ?? '',
    pipeline_outstanding_m: dec(pipeline?.total), pipeline_scheduled_m: dec(pipeline?.scheduled),
    pipeline_change_m: dec(pipeline?.change), pipeline_sales_growth_9m_pct: pct(pipeline?.ytdGrowth),
    pipeline_flat_intake_m: dec(pipeline?.flat), pipeline_repeat_net_change_intake_m: dec(pipeline?.repeated),
    next_twelve_cover_pct: pct(pipeline?.cover), repeated_allowance_sales_m: dec(pipeline?.first),
    gain_adjusted_quarter_margin_pct: pct(pipeline?.margin), pipeline_case: dec(pipeline?.px),
    beyond_schedule_2027_m: dec(delivery?.base.extra27), minimum_extra_2027_29_m: dec(delivery?.base.minAdditional),
    external_minimum_extra_2027_29_m: dec(delivery?.external.minAdditional),
    order_pace_with_jvs_m: dec(schedule?.annualised), flat_backlog_pace_with_jvs_m: dec(schedule?.flatBook),
    end_2033_backlog_with_jvs_m: dec(schedule?.path.at(-1).closing),
    minimum_annual_intake_with_jvs_m: dec(schedule?.minimumPace),
    minimum_pace_if_all_won_by_2032_m: dec(schedule?.priorYearPace),
    minimum_2033_same_year_m: dec(schedule?.sameYear),
    minimum_2033_same_year_share_of_intake_pct: pct(schedule?.sameYearShare),
    intake_growth_for_2033_sales_won_by_2032_pct: pct(delivery?.prebookGrowth),
    intake_growth_for_flat_backlog_2033_pct: pct(delivery?.preserveGrowth),
    external_sales_intake_growth_to_cover_2033_by_2032_pct: pct(delivery?.external.prebookGrowth),
    external_sales_intake_growth_for_flat_backlog_2033_pct: pct(delivery?.external.preserveGrowth),
    external_sales_only: dec(delivery?.temporaryPx), external_sales_gap_persists: dec(delivery?.permanentPx),
    sales_effect_2028_ebit_m: dec(orderCheck?.byYear?.[1].salesEffect),
    margin_effect_2028_ebit_m: dec(orderCheck?.byYear?.[1].marginEffect),
    mix_2027_booked_margin_pct: pct(mix?.booked), additional_2027_required_pct: pct(mix?.comparison[0].requiredOther),
    mix_2028_external_sales_low_pct: pct(mix?.comparison[1].low),
    mix_2028_external_sales_high_pct: pct(mix?.comparison[1].high),
    mix_base_sales_low: dec(mix?.lowPx), mix_base_sales_proportional: dec(mix?.blendedPx),
    mix_base_sales_high: dec(mix?.highPx),
    timing_2029: dec(cash?.nextPx), timing_through_2033: dec(cash?.gradualPx)
  }
}

if (require.main === module) console.log(csv(Object.keys(listings).sort().map(diagnostics)))

module.exports = { diagnostics }
