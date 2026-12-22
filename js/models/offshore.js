DCF.define({
  id: 'offshore', name: 'Offshore & energy services',
  members: { AKSO: 'EU56', BONHR: 'EU22', DOFG: 'EU56', SUBC: 'EU56', TGS: 'EU56' },
  fadeYears: 7, stableGrowth: .02, funding: 'mixed', cyclical: true,
  outlook({ margin, cycleFactor, rate, sales, initialGrowth, guidance }) {
    const policy = { exitMargin: margin * cycleFactor, marginYears: 7, stableReturn: rate }
    if (guidance) {
      // A disclosed first year changes the timing, not the three-year endpoint.
      const third = sales * (1 + initialGrowth) ** 3
      policy.salesPath = [guidance.first, Math.sqrt(guidance.first * third), third]
    }
    return policy
  },
  explanation: 'Excess returns from high day rates and project utilisation fade over seven years. A sales contraction reduces the need for further margin compression.',
  watch: 'Check backlog conversion, idle time, contract re-pricing and the cost of maintaining or replacing equipment.'
})
