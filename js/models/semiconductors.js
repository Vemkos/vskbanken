DCF.define({
  id: 'semiconductors', name: 'Semiconductors',
  members: { AMD: 'US77', AVGO: 'US77', INTC: 'US77', NOD: 'EU77', NVDA: 'US77', QCOM: 'US77' },
  fadeYears: 7, stableGrowth: .02, funding: 'industry', returnCap: .20,
  outlook({ margin, history }) {
    const cycle = history?.cycleMargin
    return { exitMargin: cycle > 0 ? cycle : margin }
  },
  explanation: 'Margins fade to the company’s own five-year operating profit divided by five-year sales. Loss years count. A company report takes precedence where available.',
  watch: 'Compare fabrication ownership, foundry commitments, inventory build and capitalised development before comparing margins across chip designers and manufacturers.'
})
