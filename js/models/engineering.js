DCF.define({
  id: 'engineering', name: 'Engineering & services',
  members: { AFG: 'EU29', BOUV: 'EU19', MULTI: 'EU29', VEI: 'EU29' },
  fadeYears: 7, stableGrowth: .02, funding: 'mixed',
  outlook({ margin }) {
    return { exitMargin: margin }
  },
  explanation: 'The current margin is held flat. New contracts need working capital even where there is little fixed investment.',
  watch: 'Check utilisation, wage growth, payment terms and losses on fixed-price contracts.'
})
