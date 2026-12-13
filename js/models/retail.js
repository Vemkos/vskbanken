DCF.define({
  id: 'retail', name: 'Retail & distribution',
  members: { ATEA: 'EU71', COST: 'US72', EPR: 'EU72', WMT: 'US72' },
  fadeYears: 12, stableGrowth: .03, funding: 'issuer', returnCap: .20,
  outlook({ margin }) {
    return { exitMargin: margin }
  },
  explanation: 'The model holds the current retail margin flat. Expansion needs fixed assets and inventory, partly funded by trade credit.',
  watch: 'Check comparable sales, inventory turns, supplier credit and the capital cost of each new store or distribution centre.'
})
