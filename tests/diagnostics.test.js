const assert = require('node:assert/strict')
const { test } = require('node:test')
const { DCF, listings, marketEvidence, closeDate, osloInterims } = require('../scripts/load-models')
const inputs = ticker => DCF.assumptions(ticker, listings)

function close(actual, expected) {
  assert.ok(Number.isFinite(actual) && Math.abs(actual - expected) <= 1e-9 * Math.max(1, Math.abs(expected)),
    `Expected ${expected}, got ${actual}`)
}

test('all close checks match the dated quote and the two beta series have valid regression statistics', () => {
  assert.equal(closeDate, '2026-12-11')
  assert.deepEqual(Object.keys(marketEvidence).sort(), Object.keys(listings).sort())
  const counts = { us: 0, both: 0, screener: 0, market: 0 }
  for (const [t, m] of Object.entries(listings)) {
    assert.equal(m.market.close, m.price, t)
    assert.equal(m.date, 'Dec 11, 2026')
    if (m.ccy === 'NOK') {
      counts[m.market.sources]++
      assert.equal(inputs(t).hasReturns, false)
      continue
    }
    counts.us++
    assert.equal(inputs(t).hasReturns, true)
    assert.equal(Number(m.market.monthly[0].toFixed(2)), m.beta, t)
    for (const [beta, error, r2] of [m.market.monthly, m.market.weekly]) {
      assert.ok(Number.isFinite(beta) && error > 0 && r2 >= 0 && r2 <= 1, t)
    }
  }
  assert.deepEqual(counts, { us: 31, both: 41, screener: 1, market: 4 })
  const m = inputs('AAPL')
  for (const data of [undefined, { monthly: [1] }, { monthly: [NaN], weekly: [2] }]) {
    const fallback = DCF.assumptions('AAPL', { ...listings, AAPL: { ...listings.AAPL, market: data } })
    assert.equal(fallback.hasReturns, false)
    close(fallback.rate, m.finalRate)
    close(fallback.stableReturn, m.stableReturn)
  }
})

test('cash available to shareholders uses five full fiscal years and the equity discount path exactly once', () => {
  const m = inputs('AAPL')
  const { checks, mid } = DCF.evaluate(m)
  const c = checks.cashCheck
  const adjusted = (122151 - 10708 - 9038) + (110543 - 10959 - 10833) + (118254 - 9447 - 11688)
    + (111482 - 12715 - 12863) + (145097 - 9041 - 13789)
  close(c.margin, adjusted / (394328 + 383285 + 391035 + 416161 + 478834))
  close(c.today, m.sales * c.margin / m.shares)
  let discount = 1
  let cashPV = 0
  let neededPV = 0
  let flow = c.today
  for (const r of mid.rows) {
    const fade = Math.max(0, r.year - m.forecastYears) / (m.years - m.forecastYears)
    discount *= 1 + m.equityCost * (1 - fade) + m.finalEquityCost * fade
    cashPV += r.sales * c.margin / m.shares / discount
    flow *= 1 + (r.year <= 10 ? c.growth : m.stableGrowth)
    neededPV += flow / discount
  }
  const terminal = (1 + m.stableGrowth) / (m.finalEquityCost - m.stableGrowth) / discount
  close(c.px, cashPV + mid.rows.at(-1).sales * c.margin / m.shares * terminal)
  close(m.price, neededPV + flow * terminal)
  const { cashCheck: alt } = DCF.evaluate({ ...m, price: m.price * 2, debt: m.debt * 2 }).checks
  close(alt.px, c.px)
  assert.ok(alt.growth > c.growth)
  const annual = m.filings.annual
  const change = rows => DCF.evaluate({ ...m, filings: { ...m.filings, annual: rows } }).checks.cashCheck
  assert.equal(change(annual.slice(1)), null)
  assert.equal(change(annual.map(row => ({ ...row, sbc: null }))), null)
  const loss = change(annual.map(row => ({ ...row, cfo: 0 })))
  assert.ok(loss.margin < 0)
  assert.equal(loss.px, null)
  assert.equal(loss.growth, null)
})

test('changing the mix keeps total sales and starting business accounts intact', () => {
  for (const t of ['AAPL', 'AMZN', 'AMD', 'TSLA']) {
    const m = inputs(t)
    const { mid, checks } = DCF.evaluate(m)
    const mix = checks.mix
    assert.ok(mix, t)
    const period = m.filings.interim ?? m.filings.annual.at(-1)
    const { lines } = mix
    close(lines.reduce((s, r) => s + r.profit, 0) - mix.source.sharedCosts, period.operating)
    close(mix.initial, period.operating / period.sales)
    close(lines.reduce((s, r) => s + r.share, 0), 1)
    close(lines.reduce((s, r) => s + r.later, 0), 1)
    const marginPath = [1, 2, 3].map(y => {
      const volumes = lines.map(r => r.sales * (r.sales / r.prior) ** (y / mix.source.years))
      const total = volumes.reduce((a, b) => a + b)
      return lines.reduce((s, r, i) => s + volumes[i] * r.profit / r.sales, 0) / total
        - mix.source.sharedCosts / period.sales
    })
    const alt = DCF.project({ ...m, marginPath, marginYears: 3, exitMargin: marginPath[2] }, {}, true)
    close(mix.final, marginPath[2])
    close(alt.px, mix.shiftPx)
    for (const [i, r] of alt.rows.entries()) {
      close(r.sales, mid.rows[i].sales)
      close(r.rate, mid.rows[i].rate)
    }
    if (t === 'AAPL') close(mix.keepPx, mid.px)
    if (t === 'AMD') assert.ok(mix.final > mix.initial && mix.initial > m.exitMargin)
    if (t === 'TSLA') assert.ok(mix.shiftPx < mix.keepPx)
    const revised = { ...m, history: { ...m.history, matched: false } }
    assert.equal(DCF.evaluate(revised).checks.mix, null)
  }
})

