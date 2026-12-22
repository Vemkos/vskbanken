// Annual evidence and the trailing operating basis used by the sector models.
const Financials = (() => {
  function median(values) {
    const sorted = [...values].sort((a, b) => a - b)
    const mid = Math.floor(sorted.length / 2)
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
  }

  function validEnd(date) {
    return /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) &&
      new Date(date).toISOString().slice(0, 10) === date
  }

  // Allow fiscal calendars with 52 or 53 weeks.
  function yearApart(earlier, later) {
    const days = (Date.parse(later) - Date.parse(earlier)) / 86400000
    return days >= 355 && days <= 375
  }

  // A gap, scope change, validation warning or mixed units rules out pooling.
  function series(annual, scope) {
    if (scope || annual.length !== 5 || !annual.every((r, i) =>
      !r.flag && r.ccy === annual[0].ccy && r.sales > 0 && Number.isFinite(r.sales) &&
      r.tag === annual[0].tag && validEnd(r.end) && (!i || yearApart(annual[i - 1].end, r.end))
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

  // Operating rent already reduces US GAAP EBIT. Remove the lease liability
  // only if debt and sales both reconcile to the same dated snapshot.
  function balanceSheet({ ccy, debt, sales, filings, date }) {
    const b = filings?.obligations
    const fallback = { snapshotDebt: debt, debt, otherClaims: 0, bridge: null }
    if (!b || ccy !== 'USD' || !validEnd(b.end) || !(Date.parse(b.end) <= Date.parse(date))) return fallback
    const fiscalEnd = filings.annual.at(-1)?.end
    if (!validEnd(fiscalEnd) || b.end < fiscalEnd || (filings.interim && b.end !== filings.interim.end)) return fallback
    const { current, nonCurrent, operatingLeases, financeLeases = 0, otherBorrowings = 0,
      minorities = 0, preferred = 0, trailingSales } = b
    if (![current, nonCurrent, operatingLeases, financeLeases, otherBorrowings,
      minorities, preferred, trailingSales].every(v => Number.isFinite(v) && v >= 0)) return fallback
    const borrowings = current + nonCurrent + financeLeases + otherBorrowings
    if (Math.abs(borrowings + operatingLeases - debt) > 5 || Math.abs(trailingSales - sales) > 5) {
      return fallback
    }
    return { snapshotDebt: debt, debt: borrowings, otherClaims: minorities + preferred, bridge: b }
  }

  // An announced in-kind distribution belongs to buyers only until the local
  // ex-date. Never carry a stale mark or FX rate over to a new valuation date.
  function distribution({ ccy, date, notes }, ticker) {
    const d = notes?.distribution
    if (!d || !d.symbol || d.symbol === ticker || d.fx?.to !== ccy || d.fx.from !== d.currency ||
        ![d.announced, d.exDate, d.quoted].every(validEnd) ||
        d.quoted !== d.fx.date || d.announced > d.quoted || d.quoted >= d.exDate ||
        dateLabel.format(new Date(d.quoted)) !== date ||
        ![d.stakeShares, d.quote, d.fx.rate].every(v => Number.isFinite(v) && v > 0)) return null
    return { ...d, value: d.stakeShares * d.quote * d.fx.rate }
  }

  // Reported EBIT can be available even where sales are not tagged consistently.
  function operatingSeries(esef, currency, asOf) {
    const annual = esef?.annual
    if (esef?.scope || !annual || annual.length < 4 || !annual.every((r, i) =>
      !r.flag && r.ccy === currency && Number.isFinite(r.operating) && validEnd(r.end) &&
      r.end < asOf && (!i || yearApart(annual[i - 1].end, r.end))
    )) return null
    return annual.map(r => r.operating)
  }

  // A December snapshot can use guidance for the following calendar year.
  // Never roll the same guidance or translation rate into a later snapshot.
  function yearAhead({ date, ccy }, data, fx = usdNok) {
    if (!data || data.snapshot !== closeDate || date !== closeLabel || !validEnd(data.asOf) ||
        data.asOf > closeDate || closeDate.slice(5, 7) !== '12' ||
        data.year !== Number(closeDate.slice(0, 4)) + 1 || data.guidance?.length !== 2 ||
        !data.guidance.every(v => Number.isFinite(v) && v > 0) ||
        data.guidance[0] > data.guidance[1]) return null
    const rate = data.ccy === ccy ? 1 : fx?.from === data.ccy && fx.to === ccy &&
      fx.date === closeDate ? fx.rate : null
    if (!Number.isFinite(rate) || rate <= 0) return null
    const [low, high] = data.guidance.map(v => v * rate)
    return { ...data, rate, low, high, first: (low + high) / 2 }
  }

  function recentMargin({ quarters }, revenue, operating, end) {
    if (quarters?.length !== 4 || quarters.at(-1).end !== end) return null
    const complete = quarters.every((r, i) => {
      const days = i && (Date.parse(r.end) - Date.parse(quarters[i - 1].end)) / 86400000
      return validEnd(r.end) && Number.isFinite(r.sales) && r.sales > 0 && Number.isFinite(r.operating) &&
        (!i || (days >= 75 && days <= 105))
    })
    const sum = (key, start) => quarters.slice(start).reduce((total, r) => total + r[key], 0)
    if (!complete || Math.abs(sum('sales', 0) - revenue) > 2 || Math.abs(sum('operating', 0) - operating) > 2) return null
    return sum('operating', 2) / sum('sales', 2)
  }

  // Only combine fiscal and year-to-date flows. Balance sheet items are point-in-time.
  function secHistory({ filings, sales, ccy, date }) {
    const { annual, interim } = filings
    const latest = annual.at(-1)
    const end = interim?.end ?? latest.end
    const aligned = validEnd(latest.end) && Date.parse(end) <= Date.parse(date) && (!interim ||
      (validEnd(interim.end) && validEnd(interim.priorEnd) && yearApart(interim.priorEnd, interim.end) &&
        interim.priorEnd < latest.end && latest.end < interim.end))
    const trailing = (value, current, prior) => {
      if (!aligned || !Number.isFinite(value)) return null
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
      ...series(annual), revenue, operating, matched, end,
      recentMargin: matched ? recentMargin(filings, revenue, operating, end) : null,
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

  return { median, operatingInputs, balanceSheet, distribution, operatingSeries, yearAhead, tangibleCapital, cashProxy }
})()
