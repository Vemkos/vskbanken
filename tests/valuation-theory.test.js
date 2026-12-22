const assert = require('node:assert/strict')
const { test } = require('node:test')
const { DCF, Diagnostics, Financials, listings } = require('../scripts/load-models')
const input = t => DCF.assumptions(t, listings)
const base = m => DCF.project(m, {}, true)
function close(actual, expected) {
  assert.ok(Number.isFinite(actual) && Math.abs(actual - expected) < 1e-8 * Math.max(1, Math.abs(expected)),
    'Expected ' + expected + ', got ' + actual)
}

test('Hafnia includes TRMD once and only while the dated Oslo entitlement is attached', () => {
  const company = listings.HAFNI
  const mark = company.notes.distribution
  const apply = (date, fields) => Financials.distribution({ ...company, date,
    notes: { distribution: { ...mark, ...fields } } }, 'HAFNI')
  const amount = 20356061 * 35.50 * 9.9131 / 1e6
  const m = input('HAFNI')
  const untreated = DCF.assumptions('HAFNI', { ...listings, HAFNI: { ...company, notes: {} } })
  const old = base(untreated)
  close(old.px, 50.271937798)
  close(m.distribution.value, amount)
  close(m.notes.otherAssets, amount)
  close(base(m).px, 63.653598128)
  for (const shocks of [{}, { growth: -.03, investment: .2 }, { exitMargin: .30, rate: -.01 }]) {
    const x = DCF.project(m, shocks)
    const y = DCF.project(untreated, shocks)
    close(x.enterprise, y.enterprise)
    close(x.equity - y.equity, amount)
    close(x.px - y.px, amount / company.shares)
  }
  close(base({ ...m, price: 400 }).px, base(m).px)
  const roll = day => {
    const quoted = '2026-12-' + String(day).padStart(2, '0')
    return apply('Dec ' + day + ', 2026', { quoted, fx: { ...mark.fx, date: quoted } })
  }
  assert.equal(roll(8), null)
  close(roll(9).value, amount)
  close(roll(16).value, amount)
  assert.equal(roll(17), null)
  assert.equal(roll(18), null)
  assert.equal(apply('Dec 12, 2026', {}), null)
  for (const fields of [{ quote: 0 }, { stakeShares: NaN }, { fx: null }, { exDate: '2026-02-29' },
    { fx: { ...mark.fx, date: '2026-12-10' } }, { fx: { ...mark.fx, rate: 0 } },
    { symbol: 'HAFNI' }, { currency: 'NOK' }, { fx: { ...mark.fx, to: 'EUR' } }]) {
    assert.equal(apply(company.date, fields), null)
  }
})

test('shipping hurdle reverses the equity bridge and includes loss years in constant earnings', () => {
  const m = input('HAFNI')
  const test = (rows, changes = {}) => m.sector.fleetCheck({ ...m, esef: { annual: rows }, ...changes }, base(m))
  const rows = m.esef.annual
  const check = test(rows)
  close(check.average, (-4.857 + 823.213 + 857.948 + 805.727 + 369.586) / 5)
  const factor = 9.9131 * (1 - m.initialTax) / m.rate
  const assets = m.cash - m.debt + m.notes.otherAssets
  close(check.required * factor + assets, m.price * m.shares)
  close(check.average * factor + assets, check.px * m.shares)
  close(test(rows, { price: m.price * 2 }).px, check.px)
  assert.equal(test(rows.slice(1, 4)), null)
  assert.equal(test([rows[0], ...rows.slice(2)]), null)
  for (const fields of [{ ccy: 'EUR' }, { flag: true }, { operating: null }, { end: '2027-12-31' }]) {
    assert.equal(test([...rows.slice(0, 4), { ...rows[4], ...fields }]), null)
  }
  assert.equal(test(rows, { date: 'Dec 12, 2026' }), null)
  assert.equal(m.sector.fleetCheck(input('ODF'), base(input('ODF'))), null)
})

test('maturity tests agree with explicit investment and cash flows over zero, five and ten years', () => {
  let priced = 0, neutral = 0, above = 0
  for (const t of Object.keys(listings)) {
    const m = input(t)
    const mid = base(m)
    const test = Diagnostics.maturity(m, mid)
    if (!test) {
      assert.ok(['INTC', 'SCATC'].includes(t))
      continue
    }
    priced++
    if (test.premium === 0) neutral++
    if (test.aboveLimit) above++
    const end = mid.rows.at(-1)
    const before = mid.forecastPV + end.investment / mid.discountFactor
    const price = pv => Math.max(0, (pv + m.cash - m.debt + m.notes.otherAssets) / m.shares)
    const k = m.finalRate
    const g = m.stableGrowth
    for (const [years, px] of [[0, test.neutralPx], [5, test.fivePx], [10, test.tenPx]]) {
      let pv = before, discount = mid.discountFactor, profit = end.nopat
      for (let j = 0; j < years; j++) {
        pv -= profit * g / m.stableReturn / discount
        discount *= 1 + k
        profit *= 1 + g
        pv += profit / discount
      }
      close(px, price(pv + profit / (k * discount)))
    }
    close(test.limitPx, price(before + end.nopat * (1 + g) / (k - g) / mid.discountFactor))
    close(test.reinvestment, g / m.stableReturn)
    close(test.neutralPx + test.premium, mid.px)
    assert.ok(test.limitPx >= mid.px)
  }
  assert.deepEqual([priced, neutral, above], [75, 28, 39])
})

