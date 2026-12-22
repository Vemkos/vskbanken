const assert = require('node:assert/strict')
const { test } = require('node:test')
const { DCF, Diagnostics, Financials, OrderChecks, listings, analystSnapshot } = require('../scripts/load-models')
const input = t => DCF.assumptions(t, listings)
const base = m => DCF.project(m, {}, true)
function close(actual, expected) {
  assert.ok(Number.isFinite(actual) && Math.abs(actual - expected) < 1e-8 * Math.max(1, Math.abs(expected)),
    'Expected ' + expected + ', got ' + actual)
}

test('KOG distinguishes intake from scheduled work and reconciles the opening management balance', () => {
  const m = input('KOG')
  const mid = base(m)
  const scenario = OrderChecks.balance(m, mid)
  const { path } = scenario
  assert.equal(path.length, 8)
  close(scenario.q3Residual, 16700 - (23300 - 11328))
  close(scenario.annualised, 67000 * 4 / 3)
  close(path[0].orders, 67000 / 3)
  close(path[0].revenue, 11488 * 9593 / 8266 * 30951 / 29670)
  close(path[3].revenue, 100000)
  close(path.at(-1).revenue, 150000)
  let balance = 174243
  for (const [i, row] of path.entries()) {
    assert.equal(row.year, 2026 + i)
    close(row.orders, scenario.annualised * (i ? 1 : .25))
    balance += row.orders - row.revenue
    close(row.closing, balance)
  }
  close(balance, 34711.2457151)
  close(scenario.flatBook, 108579.092545)
  close(scenario.minimumPace, 84545.57530)
  close(scenario.priorYearPace, 98072.86735)
  close(scenario.sameYear, 54622.08762)
  close(scenario.sameYearShare, scenario.sameYear / scenario.intake)
  close(path.at(-2).closing + scenario.sameYear, 150000)
  close(OrderChecks.balance(m, mid, scenario.priorYearPace).path.at(-2).closing, 150000)
  close(OrderChecks.balance(m, mid, scenario.minimumPace).path.at(-1).closing, 0)
  close(OrderChecks.balance(m, mid, scenario.minimumPace).sameYearShare, 1)
  assert.equal(OrderChecks.balance(m, mid, scenario.priorYearPace).sameYear, 0)
  assert.equal(OrderChecks.balance(m, mid, scenario.minimumPace - .01).firstShortfall, 2033)
  assert.equal(OrderChecks.balance(m, mid, scenario.flatBook).sameYear, 0)
  close(OrderChecks.balance(m, mid, scenario.flatBook).path.at(-1).closing, 174243)
  assert.equal(scenario.firstShortfall, null)
  const stop = OrderChecks.balance(m, mid, 0)
  assert.equal(stop.firstShortfall, 2029)
  assert.equal(stop.sameYear, null)
  assert.equal(stop.sameYearShare, null)
  assert.ok(stop.path.at(-1).closing < 0)
  assert.throws(() => OrderChecks.balance(m, mid, -1), /order intake/)
  assert.equal(OrderChecks.balance(input('KMAR'), mid), null)
  assert.equal(OrderChecks.balance({ ...m, date: 'Dec 12, 2026' }, mid), null)
  close(base(m).px, mid.px)
  const original = listings.KOG
  const broken = { ...original, notes: { ...original.notes, orders: { ...original.notes.orders, total: 174243 } } }
  assert.throws(() => DCF.assumptions('KOG', { ...listings, KOG: broken }), /delivery schedule/)
})

