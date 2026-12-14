DCF.define({
  id: 'industrials', name: 'Industrials',
  members: { AKVA: 'EU50', AUTO: 'EU50', GENO: 'EU50', HEX: 'EU50', KIT: 'EU28', KMAR: 'EU50', KOG: 'EU1', LMT: 'US1', NORBT: 'EU28', RTX: 'US1', TOM: 'EU50', TSLA: 'US4' },
  fadeYears: 7, stableGrowth: .02, funding: 'mixed',
  outlook({ margin, initialGrowth, industry, sales, notes }) {
    const book = notes.orders
    if (book) {
      // Repeat last year's Q4 conversion and the absolute amount of sales added
      // after September. Do not count announcements on top of this allowance.
      const currentYear = book.nineMonths + book.scheduledQ4 * book.lastQ4 / book.priorScheduledQ4
      const unbooked = Math.max(0, currentYear - book.lastSeptemberForCurrentYear)
      const first = book.scheduledNext + unbooked
      const third = sales * (1 + initialGrowth) ** 3
      return {
        exitMargin: margin, orderPlan: { currentYear, unbooked },
        salesPath: [first, Math.sqrt(first * third), third],
        // Elevated cash spending through year two, with no assumed extra advances.
        netCapexRates: Array(2).fill(book.capexRate - book.depreciationRate)
      }
    }
    // Apply peer economics only to new volume, retaining half the existing margin advantage.
    const newShare = Math.max(0, 1 - (1 + initialGrowth) ** -3)
    return { exitMargin: margin + (industry.margin - margin) * newShare / 2 }
  },
  explanation: 'Existing sales keep their margin. New capacity earns the midpoint of the current and regional industry margins unless segment figures are available.',
  watch: 'Check how much of the sales forecast is covered by orders, and who finances inventory and work in progress.'
})
