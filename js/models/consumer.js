DCF.define({
  id: 'consumer', name: 'Consumer brands',
  members: { AAPL: 'US20', DIS: 'US30', KO: 'US9', MCD: 'US68', NKE: 'US80', ORK: 'EU34', PEP: 'US9' },
  fadeYears: 12, stableGrowth: .03, funding: 'earnings', returnCap: .20,
  outlook({ margin }) {
    return { exitMargin: margin }
  },
  explanation: 'The base case retains the latest operating margin. A 12-year transition after the three-year outlook allows for durable brands and distribution.',
  watch: 'Separate price increases from volume gains and check the costs of defending market share.'
})