test('growing bookings change coverage, without changing the sales plan or value', () => {
  const m = input('KOG')
  const { mid, checks: { orderCheck: { deliveries: d } } } = DCF.analyze(m)
  const { schedule, prebookGrowth, preserveGrowth } = d
  const at = growth => OrderChecks.balance(m, mid, schedule.annualised, growth)
  const two = at(.02)
  close(two.path[0].orders, 67000 / 3)
  for (const [i, row] of two.path.entries()) {
    if (i) close(row.orders, 67000 / .75 * 1.02 ** i)
    close(row.revenue, schedule.path[i].revenue)
  }
  close(two.sameYear, 15826.105451)
  close(two.sameYearShare, two.sameYear / two.path.at(-1).orders)
  close(two.sameYearShare, .15422661032)
  close(prebookGrowth, .02779249833)
  close(preserveGrowth, .05037489940)
  const ready = at(prebookGrowth), steady = at(preserveGrowth)
  close(ready.path.at(-2).closing, 150000)
  assert.equal(ready.sameYear, 0)
  assert.ok(at(prebookGrowth - .00001).sameYear > 0)
  close(steady.path.at(-1).closing, 174243)
  assert.ok(at(preserveGrowth - .00001).path.at(-1).closing < 174243)
  assert.equal(at(-.02).firstShortfall, 2033)
  assert.equal(at(-.02).sameYearShare, null)
  assert.equal(OrderChecks.balance(m, mid, 0, .2).firstShortfall, 2029)
  for (const invalid of [-1, -2, NaN, Infinity]) assert.throws(() => at(invalid), /order growth/)
  const { diagnostics } = require('../scripts/theory-report')
  const report = diagnostics('KOG')
  assert.equal(report.intake_growth_for_2033_sales_won_by_2032_pct, '2.7792')
  assert.equal(report.intake_growth_for_flat_backlog_2033_pct, '5.0375')
  assert.equal(diagnostics('KMAR').intake_growth_for_flat_backlog_2033_pct, '')
  close(base(m).px, mid.px)
})

test('later work enters only once, and changing sales levels is distinct from changing margin', () => {
  const m = input('KOG')
  const { mid, checks: { orderCheck: c } } = DCF.analyze(m)
  const { deliveries: d } = c
  const [first, second, third] = mid.rows
  close(d.base.extra27, first.sales - 51299)
  close(d.external.extra27, 67291 - 51299)
  close(d.base.beyond27, second.sales + third.sales - 107002)
  close(d.base.minAdditional, d.base.beyond27 + d.base.extra27)
  close(d.external.minAdditional, 67291 + 88361 + third.sales - 51299 - 107002)
  const alt = base({ ...m, salesPath: [67291, 88361, third.sales] })
  close(d.external.prebookGrowth, .031543574245)
  close(d.external.preserveGrowth, .052903387335)
  close(OrderChecks.balance(m, alt, undefined, d.external.prebookGrowth).path.at(-2).closing, 150000)
  close(OrderChecks.balance(m, alt, undefined, d.external.preserveGrowth).path.at(-1).closing, 174243)
  close(alt.rows[6].sales, mid.rows[6].sales)
  close(d.base.laterShare * 107002 + m.orderPlan.unbooked, second.sales)
  close(d.external.laterShare * 107002 + m.orderPlan.unbooked, 88361)
  close(d.temporaryPx, DCF.project({ ...m, salesPath: [67291, 88361, third.sales] }).px)
  close(d.temporaryPx, 249.14467555)
  close(d.permanentPx, 271.29479811)
  assert.ok(d.temporaryPx < c.externalPx && c.externalPx < d.permanentPx)
  const carry = base({ ...m, salesPath: [67291, 88361, third.sales * d.ratio] })
  for (const [i, r] of carry.rows.entries()) {
    if (i > 1) close(r.sales, mid.rows[i].sales * d.ratio)
    close(r.operatingMargin, mid.rows[i].operatingMargin)
    close(r.rate, mid.rows[i].rate)
  }
  const delay = .05 * 51299
  const fixedSpend = mid.px + delay / m.shares * (
    -first.operatingMargin * (1 - first.taxRate) / (1 + first.rate) +
    second.operatingMargin * (1 - second.taxRate) / ((1 + first.rate) * (1 + second.rate)))
  close(c.delayedFixed, fixedSpend)
  assert.ok(c.delayedFixed < c.delayed)
})

test('temporary KOG working capital is fully paid back and only the timing premium remains', () => {
  const m = input('KOG')
  const { mid, checks } = DCF.analyze(m)
  const wc = checks.orderCheck.workingCapital
  close(wc.ratio, 10997 / 39263)
  close(wc.flows[0], (mid.rows[0].sales - m.orderPlan.currentYear) * wc.ratio)
  close(wc.flows[1], (mid.rows[1].sales - mid.rows[0].sales) * wc.ratio)
  close(wc.total, wc.flows[0] + wc.flows[1])
  for (const years of [1, 5]) {
    const flows = [...wc.flows, ...Array(years).fill(-wc.total / years)]
    close(flows.reduce((a, b) => a + b), 0)
    const pv = flows.reduceRight((n, flow) => (n + flow) / (1 + m.rate), 0)
    close(years === 1 ? wc.nextPx : wc.gradualPx, mid.px + pv / m.shares)
  }
  close(wc.halfPx, (mid.px + wc.gradualPx) / 2)
})

