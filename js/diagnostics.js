// Comparisons run after the base case. They never choose a price or set an input.
const Diagnostics = (() => {
  function equityCash(m, mid, solve) {
    const annual = m.filings?.annual
    if (annual?.length !== 5 || !annual.every(r => Number.isFinite(r.sales) && r.sales > 0 &&
        [r.cfo, r.capex, r.sbc].every(Number.isFinite))) return null
    // Historical US cash from operations already bears interest. Charge equity
    // compensation as an economic cost, with no additional dilution or debt bridge.
    const cash = annual.reduce((sum, r) => sum + r.cfo - r.capex - r.sbc, 0)
    const sales = annual.reduce((sum, r) => sum + r.sales, 0)
    const margin = cash / sales
    if (margin <= 0) return { margin, px: null, growth: null }
    const { weight, debtCost, finalEquityCost, stableGrowth } = m
    if (finalEquityCost <= stableGrowth) return null
    const factors = []
    let discount = 1
    for (const row of mid.rows) {
      const ke = (row.rate - weight * debtCost) / (1 - weight)
      discount *= 1 + ke
      factors.push(1 / discount)
    }
    const terminal = (1 + stableGrowth) / (finalEquityCost - stableGrowth)
    const salesPV = mid.rows.reduce((sum, r, i) => sum + r.sales * factors[i], 0)
    const px = margin * (salesPV + mid.rows.at(-1).sales * factors.at(-1) * terminal) / m.shares

    // Separate hurdle. Grow the cash proxy for ten years and then at the stable
    // rate. Extend the original equity discount path if it has more than ten years.
    const today = m.sales * margin / m.shares
    while (factors.length < 10) factors.push(factors.at(-1) / (1 + finalEquityCost))
    const growth = solve(-.5, 1, g => {
      let flow = today
      let value = 0
      for (const [i, factor] of factors.entries()) {
        flow *= 1 + (i < 10 ? g : stableGrowth)
        value += flow * factor
      }
      return value + flow * factors.at(-1) * terminal - m.price
    })
    return { margin, px, today, growth }
  }

  function quarters(m) {
    if (!m.interims) return null
    const { rows, ccy } = m.interims
    if (rows.length !== 4) return null
    const sum = key => rows.every(r => Number.isFinite(r[key])) ? rows.reduce((v, r) => v + r[key], 0) : null
    const sales = sum('sales')
    const operating = sum('operating')
    const margin = sales > 0 && operating != null ? operating / sales : null
    const status = margin == null ? 'Missing data' : ccy !== m.ccy ? 'Different currency'
      : Math.abs(sales - m.sales) <= 5 && Math.abs(operating - m.ebit) <= 5 ? 'Matched' : 'Review'
    return { status, sales, operating, margin, cfo: sum('cfo'), capex: sum('capex') }
  }

  function orders(m, project, impliedRate, marketEV, solve) {
    if (!m.orderPlan) return null
    const external = externalChecks[m.ticker]
    const [first, second, third] = m.salesPath
    const delay = .05 * m.notes.orders.scheduledNext
    const schedule = { ...m, salesPath: [first - delay, second + delay, third] }
    // Loss of volume beyond a pure timing shift. Apply 90% of the management
    // milestone to both the third and seventh year, leaving the first year intact.
    const slower = { ...m, salesPath: [first, Math.sqrt(first * .9 * third), .9 * third] }
    const years = m.outlook.length
    const laterGrowth = years ? solve(0, .5, growth =>
      project({ ...m, outlook: Array(years).fill(growth) }).px - m.price) : null
    const check = {
      laterGrowth, laterSales: laterGrowth == null ? null : third * (1 + laterGrowth) ** years,
      slower: project(slower).px,
      delayed: project(schedule).px,
      smooth: project({ ...m, salesPath: null, netCapexRates: null }).px,
      funding: project(m, { investment: .2 }).px
    }
    if (!external) return check
    const marginPath = external.annual.map(row => row.ebit / row.sales)
    const withEstimates = {
      ...m, salesPath: [...external.annual.map(row => row.sales), third], marginPath
    }
    const sustained = project({ ...withEstimates, marginYears: 2 }, { exitMargin: marginPath.at(-1) }, true)
    return {
      ...check, external, externalPx: project(withEstimates).px,
      sustainedPx: sustained.px, sustainedRate: impliedRate(marketEV, sustained),
      priorRatePx: project({ ...m, rate: external.historicalWacc, finalRate: external.historicalWacc }).px
    }
  }

  return { equityCash, orders, quarters }
})()
