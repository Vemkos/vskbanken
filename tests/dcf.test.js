const assert = require('node:assert/strict')
const { test } = require('node:test')
const { DCF, Financials, listings, industries, marketInputs, filingHistory, esefHistory, reviewFocus, files } = require('../scripts/load-models')
const inputs = ticker => DCF.assumptions(ticker, listings)

function close(actual, expected) {
  assert.ok(Math.abs(actual - expected) <= 1e-9 * Math.max(1, Math.abs(expected)),
    `Expected ${expected}, got ${actual}`)
}

test('constant growth reproduces a perpetuity for both investment methods', () => {
  for (const ticker of ['GENO', 'MSFT']) {
    const model = {
      ...inputs(ticker), sales: 1000, margin: .2, exitMargin: .2, initialTax: .25, finalTax: .25,
      initialGrowth: .03, stableGrowth: .03, initialReturn: .15, stableReturn: .15, rate: .09, finalRate: .09
    }
    const firstCashFlow = 1000 * 1.03 * .2 * .75 * (1 - .03 / .15)
    close(DCF.project(model).enterprise, firstCashFlow / (.09 - .03))
  }
  assert.throws(() => DCF.terminalPV(100, .03, .03, 1), /WACC/)
})

test('forecast, terminal value and equity reconcile across the entire directory', () => {
  for (const ticker of Object.keys(listings)) {
    const model = inputs(ticker)
    const result = DCF.project(model, {}, true)
    assert.equal(result.rows.length, model.years)
    let discount = 1
    let forecast = 0
    for (const row of result.rows) {
      const elapsed = Math.max(0, row.year - model.forecastYears) / model.sector.fadeYears
      close(row.rate, model.rate * (1 - elapsed) + model.finalRate * elapsed)
      discount *= 1 + row.rate
      close(row.nopat, row.sales * row.operatingMargin * (1 - row.taxRate))
      assert.ok(row.investment >= 0)
      close(row.cashFlow, row.nopat - row.investment)
      close(row.pv, row.cashFlow / discount)
      forecast += row.pv
    }
    const last = result.rows.at(-1)
    close(last.operatingMargin, model.exitMargin)
    close(last.investment / last.nopat, model.stableGrowth / model.stableReturn)
    const nextProfit = last.nopat * (1 + model.stableGrowth)
    const nextCash = nextProfit * (1 - model.stableGrowth / model.stableReturn)
    const terminal = nextCash / (model.finalRate - model.stableGrowth) / discount
    close(result.terminal, terminal)
    const equity = forecast + terminal + model.cash - model.debt + (model.notes.otherAssets ?? 0)
    close(result.px, Math.max(0, equity) / model.shares)
  }
})

test('industrial milestones and net assets feed the same sector models as other tickers', () => {
  const kog = inputs('KOG')
  const elk = inputs('ELK')
  assert.equal(kog.sector, inputs('KIT').sector)
  assert.equal(elk.sector, inputs('NHY').sector)
  const { rows } = DCF.project(kog, {}, true)
  close(rows[2].sales, 100000 * 29670 / 30951)
  close(rows[6].sales, 150000 * 29670 / 30951)
  close(kog.cash - kog.debt + kog.notes.otherAssets, 2888 + 5235 - 1188)
  close(elk.cash - elk.debt + elk.notes.otherAssets, -6459 + 4213 - 790 - 130)
})