test('order mix allocates each bucket once and separates volume from margin', () => {
  const m = input('KOG')
  const { mid, checks: { orderCheck: c, targets } } = DCF.analyze(m)
  const mix = c.segmentMix
  const closePrice = (targets.primary.mean + targets.primary.cashToParity) / (1 + m.equityCost)
  close(closePrice, m.price)
  for (const key of ['trailing', 'next', 'later']) {
    close(mix.rows.reduce((a, r) => a + r[key], 0), 1)
  }
  close(mix.other, m.exitMargin)
  close(mix.booked * 51299 + mix.comparison[0].requiredOther * 15992, 11759)
  for (const [i, row] of c.external.annual.entries()) {
    const { salesEffect, marginEffect } = c.byYear[i]
    close(salesEffect + marginEffect, row.ebit - mid.rows[i].sales * mid.rows[i].operatingMargin)
    close(mix.comparison[i].scheduled + mix.comparison[i].otherSales, row.sales)
    close(mix.base[i].scheduled + mix.base[i].otherSales, mid.rows[i].sales)
  }
  close(mix.comparison[1].low, .1511429107)
  close(mix.comparison[1].high, .1690318118)
  assert.ok(mix.lowPx < mix.blendedPx && mix.blendedPx < mix.highPx)
  const bad = { ...c.external, mix: { ...c.external.mix, adjustments: [0, 0] } }
  assert.equal(OrderChecks.segmentMix(m, mid, bad, DCF.project), null)
  const tooMuch = { ...c.external, annual: [c.external.annual[0], { sales: 130000, ebit: 15000 }] }
  assert.equal(OrderChecks.segmentMix(m, mid, tooMuch, DCF.project), null)
  const opposite = { ...c.external, mix: { ...c.external.mix, segments: [...c.external.mix.segments].reverse() } }
  const alternative = OrderChecks.segmentMix(m, mid, opposite, DCF.project)
  close(alternative.lowPx, mix.lowPx)
  close(alternative.highPx, mix.highPx)
  close(mix.blendedPx, DCF.project({ ...m, marginPath: mix.base.map(r => r.blended) }).px)
})

test('US remaining obligations use disjoint, matched windows, preserving unknown timings', () => {
  for (const [ticker, total, first] of [['GOOGL', 567700, 312235], ['MSFT', 683000, 204900],
    ['AMD', 246, 180], ['PLTR', 4900, 2156], ['ORCL', 664000, 86320], ['AMZN', 578000, null]]) {
    const m = input(ticker)
    const mid = base(m)
    const c = OrderChecks.contracts(m, mid)
    close(c.total, total)
    if (first == null) assert.equal(c.windows.length, 0)
    else close(c.windows[0].amount, first)
    for (const w of c.windows) {
      const sales = mid.rows.filter(r => r.year >= w.start && r.year <= w.end).reduce((a, r) => a + r.sales, 0)
      close(w.sales, sales)
      close(w.cover, w.amount / sales)
    }
    const corrupt = { ...c, windows: [[1, 2, 10], [2, 3, 20]] }
    for (const windows of [corrupt.windows, [[1, 2, total + 1]], [[1, 2, -5]], [[1, 55, 10]]]) {
      assert.equal(OrderChecks.contracts(m, mid, { ...c, windows }), null)
    }
    assert.equal(OrderChecks.contracts({ ...m, history: { ...m.history, matched: false } }, mid), null)
    assert.equal(OrderChecks.contracts({ ...m, ccy: 'NOK' }, mid), null)
  }
  const m = input('ORCL')
  const c = OrderChecks.contracts(m, base(m))
  close(c.windows[1].amount, .37 * 664000)
  close(c.windows[2].amount, .34 * 664000)
})

