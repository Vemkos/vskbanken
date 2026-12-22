// Ordinary script so the research pages also work when opened directly from disk.
const DCF = (() => {
  const blend = (start, end, fraction) => start + (end - start) * fraction
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value))

  // The last explicit year already funds stable growth. Capitalise the next FCFF.
  function terminalPV(lastCashFlow, rate, growth, discountFactor) {
    if (![lastCashFlow, rate, growth, discountFactor].every(Number.isFinite) || discountFactor <= 0) {
      throw new RangeError('Invalid terminal cash flow or discount factor')
    }
    if (rate <= growth) throw new RangeError('Terminal WACC must exceed growth')
    return lastCashFlow * (1 + growth) / (rate - growth) / discountFactor
  }

  // Fade the explicit investment budget into the cost of funding next year's growth.
  function transitionInvestment(sales, budget, afterTaxMargin, nextGrowth, roic, fade) {
    const steadyInvestment = sales * afterTaxMargin * nextGrowth / roic
    return blend(budget, steadyInvestment, fade)
  }

  // Solve only within the disclosed interval, with either slope direction.
  function solve(low, high, difference) {
    const atLow = difference(low)
    const atHigh = difference(high)
    if (atLow === atHigh || atLow * atHigh > 0) return null
    if (atLow === 0) return low
    if (atHigh === 0) return high
    for (let i = 0; i < 50; i++) {
      const mid = (low + high) / 2
      if (Math.sign(difference(mid)) === Math.sign(atLow)) low = mid
      else high = mid
    }
    return (low + high) / 2
  }

  // Use the original FCFF series, including its investment and tax schedule.
  // A single change from outflows to inflows avoids ambiguous multiple IRRs.
  function impliedRate(marketEV, { rows, stableGrowth }) {
    if (marketEV <= 0 || rows.at(-1).cashFlow <= 0) return null
    let positive = false
    for (const { cashFlow } of rows) {
      if (cashFlow > 0) positive = true
      if (positive && cashFlow < 0) return null
    }
    return solve(stableGrowth + 1e-8, 1, rate => {
      const terminal = terminalPV(rows.at(-1).cashFlow, rate, stableGrowth, 1)
      return rows.reduceRight((value, row) => (row.cashFlow + value) / (1 + rate), terminal) - marketEV
    })
  }

  // Sweep the full range before solving. Growth can destroy value when the
  // investment needed for new sales outweighs the cash that those sales earn.
  function salesSensitivity(inputs) {
    const { price, initialGrowth, bridgeLimit, sales, outlook } = inputs
    if (outlook.length) return null // multiple explicit growth rates, not a single forecast
    const at = growth => project(inputs, { growth: growth - initialGrowth }).px
    const grid = new Set(Array.from({ length: 301 }, (_, i) => (i - 100) / 200))
    // Include the boundary of the transition rule, even between grid points.
    if (bridgeLimit < 1) grid.add(bridgeLimit)
    const points = [...grid].sort((a, b) => a - b).map(growth => ({ growth, px: at(growth) }))
    const crossings = []
    for (let i = 1; i < points.length; i++) {
      const left = points[i - 1]
      const right = points[i]
      if ((left.px - price) * (right.px - price) > 0) continue
      const growth = solve(left.growth, right.growth, g => at(g) - price)
      if (growth != null && (!crossings.length || Math.abs(growth - crossings.at(-1).growth) > 1e-8)) {
        crossings.push({ growth, year3Sales: sales * (1 + growth) ** 3 })
      }
    }
    return { points, crossings }
  }

  const byTicker = new Map()
  function define(sector) {
    sector.tickers = Object.keys(sector.members)
    for (const ticker of sector.tickers) {
      if (byTicker.has(ticker)) throw new Error('Duplicate sector for ' + ticker)
      if (!industries[sector.members[ticker]]) throw new Error('Missing industry for ' + ticker)
    }
    if (!(Number.isInteger(sector.fadeYears) && sector.fadeYears > 0) ||
        !Number.isFinite(sector.stableGrowth) || sector.stableGrowth < 0 || typeof sector.outlook !== 'function') {
      throw new Error('Invalid sector policy for ' + sector.id)
    }
    for (const ticker of sector.tickers) byTicker.set(ticker, sector)
  }

  function capitalBudget(sector, industry, company, operating, initialTax) {
    const { notes, roc } = company
    const { margin, history } = operating
    const netMargin = margin * (1 - initialTax)
    const observed = notes.capitalPerSale ?? history?.capitalPerSale
    const issuer = netMargin / roc
    const benchmark = 1 / industry.turnover
    if (observed != null) {
      return { funding: notes.capitalPerSale == null ? 'balance' : 'report', capitalPerSale: observed }
    }
    switch (sector.funding) {
      case 'issuer': return { funding: 'issuer', capitalPerSale: issuer }
      case 'industry': return { funding: 'industry', capitalPerSale: benchmark }
      case 'mixed': return { funding: 'mixed', capitalPerSale: Math.sqrt(issuer * benchmark) }
      case 'earnings': return { funding: 'earnings', capitalPerSale: netMargin / Math.sqrt(roc * industry.roc) }
      default: throw new Error('Unknown investment method')
    }
  }

  function assumptions(ticker, listings) {
    const sector = byTicker.get(ticker)
    if (!sector || !listings[ticker]) throw new Error('Missing sector or data for ' + ticker)
    const company = listings[ticker]
    const { ccy, price, shares, cash, debt, beta, tax, roc, growth } = company
    const balance = Financials.balanceSheet(company)
    const distribution = Financials.distribution(company, ticker)
    const otherAssets = (company.notes.otherAssets ?? 0) - balance.otherClaims + (distribution?.value ?? 0)
    const notes = { ...company.notes, otherAssets }
    const operating = Financials.operatingInputs(company)
    const { sales, ebit, history, margin } = operating
    if (![price, shares, sales, ebit, roc].every(v => Number.isFinite(v) && v > 0) ||
        ![cash, debt, growth].every(Number.isFinite) || debt < 0 || cash < 0 || growth <= -1 ||
        (tax != null && !(Number.isFinite(tax) && tax >= 0 && tax < 1)) ||
        (beta != null && !Number.isFinite(beta))) {
      throw new RangeError('Incomplete or unsupported operating inputs for ' + ticker)
    }
    const { riskFree: rf, premium: erp, tax: domestic } = marketInputs[ccy]
    const industry = industries[sector.members[ticker]]
    const initialTax = tax ?? domestic
    const cyclical = sector.cyclical ?? false
    const finalTax = cyclical ? initialTax : Math.max(initialTax, domestic)
    const shield = Math.min(initialTax, domestic)
    // Only the industry beta needs relevering. Stock return slopes are already
    // equity betas. An outlier at one frequency cannot set the starting risk.
    const weight = industry.de / (1 + industry.de)
    const finalBeta = industry.assetBeta * (1 + (1 - shield) * industry.de)
    const market = company.market
    const hasReturns = [market?.monthly?.[0], market?.weekly?.[0]].every(Number.isFinite)
    const initialBeta = hasReturns
      ? Financials.median([finalBeta, market.monthly[0], market.weekly[0]]) : finalBeta
    const cost = b => rf + b * erp + (notes.countryPremium ?? 0)
    const equityCost = cost(initialBeta)
    const finalEquityCost = cost(finalBeta)
    const debtCost = (rf + (notes.spread ?? .02)) * (1 - shield)
    const wacc = ke => ke * (1 - weight) + debtCost * weight
    const rate = wacc(equityCost)
    const finalRate = wacc(finalEquityCost)

    const { funding, capitalPerSale } = capitalBudget(sector, industry, company, operating, initialTax)
    const initialReturn = margin * (1 - initialTax) / capitalPerSale
    const outlook = notes.outlook ?? []
    const forecastYears = 3 + outlook.length
    const years = forecastYears + sector.fadeYears
    const initialGrowth = growth
    const stableGrowth = sector.stableGrowth
    const salesFactor = (1 + Math.min(0, initialGrowth)) ** 3
    const cycleFactor = Math.min(1, (rf + industry.assetBeta * erp) / (roc * salesFactor))
    const peerReturns = sector.tickers.map(t => listings[t]?.roc).filter(v => v > 0)
    const guidance = Financials.yearAhead(company, projectEvidence[ticker])
    const policy = sector.outlook({
      margin, industry, history, roc, initialGrowth, rate: finalRate, cycleFactor, guidance,
      medianReturn: Financials.median(peerReturns), sales, notes
    })
    const exitMargin = notes.normalMargin ?? policy.exitMargin
    const stableReturn = notes.sectorReturn ?? policy.stableReturn ??
      Math.max(finalRate, Math.min(industry.roc, initialReturn, sector.returnCap ?? .12))
    // Limit the post-forecast transition only. Preserve the actual 3Y outlook,
    // including large expected declines in freight and service revenue.
    const capacityLimit = Math.max(stableGrowth, Math.min(sector.transitionCeiling ?? .15, initialReturn))
    const bridgeLimit = Math.max(stableGrowth, Math.min(capacityLimit, history?.salesCagr ?? industry.growth))
    const growthBand = Math.max(.03, history?.growthDeviation ?? 0)
    const marginBand = Math.max(exitMargin * .15, history?.marginDeviation ?? 0)
    return {
      ...company, ...balance, notes, distribution, ticker, sector, industry, sales, ebit, history,
      snapshotSales: company.sales, snapshotEbit: company.ebit,
      rf, erp, weight, shield, hasReturns, initialBeta, finalBeta, equityCost, finalEquityCost, debtCost, rate, finalRate,
      orderPlan: policy.orderPlan, guidance, salesPath: policy.salesPath, netCapexRates: policy.netCapexRates,
      initialTax, finalTax, years, initialGrowth, stableGrowth, initialReturn, margin, outlook, forecastYears,
      cyclical, incomeBased: funding === 'earnings', capitalPerSale, funding, bridgeLimit, capacityLimit, growthBand, marginBand,
      exitMargin, stableReturn, marginYears: policy.marginYears ?? years, peerReturn: policy.peerReturn,
      resetGrowth: policy.resetGrowth ?? false
    }
  }

  function project(inputs, shocks = {}, includeRows = false) {
    const { years, marginYears, initialTax, finalTax, margin, notes,
      forecastYears, outlook, incomeBased } = inputs
    const growthShift = shocks.growth ?? 0
    const growth = inputs.initialGrowth + growthShift
    const stableGrowth = inputs.stableGrowth + (shocks.stableGrowth ?? 0)
    const stableReturn = inputs.stableReturn + (shocks.stableReturn ?? 0)
    const initialReturn = inputs.initialReturn + (shocks.roic ?? 0)
    const exitMargin = shocks.exitMargin ?? inputs.exitMargin
    const rateShift = shocks.rate ?? 0
    const extraInvestment = shocks.investment ?? 0
    if (![growth, initialReturn, stableReturn, stableGrowth, exitMargin, rateShift, extraInvestment].every(Number.isFinite) ||
        growth <= -1 || initialReturn <= 0 || stableGrowth < 0 || stableGrowth >= stableReturn ||
        extraInvestment < -1 || exitMargin < 0 || exitMargin > 1 ||
        !Number.isInteger(years) || years <= forecastYears || !(marginYears > 0 && marginYears <= years) ||
        outlook.some(value => !Number.isFinite(value) || value + growthShift <= -1)) {
      throw new RangeError('Unsupported growth, margin or reinvestment assumptions')
    }
    if (![inputs.rate, inputs.finalRate].every(r => Number.isFinite(r) && r + rateShift > 0) ||
        inputs.finalRate + rateShift <= stableGrowth) {
      throw new RangeError('Check initial WACC and terminal WACC relative to growth')
    }
    const { salesPath, marginPath, netCapexRates } = inputs
    if ((salesPath && (salesPath.length !== 3 || !salesPath.every(v => Number.isFinite(v) && v > 0))) ||
        (marginPath && (marginPath.length > forecastYears || !marginPath.every(v => Number.isFinite(v) && v >= 0 && v <= 1))) ||
        (netCapexRates && (netCapexRates.length > forecastYears || !netCapexRates.every(v => Number.isFinite(v) && v >= 0)))) {
      throw new RangeError('Unsupported explicit sales, margin or investment path')
    }
    const fadeAt = year => clamp((year - forecastYears) / (years - forecastYears), 0, 1)
    const lastForecast = (outlook.at(-1) ?? inputs.initialGrowth) + growthShift
    const bridgeGrowth = inputs.resetGrowth ? stableGrowth : clamp(lastForecast, 0, inputs.bridgeLimit)
    function growthAt(year) {
      if (year <= 3) {
        if (!salesPath) return growth
        const prior = year === 1 ? inputs.sales : salesPath[year - 2]
        const factor = salesPath[year - 1] / prior
        return factor * (1 + growth) / (1 + inputs.initialGrowth) - 1
      }
      if (year <= forecastYears) return outlook[year - 4] + growthShift
      return blend(bridgeGrowth, stableGrowth, fadeAt(year))
    }
    const capitalPerSale = margin * (1 - initialTax) / initialReturn
    let sales = inputs.sales
    let discountFactor = 1
    let forecastPV = 0
    let rate, cashFlow
    const rows = []
    for (let year = 1; year <= years; year++) {
      const fade = fadeAt(year)
      const salesGrowth = growthAt(year)
      sales *= 1 + salesGrowth
      const operatingMargin = marginPath?.[year - 1] ??
        blend(margin, exitMargin, Math.min(1, year / marginYears))
      const taxRate = blend(initialTax, finalTax, year / years)
      const afterTaxMargin = operatingMargin * (1 - taxRate)
      const nopat = sales * afterTaxMargin
      const nextGrowth = Math.max(0, growthAt(year + 1))
      let investment
      const netCapex = netCapexRates?.[year - 1]
      if (netCapex != null) {
        investment = sales * netCapex * (1 + extraInvestment)
      } else if (incomeBased) {
        const roic = blend(initialReturn, stableReturn, fade)
        investment = nopat * nextGrowth / roic * (1 + extraInvestment * (1 - fade))
      } else {
        const budget = sales * nextGrowth * capitalPerSale * (1 + extraInvestment)
        investment = transitionInvestment(sales, budget, afterTaxMargin, nextGrowth, stableReturn, fade)
      }
      rate = blend(inputs.rate, inputs.finalRate, fade) + rateShift
      discountFactor *= 1 + rate
      cashFlow = nopat - investment
      const pv = cashFlow / discountFactor
      forecastPV += pv
      if (includeRows) rows.push({ year, sales, salesGrowth, operatingMargin, taxRate, nopat, investment, cashFlow, rate, pv })
    }
    const terminal = terminalPV(cashFlow, rate, stableGrowth, discountFactor)
    const enterprise = forecastPV + terminal
    const equity = enterprise + inputs.cash - inputs.debt + (notes.otherAssets ?? 0)
    if (!Number.isFinite(equity)) throw new RangeError('Non-finite equity value')
    const px = Math.max(0, equity / inputs.shares)
    return { px, rows, forecastPV, terminal, enterprise, equity, exitMargin, stableGrowth, stableReturn, discountFactor }
  }

  function scenario(inputs, demand, profitability, discount, investment, growth) {
    return project(inputs, {
      growth: inputs.growthBand * demand,
      exitMargin: clamp(inputs.exitMargin + inputs.marginBand * profitability, 0, 1),
      rate: -.01 * discount,
      investment: -.20 * investment,
      stableGrowth: .005 * growth
    })
  }

  // Diagnostic only. Neither the quote nor these break-even calculations feed the DCF.
  function review(inputs, mid) {
    const { sales, margin, initialTax, rate, cash, debt, notes, shares, price, finalRate } = inputs
    const netAssets = cash - debt + (notes.otherAssets ?? 0)
    const nopat = sales * margin * (1 - initialTax)
    const marketEV = shares * price - netAssets
    const perShare = enterprise => Math.max(0, (enterprise + netAssets) / shares)
    // Preserve the same annual discount rates, including the transition.
    const noGrowth = perShare(mid.rows.reduceRight((value, row) =>
      (nopat + value) / (1 + row.rate), nopat / finalRate))
    const firstInvestment = sales * Math.max(0, inputs.initialGrowth) * inputs.capitalPerSale
    const unfundedPx = inputs.netCapexRates ? null : perShare(mid.enterprise - firstInvestment)
    const last = mid.rows.at(-1)
    // The present value of one unit of FCFF per unit of forecast revenue,
    // including the same growth and discounting as the terminal cash flows.
    let discount = 1
    let salesPV = terminalPV(last.sales, finalRate, mid.stableGrowth, mid.discountFactor)
    for (const row of mid.rows) {
      discount *= 1 + row.rate
      salesPV += row.sales / discount
    }
    const proxies = inputs.filings?.annual.map(row => Financials.cashProxy(row, inputs.shield)).filter(Number.isFinite) ?? []
    const conversion = {
      required: marketEV / salesPV, model: mid.enterprise / salesPV,
      observed: proxies.length >= 3 ? Financials.median(proxies) : null, sample: proxies.length
    }
    // To stop after year N, cancel the year-N investment for N+1.
    const runoff = mid.forecastPV + last.investment / mid.discountFactor
    const noTerminal = perShare(runoff)
    // When new capital earns WACC, the N+1 onward perpetuity less its
    // initial investment is NOPAT_N / WACC. The completed forecast is unchanged.
    const neutralPx = perShare(runoff + last.nopat / finalRate / mid.discountFactor)
    const requiredRate = impliedRate(marketEV, mid)
    const growthTest = salesSensitivity(inputs)
    const cashCheck = Diagnostics.equityCash(inputs, mid, solve)
    const orderCheck = Diagnostics.orders(inputs, mid, { project, impliedRate, marketEV, solve, requiredRate })
    const quarters = Diagnostics.quarters(inputs)
    const mix = Diagnostics.salesMix(inputs, project)
    const targets = Diagnostics.targets(inputs, mid)
    const transition = Diagnostics.transition(inputs, mid, project)
    const maturity = Diagnostics.maturity(inputs, mid)
    const fiscalBasis = Diagnostics.fiscalBasis(inputs, mid, project)
    const fleet = inputs.sector.fleetCheck?.(inputs, mid)
    const contracts = OrderChecks.contracts(inputs, mid)
    const guidance = OrderChecks.guidance(inputs, mid, project)
    const notices = OrderChecks.notices(inputs)
    const pipeline = OrderChecks.pipeline(inputs, mid, project)
    const investments = Diagnostics.investments(inputs, mid)
    const drivers = Diagnostics.drivers(inputs, mid, project)
    const annual = inputs.esef?.annual
    // Profit attributable to the parent has already borne interest and minorities.
    // Only compare in the listing currency and over a complete comparable series.
    const ownerEarnings = inputs.history && annual?.every(r => r.ccy === inputs.ccy && Number.isFinite(r.owners))
      ? annual.reduce((sum, r) => sum + r.owners, 0) / annual.length : null
    const ownerPx = ownerEarnings > 0 ? ownerEarnings / inputs.equityCost / shares : null
    const cycleMargin = inputs.history?.cycleMargin
    const historicalPx = cycleMargin > 0 && cycleMargin <= 1
      ? project(inputs, { exitMargin: cycleMargin }).px : null
    const recentMargin = inputs.history?.recentMargin
    const recentPx = recentMargin > 0 && recentMargin <= 1
      ? project(inputs, { exitMargin: recentMargin }).px : null
    const benchmarkPx = inputs.outlook.length ? null
      : project(inputs, { growth: inputs.industry.growth - inputs.initialGrowth }).px
    const industryRiskPx = project({ ...inputs, rate: finalRate }).px
    const persistentRiskPx = project({ ...inputs, finalRate: rate }).px
    // Finite-life alternatives for producers. No salvage value or closure cost.
    const life = inputs.sector.continuationYears?.map(extraYears => {
      const remaining = ((1 + mid.stableGrowth) / (1 + finalRate)) ** extraYears
      return { years: last.year + extraYears, px: perShare(runoff + (mid.enterprise - runoff) * (1 - remaining)) }
    }) ?? null
    const rateShifts = [-.01, 0, .01]
    const sensitivity = [-.005, 0, .005].map(stableGrowth =>
      rateShifts.map(rate => project(inputs, { rate, stableGrowth }).px))
    const stress = [
      { name: 'Sales outlook', low: { growth: -inputs.growthBand }, high: { growth: inputs.growthBand } },
      { name: 'Exit margin', low: { exitMargin: Math.max(0, inputs.exitMargin - inputs.marginBand) },
        high: { exitMargin: Math.min(1, inputs.exitMargin + inputs.marginBand) } },
      { name: 'Initial investment', low: { investment: -.2 }, high: { investment: .2 } },
      { name: 'WACC', low: { rate: -.01 }, high: { rate: .01 } }
    ].map(({ name, low, high }) => ({ name, low: project(inputs, low).px, high: project(inputs, high).px }))
    return { marketEV, nopat, noGrowth, neutralPx, noTerminal, sensitivity, stress,
      requiredRate, growthTest, benchmarkPx, historicalPx, recentPx, ownerEarnings, ownerPx, conversion,
      industryRiskPx, persistentRiskPx, unfundedPx, life, cashCheck, orderCheck, quarters, mix, targets, transition,
      maturity, fiscalBasis, fleet, contracts, guidance, notices, pipeline, investments, drivers }
  }

  function analyze(inputs) {
    const mid = project(inputs, {}, true)
    return { mid, checks: review(inputs, mid) }
  }

  function evaluate(inputs) {
    const { mid, checks } = analyze(inputs)
    const bear = scenario(inputs, -1, -1, -1, -1, -1)
    const bull = scenario(inputs, 1, 1, 1, 1, 1)
    const implied = solve(0, 1, exitMargin => project(inputs, { exitMargin }).equity / inputs.shares - inputs.price)
    let seed = 20261211
    function draw() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return seed / 2147483648 - 1
    }
    const sim = Array.from({ length: 5000 }, () => {
      const demand = draw()
      return scenario(inputs, demand, .5 * demand + .5 * draw(), draw(), draw(), draw()).px
    }).sort((a, b) => a - b)
    return { mid, bear, bull, implied, sim, checks }
  }

  return { define, assumptions, project, analyze, evaluate, terminalPV, transitionInvestment }
})()
