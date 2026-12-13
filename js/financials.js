// Annual evidence and the trailing operating basis used by the sector models.
const Financials = (() => {
  function median(values) {
    const sorted = [...values].sort((a, b) => a - b)
    const mid = Math.floor(sorted.length / 2)
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
  }

  // A gap, scope change, validation warning or mixed units rules out pooling.
  function series(annual, scope) {
    if (scope || annual.length !== 5 || !annual.every((r, i) =>
      !r.flag && r.ccy === annual[0].ccy && r.sales > 0 && Number.isFinite(r.sales) &&
      r.tag === annual[0].tag && Number(r.end.slice(0, 4)) === Number(annual[0].end.slice(0, 4)) + i
    )) return null
    const changes = annual.slice(1).map((r, i) => r.sales / annual[i].sales - 1)
    const typical = median(changes)
    const margins = annual.filter(r => Number.isFinite(r.operating)).map(r => r.operating / r.sales)
    const complete = margins.length === annual.length
    return {
      salesCagr: (annual.at(-1).sales / annual[0].sales) ** (1 / changes.length) - 1,
      growthDeviation: median(changes.map(v => Math.abs(v - typical))),
      peakMargin: margins.length ? Math.max(...margins) : null,
      marginDeviation: complete ? median(margins.slice(1).map((m, i) => Math.abs(m - margins[i]))) : null,
      cycleMargin: complete
        ? annual.reduce((sum, r) => sum + r.operating, 0) / annual.reduce((sum, r) => sum + r.sales, 0)
        : null
    }
  }

  function tangibleCapital(row) {
    if (row.assets?.length !== 4 || !row.assets.every(Number.isFinite) || !(row.sales > 0)) return null
    const [ppe, inventory, receivables, payables] = row.assets
    return (ppe + inventory + receivables - payables) / row.sales
  }

  // Only combine fiscal and year-to-date flows. Balance sheet items are point-in-time.
  function secHistory({ filings, sales, ccy }) {
    const { annual, interim } = filings
    const latest = annual.at(-1)
    const trailing = (value, current, prior) => {
      if (!Number.isFinite(value)) return null
      if (!interim) return value
      return [current, prior].every(Number.isFinite) ? value + current - prior : null
    }
    const revenue = trailing(latest.sales, interim?.sales, interim?.priorSales)
    const operating = trailing(latest.operating, interim?.operating, interim?.priorOperating)
    // The USD snapshot quotes billions to two decimals, i.e. up to $5m of rounding.
    const matched = ccy === 'USD' && Number.isFinite(revenue) && Number.isFinite(operating) &&
      Math.abs(sales - revenue) <= 5 && operating > 0
    const cashMargins = annual.filter(r => r.sales > 0 && Number.isFinite(r.cfo) && Number.isFinite(r.capex))
      .map(r => (r.cfo - r.capex) / r.sales)
    const capital = annual.map(tangibleCapital).filter(Number.isFinite)
    return {
      ...series(annual), revenue, operating, matched, end: interim?.end ?? latest.end,
      cashMargin: cashMargins.length ? median(cashMargins) : null,
      capitalPerSale: capital.length >= 3 && capital.every(v => v > 0) ? median(capital) : null
    }
  }

  function operatingInputs(company) {
    const { filings, esef, notes } = company
    const history = filings ? secHistory(company) : esef ? series(esef.annual, esef.scope) : null
    const sales = history?.matched ? history.revenue : company.sales
    const ebit = history?.matched ? history.operating
      : notes.operatingMargin != null ? sales * notes.operatingMargin : company.ebit
    return { sales, ebit, history, margin: ebit / sales }
  }

  // US cash from operations includes financing costs and adds back non-cash pay.
  // Expense is only a proxy for cash interest. Do not mix this with model FCFF.
  function cashProxy(row, shield) {
    const { cfo, capex, sbc, interest, sales } = row
    if (![cfo, capex, sbc, interest, sales].every(Number.isFinite) || sales <= 0) return null
    return (cfo - capex - sbc + interest * (1 - shield)) / sales
  }

  return { median, operatingInputs, tangibleCapital, cashProxy }
})()
