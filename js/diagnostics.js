// Comparisons run after the base case. They never choose a price or set an input.
const Diagnostics = (() => {
  // A price target belongs to equity holders. The horizon is an explicit
  // convention for the aggregates whose underlying notes are not dated.
  function targets(m, mid, snapshot = analystSnapshot) {
    const { ticker, ccy, equityCost } = m
    const data = snapshot.quotes[ticker]
    // The listing label is formatted in UTC. Parsing it as a local midnight
    // would wrongly reject the same session in Oslo or New York.
    if (!data || data.ccy !== ccy || snapshot.closeDate !== closeDate || m.date !== closeLabel ||
        !(mid.enterprise > 0 && mid.equity > 0 && Number.isFinite(equityCost) && equityCost > 0)) return null
    function compare(row, provider, source) {
      if (!row) return null
      const { low, mean, high, count, months = 12 } = row
      if (![low, mean, high, months].every(v => Number.isFinite(v) && v > 0) ||
          !(low <= mean && mean <= high && Number.isInteger(count) && count > 0)) return null
      const factor = (1 + equityCost) ** (months / 12)
      return {
        provider, source, count, months, assumed: row.months == null, low, mean, high,
        pvLow: low / factor, pvMean: mean / factor, pvHigh: high / factor,
        cashToParity: Math.max(0, m.price * factor - mean),
        position: mid.px < low / factor ? 'Below' : mid.px > high / factor ? 'Above' : 'Inside'
      }
    }
    const archive = compare(data, 'Yahoo Finance', snapshot[ccy])
    if (!archive) return null
    const reported = externalChecks[ticker]?.target
    const primary = reported ? compare(reported, 'S&P Global via Stock Analysis', reported) : archive
    if (!primary) return null
    const second = reported ? archive : compare(data.nasdaq, 'Nasdaq', snapshot.nasdaq)
    const peers = ticker === 'KOG' ? snapshot.peers : null
    const multiples = peers && {
      ...peers, median: Financials.median(Object.values(peers.ratios)),
      model: mid.px / peers.eps, comparison: primary.pvMean / peers.eps
    }
    const label = { strong_buy: 'Strong buy', buy: 'Buy', hold: 'Hold', sell: 'Sell', strong_sell: 'Strong sell' }[data.rating]
    const counts = data.ratings
    const ratings = counts && ccy === 'USD' &&
      [counts.Buy, counts.Hold, counts.Sell].every(n => Number.isInteger(n) && n >= 0) &&
      counts.Buy + counts.Hold + counts.Sell > 0 ? counts : null
    const literalBuys = ratings && Number.isInteger(data.literalBuys) &&
      data.literalBuys >= 0 && data.literalBuys <= ratings.Buy ? data.literalBuys : null
    const p = data.pairs
    const pairs = ratings && p && [p.total, p.higher, p.positive, p.year].every(n => Number.isInteger(n) && n >= 0) &&
      p.total > 0 && p.total <= ratings.Buy + ratings.Hold + ratings.Sell &&
      p.higher <= p.total && p.positive <= Math.min(p.higher, ratings.Buy) &&
      p.higher - p.positive <= ratings.Hold + ratings.Sell && p.year <= p.total ? p : null
    const opinion = label ? {
      label, ratings, literalBuys, pairs, date: archive.source.collected, url: ccy === 'USD' ? snapshot[ccy].url : snapshot.osloRatings,
      sampleUrl: snapshot.usRatings
    } : null
    // Annual provider rates can include stale or special distributions.
    // Keep this outside the DCF and skip incompatible horizons and in-kind events.
    const d = data.dividendRate
    const dividend = !m.distribution && primary.months === 12 && Number.isFinite(d) && d > 0
      ? { amount: d, pv: (primary.mean + d) / (1 + equityCost), date: archive.source.collected,
          url: ccy === 'USD' ? snapshot[ccy].url : snapshot.osloRatings } : null
    return { primary, second, multiples, opinion, dividend }
  }

  // Relax only the ceiling based on past sales. Retain the sector ceiling,
  // incremental return constraint, reinvestment and the original terminal growth.
  function transition(m, mid, project) {
    const last = mid.rows[m.forecastYears - 1]
    if (m.resetGrowth || last.salesGrowth <= m.bridgeLimit + 1e-10 ||
        m.capacityLimit <= m.bridgeLimit) return null
    const relaxed = { ...m, bridgeLimit: m.capacityLimit }
    const alt = project(relaxed, {}, true)
    return {
      previous: last.salesGrowth, next: mid.rows[m.forecastYears].salesGrowth,
      relaxedNext: alt.rows[m.forecastYears].salesGrowth, relaxedPx: alt.px,
      combinedPx: project({ ...relaxed, finalRate: m.rate }).px
    }
  }

  // Keep year N operating profit and every earlier cash flow fixed. Investment
  // for N+1 is paid in N, so release it before pricing the alternatives.
  function maturity(m, mid) {
    const last = mid.rows.at(-1)
    if (!(mid.enterprise > 0 && mid.equity > 0 && last?.nopat > 0)) return null
    const k = last.rate
    const g = mid.stableGrowth
    const profit = last.nopat / (m.shares * mid.discountFactor)
    const beforeGrowth = mid.px - mid.terminal / m.shares + last.investment / (m.shares * mid.discountFactor)
    const neutral = beforeGrowth + profit / k
    const limit = beforeGrowth + profit * (1 + g) / (k - g)
    const factor = (1 + g) / (1 + k)
    // Each investment keeps earning its return. Only projects initiated after
    // the stated number of years lose the advantage and earn the cost of capital.
    const premium = mid.px - neutral
    const finite = years => Math.max(0, neutral + premium * (1 - factor ** years))
    const zeroSpread = Math.abs(premium) <= 1e-10 * Math.max(1, mid.px)
    return {
      reinvestment: last.investment / last.nopat,
      neutralPx: Math.max(0, neutral), fivePx: finite(5), tenPx: finite(10),
      limitPx: limit, premium: zeroSpread ? 0 : premium,
      aboveLimit: m.price > limit
    }
  }

  // A three-year CAGR may start at the last fiscal year instead of the
  // trailing period. Translate the hypothetical FY3 endpoint to a rolling
  // year at the same date as the base case before comparing annual paths.
  function fiscalBasis(m, mid, project) {
    const annual = m.filings?.annual?.at(-1)
    const interim = m.filings?.interim
    if (!annual || !interim || !m.history?.matched || m.salesPath || m.forecastYears !== 3 ||
        !(mid.enterprise > 0 && mid.equity > 0 && interim.priorSales > 0 &&
          interim.priorSales < annual.sales && interim.sales > 0)) return null
    const share = interim.priorSales / annual.sales
    const target = annual.sales * (1 + m.initialGrowth) ** 3
    const nextGrowth = mid.rows[3].salesGrowth
    const rolling = target * (1 + share * nextGrowth)
    const factor = (rolling / m.sales) ** (1 / 3)
    // Change only years 1–3. Keep the transition rates and capital policy.
    const salesPath = [m.sales * factor, m.sales * factor ** 2, rolling]
    const alt = project({ ...m, salesPath })
    return { share, target, nextGrowth, rolling, growth: factor - 1,
      px: alt.enterprise > 0 && alt.equity > 0 ? alt.px : null }
  }

  function investments(m, mid, evidence = investmentEvidence[m.ticker]) {
    const period = m.filings?.interim ?? m.filings?.annual?.at(-1)
    if (!evidence || !period || !m.history?.matched || m.ccy !== 'USD' ||
        period.end !== evidence.end || period.accn !== evidence.accn ||
        m.history.end !== period.end || m.distribution || m.notes.otherAssets + m.otherClaims !== 0 ||
        ![evidence.cash, evidence.liquid, evidence.separate].every(v => Number.isFinite(v) && v >= 0) ||
        Math.abs(evidence.cash + evidence.liquid - m.cash) > 5 || !(mid.equity > 0)) return null
    const perShare = evidence.separate / m.shares
    return { ...evidence, perShare, px: mid.px + perShare }
  }

  // Hold year 1 sales fixed. Higher sales require funding in the preceding
  // year, using the same capital rules as the base DCF. Keep all later rates.
  function drivers(m, mid, project) {
    if (!(mid.enterprise > 0 && mid.equity > 0)) return null
    const salesPath = mid.rows.slice(0, 3).map((r, i) => r.sales * (1 + .05 * i))
    const trial = project({ ...m, salesPath }, {}, true)
    // Split the change in FCFF into additional profit and additional outlays.
    // Both flows continue at g. The balance sheet is identical in both cases.
    const delta = key => {
      const last = mid.rows.at(-1)
      const change = trial.rows.at(-1)[key] - last[key]
      const continuing = change * (1 + mid.stableGrowth) / (last.rate - mid.stableGrowth)
      return mid.rows.reduceRight((pv, r, i) =>
        (trial.rows[i][key] - r[key] + pv) / (1 + r.rate), continuing) / m.shares
    }
    return {
      sales: trial.px, profit: delta('nopat'), spending: delta('investment'),
      margin: m.exitMargin <= .98 ? project(m, { exitMargin: m.exitMargin + .02 }).px : null,
      rate: m.rate > .01 && m.finalRate > m.stableGrowth + .01 ? project(m, { rate: -.01 }).px : null
    }
  }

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

  function salesMix(m, project) {
    const source = businessLines[m.ticker]
    if (!source || !m.history?.matched || !m.filings) return null
    const { annual, interim } = m.filings
    const period = interim ?? annual.at(-1)
    const { lines, years, end, sharedCosts } = source
    const prior = interim?.priorSales ?? annual.at(-1 - years)?.sales
    const sum = fn => lines.reduce((total, row) => total + fn(row), 0)
    if (end !== period.end || sum(r => r.prior) !== prior || sum(r => r.sales) !== period.sales ||
        sum(r => r.profit) - sharedCosts !== period.operating) return null

    // Extrapolate relative growth only. Weights sum to one every year so group
    // sales stay on the original forecast. Common costs keep their share of sales.
    const weight = (r, year) => r.sales * (r.sales / r.prior) ** (year / years)
    const share = (r, year) => weight(r, year) / sum(s => weight(s, year))
    const marginAt = year => sum(r => share(r, year) * r.profit / r.sales) - sharedCosts / period.sales
    const marginPath = [1, 2, 3].map(marginAt)
    if (!marginPath.every(v => Number.isFinite(v) && v >= 0 && v <= 1)) return null
    const initial = period.operating / period.sales
    const final = marginPath.at(-1)
    const keep = project({ ...m, exitMargin: initial, marginYears: 1 })
    const shift = project({ ...m, marginPath, exitMargin: final, marginYears: 3 })
    return {
      source, accn: period.accn, initial, final, keepPx: keep.px, shiftPx: shift.px,
      lines: lines.map(r => ({ ...r, share: share(r, 0), later: share(r, 3) }))
    }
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

  // Only the first two net-capex budgets exclude working capital. Test extra
  // customer funding there, then unwind the entire incremental balance.
  function workingCapital(m, mid, balances) {
    if (!balances || !(balances.september < 0) || m.netCapexRates?.length !== 2 ||
        m.forecastYears <= 2 || !(m.orderPlan?.currentYear > 0)) return null
    const ratio = -balances.september / m.sales
    const flows = mid.rows.slice(0, 2).map((r, i) =>
      (r.sales - (i ? mid.rows[0].sales : m.orderPlan.currentYear)) * ratio)
    const total = flows[0] + flows[1]
    const unwind = years => {
      let discount = 1
      let pv = 0
      for (let i = 0; i < 2 + years; i++) {
        discount *= 1 + mid.rows[i].rate
        pv += (i < 2 ? flows[i] : -total / years) / discount
      }
      return pv / m.shares
    }
    const gradual = unwind(m.forecastYears - 2)
    return { ...balances, ratio, flows, total,
      nextPx: mid.px + unwind(1), halfPx: mid.px + gradual / 2, gradualPx: mid.px + gradual }
  }

  function orders(m, mid, { project, impliedRate, marketEV, solve, requiredRate }) {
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
    const fixedSpendDelay = delay * (m.netCapexRates[0] / (1 + mid.rows[0].rate)
      - m.netCapexRates[1] / ((1 + mid.rows[0].rate) * (1 + mid.rows[1].rate))) / m.shares
    const delayed = project(schedule).px
    const check = {
      laterGrowth, laterSales: laterGrowth == null ? null : third * (1 + laterGrowth) ** years,
      slower: project(slower).px,
      delayed, delayedFixed: delayed - fixedSpendDelay,
      smooth: project({ ...m, salesPath: null, netCapexRates: null }).px,
      funding: project(m, { investment: .2 }).px
    }
    if (!external) return check
    const marginPath = external.annual.map(row => row.ebit / row.sales)
    // An isolated year keeps every other year at the base sales and EBIT margin.
    const byYear = external.annual.map((row, index) => {
      const salesPath = [...m.salesPath]
      const margins = mid.rows.slice(0, external.annual.length).map(r => r.operatingMargin)
      salesPath[index] = row.sales
      margins[index] = marginPath[index]
      // Change sales first, then the margin on the entire external sales base.
      // This convention assigns the interaction to the margin contribution.
      const original = mid.rows[index]
      const salesEffect = (row.sales - original.sales) * original.operatingMargin
      const marginEffect = row.ebit - row.sales * original.operatingMargin
      return { year: row.year, salesEffect, marginEffect, px: project({ ...m, salesPath, marginPath: margins }).px }
    })
    const withEstimates = {
      ...m, salesPath: [...external.annual.map(row => row.sales), third], marginPath
    }
    // The two-year substitution deliberately reverts in 2029. Also show the
    // effects of a gradual return by the last milestone and a permanent margin.
    const reset = project(withEstimates, {}, true)
    const start = marginPath.length
    const end = m.forecastYears
    const finalMargin = mid.rows[end - 1].operatingMargin
    const gradual = [...marginPath]
    for (let year = start + 1; year <= end; year++) {
      const weight = (year - start) / (end - start)
      gradual.push(marginPath.at(-1) * (1 - weight) + finalMargin * weight)
    }
    const taper = project({ ...withEstimates, marginPath: gradual }, {}, true)
    const hold = { ...withEstimates, marginYears: start, exitMargin: marginPath.at(-1) }
    const sustained = project(hold, {}, true)
    const beyond = path => {
      const { sales, operatingMargin } = path.rows[start]
      return { margin: operatingMargin, ebit: sales * operatingMargin, px: path.px }
    }
    // Keep the operating cash flows fixed. The old equity betas already include
    // historical leverage, so inserting them here is only a sensitivity.
    const risk = [external.thesis.beta, m.beta, m.initialBeta].map(beta => {
      const ke = m.rf + beta * m.erp + (m.notes.countryPremium ?? 0)
      const rate = (1 - m.weight) * ke + m.weight * m.debtCost
      return { beta, rate, fadePx: project({ ...m, rate }).px,
        constantPx: project({ ...m, rate, finalRate: rate }).px,
        heldFadePx: project({ ...hold, rate }).px,
        heldConstantPx: project({ ...hold, rate, finalRate: rate }).px }
    })
    const impliedBeta = requiredRate == null ? null :
      ((requiredRate - m.weight * m.debtCost) / (1 - m.weight) - m.rf - (m.notes.countryPremium ?? 0)) / m.erp
    return {
      ...check, external, byYear, risk, impliedBeta, externalPx: reset.px,
      deliveries: OrderChecks.deliveries(m, mid, external.annual, project, solve),
      segmentMix: OrderChecks.segmentMix(m, mid, external, project),
      workingCapital: workingCapital(m, mid, external.workingCapital),
      marginCases: [reset, taper, sustained].map(beyond),
      sustainedPx: sustained.px, sustainedRate: impliedRate(marketEV, sustained),
      priorRatePx: project({ ...m, rate: external.historicalWacc, finalRate: external.historicalWacc }).px
    }
  }

  return { drivers, equityCash, fiscalBasis, investments, maturity, orders, quarters, salesMix, targets, transition }
})()