test('every listing resolves to one registered sector and one regional industry', () => {
  const tickers = Object.keys(listings)
  const sectors = [...new Set(tickers.map(t => inputs(t).sector))]
  assert.equal(sectors.length, 14)
  assert.equal(tickers.length, 77)
  assert.equal(Object.keys(industries).length, 40)
  assert.deepEqual(sectors.flatMap(s => Array.from(s.tickers)).sort(), tickers.sort())
  assert.equal(files.filter(file => file.startsWith('js/models/')).length, sectors.length)
  for (const sector of sectors) assert.ok(files.includes(`js/models/${sector.id}.js`))
  for (const t of tickers) {
    const m = inputs(t)
    assert.equal(m.industry, industries[m.sector.members[t]])
    assert.equal(m.sector.members[t].slice(0, 2), m.ccy === 'USD' ? 'US' : 'EU')
    assert.ok(m.rate > m.stableGrowth && m.stableReturn > m.stableGrowth, t)
    assert.ok(m.exitMargin > 0 && m.exitMargin <= 1, t)
    assert.ok(m.capitalPerSale > 0, t)
    close(m.initialReturn * m.capitalPerSale, m.margin * (1 - m.initialTax))
  }
  assert.throws(() => DCF.define({ members: { ELK: 'EU17' } }), /Duplicate/)
  assert.throws(() => DCF.define({ members: { EXTRA: 'BAD' } }), /Missing industry/)
  assert.throws(() => inputs('UNKNOWN'), /Missing sector/)
})

test('commodity, shipping and semiconductor rules preserve distinct economics', () => {
  const producer = inputs('EQNR')
  assert.ok(producer.exitMargin < producer.margin)
  close(producer.finalTax, producer.tax)
  close(producer.stableReturn, producer.rate)
  const freight = inputs('BWLPG')
  const { rows } = DCF.project(freight, {}, true)
  close(rows[0].investment, 0)
  close(rows[2].sales, 35610 * (1 - .4423) ** 3)
  close(freight.exitMargin, freight.margin)
  close(inputs('AKSO').initialGrowth, -.1549)
  close(rows[3].sales / rows[2].sales, 1 + freight.stableGrowth)
  const chips = inputs('NVDA')
  const amd = inputs('AMD')
  close(chips.exitMargin, (10041 + 4224 + 32972 + 81453 + 130387) / (26914 + 26974 + 60922 + 130497 + 215938))
  assert.ok(chips.exitMargin > amd.exitMargin)
  assert.ok(chips.exitMargin < chips.margin)
  assert.equal(chips.funding, 'balance')
  assert.equal(inputs('INTC').funding, 'industry')
  close(inputs('INTC').exitMargin, (19456 + 2334 + 93 - 11678 - 2214) / (79024 + 63054 + 54228 + 53101 + 52853))
})

test('the quote has no effect on financing, operating value or reinvestment, even with debt', () => {
  for (const t of Object.keys(listings)) {
    const m = inputs(t)
    const revised = DCF.assumptions(t, { ...listings, [t]: {
      ...listings[t], price: m.price * 12, market: { ...m.market, close: m.price * 12 }
    } })
    close(revised.rate, m.rate)
    close(revised.finalRate, m.finalRate)
    close(revised.stableReturn, m.stableReturn)
    close(DCF.project(revised).equity, DCF.project(m).equity)
    const { assetBeta, de } = m.industry
    const market = marketInputs[m.ccy]
    const shield = Math.min(m.initialTax, market.tax)
    const equityBeta = assetBeta * (1 + (1 - shield) * de)
    const initial = m.ccy === 'USD'
      ? [equityBeta, m.market.monthly[0], m.market.weekly[0]].sort((a, b) => a - b)[1]
      : equityBeta
    const cost = beta => market.riskFree + beta * market.premium + (m.notes.countryPremium ?? 0)
    const debtCost = (market.riskFree + (m.notes.spread ?? .02)) * (1 - shield)
    close(m.finalBeta, equityBeta)
    close(m.initialBeta, initial)
    close(m.equityCost, cost(initial))
    close(m.finalEquityCost, cost(equityBeta))
    close(m.rate, (cost(initial) + de * debtCost) / (1 + de))
    close(m.finalRate, (cost(equityBeta) + de * debtCost) / (1 + de))
  }
  const company = { ...listings.GENO, price: 1e6 }
  assert.equal(DCF.evaluate(DCF.assumptions('GENO', { ...listings, GENO: company })).implied, null)
})