test('project guidance is a calendar-year comparison and keeps EBIT and EBITDA separate', () => {
  for (const t of ['SUBC', 'AKSO']) {
    const m = input(t)
    const mid = base(m)
    const check = OrderChecks.guidance(m, mid, DCF.project)
    const old = base({ ...m, salesPath: null })
    const calendar = (.75 * old.rows[0].sales + .25 * old.rows[1].sales)
    close(mid.rows[0].sales, t === 'AKSO' ? 37500 : 8000 * 9.9131)
    close(mid.rows[1].sales ** 2, mid.rows[0].sales * old.rows[2].sales)
    close(mid.rows[2].sales, old.rows[2].sales)
    close(check.prior, old.px)
    close(check.firstPx, mid.px)
    for (const bad of [{ snapshot: '2026-12-09' }, { year: 2026 }, { asOf: '2026-12-12' },
      { guidance: [40000, 35000] }, { guidance: [NaN, 1] }]) {
      assert.equal(Financials.yearAhead(m, { ...check, ...bad }), null)
    }
    close(check.calendar, calendar / (t === 'SUBC' ? 9.9131 : 1))
    if (t === 'SUBC') {
      close(check.cover, 6100 / 8000)
      close(check.cashDifference, (734 * 9.9131 - 7040) / m.shares)
      assert.equal(check.holding, null)
      assert.equal(Financials.yearAhead(m, check, { from: 'USD', to: 'NOK', date: '2026-12-10', rate: 10 }), null)
      close(check.lowPx, check.highPx)
    } else {
      assert.equal(check.cover, null)
      close(check.cashDifference, (5800 - 3090) / m.shares)
      const cash = .20 * 400 * 9.9131
      close(check.holding.cash, cash)
      close(check.holding.year, cash / (1 + m.equityCost) / m.shares)
      close(check.holding.five, [1, 2, 3, 4, 5].reduce((sum, i) =>
        sum + cash / (1 + m.equityCost) ** i / m.shares, 0))
      assert.ok(check.calendar > check.guidance[1])
      assert.ok(check.lowPx < mid.px && mid.px < check.highPx)
    }
    close(base(m).px, mid.px)
  }
})

test('archived rating samples do not imply counts for Oslo or determine the DCF', () => {
  let covered = 0, below = 0, buy = 0, literal = 0, opposite = 0, discounted = 0
  for (const ticker of Object.keys(listings)) {
    const m = input(ticker)
    const mid = base(m)
    const ref = Diagnostics.targets(m, mid)
    if (!ref) continue
    if (mid.px < m.price && ref.primary.mean > m.price) opposite++
    if (mid.px < m.price && ref.primary.pvMean > m.price) discounted++
    if (ref.opinion) covered++
    if (m.ccy === 'NOK') {
      assert.ok(!ref.opinion?.ratings)
      continue
    }
    if (mid.px >= m.price) continue
    below++
    const { Buy, Hold, Sell } = ref.opinion.ratings
    if (Buy > Hold + Sell) buy++
    if (ref.opinion.literalBuys > (Buy + Hold + Sell) / 2) literal++
  }
  assert.deepEqual([covered, below, buy, literal, opposite, discounted], [37, 22, 18, 9, 36, 26])
  const m = input('KOG')
  assert.equal(Diagnostics.targets(m, base(m)).opinion.label, 'Buy')
  const data = { ...analystSnapshot.quotes.KOG, rating: 'sell' }
  const mock = { ...analystSnapshot, quotes: { KOG: data } }
  assert.equal(Diagnostics.targets(m, base(m), mock).opinion.label, 'Sell')
  close(base(m).px, 248.5431879111)
})

test('the dividend sensitivity stays separate from discounted price targets and operating values', () => {
  let withRates = 0, before = 0, after = 0
  const crosses = []
  for (const t of Object.keys(listings).sort()) {
    const m = input(t), mid = base(m)
    const ref = Diagnostics.targets(m, mid)
    if (!ref?.dividend) continue
    withRates++
    const { primary, dividend } = ref
    close(dividend.pv, (primary.mean + dividend.amount) / (1 + m.equityCost))
    close(primary.pvMean, primary.mean / (1 + m.equityCost))
    if (mid.px < m.price && m.price < primary.pvMean) before++
    if (mid.px < m.price && m.price < dividend.pv) after++
    if (primary.pvMean < m.price && m.price < dividend.pv) crosses.push(t)
    if (t === 'KOG') {
      close(dividend.amount, 2.2)
      assert.ok(dividend.pv < m.price)
    }
  }
  assert.deepEqual([withRates, before, after], [30, 14, 16])
  assert.deepEqual(crosses, ['MCD', 'MOWI', 'PEP'])
  for (const t of ['HAFNI', 'AMZN', 'KMAR']) {
    const m = input(t)
    assert.equal(Diagnostics.targets(m, base(m)).dividend, null)
  }
  const m = input('AAPL')
  for (const patch of [{ months: 18 }, { dividendRate: -2 }, { dividendRate: Infinity }]) {
    const AAPL = { ...analystSnapshot.quotes.AAPL, ...patch }
    assert.equal(Diagnostics.targets(m, base(m), { ...analystSnapshot, quotes: { AAPL } }).dividend, null)
  }
})

