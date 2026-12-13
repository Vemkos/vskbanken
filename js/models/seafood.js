DCF.define({
  id: 'seafood', name: 'Seafood',
  members: { AUSS: 'EU32', BAKKA: 'EU32', LSG: 'EU32', MOWI: 'EU32', SALM: 'EU32' },
  fadeYears: 7, stableGrowth: .02, funding: 'issuer',
  outlook({ margin, history, roc, medianReturn }) {
    // Normalise half the distance to the producer's own through-cycle economics.
    if (history?.cycleMargin > 0) return { exitMargin: (margin + history.cycleMargin) / 2 }
    // Fallback for different processing mixes when annual operating profit is missing.
    return { exitMargin: margin * (roc + medianReturn) / (2 * roc), peerReturn: medianReturn }
  },
  explanation: 'The margin moves halfway to the producer’s own five-year sales-weighted margin. When those profits are missing the model closes half the gap to the five producers’ median return on capital.',
  watch: 'Check harvest volumes, farming costs, fair-value movements on biomass, processing mix, resource rent tax and minority interests.'
})