test('US figures retain fiscal periods and use reported income only on matching trailing revenue', () => {
  const tickers = Object.keys(filingHistory)
  assert.equal(tickers.length, 31)
  const matched = tickers.filter(t => inputs(t).history.matched)
  assert.equal(tickers.filter(t => filingHistory[t].interim).length, 22)
  assert.equal(matched.filter(t => filingHistory[t].interim).length, 20)
  assert.deepEqual(matched.filter(t => !filingHistory[t].interim), ['AAPL', 'DIS', 'QCOM', 'V'])
  for (const ticker of tickers) {
    const m = inputs(ticker)
    const { annual, interim } = m.filings
    assert.equal(annual.length, 5)
    if (interim) assert.ok(interim.priorEnd < annual.at(-1).end && annual.at(-1).end < interim.end)
    for (const row of annual) {
      assert.match(row.accn, /^\d{10}-\d\d-\d{6}$/)
      assert.ok(row.sales > 0)
      if (row.interest != null) assert.ok(row.interest >= 0 && row.interestTag.startsWith('InterestExpense'))
    }
    if (m.history.matched) {
      assert.ok(Math.abs(m.sales - m.snapshotSales) <= 5)
      close(m.ebit, annual.at(-1).operating + (interim ? interim.operating - interim.priorOperating : 0))
    } else {
      close(m.sales, m.snapshotSales)
      close(m.ebit, m.snapshotEbit)
    }
  }
  const wmt = inputs('WMT')
  close(wmt.sales, 713163 + 554523 - 522507)
  close(wmt.ebit, 29825 + 24646 - 21117)
  assert.equal(wmt.snapshotEbit, 30350)
  close(inputs('KO').ebit, 15337)
  close(inputs('META').ebit, 79380)
  close(inputs('INTC').ebit, -2214 + 1182 + 2794)
  close(inputs('CSCO').ebit, 15368 + 5598 - 3363)
  close(inputs('ORCL').ebit, 20606 + 6728 - 4277)
  close(inputs('INTC').history.recentMargin, (1796 + 2522) / (16128 + 16513))
  assert.equal(inputs('COST').history.matched, false)
  close(inputs('COST').sales, 311610)
  assert.equal(inputs('IBM').history.operating, null)
  const missing = { ...wmt.filings, interim: { ...wmt.filings.interim, priorOperating: null } }
  const fallback = Financials.operatingInputs({ ...listings.WMT, filings: missing })
  close(fallback.ebit, wmt.snapshotEbit)
  assert.equal(fallback.history.matched, false)
})

test('matching dollar amounts cannot override inconsistent fiscal dates', () => {
  const company = listings.WMT
  const { filings } = company
  for (const changed of [
    { priorEnd: '2025-07-31' }, { priorEnd: '2026-01-31' }, { end: '2025-10-31' },
    { end: '2026-12-31', priorEnd: '2025-12-31' }, { end: '2026-11-31' }, { end: null }
  ]) {
    const interim = { ...filings.interim, ...changed }
    const state = Financials.operatingInputs({ ...company, filings: { ...filings, interim } })
    assert.equal(state.history.matched, false)
    assert.equal(state.history.operating, null)
    close(state.ebit, company.ebit)
  }
  const amd = listings.AMD
  const obligations = { ...amd.filings.obligations, end: '2026-06-27' }
  const balance = Financials.balanceSheet({ ...amd, filings: { ...amd.filings, obligations } })
  assert.equal(balance.bridge, null)
  close(balance.debt, amd.debt)
  const quarters = amd.filings.quarters.map(row => ({ ...row }))
  quarters.at(-1).end = '2026-09-27'
  const trailing = Financials.operatingInputs({ ...amd, filings: { ...amd.filings, quarters } })
  assert.equal(trailing.history.matched, true)
  assert.equal(trailing.history.recentMargin, null)
})

