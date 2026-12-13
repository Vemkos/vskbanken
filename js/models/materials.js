DCF.define({
  id: 'materials', name: 'Basic materials',
  members: { ELK: 'EU17', NHY: 'EU51', YAR: 'EU15' },
  fadeYears: 7, stableGrowth: .02, funding: 'mixed', cyclical: true,
  outlook({ margin, cycleFactor, rate }) {
    return { exitMargin: margin * cycleFactor, marginYears: 7, stableReturn: rate }
  },
  explanation: 'Above-cycle returns fade over seven years. A forecast reduction in volumes or prices absorbs part of the adjustment before margins fall.',
  watch: 'Check realised commodity prices, electricity contracts, maintenance needs and the difference between replacement and growth investment.'
})
