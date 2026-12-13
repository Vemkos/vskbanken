DCF.define({
  id: 'energy', name: 'Oil & gas',
  continuationYears: [0, 5, 10, 20],
  members: { AKRBP: 'EU54', CVX: 'US53', EQNR: 'EU53', OKEA: 'EU54', VAR: 'EU54', XOM: 'US53' },
  fadeYears: 7, stableGrowth: .02, funding: 'mixed', cyclical: true,
  outlook({ margin, cycleFactor, rate }) {
    return { exitMargin: margin * Math.sqrt(cycleFactor), marginYears: 7, stableReturn: rate }
  },
  explanation: 'The model keeps the effective tax rate and allows low-cost reserves to retain part of peak profitability. Continuing production requires replacement investment.',
  watch: 'Check reserve life, production decline, abandonment provisions and licence costs. The continuation case requires new commercial reserves.'
})
