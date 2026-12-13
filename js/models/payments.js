DCF.define({
  id: 'payments', name: 'Payment networks',
  members: { MA: 'US45', V: 'US45' },
  fadeYears: 12, stableGrowth: .03, funding: 'earnings', returnCap: .20,
  outlook({ margin }) {
    return { exitMargin: margin }
  },
  explanation: 'Network margins stay flat. Information services proxy the risk of fee processing because lending risk is not the primary activity.',
  watch: 'Check payment volume, cross-border fees, client incentives, regulatory caps and settlement exposure.'
})