test('notice dates, awards and recognition periods stay separate', () => {
  const { events } = require('../scripts/order-report')
  const all = Object.keys(listings).flatMap(events)
  assert.equal(all.length, 34)
  assert.equal(new Set(all.map(r => r.source)).size, 34)
  for (const r of all) {
    assert.ok(r.published > '2026-09-30' && r.published <= '2026-12-11')
    assert.ok(r.archive.endsWith('/' + r.source.split('/').at(-1) + '.txt'))
    assert.equal(Boolean(r.currency), Boolean(r.size_or_low_m))
  }
  const brunei = events('AKSO').filter(r => r.project === 'Brunei')
  assert.deepEqual([...brunei.map(r => r.status)], ['Superseded', 'Q4'])
  assert.equal(events('KOG').find(r => r.project === 'Danish JSM').currency, '')
  assert.equal(events('AFG').filter(r => r.status === 'Agreement').length, 2)
  const afg = input('AFG')
  const { mid: path, checks: { pipeline: a } } = DCF.analyze(afg)
  close(a.change, 1576)
  close(a.flat, path.rows[0].sales)
  close(a.repeated, path.rows[0].sales + 1576)
  close(a.px, DCF.project({ ...afg, marginPath: [1422 / 25910] }).px)
  assert.equal(a.intake, undefined)
  assert.equal(a.scheduled, undefined)
  const sample = ['2026-12-07', 688233, 'NSM', 'Signed', 'Unscheduled', 'NOK', 1170]
  const notices = OrderChecks.notices(input('KOG'), [sample, sample,
    ['2026-12-16', 689162, 'JSM', 'Signed', 'Unscheduled', 'NOK', 2400]])
  assert.equal(notices.length, 1)
  const vei = input('VEI')
  const { mid, checks: { pipeline: v } } = DCF.analyze(vei)
  close(v.scheduled, 52600 * .59)
  close(v.cover, 31034 / mid.rows[0].sales)
  close(v.first, 31034 + vei.sales - 31034 / 1.14)
  assert.equal(v.count, 8)
  close(v.amounts, 2530)
  close(v.px, 275.41726821)
  assert.equal(OrderChecks.pipeline(vei, mid, DCF.project, { ...v, nextTwelve: 1.1 }), null)
  const tgs = input('TGS')
  const test = DCF.analyze(tgs).checks.pipeline
  close(test.margin, 45 / 397)
  close(test.px, 103.12207246)
  assert.equal(test.scheduled, undefined)
  assert.notEqual(base(tgs).rows[0].operatingMargin, test.margin)
})

test('a paired target above the close can carry any rating and has its own coverage', () => {
  let total = 0, higher = 0, positive = 0, year = 0
  for (const ticker of Object.keys(listings)) {
    const m = input(ticker)
    const pairs = Diagnostics.targets(m, base(m))?.opinion?.pairs
    if (!pairs) continue
    assert.equal(m.ccy, 'USD')
    total += pairs.total
    higher += pairs.higher
    positive += pairs.positive
    year += pairs.year
  }
  assert.deepEqual([total, higher, positive, year], [289, 255, 200, 28])
  const m = input('AAPL'), mid = base(m)
  const data = analystSnapshot.quotes.AAPL
  for (const invalid of [{ positive: 8 }, { higher: 11 }, { higher: 2 }, { total: 14 }, { year: -1 }, { year: 2.4 }]) {
    const AAPL = { ...data, pairs: { ...data.pairs, ...invalid } }
    const test = Diagnostics.targets(m, mid, { ...analystSnapshot, quotes: { AAPL } })
    assert.equal(test.opinion.pairs, null)
    assert.equal(test.opinion.ratings.Buy, 7)
    assert.equal(test.primary.mean, data.mean)
  }
})
