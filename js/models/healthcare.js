DCF.define({
  id: 'healthcare', name: 'Healthcare',
  members: { PHO: 'EU24' },
  fadeYears: 7, stableGrowth: .02, funding: 'issuer',
  outlook({ margin, rate }) {
    return { exitMargin: margin, stableReturn: rate }
  },
  explanation: 'The model holds the current margin and assumes new investment ultimately earns its cost of capital. Unapproved products have no separate option value.',
  watch: 'Review product exclusivity, treatment volumes, reimbursement and the cost of the development pipeline.'
})