test('US capital and cash diagnostics never treat a missing value as zero', () => {
  const wmt = inputs('WMT')
  const row = wmt.filings.annual.at(-1)
  close(Financials.tangibleCapital(row), (136083 + 58851 + 11172 - 63061) / 713163)
  close(Financials.cashProxy(row, wmt.shield), (41565 - 26642 - 3603 + 2318 * .79) / 713163)
  for (const k of ['interest', 'sbc', 'capex', 'cfo']) {
    assert.equal(Financials.cashProxy({ ...row, [k]: null }, wmt.shield), null)
  }
  assert.equal(Financials.tangibleCapital({ ...row, assets: [1, null, 2, 3] }), null)
  assert.equal(DCF.evaluate(inputs('AAPL')).checks.conversion.observed, null)
  assert.equal(DCF.evaluate(wmt).checks.conversion.sample, 5)
})

test('ESEF series use comparable units and years, and leave the trading currency intact', () => {
  const tickers = Object.keys(esefHistory)
  assert.equal(tickers.length, 43)
  assert.equal(tickers.reduce((n, t) => n + esefHistory[t].annual.length, 0), 208)
  assert.equal(tickers.filter(t => inputs(t).history?.salesCagr != null).length, 23)
  assert.equal(tickers.filter(t => inputs(t).history?.cycleMargin != null).length, 18)
  for (const t of tickers) {
    const m = inputs(t)
    assert.equal(m.ccy, 'NOK')
    close(m.sales, m.snapshotSales)
    assert.match(m.esef.lei, /^[A-Z0-9]{20}$/)
    for (const r of m.esef.annual) {
      assert.match(r.source, /^[\w%./-]+$/)
      assert.ok(!r.source.includes('..'))
    }
  }
  assert.equal(inputs('TOM').history, null) // NOK and EUR
  assert.equal(inputs('KOG').history, null) // changed scope
  assert.equal(inputs('BOUV').history, null) // calendar gap
  assert.equal(inputs('AKSO').history, null) // filing issue
  assert.equal(inputs('MOWI').history.cycleMargin, null)
  assert.equal(inputs('OKEA').esef, undefined) // Okeanis is a different issuer
  const nod = inputs('NOD')
  close(nod.margin, (23.191 + 59.7 - 21.586) / (667.619 + 646.478 - 498.110))
  close(nod.exitMargin, 59.7 / 646.478)
  close(nod.capitalPerSale, (233.7 + 45.004 + 39.234 + 56.056 + 49.591) / 815.987)
  assert.equal(nod.funding, 'report')
  const lsg = inputs('LSG')
  const throughCycle = (3604.087 + 4283.045 + 3227.374 + 2964.266 + 1059.155) /
    (23073.28 + 26645.877 + 30869.712 + 31124.691 + 34363.832)
  close(lsg.exitMargin, (throughCycle + 1600 / 33280) / 2)
  const mowi = inputs('MOWI')
  close(mowi.exitMargin / mowi.margin, (mowi.roc + .0684) / (2 * mowi.roc))
  assert.equal(DCF.evaluate(inputs('BAKKA')).checks.ownerPx, null) // DKK earnings, NOK shares
})

test('finite production stops funding expansion in its final year and omits the perpetuity', () => {
  const m = inputs('OKEA')
  const { mid, checks } = DCF.evaluate(m)
  const last = mid.rows.at(-1)
  for (const item of checks.life) {
    let pv = mid.forecastPV
    let discount = mid.discountFactor
    let profit = last.nopat
    for (let year = last.year + 1; year <= item.years; year++) {
      profit *= 1 + m.stableGrowth
      discount *= 1 + m.rate
      pv += profit * (1 - m.stableGrowth / m.stableReturn) / discount
    }
    pv += profit * m.stableGrowth / m.stableReturn / discount
    close(item.px, (pv + m.cash - m.debt) / m.shares)
  }
  close(checks.noTerminal, checks.life[0].px)
  assert.ok(checks.life.at(-1).px < mid.px)
  close(checks.neutralPx, mid.px)
  const retail = inputs('WMT')
  const result = DCF.evaluate(retail)
  const end = result.mid.rows.at(-1)
  const pv = result.mid.forecastPV - end.pv + end.nopat * (1 + 1 / retail.finalRate) / result.mid.discountFactor
  close(result.checks.neutralPx, (pv + retail.cash - retail.debt) / retail.shares)
})