test('Oslo quarter checks retain currency and do not override the primary accounts', () => {
  assert.equal(Object.keys(osloInterims).length, 13)
  for (const [t, data] of Object.entries(osloInterims)) {
    const m = inputs(t)
    assert.equal(data.rows.map(r => r.end).join(), '2025-12-31,2026-03-31,2026-06-30,2026-09-30')
    const { quarters } = DCF.evaluate(m).checks
    assert.equal(quarters.status === 'Different currency', m.ccy !== data.ccy, t)
    close(quarters.margin, quarters.operating / quarters.sales)
    close(DCF.project(m).px, DCF.project({ ...m, interims: undefined }).px)
  }
  const kmar = inputs('KMAR')
  const { quarters, orderCheck } = DCF.evaluate(kmar).checks
  assert.equal(kmar.name, 'Kongsberg Maritime ASA')
  assert.equal(orderCheck, null)
  assert.equal(quarters.status, 'Matched')
  close(quarters.sales, 27507)
  close(quarters.operating, 3134)
  close(quarters.cfo + quarters.capex, 2857)
  const scatec = inputs('SCATC')
  const check = DCF.evaluate(scatec).checks.quarters
  assert.equal(check.status, 'Review')
  close(check.operating, 157)
  close(scatec.ebit, 1250)
})

test('KOG order timing reconciles to the IFRS ambitions and charges net spending during expansion', () => {
  const m = inputs('KOG')
  const { mid, checks } = DCF.evaluate(m)
  const [y27, y28, y29] = mid.rows
  const allowance = 29670 + 11488 * 9593 / 8266 - 26633
  close(m.orderPlan.unbooked, allowance)
  close(y27.sales, 51299 + allowance)
  close(y28.sales ** 2, y27.sales * y29.sales)
  close(y29.sales, 100000 * 29670 / 30951)
  close(mid.rows[6].sales, 150000 * 29670 / 30951)
  for (const r of [y27, y28]) close(r.investment, r.sales * (2174 / 29670 - 284 / 10842))
  close(y29.investment, (mid.rows[3].sales - y29.sales) * 1309 / 7701)
  assert.equal(checks.unfundedPx, null)
  const shock = DCF.project(m, { growth: .01 }, true)
  close(shock.rows[2].sales, m.sales * (1 + m.initialGrowth + .01) ** 3)
  const { orderCheck: c } = checks
  close(c.smooth, DCF.project({ ...m, salesPath: null, netCapexRates: null }).px)
  assert.ok(c.slower < mid.px && c.funding < mid.px)
  const later = DCF.project({ ...m, outlook: Array(4).fill(c.laterGrowth) }, {}, true)
  close(later.px, m.price)
  close(later.rows[6].sales, c.laterSales)
  const estimates = {
    ...m, salesPath: [67291, 88361, y29.sales], marginPath: [11759 / 67291, 16243 / 88361]
  }
  close(DCF.project(estimates).px, c.externalPx)
  close(DCF.project({ ...m, salesPath: [67291, y28.sales, y29.sales],
    marginPath: [11759 / 67291] }).px, c.byYear[0].px)
  close(DCF.project({ ...m, salesPath: [y27.sales, 88361, y29.sales],
    marginPath: [y27.operatingMargin, 16243 / 88361] }).px, c.byYear[1].px)
  const sustained = { ...estimates, marginYears: 2, exitMargin: 16243 / 88361 }
  close(DCF.project(sustained).px, c.sustainedPx)
  close(DCF.project({ ...sustained, rate: c.sustainedRate, finalRate: c.sustainedRate }).px, m.price)
  const { thesis, historicalWacc } = c.external
  close(thesis.riskFree + thesis.beta * thesis.premium, historicalWacc)
  const waccAt = beta => (m.rf + beta * m.erp + m.notes.countryPremium + m.industry.de * m.debtCost) / (1 + m.industry.de)
  close(waccAt(c.impliedBeta), checks.requiredRate)
  for (const r of c.risk) {
    close(r.rate, waccAt(r.beta))
    close(r.fadePx, DCF.project({ ...m, rate: r.rate }).px)
    close(r.constantPx, DCF.project({ ...m, rate: r.rate, finalRate: r.rate }).px)
  }
  close(c.risk.at(-1).constantPx, mid.px)
  close(DCF.project({ ...m, rate: c.external.historicalWacc, finalRate: c.external.historicalWacc }).px,
    c.priorRatePx)
  for (const bad of [{ salesPath: [1, 2] }, { salesPath: [1, 0, 3] }, { marginPath: [2] },
    { netCapexRates: [-1] }, { marginPath: [NaN] }]) {
    assert.throws(() => DCF.project({ ...m, ...bad }), /Unsupported explicit/)
  }
})
