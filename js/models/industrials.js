DCF.define({
  id: 'industrials', name: 'Industrials',
  members: { AKVA: 'EU50', AUTO: 'EU50', GENO: 'EU50', HEX: 'EU50', KIT: 'EU28', KMAR: 'EU50', KOG: 'EU1', LMT: 'US1', NORBT: 'EU28', RTX: 'US1', TOM: 'EU50', TSLA: 'US4' },
  fadeYears: 7, stableGrowth: .02, funding: 'mixed',
  outlook({ margin, initialGrowth, industry, sales, notes }) {
    const book = notes.orders
    if (book) {
      // The residual is a net change against the old delivery schedule. It can
      // include timing shifts and scope changes as well as new business.
      const schedule = [book.scheduledQ4, book.scheduledNext, book.scheduledLater]
      if (![...schedule, book.total, book.priorScheduledQ4, book.lastQ4, book.nineMonths,
        book.lastSeptemberForCurrentYear].every(x => Number.isFinite(x) && x > 0) ||
        Math.abs(schedule.reduce((a, b) => a + b) - book.total) > 1) {
        throw new RangeError('Check the comparable delivery schedule and prior-year revenue')
      }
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
