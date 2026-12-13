const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const { test } = require('node:test')
const { runInNewContext } = require('node:vm')

// Load the same two classic scripts as the static site, without a DOM or a build step.
const source = ['snapshot.js', 'dcf.js'].map(file => readFileSync(join(__dirname, '..', file), 'utf8'))
const { DCF, listings } = runInNewContext([...source, '({ DCF, listings })'].join(';\n'))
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

test('sector assumptions handle commodity peaks, shrinking freight sales and chip margins', () => {
  const producer = inputs('EQNR')
  assert.ok(producer.initialBeta > 1)
  assert.ok(producer.exitMargin < producer.margin)
  close(producer.finalTax, producer.tax)
  const freight = inputs('BWLPG')
  const { rows } = DCF.project(freight, {}, true)
  close(rows[0].investment, 0)
  close(rows[3].sales / rows[2].sales, 1 + freight.stableGrowth)
  const chips = inputs('NVDA')
  close(chips.exitMargin, inputs('AMD').exitMargin)
  assert.ok(chips.exitMargin < chips.margin)
  assert.ok(chips.initialReturn < chips.roc)
})

test('price comparison does not anchor the DCF and an unreachable margin is reported', () => {
  const company = { ...listings.GENO, debt: 0 }
  const original = DCF.assumptions('GENO', { ...listings, GENO: company })
  const expensive = DCF.assumptions('GENO', { ...listings, GENO: { ...company, price: 1e6 } })
  close(DCF.project(original).px, DCF.project(expensive).px)
  assert.equal(DCF.evaluate(expensive).implied, null)
})

test('reverse DCF reprices the stock and simulations are repeatable', () => {
  const model = inputs('KOG')
  const { mid, bear, bull, sim, implied } = DCF.evaluate(model)
  assert.ok(bear.px < mid.px && mid.px < bull.px)
  close(DCF.project(model, { exitMargin: implied }).px, model.price)
  assert.equal(sim.length, 5000)
  assert.ok(sim.every(Number.isFinite))
  assert.deepEqual(DCF.evaluate(model).sim, sim)
})
