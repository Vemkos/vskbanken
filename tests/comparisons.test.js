const assert = require('node:assert/strict')
const { test } = require('node:test')
const { execFileSync } = require('node:child_process')
const { DCF, Diagnostics, analystSnapshot, listings } = require('../scripts/load-models')
const model = ticker => DCF.assumptions(ticker, listings)
const base = m => DCF.project(m, {}, true)
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) <= 1e-9 * Math.max(1, Math.abs(expected)),
  'Expected ' + expected + ', got ' + actual)

test('dated target comparisons use equity discounting, separate archives and matching listings', () => {
  const counts = { USD: 0, NOK: 0, lowUS: 0, lowNOK: 0, lowSecond: 0, aboveUS: 0 }
  for (const ticker of Object.keys(listings)) {
    const m = model(ticker)
    const mid = base(m)
    const targets = Diagnostics.targets(m, mid)
    if (!targets) continue
    const { primary, second, multiples } = targets
    counts[m.ccy]++
    if (primary.position === 'Below') counts[m.ccy === 'USD' ? 'lowUS' : 'lowNOK']++
    if (primary.position === 'Above' && m.ccy === 'USD') counts.aboveUS++
    if (second?.position === 'Below' && m.ccy === 'USD') counts.lowSecond++
    assert.equal(primary.assumed, ticker !== 'KOG')
    assert.equal(!!multiples, ticker === 'KOG')
    assert.equal(!!second, ticker === 'KOG' || m.ccy === 'USD')
    for (const r of [primary, second].filter(Boolean)) {
      assert.ok(Number.isInteger(r.count) && r.count > 0)
      assert.ok(r.low > 0 && r.low <= r.mean && r.mean <= r.high)
      for (const [pv, target] of [[r.pvLow, r.low], [r.pvMean, r.mean], [r.pvHigh, r.high]]) {
        close(pv, target / (1 + m.equityCost))
      }
    }
  }
  assert.deepEqual(counts, { USD: 29, NOK: 19, lowUS: 17, lowNOK: 11, lowSecond: 19, aboveUS: 1 })
  for (const ticker of ['INTC', 'SCATC', 'NKE', 'EQNR']) {
    const m = model(ticker)
    assert.equal(Diagnostics.targets(m, base(m)), null)
  }
  const m = model('KOG')
  const { primary, second, multiples } = Diagnostics.targets(m, base(m))
  close(primary.pvMean, 414.45 / (1 + m.equityCost))
  close(second.mean, 411.72726)
  close(multiples.median, (20.68138 + 22.171965) / 2)
  close(multiples.model, base(m).px / 11.44352)
  close(multiples.comparison, primary.pvMean / 11.44352)
  assert.equal(Object.hasOwn(multiples.ratios, 'KOG.OL'), false)
  assert.equal(analystSnapshot.quotes.TEL.ccy, 'NOK')
  assert.equal(analystSnapshot.quotes.KMAR.mean, 69.57143)
})

test('analyst dates compare calendar days across time zones', () => {
  for (const TZ of ['Europe/Oslo', 'America/New_York']) {
    const result = execFileSync(process.execPath, ['-p',
      "['KOG','AAPL'].map(t => require('./comparison-report').comparison(t).position).join(',')"
    ], { cwd: require('node:path').join(__dirname, '../scripts'), env: { ...process.env, TZ }, encoding: 'utf8' })
    assert.equal(result.trim(), 'Below,Below', TZ)
  }
})

test('mismatched or unsupported observations never supply a comparison or set a DCF', () => {
  const m = model('AAPL')
  const mid = base(m)
  for (const change of [{ date: 'Dec 12, 2026' }, { ccy: 'NOK' }, { equityCost: NaN }]) {
    assert.equal(Diagnostics.targets({ ...m, ...change }, mid), null)
  }
  for (const key of ['enterprise', 'equity']) {
    assert.equal(Diagnostics.targets(m, { ...mid, [key]: 0 }), null)
  }
  const rec = analystSnapshot.quotes.AAPL
  const snapshot = change => ({ ...analystSnapshot, quotes: { AAPL: { ...rec, ...change } } })
  for (const change of [{ mean: -5 }, { high: null }, { mean: 1 }, { count: 0 }, { low: NaN }]) {
    assert.equal(Diagnostics.targets(m, mid, snapshot(change)), null)
  }
  const alt = Diagnostics.targets(m, mid, snapshot({ months: 18 }))
  close(alt.primary.pvMean, rec.mean / (1 + m.equityCost) ** 1.5)
  assert.equal(Diagnostics.targets(m, mid, { ...analystSnapshot, closeDate: '2025-12-11' }), null)
  const { mean, high } = rec
  try {
    rec.mean = rec.high = 10000
    const changed = DCF.evaluate(model('AAPL'))
    assert.equal(changed.checks.targets.primary.mean, 10000)
    close(changed.mid.px, mid.px)
    close(changed.mid.terminal, mid.terminal)
  } finally {
    Object.assign(rec, { mean, high })
  }
})

test('transition test changes just the historical ceiling and separately holds starting WACC', () => {
  const m = model('AAPL')
  const mid = base(m)
  const test = Diagnostics.transition(m, mid, DCF.project)
  const alternative = base({ ...m, bridgeLimit: m.initialGrowth })
  close(test.previous, m.initialGrowth)
  close(test.next, mid.rows[3].salesGrowth)
  close(test.relaxedNext, m.initialGrowth + (m.stableGrowth - m.initialGrowth) / m.sector.fadeYears)
  close(test.relaxedPx, alternative.px)
  close(test.combinedPx, base({ ...m, bridgeLimit: m.initialGrowth, finalRate: m.rate }).px)
  close(alternative.rows[2].sales, mid.rows[2].sales)
  assert.ok(alternative.rows[2].investment > mid.rows[2].investment)
  for (const t of ['NVDA', 'WMT', 'HAFNI']) {
    const inputs = model(t)
    assert.equal(Diagnostics.transition(inputs, base(inputs), DCF.project), null)
  }
})

test('KOG margin paths preserve both years of operations and isolate the risk assumption', () => {
  const m = model('KOG')
  const { mid, checks } = DCF.evaluate(m)
  const { marginCases, risk } = checks.orderCheck
  const salesPath = [67291, 88361, mid.rows[2].sales]
  const marginPath = [11759 / 67291, 16243 / 88361]
  const end = mid.rows[6].operatingMargin
  const gradual = [...marginPath, ...[1, 2, 3, 4, 5].map(i => marginPath[1] + (end - marginPath[1]) * i / 5)]
  const ramp = base({ ...m, salesPath, marginPath: gradual })
  close(marginCases[0].ebit, mid.rows[2].sales * mid.rows[2].operatingMargin)
  close(marginCases[1].margin, gradual[2])
  close(marginCases[1].ebit, ramp.rows[2].sales * gradual[2])
  close(marginCases[1].px, ramp.px)
  close(marginCases[2].margin, marginPath[1])
  assert.ok(marginCases[0].ebit < 16243 && marginCases[1].ebit > 16243)
  for (let i = 6; i < mid.rows.length; i++) close(ramp.rows[i].cashFlow, mid.rows[i].cashFlow)
  for (const r of risk) {
    const hold = { ...m, salesPath, marginPath, marginYears: 2, exitMargin: marginPath[1], rate: r.rate }
    close(r.heldFadePx, base(hold).px)
    close(r.heldConstantPx, base({ ...hold, finalRate: r.rate }).px)
  }
})
