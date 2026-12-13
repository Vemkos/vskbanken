DCF.define({
  id: 'offshore', name: 'Offshore & energy services',
  members: { AKSO: 'EU56', BONHR: 'EU22', DOFG: 'EU56', SUBC: 'EU56', TGS: 'EU56' },
  fadeYears: 7, stableGrowth: .02, funding: 'mixed', cyclical: true,
  outlook({ margin, cycleFactor, rate }) {
    return { exitMargin: margin * cycleFactor, marginYears: 7, stableReturn: rate }
  },
  explanation: 'Excess returns from high day rates and project utilisation fade over seven years. A sales contraction reduces the need for further margin compression.',
  watch: 'Check backlog conversion, idle time, contract re-pricing and the cost of maintaining or replacing equipment.'
})