test('negative residual is retained and parent earnings are never charged twice for debt', () => {
  const m = inputs('SCATC')
  const { mid, checks } = DCF.evaluate(m)
  assert.ok(mid.forecastPV < 0 && mid.enterprise > 0 && mid.equity < 0)
  assert.equal(mid.px, 0)
  close(checks.ownerEarnings, (388 - 1334 + 628 + 1309 + 978) / 5)
  close(checks.ownerPx, checks.ownerEarnings / m.equityCost / m.shares)
})

test('only reconciled US lease balances leave operating rent out of financial debt', () => {
  const adjusted = Object.keys(filingHistory).map(inputs).filter(m => m.bridge)
  assert.equal(adjusted.length, 14)
  for (const m of adjusted) {
    const b = m.bridge
    assert.ok(Math.abs(m.debt + b.operatingLeases - m.snapshotDebt) <= 5, m.ticker)
    assert.ok(Math.abs(m.snapshotSales - b.trailingSales) <= 5, m.ticker)
    close(m.debt, b.current + b.nonCurrent + (b.financeLeases ?? 0) + (b.otherBorrowings ?? 0))
    close(m.notes.otherAssets, -((b.preferred ?? 0) + (b.minorities ?? 0)))
  }
  close(inputs('AMZN').debt, 7207 + 173125 + 14495 + 426 + 9300)
  close(inputs('ORCL').debt, 7625 + 117712 + 9185)
  close(inputs('ORCL').notes.otherAssets, -(4954 + 424))
  close(inputs('TSLA').debt, 1387 + 8136)
  close(inputs('TSLA').notes.otherAssets, -600)
  assert.equal(inputs('WMT').bridge, null)
  const aapl = listings.AAPL
  const replace = props => Financials.balanceSheet({
    ...aapl, filings: { ...aapl.filings, obligations: { ...aapl.filings.obligations, ...props } }
  })
  for (const bad of [{ current: null }, { trailingSales: 100 }, { operatingLeases: 100 },
    { end: '2025-09-26' }, { end: '2027-09-26' }, { end: null }]) {
    assert.equal(replace(bad).bridge, null)
    close(replace(bad).debt, aapl.debt)
  }
})

test('quarterly stresses keep the base case and reject missing or inconsistent periods', () => {
  const m = inputs('INTC')
  const { mid, checks } = DCF.evaluate(m)
  assert.ok(mid.enterprise < 0 && mid.equity > 0)
  close(checks.recentPx, DCF.project(m, { exitMargin: (1796 + 2522) / (16128 + 16513) }).px)
  close(checks.unfundedPx, Math.max(0, (mid.equity - m.sales * m.initialGrowth * m.capitalPerSale) / m.shares))
  const company = listings.INTC
  const quarters = company.filings.quarters
  for (const change of [{ sales: null }, { operating: 42 }, { end: quarters[1].end }]) {
    const revised = [{ ...quarters[0], ...change }, ...quarters.slice(1)]
    const state = Financials.operatingInputs({ ...company, filings: { ...company.filings, quarters: revised } })
    assert.equal(state.history.recentMargin, null)
    close(state.ebit, m.ebit)
  }
})

test('unsupported inputs fail explicitly before an estimate is displayed', () => {
  const m = inputs('MSFT')
  for (const [key, value] of Object.entries({ price: 0, shares: 0, roc: null, tax: 1, cash: -1, debt: NaN, growth: Infinity })) {
    assert.throws(() => DCF.assumptions('MSFT', { ...listings, MSFT: { ...listings.MSFT, [key]: value } }), /inputs/)
  }
  for (const shock of [{ exitMargin: 1.2 }, { growth: -2 }, { investment: -1.01 }, { roic: -10 }, { stableGrowth: .3 }]) {
    assert.throws(() => DCF.project(m, shock), /Unsupported/)
  }
  assert.throws(() => DCF.project(m, { rate: -m.rate }), /WACC/)
})

