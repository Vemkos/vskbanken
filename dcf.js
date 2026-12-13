// Ordinary script so the research pages also work when opened directly from disk.
const DCF = (() => {
  const blend = (start, end, fraction) => start + (end - start) * fraction
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value))

  // The last explicit year already funds stable growth. Capitalise the next FCFF.
  function terminalPV(lastCashFlow, rate, growth, discountFactor) {
    if (rate <= growth) throw new RangeError('Terminal WACC must exceed growth')
    return lastCashFlow * (1 + growth) / (rate - growth) / discountFactor
  }

  // Fade the explicit investment budget into the cost of funding next year's growth.
  function transitionInvestment(sales, budget, afterTaxMargin, nextGrowth, roic, fade) {
    const steadyInvestment = sales * afterTaxMargin * nextGrowth / roic
    return blend(budget, steadyInvestment, fade)
  }

  function impliedMargin(price, priceAtMargin) {
    let low = 0
    let high = 1
    if (priceAtMargin(low) > price || priceAtMargin(high) < price) return null
    for (let i = 0; i < 45; i++) {
      const mid = (low + high) / 2
      if (priceAtMargin(mid) < price) low = mid
      else high = mid
    }
    return high
  }

  const sectors = [
    { name: 'Industrials', method: 'industrial', tickers: ['AKVA', 'AUTO', 'GENO', 'HEX', 'KIT', 'KMAR', 'KOG', 'LMT', 'NORBT', 'RTX', 'TOM', 'TSLA'] },
    { name: 'Engineering & services', method: 'capacity', tickers: ['AFG', 'BOUV', 'MULTI', 'VEI'] },
    { name: 'Infrastructure & operators', method: 'capacity', tickers: ['NAS', 'SATS', 'SCATC', 'TEL'] },
    { name: 'Healthcare', method: 'capacity', tickers: ['PHO'] },
    { name: 'Oil & gas', method: 'energy', tickers: ['AKRBP', 'CVX', 'EQNR', 'OKEA', 'VAR', 'XOM'] },
    { name: 'Basic materials', method: 'cycle', tickers: ['ELK', 'NHY', 'YAR'] },
    { name: 'Offshore & energy services', method: 'cycle', tickers: ['AKSO', 'BONHR', 'DOFG', 'SUBC', 'TGS'] },
    { name: 'Shipping', method: 'freight', tickers: ['BWLPG', 'HAFNI', 'ODF', 'SNI', 'WAWI'] },
    { name: 'Seafood', method: 'seafood', tickers: ['AUSS', 'BAKKA', 'LSG', 'MOWI', 'SALM'] },
    { name: 'Semiconductors', method: 'chips', tickers: ['AMD', 'AVGO', 'INTC', 'NOD', 'NVDA', 'QCOM'] },
    { name: 'Software & platforms', method: 'franchise', tickers: ['ADBE', 'AMZN', 'CRM', 'CSCO', 'GOOGL', 'IBM', 'LINK', 'META', 'MSFT', 'NFLX', 'ORCL', 'PLTR', 'VEND'] },
    { name: 'Payment networks', method: 'franchise', tickers: ['MA', 'V'] },
    { name: 'Consumer brands', method: 'franchise', tickers: ['AAPL', 'DIS', 'KO', 'MCD', 'NKE', 'ORK', 'PEP'] },
    { name: 'Retail & distribution', method: 'retail', tickers: ['ATEA', 'COST', 'EPR', 'WMT'] }
  ]

  function median(values) {
    values.sort((a, b) => a - b)
    const mid = Math.floor(values.length / 2)
    return values.length % 2 ? values[mid] : (values[mid - 1] + values[mid]) / 2
  }

  function assumptions(ticker, listings) {
    const sector = sectors.find(group => group.tickers.includes(ticker))
    if (!sector) throw new Error('Missing sector for ' + ticker)
    const { method } = sector
    const company = listings[ticker]
    const { ccy, price, shares, sales, ebit, debt, beta, tax, roc, growth, notes } = company
    const us = ccy === 'USD'
    const rf = us ? .0506 : .04209
    const erp = us ? .0462 : .044
    const domestic = us ? .21 : .22
    const initialTax = tax ?? domestic
    const shield = Math.min(initialTax, domestic)
    const equity = shares * price
    const weight = debt / (debt + equity)
    const cyclical = ['energy', 'cycle', 'freight'].includes(method)
    const longRunway = method === 'franchise' || method === 'retail'
    // For volatile producers and carriers, use a market asset beta and add leverage once.
    const initialBeta = cyclical
      ? 1 + (1 - shield) * debt / equity
      : clamp(.67 * (beta ?? 1) + .33, .65, 2)
    let finalBeta = 1
    if (cyclical) finalBeta = initialBeta
    if (longRunway) finalBeta = clamp(initialBeta, .8, 1)
    const debtCost = (rf + (notes.spread ?? .02)) * (1 - shield)
    const wacc = b => (rf + b * erp + (notes.countryPremium ?? 0)) * (1 - weight) + debtCost * weight
    const rate = wacc(initialBeta)
    const finalRate = wacc(finalBeta)

    const outlook = notes.outlook ?? []
    const forecastYears = 3 + outlook.length
    const years = forecastYears + (longRunway ? 12 : 7)
    const initialGrowth = Math.max(-.15, growth)
    const stableGrowth = longRunway ? .03 : .02
    let initialReturn = clamp(roc, .07, 1)
    const finalTax = cyclical ? initialTax : Math.max(initialTax, domestic)
    const margin = ebit / sales
    let exitMargin = margin
    let stableReturn = .12
    let peerMargin, peerReturn
    const sectorMargin = () => median(sector.tickers.map(t => listings[t].ebit / listings[t].sales))
    const sectorReturn = () => median(sector.tickers.map(t => listings[t].roc))
    if (cyclical) {
      stableReturn = rf + erp
      // A drop in the three-year sales forecast already absorbs part of a cyclical peak.
      const salesFactor = (1 + Math.min(0, initialGrowth)) ** 3
      const normalization = Math.min(1, stableReturn / (roc * salesFactor))
      // Oil assets can keep part of their return advantage on existing low-cost reserves.
      exitMargin = margin * (method === 'energy' ? Math.sqrt(normalization) : normalization)
    } else if (method === 'industrial' && notes.normalMargin == null) {
      peerMargin = sectorMargin()
      // Blend the company's margin with the sector on new capacity only.
      const newSalesShare = Math.max(0, 1 - (1 + initialGrowth) ** -3)
      exitMargin = blend(margin, peerMargin, newSalesShare / 2)
    } else if (method === 'chips') {
      peerMargin = sectorMargin()
      peerReturn = sectorReturn()
      exitMargin = peerMargin
      // Shrink unusually high or low measured capital productivity towards peer economics.
      initialReturn = Math.sqrt(initialReturn * peerReturn)
      stableReturn = peerReturn
    } else if (method === 'seafood') {
      // Producers differ in processing mix. Compare returns on capital, not EBIT margins.
      peerReturn = sectorReturn()
      exitMargin = margin * blend(roc, peerReturn, .5) / roc
    } else if (longRunway) {
      stableReturn = clamp(roc, .12, .20)
    }
    return {
      ...company, sector,
      rf, erp, weight, shield, initialBeta, finalBeta, rate, finalRate, initialTax, finalTax, years,
      initialGrowth, stableGrowth, initialReturn, margin, peerMargin, peerReturn, outlook, forecastYears,
      cyclical, incomeBased: method === 'franchise' || method === 'chips',
      exitMargin: notes.normalMargin ?? exitMargin,
      stableReturn: notes.sectorReturn ?? stableReturn,
      marginYears: cyclical ? 7 : years
    }
  }

  function project(inputs, shocks = {}, includeRows = false) {
    const { years, marginYears, sector, initialTax, finalTax, margin, stableReturn, notes,
      forecastYears, outlook, incomeBased } = inputs
    const growthShift = shocks.growth ?? 0
    const growth = inputs.initialGrowth + growthShift
    const stableGrowth = inputs.stableGrowth + (shocks.stableGrowth ?? 0)
    const initialReturn = inputs.initialReturn + (shocks.roic ?? 0)
    const exitMargin = shocks.exitMargin ?? inputs.exitMargin
    const rateShift = shocks.rate ?? 0
    const fadeAt = year => clamp((year - forecastYears) / (years - forecastYears), 0, 1)
    // Beyond the quoted forecast, avoid compounding a boom or contraction for another decade.
    const lastForecast = (outlook.at(-1) ?? inputs.initialGrowth) + growthShift
    const bridgeGrowth = sector.method === 'freight' ? stableGrowth : clamp(lastForecast, 0, .15)
    function growthAt(year) {
      if (year <= 3) return growth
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
      sales *= 1 + growthAt(year)
      const operatingMargin = blend(margin, exitMargin, Math.min(1, year / marginYears))
      const taxRate = blend(initialTax, finalTax, year / years)
      const afterTaxMargin = operatingMargin * (1 - taxRate)
      const nopat = sales * afterTaxMargin
      const nextGrowth = Math.max(0, growthAt(year + 1))
      let investment
      if (incomeBased) {
        investment = nopat * nextGrowth / blend(initialReturn, stableReturn, fade)
      } else {
        const budget = sales * nextGrowth * capitalPerSale
        investment = transitionInvestment(sales, budget, afterTaxMargin, nextGrowth, stableReturn, fade)
      }
      rate = blend(inputs.rate, inputs.finalRate, fade) + rateShift
      discountFactor *= 1 + rate
      cashFlow = nopat - investment
      const pv = cashFlow / discountFactor
      forecastPV += pv
      if (includeRows) rows.push({ year, sales, operatingMargin, taxRate, nopat, investment, cashFlow, rate, pv })
    }
    const terminal = terminalPV(cashFlow, rate, stableGrowth, discountFactor)
    const enterprise = forecastPV + terminal
    const equity = enterprise + inputs.cash - inputs.debt + (notes.otherAssets ?? 0)
    const px = Math.max(0, equity / inputs.shares)
    return { px, rows, forecastPV, terminal, enterprise, equity, exitMargin, stableGrowth }
  }

  function evaluate(inputs) {
    const scenario = (demand, profitability, discount, returns, growth) => project(inputs, {
      growth: .03 * demand,
      exitMargin: inputs.exitMargin * (1 + .15 * profitability),
      rate: -.01 * discount,
      roic: .015 * returns,
      stableGrowth: .005 * growth
    })
    const mid = project(inputs, {}, true)
    const bear = scenario(-1, -1, -1, -1, -1)
    const bull = scenario(1, 1, 1, 1, 1)
    const implied = impliedMargin(inputs.price, exitMargin => project(inputs, { exitMargin }).px)
    let seed = 20261211
    function draw() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return seed / 2147483648 - 1
    }
    const sim = Array.from({ length: 5000 }, () => {
      const demand = draw()
      return scenario(demand, .5 * demand + .5 * draw(), draw(), draw(), draw()).px
    }).sort((a, b) => a - b)
    return { mid, bear, bull, implied, sim }
  }

  return { assumptions, project, evaluate, terminalPV, transitionInvestment }
})()