test('return on new capital changes the investment fade and the terminal cash budget together', () => {
  for (const t of ['KOG', 'AAPL', 'NVDA', 'HAFNI']) {
    const m = input(t)
    const x = base(m)
    const higher = DCF.project(m, { stableReturn: .03 }, true)
    const low = DCF.project(m, { stableReturn: m.stableGrowth + .01 - m.stableReturn }, true)
    assert.ok(higher.px > x.px && low.px < x.px)
    for (const [i, r] of higher.rows.entries()) {
      close(r.nopat, x.rows[i].nopat)
      close(r.rate, x.rows[i].rate)
      if (r.year <= m.forecastYears) close(r.investment, x.rows[i].investment)
    }
    const last = higher.rows.at(-1)
    close(last.investment, last.nopat * m.stableGrowth / (m.stableReturn + .03))
    close(higher.terminal, last.cashFlow * (1 + m.stableGrowth) / (m.finalRate - m.stableGrowth) / higher.discountFactor)
    assert.ok(Diagnostics.maturity(m, low).premium < 0)
    const steady = { ...m, stableReturn: m.finalRate }
    assert.equal(Diagnostics.maturity(steady, base(steady)).premium, 0)
    const flat = { ...m, stableGrowth: 0 }
    assert.equal(Diagnostics.maturity(flat, base(flat)).premium, 0)
    assert.throws(() => DCF.project(m, { stableReturn: -m.stableReturn }), /reinvestment/)
  }
})

test('alternative fiscal endpoints respect the reporting stub and preserve subsequent growth rates', () => {
  let eligible = 0
  for (const t of Object.keys(listings)) {
    const m = input(t)
    const mid = base(m)
    const alt = Diagnostics.fiscalBasis(m, mid, DCF.project)
    if (!alt) continue
    eligible++
    const annual = m.filings.annual.at(-1)
    const stub = m.filings.interim.priorSales / annual.sales
    const fiscal3 = annual.sales * (1 + m.initialGrowth) ** 3
    const fiscal4 = fiscal3 * (1 + mid.rows[3].salesGrowth)
    close(alt.rolling, (1 - stub) * fiscal3 + stub * fiscal4)
    close(m.sales * (1 + alt.growth) ** 3, alt.rolling)
    const path = [1, 2, 3].map(i => m.sales * (1 + alt.growth) ** i)
    const repriced = base({ ...m, salesPath: path })
    close(alt.px, repriced.px)
    for (const [i, r] of repriced.rows.entries()) {
      if (i >= 3) close(r.salesGrowth, mid.rows[i].salesGrowth)
      close(r.operatingMargin, mid.rows[i].operatingMargin)
    }
  }
  assert.equal(eligible, 19)
  const m = input('NVDA')
  const alt = x => Diagnostics.fiscalBasis({ ...m, ...x }, base(m), DCF.project)
  close(alt({}).px, 207.5819315)
  assert.equal(alt({ filings: null }), null)
  assert.equal(alt({ salesPath: [1, 2, 3] }), null)
  assert.equal(alt({ history: { matched: false } }), null)
})

test('book value comparisons require a cash reconciliation and never re-add Apple securities', () => {
  for (const t of ['MSFT', 'AAPL', 'AMZN', 'GOOGL', 'META', 'AMD']) {
    const m = input(t)
    const mid = base(m)
    const separate = Diagnostics.investments(m, mid)
    close(separate.px, mid.px + separate.separate / m.shares)
    if (t === 'AAPL') close(separate.perShare, 0)
    else assert.ok(separate.perShare > 0)
    assert.equal(Diagnostics.investments({ ...m, cash: m.cash + 50 }, mid), null)
    assert.equal(Diagnostics.investments({ ...m, notes: { otherAssets: 100 } }, mid), null)
    assert.equal(Diagnostics.investments(m, mid, { ...separate, accn: 'other' }), null)
  }
})

test('incremental profits and investment reconcile to a persistent sales change across the directory', () => {
  let losses = 0
  for (const ticker of Object.keys(listings)) {
    const m = input(ticker)
    const mid = base(m)
    const d = Diagnostics.drivers(m, mid, DCF.project)
    if (!d) continue
    const path = [mid.rows[0].sales, mid.rows[1].sales * 1.05, mid.rows[2].sales * 1.1]
    const trial = base({ ...m, salesPath: path })
    close(trial.px, d.sales)
    close(d.profit - d.spending, (trial.enterprise - mid.enterprise) / m.shares)
    close(d.sales, mid.px + d.profit - d.spending)
    close(d.margin, DCF.project(m, { exitMargin: m.exitMargin + .02 }).px)
    close(d.rate, DCF.project(m, { rate: -.01 }).px)
    if (d.spending > d.profit) losses++
    for (const [i, r] of trial.rows.entries()) {
      close(r.sales / mid.rows[i].sales, 1 + .05 * Math.min(i, 2))
      close(r.rate, mid.rows[i].rate)
    }
  }
  assert.equal(losses, 8)
})
