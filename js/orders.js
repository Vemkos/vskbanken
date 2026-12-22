// Order intake is a flow. Outstanding work is a stock. Only the revenue
// recognised in each period belongs in the corresponding operating forecast.
const OrderChecks = (() => {
  const positive = x => Number.isFinite(x) && x > 0
  const sum = values => values.reduce((a, b) => a + b, 0)

  function contracts(m, mid, data = contractEvidence[m.ticker]) {
    if (!data || m.ccy !== 'USD' || !m.history?.matched || m.history.end !== data.end ||
        m.filings?.interim?.accn !== data.accn || !positive(data.total) ||
        m.date !== closeLabel || data.end > closeDate) return null
    let previous = 0
    const windows = []
    for (const [start, end, amount] of data.windows) {
      if (![start, end].every(Number.isInteger) || start <= previous || end < start ||
          end > mid.rows.length || !positive(amount)) return null
      const sales = sum(mid.rows.slice(start - 1, end).map(r => r.sales))
      if (!positive(sales)) return null
      windows.push({ start, end, amount, sales, cover: amount / sales })
      previous = end
    }
    if (sum(windows.map(w => w.amount)) > data.total) return null
    return { ...data, windows }
  }

  function guidance(m, mid, project) {
    const data = m.guidance
    if (!data || !m.salesPath || ![data.intake, data.total].every(positive)) return null
    const old = project({ ...m, salesPath: null }, {}, true)
    const [a, b, c] = old.rows.map(r => r.sales)
    // If the old uniform forecast started after September, a calendar year
    // mixes parts of two rolling years. Equal quarterly sales are illustrative.
    const calendar = (.75 * a + .25 * b) / data.rate
    const cover = data.scheduled == null ? null : data.scheduled / (data.first / data.rate)
    const value = first => project({ ...m, salesPath: [first, Math.sqrt(first * c), c] }).px
    const cashInModel = m.cash - m.debt
    const disclosedCash = data.netCash * data.rate
    const cashDifference = (disclosedCash - cashInModel) / m.shares
    const holding = associate(m, data.associate)
    return { ...data, calendar, cover, prior: old.px, priorFirst: a, firstPx: mid.px,
      lowPx: value(data.low), highPx: value(data.high), cashInModel, disclosedCash, cashDifference, holding }
  }

  // Value a finite number of *future* distributions in isolation. The
  // reported net profit could already be in the trailing operating result.
  // Neither this test nor a different net cash definition enters the DCF.
  function associate(m, data) {
    if (!data || m.ccy !== usdNok.to || usdNok.date !== closeDate || m.date !== closeLabel ||
        ![data.owned, data.annualUsd, m.equityCost, usdNok.rate].every(positive) || data.owned > 1) return null
    const cash = data.annualUsd * data.owned * usdNok.rate
    const year = cash / m.shares / (1 + m.equityCost)
    const five = cash / m.shares * (1 - (1 + m.equityCost) ** -5) / m.equityCost
    return { ...data, cash, year, five }
  }

  function notices(m, rows = orderEvents[m.ticker]) {
    if (!rows || m.date !== closeLabel || closeDate !== '2026-12-11') return null
    const seen = new Set()
    const events = []
    for (const [date, id, project, status, timing, ccy, low, high] of rows) {
      if (date <= '2026-09-30' || date > closeDate || seen.has(id)) continue
      seen.add(id)
      if (ccy && (!positive(low) || (high != null && !(high >= low)))) return null
      events.push({ date, id, project, status, timing, ccy, low, high,
        source: 'https://newsweb.oslobors.no/message/' + id })
    }
    return events.length ? events : null
  }

  function pipeline(m, mid, project, data = pipelineEvidence[m.ticker]) {
    if (!data || m.date !== closeLabel || closeDate !== '2026-12-11' ||
        data.asOf > closeDate || data.asOf <= data.end || !positive(data.total)) return null
    if (data.priorTotal != null) {
      if (m.ccy !== data.ccy || ![data.priorTotal, data.nineSales, data.nineEbit,
        data.priorNineSales].every(positive) || data.nineEbit > data.nineSales) return null
      // The change in the stock alone cannot identify gross awards. Test
      // the sales flow plus a repeated *net* book increase, on a common scope.
      const change = data.total - data.priorTotal
      const margin9M = data.nineEbit / data.nineSales
      const first = mid.rows[0].sales
      return { ...data, change, margin9M, bookGrowth: change / data.priorTotal,
        ytdGrowth: data.nineSales / data.priorNineSales - 1,
        flat: first, repeated: first + change, px: project({ ...m, marginPath: [margin9M] }).px }
    }
    if (!positive(data.intake)) return null
    if (data.nextTwelve && data.ccy === m.ccy) {
      // Compare the coming rolling year with an implied prior-year schedule.
      // The difference between last year's scheduled and realised revenue
      // includes scope changes and rescheduling as well as new projects.
      const scheduled = data.total * data.nextTwelve
      const priorScheduled = scheduled / (1 + data.scheduledGrowth)
      const remaining = mid.rows[0].sales - scheduled
      const first = scheduled + m.sales - priorScheduled
      const third = mid.rows[2].sales
      if (![first, scheduled, priorScheduled, remaining].every(positive) || scheduled > data.total) return null
      const salesPath = [first, Math.sqrt(first * third), third]
      const booked = notices(m)?.filter(r => r.status === 'Q4' && r.ccy === data.ccy && !r.high) ?? []
      return { ...data, scheduled, priorScheduled, remaining, first,
        cover: scheduled / mid.rows[0].sales, px: project({ ...m, salesPath }).px,
        count: booked.length, amounts: sum(booked.map(r => r.low)) }
    }
    if (![data.quarterEbit, data.quarterSales, data.gain].every(positive)) return null
    const margin = (data.quarterEbit - data.gain) / data.quarterSales
    if (margin < 0 || margin > 1) return null
    // No matched trailing reconciliation. A single quarter can inform a
    // margin sensitivity, but cannot replace EBIT or a full-year sales path.
    return { ...data, margin, px: project({ ...m, marginPath: [margin] }).px }
  }

  // Sales budgets are IFRS. Intake, opening backlog and the published
  // ambitions include proportional JV figures. Compare flows only after
  // converting the sales path back to that same management scope.
  function balance(m, mid, annualIntake, annualGrowth = 0) {
    const book = m.notes.orders
    const a = book?.management
    if (!m.orderPlan || !a || book.end !== '2026-09-30' || m.date !== closeLabel ||
        ![a.sales9M, a.intake9M, a.q3Sales, a.q3Intake, a.q3Change, book.includingJVs].every(positive)) return null
    const annualised = a.intake9M / .75
    const intake = annualIntake ?? annualised
    if (!Number.isFinite(intake) || intake < 0) throw new RangeError('Check annual order intake')
    if (!Number.isFinite(annualGrowth) || annualGrowth <= -1) throw new RangeError('Check order growth')
    const conversion = a.sales9M / book.nineMonths
    const q4 = m.orderPlan.currentYear - book.nineMonths
    const sales = [q4, ...mid.rows.slice(0, m.forecastYears).map(r => r.sales)]
    if (sales.length !== m.forecastYears + 1 || sales.length < 2 || !sales.every(positive)) return null
    // Amounts in NOK millions. Ignore only arithmetic noise below one øre.
    const clean = amount => Math.abs(amount) < 1e-8 ? 0 : amount
    let closing = book.includingJVs
    const path = sales.map((amount, i) => {
      const revenue = amount * conversion
      // Q4 is one quarter at the starting pace. Apply the first full-year
      // change in 2027. Growth is in awards, never in recognised revenue.
      const orders = intake * (i ? (1 + annualGrowth) ** i : .25)
      if (!Number.isFinite(orders)) throw new RangeError('Check annual order intake and growth')
      closing = clean(closing + orders - revenue)
      // A negative balance shows a shortfall. Never cap it at zero or turn
      // it into negative reported orders in a subsequent period.
      return { year: 2026 + i, revenue, orders, closing }
    })
    const total = sum(path.map(r => r.revenue))
    const duration = m.forecastYears + .25
    const firstShortfall = path.find(r => r.closing < 0)?.year ?? null
    // Use the management scope for both balances and revenue. Even using
    // every order outstanding at the start of the final year, the remainder
    // has to be won and recognised in that year. Do not extrapolate this
    // bound if the path was already infeasible.
    const last = path.at(-1)
    const sameYear = firstShortfall == null ? Math.max(0, clean(last.revenue - path.at(-2).closing)) : null
    const required = Math.max(0, total - book.includingJVs)
    return {
      path, intake, annualGrowth, annualised, conversion, flatBook: total / duration,
      minimumPace: required / duration, priorYearPace: required / (duration - 1),
      sameYear, sameYearShare: sameYear == null || !last.orders ? null : sameYear / last.orders,
      q3Residual: a.q3Change - a.q3Intake + a.q3Sales,
      firstShortfall
    }
  }

  function deliveries(m, mid, external, project, solve) {
    const book = m.notes.orders
    const schedule = balance(m, mid)
    if (!schedule || external.length !== 2 || !external.every((r, i) =>
        r.year === 2027 + i && positive(r.sales))) return null
    const [first, second, third] = mid.rows.map(r => r.sales)
    const [alt1, alt2] = external.map(r => r.sales)
    const alternative = project({ ...m, salesPath: [alt1, alt2, third] }, {}, true)
    const demand = (y1, y2) => ({
      // Count the entire 2028+ bucket once, even in this most generous case.
      extra27: y1 - book.scheduledNext,
      beyond27: Math.max(0, y2 + third - book.scheduledLater),
      minAdditional: Math.max(0, y1 + y2 + third - book.scheduledNext - book.scheduledLater),
      // Hypothetical, conditional on repeating the 2027 net allowance.
      laterShare: (y2 - m.orderPlan.unbooked) / book.scheduledLater
    })
    const ratio = alt2 / second
    // Start both comparisons at the annualised nine-month intake. One
    // needs a year's sales available on 1 January. The other restores
    // September's book on 31 December. Reject an earlier negative balance.
    function threshold(plan, index, target) {
      const scenario = g => balance(m, plan, schedule.annualised, g)
      const rate = solve(-.2, .2, g => scenario(g).path.at(index).closing - target)
      return rate != null && scenario(rate).firstShortfall == null ? rate : null
    }
    // Both cases rejoin the same plan in 2029, so the last year's
    // sales and the initial backlog to be restored are the same.
    const rates = plan => ({
      prebookGrowth: threshold(plan, -2, schedule.path.at(-1).revenue),
      preserveGrowth: threshold(plan, -1, book.includingJVs)
    })
    return {
      schedule, base: demand(first, second), ...rates(mid),
      external: { ...demand(alt1, alt2), ...rates(alternative) },
      temporaryPx: alternative.px, ratio,
      permanentPx: project({ ...m, salesPath: [alt1, alt2, third * ratio] }).px
    }
  }

  // How much can the composition of scheduled deliveries explain? Scale the
  // gross segment buckets to their consolidated totals. Hold the residual
  // versus the trailing group EBIT margin fixed in percentage points.
  function segmentMix(m, mid, external, project) {
    const book = m.notes.orders
    const mix = external?.mix
    if (!mix || !m.orderPlan || m.date !== closeLabel || book?.end !== mix.end ||
        !mix.segments?.length || external.annual?.length !== 2 ||
        !mix.segments.every(r => [r.sales, r.nineSales, r.next, r.later].every(positive) &&
          [r.ebit, r.nineEbit].every(Number.isFinite))) return null
    const parts = mix.segments
    const total = key => sum(parts.map(r => r[key]))
    const next = total('next')
    const later = total('later')
    if (!(Math.abs(next + mix.adjustments[0] - book.scheduledNext) <= 1 &&
          Math.abs(later + mix.adjustments[1] - book.scheduledLater) <= 1)) return null
    const residual = m.margin - total('ebit') / total('sales')
    const rows = parts.map(r => ({
      name: r.name, trailing: r.sales / total('sales'), next: r.next / next,
      later: r.later / later, margin: r.nineEbit / r.nineSales
    }))
    const margin = key => sum(rows.map(r => r[key] * r.margin)) + residual
    const other = margin('trailing')
    const booked = margin('next')
    // All of 2028+ shares one bucket. To bound the possible mix in 2028,
    // allocate the required amount to higher or lower margin divisions first.
    const ordered = [...rows].sort((a, b) => a.margin - b.margin)
    function estimate(sales, i, ebit) {
      const scheduled = i ? sales - m.orderPlan.unbooked : book.scheduledNext
      const otherSales = sales - scheduled
      if (!positive(scheduled) || !positive(otherSales) || (i && scheduled > book.scheduledLater)) return null
      function limit(priority) {
        let left = scheduled
        let profit = 0
        for (const r of priority) {
          const amount = Math.min(left, r.later * book.scheduledLater)
          profit += amount * (r.margin + residual)
          left -= amount
        }
        return profit / scheduled
      }
      const group = rate => (scheduled * rate + otherSales * other) / sales
      const avg = i ? margin('later') : booked
      return {
        scheduled, otherSales, blended: group(avg),
        low: group(i ? limit(ordered) : booked),
        high: group(i ? limit([...ordered].reverse()) : booked),
        requiredOther: ebit == null ? null : (ebit - scheduled * avg) / otherSales
      }
    }
    const base = mid.rows.slice(0, 2).map((r, i) => estimate(r.sales, i))
    const comparison = external.annual.map((r, i) => estimate(r.sales, i, r.ebit))
    if (![...base, ...comparison].every(Boolean)) return null
    const px = key => project({ ...m, marginPath: base.map(r => r[key]) }).px
    return { rows, residual, other, booked, base, comparison,
      lowPx: px('low'), blendedPx: px('blended'), highPx: px('high') }
  }

  return { balance, deliveries, contracts, guidance, notices, pipeline, segmentMix }
})()
