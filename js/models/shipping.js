DCF.define({
  id: 'shipping', name: 'Shipping',
  members: { BWLPG: 'EU89', HAFNI: 'EU89', ODF: 'EU89', SNI: 'EU89', WAWI: 'EU89' },
  fadeYears: 7, stableGrowth: .02, funding: 'mixed', cyclical: true,
  outlook({ margin, cycleFactor, rate }) {
    return { exitMargin: margin * cycleFactor, marginYears: 7, stableReturn: rate, resetGrowth: true }
  },
  // Constant nominal EBIT, maintenance equal to depreciation and no growth.
  // This check avoids mixing gross revenue with time-charter equivalent income.
  fleetCheck(m, mid, fx = usdNok) {
    if (m.date !== closeLabel || fx.date !== closeDate || fx.to !== m.ccy ||
        !Number.isFinite(fx.rate) || fx.rate <= 0 || m.rate !== m.finalRate ||
        m.initialTax !== m.finalTax || !(mid.enterprise > 0 && mid.equity > 0)) return null
    const figures = Financials.operatingSeries(m.esef, fx.from, fx.date)
    if (!figures) return null
    const average = figures.reduce((a, b) => a + b, 0) / figures.length
    const bridge = m.cash - m.debt + (m.notes.otherAssets ?? 0)
    const factor = fx.rate * (1 - m.initialTax) / m.rate
    const required = (m.price * m.shares - bridge) / factor
    const third = mid.rows[2]
    return {
      fx, years: figures.length, low: Math.min(...figures), high: Math.max(...figures),
      average, required, third: third.sales * third.operatingMargin / fx.rate,
      px: average > 0 ? Math.max(0, (average * factor + bridge) / m.shares) : null
    }
  },
  explanation: 'Freight rates can move sales more than fleet capacity. Sales grow at the stable rate after year three, while margins normalise through year seven.',
  watch: 'Compare fleet age, charter cover, vessel values and newbuild commitments. A fleet net asset valuation can differ materially from this earnings model.'
})