test('all model cases are finite, and reverse diagnostics independently reprice enterprise value', () => {
  for (const t of Object.keys(listings)) {
    const m = inputs(t)
    const { mid, bear, bull, sim, implied, checks } = DCF.evaluate(m)
    assert.ok(bear.px <= mid.px && mid.px <= bull.px, t)
    assert.equal(sim.length, 5000)
    assert.ok(sim.every((px, i) => Number.isFinite(px) && px >= 0 && (!i || px >= sim[i - 1])), t)
    if (Math.abs(mid.px / m.price - 1) >= .5) assert.ok(reviewFocus[t], t)
    if (implied != null) close(DCF.project(m, { exitMargin: implied }).px, m.price)
    const curve = checks.growthTest
    if (m.outlook.length) {
      assert.equal(curve, null)
    } else {
      assert.equal(curve.points[0].growth, -.50)
      assert.equal(curve.points.at(-1).growth, 1)
      assert.ok(curve.points.every((p, i, all) => Number.isFinite(p.px) && (!i || p.growth > all[i - 1].growth)))
      for (const [index, root] of curve.crossings.entries()) {
        assert.ok(root.growth >= -.50 && root.growth <= 1)
        if (index) assert.ok(root.growth > curve.crossings[index - 1].growth)
        const trial = DCF.project(m, { growth: root.growth - m.initialGrowth }, true)
        close(trial.px, m.price)
        close(trial.rows[2].sales, root.year3Sales)
      }
      if (['AUSS', 'YAR'].includes(t)) assert.equal(curve.crossings.length, 2, t)
      if (['INTC', 'TSLA', 'NOD'].includes(t)) assert.equal(curve.crossings.length, 0, t)
      if (['NVDA', 'WMT', 'COST'].includes(t)) assert.equal(curve.crossings.length, 1, t)
    }
    if (checks.requiredRate != null) {
      const required = checks.requiredRate
      const throughYear = mid.rows.reduce((sum, r) => sum + r.cashFlow / (1 + required) ** r.year, 0)
      const beyond = mid.rows.at(-1).cashFlow * (1 + m.stableGrowth) /
        (required - m.stableGrowth) / (1 + required) ** m.years
      close(throughYear + beyond, m.price * m.shares + m.debt - m.cash - (m.notes.otherAssets ?? 0))
    }
    close(checks.conversion.model / checks.conversion.required, mid.enterprise / checks.marketEV)
    close(checks.sensitivity[1][1], mid.px)
    const uniformRisk = wacc => {
      const pv = mid.rows.reduce((sum, r) => sum + r.cashFlow / (1 + wacc) ** r.year, 0)
      const tv = mid.rows.at(-1).cashFlow * (1 + m.stableGrowth) / (wacc - m.stableGrowth) / (1 + wacc) ** m.years
      return Math.max(0, (pv + tv + m.cash - m.debt + m.notes.otherAssets) / m.shares)
    }
    close(checks.industryRiskPx, uniformRisk(m.finalRate))
    close(checks.persistentRiskPx, uniformRisk(m.rate))
    for (const row of checks.sensitivity) assert.ok(row.every(Number.isFinite))
    for (const r of checks.stress) assert.ok(Number.isFinite(r.low) && Number.isFinite(r.high))
    const investment = checks.stress.find(r => r.name === 'Initial investment')
    assert.ok(investment.low >= investment.high, t)
  }
  assert.equal(DCF.evaluate(inputs('TSLA')).implied, null)
  const kog = inputs('KOG')
  assert.deepEqual(DCF.evaluate(kog).sim, DCF.evaluate(kog).sim)
})
