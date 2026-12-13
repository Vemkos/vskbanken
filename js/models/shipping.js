DCF.define({
  id: 'shipping', name: 'Shipping',
  members: { BWLPG: 'EU89', HAFNI: 'EU89', ODF: 'EU89', SNI: 'EU89', WAWI: 'EU89' },
  fadeYears: 7, stableGrowth: .02, funding: 'mixed', cyclical: true,
  outlook({ margin, cycleFactor, rate }) {
    return { exitMargin: margin * cycleFactor, marginYears: 7, stableReturn: rate, resetGrowth: true }
  },
  explanation: 'Freight rates can move sales more than fleet capacity. Sales grow at the stable rate after year three, while margins normalise through year seven.',
  watch: 'Compare fleet age, charter cover, vessel values and newbuild commitments. A fleet net asset valuation can differ materially from this earnings model.'
})
