DCF.define({
  id: 'software', name: 'Software & platforms',
  members: { ADBE: 'US83', AMZN: 'US72', CRM: 'US83', CSCO: 'US86', GOOGL: 'US81', IBM: 'US19', LINK: 'EU83', META: 'US81', MSFT: 'US83', NFLX: 'US30', ORCL: 'US83', PLTR: 'US83', VEND: 'EU82' },
  fadeYears: 12, stableGrowth: .03, funding: 'earnings', returnCap: .20,
  outlook({ margin }) {
    return { exitMargin: margin }
  },
  explanation: 'Growth is funded from after-tax operating profit and incremental returns. The base case holds the operating margin flat through a 15-year forecast.',
  watch: 'Compare recurring revenue, capitalised costs, infrastructure spending, acquisitions and stock compensation with reported operating profit.'
})
