// Browser UI. The sector files and calculation engine are independent of the DOM.
;(() => {
  const symbols = Object.keys(listings).sort()
  const root = document.querySelector('#answer')
  const field = document.querySelector('#symbol')
  const format = new Intl.NumberFormat('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const num = value => value == null ? '—' : format.format(value)
  const pct = value => value == null ? '—' : num(100 * value) + '%'
  const pp = value => num(100 * value) + ' pp'
  const quote = value => value > 0 ? num(value) : 'Uncovered'
  const difference = (value, price) => value > 0 ? pct(value / price - 1) : '—'

  function table(head, rows, highlight) {
    const headers = head.map(label => `<th scope="col">${label}</th>`).join('')
    const body = rows.map((row, i) => '<tr>' + row.map((value, j) =>
      `<td${highlight?.(i, j) ? ' class="active"' : ''}>${value}</td>`).join('') + '</tr>').join('')
    return `<div class="scroll"><table><thead><tr>${headers}</tr></thead><tbody>${body}</tbody></table></div>`
  }

  function growthReading(growth, value, currency) {
    return pct(growth) + ' · ' + (value > 0 ? num(value) + ' ' + currency : 'Uncovered')
  }

  function growthPanel(inputs, { mid, checks }) {
    if (!checks.growthTest) return '<p class="muted">The company has separate sales milestones beyond year three. A single growth rate cannot represent both targets. Use the scenario controls below to shift the full outlook.</p>'
    const { initialGrowth, price, ccy } = inputs
    const { points, crossings } = checks.growthTest
    const reading = growthReading(initialGrowth, mid.px, ccy)
    const min = points[0].growth
    const max = points.at(-1).growth
    const ceiling = Math.max(price, mid.px, ...points.map(p => p.px)) * 1.07
    const x = g => (g - min) / (max - min) * 100
    const y = px => 100 * (1 - px / ceiling)
    const line = points.map(p => `${x(p.growth).toFixed(3)},${y(p.px).toFixed(3)}`).join(' ')
    const description = crossings.length
      ? `At the base margins and financing, the model reaches the reference price at ${crossings.map(r => `<b>${pct(r.growth)}</b>`).join(' and ')} annual growth.`
      : 'The scan found no growth rate in this range that explains the price with the current margins and financing.'
    return `<details id="growth-test">
      <summary>Sales growth behind the price</summary>
      <div class="grid">
        <div>
          <div class="row muted"><span>${ccy} per share</span><span class="price-key">Reference ${num(price)}</span></div>
          <div class="curve" data-ceiling="${ceiling}" aria-hidden="true">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none">
              <polygon points="0,100 ${line} 100,100" fill="#d8ece1" fill-opacity=".7"/>
              <polyline points="${line}" fill="none" stroke="#11644f" stroke-width="2.5" vector-effect="non-scaling-stroke"/>
              <path d="M0 ${y(price)}H100" stroke="#9a551e" stroke-width="2" stroke-dasharray="6 4" vector-effect="non-scaling-stroke"/>
            </svg>
            <span class="muted">${num(ceiling)}</span>
            ${crossings.map(r => `<i style="left:${x(r.growth)}%;top:${y(price)}%"></i>`).join('')}
            <i id="growth-point" style="left:${x(initialGrowth)}%;top:${y(mid.px)}%"></i>
          </div>
          <div class="row muted" aria-hidden="true"><span>−50%</span><span>0%</span><span>50%</span><span>100%</span></div>
          <label for="growth-probe">Annual growth <output for="growth-probe">${reading}</output></label>
          <input id="growth-probe" type="range" min="${min * 10000}" max="${max * 10000}" step="1" value="${Math.round(initialGrowth * 10000)}" aria-valuetext="${reading}">
        </div>
        <div>
          <p>${description}</p>
          ${crossings.length ? table(['Growth', `Year 3 sales (${ccy} m)`], crossings.map(r =>
            [pct(r.growth), num(r.year3Sales)])) : ''}
          <p class="muted">The green line shows value per share as sales growth changes for years 1–3. Investment adjusts to fund that growth. Extra sales can reduce value when the cash cost of expansion is high.</p>
          <p class="muted">The scan checks −50% to 100% in half-point steps, then refines each crossing. Changes here leave the base case untouched.</p>
        </div>
      </div>
    </details>`
  }

  function connectGrowthPanel(inputs) {
    const slider = root.querySelector('#growth-probe')
    if (!slider) return
    const point = root.querySelector('#growth-point')
    const output = root.querySelector('#growth-test output')
    const ceiling = Number(point.parentElement.dataset.ceiling)
    slider.addEventListener('input', () => {
      const growth = slider.valueAsNumber / 10000
      const { px } = DCF.project(inputs, { growth: growth - inputs.initialGrowth })
      point.style.left = 100 * (slider.valueAsNumber - slider.min) / (slider.max - slider.min) + '%'
      point.style.top = 100 * (1 - px / ceiling) + '%'
      output.textContent = growthReading(growth, px, inputs.ccy)
      slider.setAttribute('aria-valuetext', output.textContent)
    })
  }

  function cashTest({ conversion }) {
    const { model, required, observed, sample } = conversion
    return `<details class="cash-check">
      <summary>Cash flow per unit of sales</summary>
      <p>The reference price requires a constant free cash flow margin of <b>${pct(required)}</b>. The model’s discounted cash flows are equivalent to <b>${pct(model)}</b> of sales.</p>
      <p>For both figures, divide enterprise value by the present value of forecast sales, including continuing sales after the final year. A higher margin means more revenue must turn into free cash after reinvestment.</p>
      ${observed == null ? '' : `<p>The historical cash margin after adjusting for interest and stock-based pay was <b>${pct(observed)}</b> at the median of ${sample} fiscal years. Different growth rates, investment needs and financing make this an approximate comparison.</p>`}
    </details>`
  }

  function analystPanel(m, mid, targets, drivers) {
    if (!targets) return ''
    const { primary, second, multiples, opinion, dividend } = targets
    const pairs = opinion?.pairs
    const date = iso => new Intl.DateTimeFormat('en-GB', {
      day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'
    }).format(new Date(iso))
    const source = r => `<a href="${r.source.url}">${r.provider}</a> · ${date(r.source.collected)}`
    const comparison = r => [
      [r.provider + ' · ' + r.count + ' analysts', ...[r.low, r.mean, r.high].map(num)],
      ['Discounted for comparison', ...[r.pvLow, r.pvMean, r.pvHigh].map(num)]
    ]
    const rows = [primary, second].filter(Boolean)
    return `<details id="analyst-comparison">
      <summary>Analyst ratings, price targets and present value</summary>
      ${opinion ? `<p><a href="${opinion.url}">Yahoo Finance · ${date(opinion.date)}</a> reported a <b>${opinion.label}</b> rating. ${opinion.ratings
        ? `In a <a href="${opinion.sampleUrl}">partial archive</a>, the latest rating from each firm within 90 days of the close gives <b>${opinion.ratings.Buy} positive, ${opinion.ratings.Hold} neutral and ${opinion.ratings.Sell} negative</b>.${opinion.literalBuys == null ? '' : ` ${opinion.literalBuys} explicitly used Buy or Strong Buy. Other positive calls include Overweight and Outperform.`} The ratings and target counts cover different samples. <a href="reviews/2026-12-20-ratings.csv" download>Firms and dates (CSV)</a>`
        : 'The source gives no breakdown by firm. The target count below does not tell us how many analysts recommended buying.'}</p>` : ''}
      ${pairs ? `<p>We matched ratings and targets by firm, analyst and day. Of ${pairs.total} matched ${pairs.total === 1 ? 'target' : 'targets'}, ${pairs.higher} exceeded the ${num(m.price)} close${pairs.higher ? ` and ${pairs.positive} of those carried a positive rating` : ''}. The archive confirms a 12-month horizon for ${pairs.year} of the ${pairs.total}. The table uses separate provider averages.</p>` : ''}
      <p>Our DCF of <b>${num(mid.px)} ${m.ccy}</b> falls ${primary.position.toLowerCase()} the discounted range from ${primary.provider}. The discounted average is <b>${num(primary.pvMean)} ${m.ccy}</b> per share.</p>
      <p>${primary.assumed ? 'We assume a 12-month horizon for the aggregate targets below. The underlying reports and their exact dates are unavailable.' : 'The first source reports 12-month targets. We assume the same horizon for the second source.'} We divide each target by one plus the starting cost of equity (${pct(m.equityCost)}). This calculation excludes dividends. It checks the size of the difference and has no effect on the DCF.</p>
      ${m.distribution && primary.source.collected < m.distribution.announced ? `<p>The targets predate the confirmed ${m.distribution.name} distribution. Their treatment of that entitlement is unknown. Adding the shares to the targets could double count the holding.</p>` : ''}
      ${table([m.ccy + ' per share', 'Low', 'Mean', 'High'], rows.flatMap(comparison), (i, j) => i === 1 && j === 2)}
      <p>Relative to the ${num(m.price)} close, the mean target is <b>${difference(primary.mean, m.price)}</b>, its discounted equivalent is <b>${difference(primary.pvMean, m.price)}</b>, and the DCF is <b>${difference(mid.px, m.price)}</b>. A present value gap alone gives no timeline for a price move.</p>
      ${primary.cashToParity > 0 ? `<p class="muted">At the mean target, shareholders would also need a cash payment of ${m.ccy} ${num(primary.cashToParity)} per share at the end of the period to earn the assumed cost of equity. This break-even amount is separate from any dividend forecast.</p>` : ''}
      ${dividend ? `<p class="muted">If the <a href="${dividend.url}">annual dividend rate on ${date(dividend.date)}</a> of ${m.ccy} ${num(dividend.amount)} were paid once at year end, the mean target plus that cash would be worth <b>${m.ccy} ${num(dividend.pv)}</b> today (${difference(dividend.pv, m.price)} versus the close). The rate may include past or special payments. Future dividends are uncertain.</p>` : ''}
      <h3>Would higher sales close the gap?</h3>
      ${table(['One change at a time', m.ccy + ' / share'], [
        ['Base DCF', num(mid.px)], ['Sales +5% in year 2, +10% from year 3', quote(drivers.sales)],
        ['Exit EBIT margin +2 percentage points', quote(drivers.margin)],
        ['WACC −1 percentage point in every year', quote(drivers.rate)]
      ], (i, j) => i === 0 && j === 1)}
      <p>Extra sales add ${m.ccy} ${num(drivers.profit)} in discounted after-tax operating profit per share and require ${num(drivers.spending)} in extra investment. ${drivers.spending > drivers.profit ? 'The added investment costs more than the additional earnings are worth. Check incremental margins and the budget per new sale.' : 'The difference is the net contribution of those sales.'}</p>
      <p class="muted">Year one sales and growth rates after year three stay fixed. The comparison includes continuing profit and reinvestment. The tests use different units and carry no probability weights.</p>
      <p class="muted">Snapshot dates · ${rows.map(source).join(' · ')}. These sources can include the same analysts. Estimates can predate collection or change after the close. A target range has no stated probability.</p>
      ${multiples ? `<h3>How much is the market paying for earnings?</h3>
        <p>At estimated forward earnings of NOK ${num(multiples.eps)} per share, the close represents ${num(m.price / multiples.eps)}× earnings. Our DCF implies <b>${num(multiples.model)}×</b> and the discounted analyst average implies <b>${num(multiples.comparison)}×</b>. The median across ${Object.keys(multiples.ratios).length} European peers was ${num(multiples.median)}×.</p>
        <p class="muted"><a href="${multiples.url}">Peer group and earnings estimate</a> · ${date(multiples.collected)}. Different growth, product mix, financial years and earnings adjustments can justify different multiples. The provider leaves the earnings period unspecified.</p>` : ''}
    </details>`
  }

  function transitionPanel(m, mid, checks) {
    const test = checks.transition
    if (!test || mid.enterprise <= 0 || mid.equity <= 0) return ''
    const year = m.forecastYears + 1
    const constant = m.rate === m.finalRate
    const header = ['Sales path', 'Year ' + year + ' growth', 'Base WACC path']
    const rows = [
      ['Base case', pct(test.next), quote(mid.px)],
      ['No history cap', pct(test.relaxedNext), quote(test.relaxedPx)]
    ]
    if (!constant) {
      header.push('Fixed WACC')
      rows[0].push(quote(checks.persistentRiskPx))
      rows[1].push(quote(test.combinedPx))
    }
    return `<details id="transition-test">
      <summary>Growth after year ${year - 1}${constant ? '' : ' and the cost of capital'}</summary>
      <p>Sales growth falls from ${pct(test.previous)} to ${pct(test.next)} in year ${year}. We use past ${m.history?.salesCagr == null ? 'industry' : 'company'} growth to limit the starting point of the slowdown. Removing that limit gives ${pct(test.relaxedNext)} in year ${year}.</p>
      ${table(header, rows, (i, j) => i === 0 && j === 2)}
      <p class="muted">Values per share in ${m.ccy}. Both paths fund expansion and end at ${pct(m.stableGrowth)} growth. The sector and return on new investment still limit growth to ${pct(m.capacityLimit)} during the transition. ${constant ? 'WACC stays at ' + pct(m.rate) + '.' : 'The base cost of capital moves from ' + pct(m.rate) + ' to ' + pct(m.finalRate) + '. The final column holds the starting rate fixed indefinitely.'}</p>
    </details>`
  }

  function investmentPanel(m, evidence) {
    if (!evidence) return ''
    const { accn, end, cash, liquid, separate, perShare, px, label } = evidence
    const report = `https://www.sec.gov/Archives/edgar/data/${m.filings.cik}/${accn.replaceAll('-', '')}/${accn}-index.htm`
    return `<details id="investment-check">
      <summary>Which investments are already in cash?</summary>
      <p>On <a href="${report}">${end}</a>, cash of USD ${num(cash)}m plus liquid securities of ${num(liquid)}m totalled ${num(cash + liquid)}m. That agrees with the model’s ${num(m.cash)}m to rounding.</p>
      <p>${label} ${separate ? `At the reported carrying amount of USD ${num(separate)}m, these assets would add <b>USD ${num(perShare)}</b> per share and bring the estimate to USD ${num(px)}. The base case excludes this separate balance. A sale may involve taxes, restrictions, further funding commitments or a change in operating relationships.` : 'Adding those securities again would overstate equity.'}</p>
    </details>`
  }

  function distributionPanel({ distribution: d, shares, ccy, name }) {
    if (!d) return ''
    return `<details id="distribution">
      <summary>${d.name} shares add ${ccy} ${num(d.value / shares)} per ${name} share</summary>
      <p>The <a href="${d.source}">distribution announced on ${d.announced}</a> was still attached to the Oslo shares on ${d.quoted}. Buyers from the Oslo ex-date (${d.exDate}) receive no entitlement.</p>
      <p>${(d.stakeShares * 1e6).toLocaleString('en-GB')} shares × <a href="${d.priceSource}">${d.currency} ${num(d.quote)} per ${d.symbol} share</a> × <a href="${d.fx.source}">${d.fx.rate} ${ccy} per ${d.currency}</a> = ${ccy} ${num(d.value)}m. Divide by ${num(shares)}m shares outstanding.</p>
      <p>The stake sits outside cash and operating income. We include it once in other net assets. The mark uses the US close and a same-day exchange rate, at different times from the Oslo close. It is gross of individual taxes, transaction costs and any delay to delivery.</p>
      ${d.nav == null ? '' : `<p class="muted">${name} reported <a href="${d.navSource}">net asset value of about ${ccy} ${num(d.nav)} per share on ${d.navDate}</a>, including ${d.name}. This older fleet valuation is a separate comparison and provides no floor for the DCF.</p>`}
    </details>`
  }

  function fleetPanel(m, test) {
    if (!test) return ''
    const { fx, years, low, high, average, required, third, px } = test
    return `<details id="fleet-check">
      <summary>What annual operating profit would support the price?</summary>
      <p>At zero growth, the closing price requires <b>${fx.from} ${num(required)}m</b> of annual operating profit. This check bypasses the distinction between revenue and freight earnings after voyage costs.</p>
      ${table(['Operating profit', fx.from + ' m'], [
        ['Lowest reported year', num(low)], ['Highest reported year', num(high)],
        [years + '-year average', num(average)], ['Year 3 of the DCF', num(third)],
        ['Required at zero growth', num(required)]
      ])}
      <p>${px == null ? 'The period average is non-positive.' : `If the historical average lasted indefinitely, the result would be ${m.ccy} ${quote(px)} per share.`} Fleet size, charter terms and freight rates change. These ${years} fiscal years may miss part of the shipping cycle. See the annual reports below for individual years.</p>
      <p class="muted">Assume maintenance spending equals depreciation, unchanged working capital, tax of ${pct(m.initialTax)} and WACC of ${pct(m.rate)}. Convert at <a href="${fx.source}">${fx.rate} ${fx.to} per ${fx.from} on ${fx.date}</a>. Cash, debt and other net assets enter once. This is a separate earnings check and does not value the vessels individually.</p>
    </details>`
  }

  function fiscalPanel(m, mid, test) {
    if (!test) return ''
    const year = m.filings.annual.at(-1)
    return `<details id="fiscal-basis">
      <summary>When does the three-year growth forecast start?</summary>
      <p>The snapshot gives a growth rate without a confirmed starting period. We apply it to the last twelve months. If the rate starts at the previous fiscal year, part of that growth may have happened already.</p>
      ${table(['Starting period', 'Year 3 sales (m)', m.ccy + ' / share'], [
        ['Trailing to ' + m.history.end, num(mid.rows[2].sales), quote(mid.px)],
        ['Fiscal year to ' + year.end, num(test.rolling), quote(test.px)]
      ], (i, j) => i === 0 && j === 2)}
      <p>Starting from ${m.ccy} ${num(year.sales)}m gives a fiscal year 3 estimate of ${num(test.target)}m. To compare the same rolling period, we use ${pct(test.share)} of the next year’s sales and the remainder from fiscal year 3. The share follows last year’s seasonality. Year 4 growth stays at ${pct(test.nextGrowth)}.</p>
      <p class="muted">The alternative spreads ${pct(test.growth)} annual growth over three years from current sales and recalculates investment. Later growth rates, margins and discount rates stay fixed. The provider’s fiscal dates would settle which starting point applies.</p>
    </details>`
  }

  function maturityPanel(m, mid, test) {
    if (!test) return ''
    const change = test.premium === 0
      ? 'New investment just earns its cost of capital. Growth at that return adds no value beyond maintaining current earnings at maturity.'
      : `At the assumed return, growth after year ${m.years} ${test.premium > 0 ? 'adds' : 'costs'} <b>${m.ccy} ${num(Math.abs(test.premium))} per share</b> compared with earning the cost of capital on new projects.`
    return `<details id="maturity-test">
      <summary>What does long-term growth add?</summary>
      <p>${change} Each case keeps the earnings reached in year ${m.years} intact.</p>
      <p>Growing at ${pct(mid.stableGrowth)} with a ${pct(mid.stableReturn)} return on new capital requires reinvesting <b>${pct(test.reinvestment)}</b> of after-tax operating profit. The long-term cost of capital is ${pct(m.finalRate)}.</p>
      ${test.premium === 0 ? '' : table(['Return on new projects after year ' + m.years, m.ccy + ' / share'], [
        [pct(m.finalRate) + ' from the start', quote(test.neutralPx)],
        [pct(mid.stableReturn) + ' for 5 years, then ' + pct(m.finalRate), quote(test.fivePx)],
        [pct(mid.stableReturn) + ' for 10 years, then ' + pct(m.finalRate), quote(test.tenPx)],
        [pct(mid.stableReturn) + ' indefinitely · base', quote(mid.px)]
      ], (i, j) => i === 3 && j === 1)}
      <p>Even if future growth required zero additional capital from year ${m.years} onward, the value would be <b>${m.ccy} ${num(test.limitPx)}</b> per share.${test.aboveLimit ? ' The closing price is higher. Explaining the gap requires changing another assumption as well.' : ''}</p>
      <p class="muted">This limit holds the profit path and discount rates fixed. The first investment affected funds year ${m.years + 1}. Existing projects keep their earnings. Actual projects may also face falling margins or higher replacement costs.</p>
    </details>`
  }

  function overview(inputs, { mid, bear, bull, implied, checks }) {
    const { ticker, ccy, price, years, margin, rate, initialGrowth, exitMargin, sector, history, sales, industry } = inputs
    const third = mid.rows[2]
    const gap = mid.px / price - 1
    const warnings = []
    if (mid.equity <= 0) {
      warnings.push(`Net claims exceed operating value by ${num(-mid.equity)} million ${ccy}. A group DCF cannot establish what shareholders would recover.`)
    } else if (mid.enterprise > 0 && Math.abs(gap) >= .50) {
      warnings.push('The model differs from the reference price by at least 50%. Review the assumptions before interpreting this gap.')
    }
    const range = checks.targets?.primary
    if (range && range.position !== 'Inside') {
      warnings.push(`The estimate is ${range.position.toLowerCase()} the discounted analyst range of ${num(range.pvLow)}–${num(range.pvHigh)} ${ccy}. See the separate sales, margin and WACC tests below.`)
    }
    if (checks.quarters?.status === 'Review') {
      warnings.push('The quarterly figures differ from the operating inputs. See the quarterly cross-check below.')
    }
    if (Math.abs(third.sales / sales - 1) > .75 && initialGrowth < 0) {
      warnings.push(`The outlook implies a ${pct(1 - third.sales / sales)} sales decline in three years. Check the forecast period and revenue definition.`)
    }
    if (mid.enterprise <= 0) warnings.push('Discounted operations have no positive value under these assumptions. Any remaining equity comes from net assets. Review investment needs and the margin recovery path.')
    else if (mid.forecastPV < 0) warnings.push(`The first ${years} years have negative combined present value. All positive enterprise value comes from later cash flows.`)
    else if (mid.terminal > .8 * mid.enterprise) warnings.push(`Cash flows beyond year ${years} account for ${pct(mid.terminal / mid.enterprise)} of enterprise value.`)
    if (price < Math.min(bear.px, bull.px) || price > Math.max(bear.px, bull.px)) {
      warnings.push('The reference price falls outside the bear and bull cases.')
    }
    const peak = history?.peakMargin
    const requiredMargin = implied == null
      ? 'No exit margin from 0% to 100% can explain the price under this sales and investment model.'
      : `An exit margin of <b>${pct(implied)}</b> would explain the price, against ${pct(exitMargin)} in the model.${peak == null ? '' : ` The highest available annual margin was ${pct(peak)}.`}`
    const requiredRate = checks.requiredRate == null
      ? 'The model found no unique discount rate within the tested range.'
      : `Keeping the base cash flows unchanged would require a constant WACC of <b>${pct(checks.requiredRate)}</b>. The model ${rate === inputs.finalRate ? `uses ${pct(rate)}` : `starts at ${pct(rate)} and ends at ${pct(inputs.finalRate)}`}.${checks.requiredRate < inputs.rf ? ' That is below the assumed risk-free rate.' : ''}`
    return `
      <section class="signal">
        <div><small>${mid.enterprise <= 0 && mid.equity > 0 ? 'Asset residual' : 'DCF value'}</small><strong>${quote(mid.px)}</strong></div>
        <div><small>Closing price</small><strong>${num(price)}</strong></div>
        <div><small>Present value gap</small><strong>${mid.enterprise > 0 ? difference(mid.px, price) : '—'}</strong></div>
        <div><small>Initial WACC</small><strong>${pct(rate)}</strong></div>
        <p class="muted">Per share in ${ccy} on ${inputs.date}. ${mid.enterprise > 0 && mid.equity > 0 ? 'The gap compares present value with the closing price on that date using (DCF value − close) / close.' : 'The present value of operations or equity is non-positive, so no percentage gap is shown.'} This does not predict a one-year price change.</p>
      </section>
      <section class="review">
        <h2>What drives the estimate</h2>
        ${warnings.length ? `<div class="warning">${warnings.join(' ')}</div>` : ''}
        <div class="grid">
          <div>
            <h3>Operating outlook</h3>
            <p>Compound annual growth of <b>${pct(initialGrowth)}</b> takes sales to ${num(third.sales)} million ${ccy} in year 3, or ${num(third.sales / sales)}× today’s base. The operating margin ${Math.abs(margin - exitMargin) < .00001 ? `stays at ${pct(margin)}` : `moves from ${pct(margin)} to ${pct(exitMargin)} by year ${inputs.marginYears}`}.</p>
            <p class="muted">${inputs.orderPlan ? 'Year one follows the order book. This three-year rate compares trailing sales through September with the 2029 sales ambition.' : inputs.guidance
              ? `Year one uses <a href="${inputs.guidance.source}">management’s 2027 sales guidance</a> at NOK ${num(inputs.guidance.first / 1000)}bn. Year two bridges to the original year-three forecast. See the order book check below.` : sector.explanation}</p>
            ${checks.benchmarkPx == null ? '' : `<p>Using historical ${industry.name.toLowerCase()} sales growth of ${pct(industry.growth)} for the first three years gives <b>${quote(checks.benchmarkPx)}</b> per share. Margins and financing stay fixed.</p>`}
          </div>
          <div>
            <h3>What would justify the price?</h3>
            <p>${requiredMargin}</p><p>${requiredRate}</p>
            <p class="muted">These reverse DCF tests change one assumption at a time. The price never sets the base case.</p>
          </div>
        </div>
        ${distributionPanel(inputs)}
        ${contractPanel(inputs, checks)}
        ${noticePanel(inputs, checks)}
        ${fleetPanel(inputs, checks.fleet)}
        ${analystPanel(inputs, mid, checks.targets, checks.drivers)}
        ${investmentPanel(inputs, checks.investments)}
        ${fiscalPanel(inputs, mid, checks.fiscalBasis)}
        ${transitionPanel(inputs, mid, checks)}
        ${maturityPanel(inputs, mid, checks.maturity)}
        ${growthPanel(inputs, { mid, checks })}
        ${cashTest(checks)}
        ${mixReview(inputs, checks.mix)}
        <p class="watch"><b>What to check</b> · ${reviewFocus[ticker] ?? sector.watch}</p>
      </section>`
  }

  function sensitivity(inputs, { mid, bear, bull, checks, sim }) {
    const { rate, stableGrowth, growthBand, marginBand, years, ccy, price } = inputs
    const shocks = ['±' + pp(growthBand), '±' + pp(marginBand), '±20%', '±1 pp']
    const bands = [bear, mid, bull].map((v, i) => [
      ['Bear', 'Base', 'Bull'][i], pct(v.exitMargin), quote(v.px), v.enterprise > 0 ? difference(v.px, price) : '—'
    ])
    const life = checks.life
    return `
      <section>
        <h2>Scenarios and sensitivity</h2>
        <div class="grid">
          <div>
            ${table(['Case', 'Exit margin', 'Value', 'vs price'], bands)}
            <p class="muted"><b>5,000 simulations</b> · P5 ${quote(sim[249])} · Median ${quote((sim[2499] + sim[2500]) / 2)} · P95 ${quote(sim[4749])}</p>
          </div>
          <div id="matrix">
            ${table(['Growth ↓ / Initial WACC →', ...[-.01, 0, .01].map(d => pct(rate + d))],
              checks.sensitivity.map((row, i) => [pct(stableGrowth + (i - 1) * .005), ...row.map(quote)]),
              (i, j) => i === 1 && j === 2)}
            <p class="muted">Per share in ${ccy}. Rows change long-term growth. Columns shift every year’s WACC by the same amount. The outlined value is the base case.</p>
          </div>
        </div>
        ${life ? `<h3>Production life</h3>
          ${table([...life.map(r => r.years + ' years'), 'Continuing'], [[...life.map(r => quote(r.px)), quote(mid.px)]])}
          <p class="muted">Operating years from today. Each finite case ends production and cancels the last expansion budget. Residual asset proceeds and closure costs are excluded. Actual reserve lives require field-level data.</p>` : ''}
        <details>
          <summary>Change one input at a time</summary>
          ${table(['Driver', 'Change', 'Lower input', 'Higher input'], checks.stress.map((r, i) =>
            [r.name, shocks[i], quote(r.low), quote(r.high)]))}
          <p class="muted">Each column shows a per-share value. A higher investment budget uses more cash. The same sales forecasts and returns apply wherever the tested input allows.</p>
          ${table(['Alternative assumption', 'Value'], [
            ...(checks.unfundedPx == null ? [] : [['Year 1 growth still needs funding today', quote(checks.unfundedPx)]]),
            ['Current after-tax profit forever, zero growth', quote(checks.noGrowth)],
            ['New capital earns WACC after year ' + years, quote(checks.neutralPx)],
            ['Operations end after year ' + years, quote(checks.noTerminal)]
          ])}
          <p class="muted">${checks.unfundedPx == null ? '' : 'The first test pays for year-one expansion today. '}Zero growth keeps current profit and tax fixed with no net reinvestment. The final two cases change the last investment to reflect what follows it. Uncovered means that the model leaves no positive value for shareholders.</p>
        </details>
        <details>
          <summary>How to read the scenarios</summary>
          <p>Bear and bull combine sales growth ±${pp(growthBand)}, exit margin ±${pp(marginBand)}, investment ±20%, WACC ±1 pp and stable growth ±0.5 pp. Demand and margin move together. Higher demand comes with lower WACC and less capital per additional sale in the bull case.</p>
          <p>The growth band is at least 3 percentage points (pp), or the median absolute deviation of annual growth when larger. The margin band is the larger of 15% of the exit margin and the median absolute annual margin change, bounded by 0–100% margins.</p>
          <p>Simulations use uniform shocks. Half the margin shock follows sales growth. The percentiles describe sensitivity to these choices. They have no backtested probability interpretation.</p>
        </details>
      </section>`
  }

  function scenarioLab(inputs) {
    const { initialGrowth, exitMargin, rate, stableGrowth, stableReturn, ccy, outlook } = inputs
    const controls = [
      ['growth', 'Sales CAGR (3 years)', initialGrowth, Math.max(.10, inputs.growthBand)],
      ['exitMargin', 'Exit EBIT margin', exitMargin, Math.max(.10, inputs.marginBand)],
      ['investment', 'Investment vs base', 0, .50],
      ['rate', 'Initial WACC', rate, .02],
      ['stableGrowth', 'Long-term growth', stableGrowth, .01],
      ['stableReturn', 'Long-term return on new capital', stableReturn, .10]
    ]
    // Integer basis point deltas keep the exact unrounded base case at zero.
    const sliders = controls.map(([key, label, base, width]) => {
      // Keep the return above even the largest growth setting.
      const min = key === 'stableReturn' ? -Math.floor(10000 * Math.min(width, base - stableGrowth - .0101))
        : key === 'exitMargin' ? -Math.floor(10000 * Math.min(base, width)) : -Math.round(10000 * width)
      const max = key === 'exitMargin' ? Math.floor(10000 * Math.min(1 - base, width)) : Math.round(10000 * width)
      return `<label for="tune-${key}"><output for="tune-${key}">${pct(base)}</output>${label}</label>
        <input type="range" id="tune-${key}" min="${min}" max="${max}" step="1" value="0">`
    }).join('')
    return `<section id="lab">
      <details><summary>Test your own assumptions</summary>
        <div class="grid">
          <div class="sliders">${sliders}</div>
          <div class="dark">
            <small>Custom value · ${ccy} per share</small>
            <strong id="custom-value" aria-live="polite"></strong>
            <div class="row"><span>Base case</span><b id="base-value"></b></div>
            <div class="row"><span>Year 3 sales (m)</span><b id="custom-sales"></b></div>
            <div class="row"><span>Year 1 FCFF (m)</span><b id="custom-flow"></b></div>
            <div class="row"><span>Long-term reinvestment</span><b id="custom-reinvestment"></b></div>
            <div class="row"><span>Return less WACC at maturity</span><b id="custom-spread"></b></div>
            <p class="muted">Adjustments apply only to this comparison. The original estimate stays visible above.</p>
            <button type="button" id="reset-model">Reset to base</button>
          </div>
        </div>
        <p class="muted">Sales growth covers the first three years${outlook.length ? ' and shifts the extra forecast years by the same number of percentage points' : ''}. WACC changes shift the entire discount rate path. The investment adjustment fades as the return on new capital determines the long-term budget. Reinvestment as a share of after-tax profit equals growth divided by that return.</p>
      </details>
    </section>`
  }

  function connectLab(inputs, result) {
    const panel = root.querySelector('#lab')
    const sliders = panel.querySelectorAll('input')
    const set = (id, value) => { panel.querySelector('#' + id).textContent = value }
    set('base-value', quote(result.mid.px))
    function update() {
      const shocks = {}
      for (const slider of sliders) {
        const key = slider.id.slice(5)
        const delta = slider.valueAsNumber / 10000
        const base = { growth: inputs.initialGrowth, investment: 0 }[key] ?? inputs[key]
        const display = pct(base + delta)
        slider.previousElementSibling.querySelector('output').textContent = display
        slider.setAttribute('aria-valuetext', display)
        shocks[key] = key === 'exitMargin' ? base + delta : delta
      }
      try {
        const trial = DCF.project(inputs, shocks, true)
        set('custom-value', quote(trial.px))
        set('custom-sales', num(trial.rows[2].sales))
        set('custom-flow', num(trial.rows[0].cashFlow))
        set('custom-reinvestment', pct(trial.stableGrowth / trial.stableReturn))
        set('custom-spread', pp(trial.stableReturn - trial.rows.at(-1).rate))
      } catch (error) {
        set('custom-value', 'Check inputs')
        set('custom-sales', '—')
        set('custom-flow', '—')
        set('custom-reinvestment', '—')
        set('custom-spread', '—')
      }
    }
    panel.addEventListener('input', update)
    panel.querySelector('button').addEventListener('click', () => {
      for (const slider of sliders) slider.value = '0'
      update()
    })
    update()
  }

  function cycleCheck({ history }, { historicalPx }) {
    if (history?.cycleMargin == null) return ''
    const stress = historicalPx == null ? 'A non-positive or unsupported margin is excluded from the perpetuity test.'
      : `Using this as the exit margin gives <b>${quote(historicalPx)}</b> per share at the model’s sales growth and WACC.`
    return `<p>Five years of operating profit divided by five years of sales gives a margin of <b>${pct(history.cycleMargin)}</b>. ${stress} Reported profits may include one-off items.</p>`
  }

  function osloAccounts(inputs, checks) {
    const { history, esef, ccy, equityCost } = inputs
    const annual = esef.annual
    const lines = annual.map(r => {
      const url = `https://filings.xbrl.org/${esef.lei}/${r.end}/ESEF/${r.source}/reports/ixbrlviewer.html`
      return [`<a href="${url}" target="_blank" rel="noopener">${r.end}</a>${r.flag ? ' *' : ''}`, r.ccy,
        num(r.sales), num(r.operating), pct(r.operating != null && r.sales > 0 ? r.operating / r.sales : null),
        num(r.finance), num(r.income), num(r.owners), num(r.cfo), num(r.investing)]
    })
    const basis = history
      ? `Sales grew at ${pct(history.salesCagr)} compounded over four years in ${annual[0].ccy}. Only ratios enter the operating model in ${ccy}.`
      : (esef.scope ?? 'The reports lack five comparable years of sales in one currency under a consistent revenue definition. The model uses the regional growth benchmark for the transition limit.')
    return `<section>
      <h2>Annual reports</h2>
      <p>${basis} Trailing results are kept separate from these fiscal years.</p>
      ${cycleCheck(inputs, checks)}
      ${checks.ownerPx == null ? '' : `<p><b>Parent earnings check</b> · Average annual profit attributable to shareholders was ${num(checks.ownerEarnings)} million ${ccy}. If the full amount were distributable indefinitely with no growth, discounting at the ${pct(equityCost)} cost of equity would give ${num(checks.ownerPx)} per current share.</p>
        <p class="muted">Interest and minority claims are already reflected in this check. It makes no further debt deduction. Accounting profit may differ materially from distributable cash.</p>`}
      <details><summary>View ${lines.length} ESEF reports and financial statements</summary>
        ${table(['Year ended', 'Currency', 'Sales', 'Operating profit', 'Margin', 'Finance costs', 'Profit', 'Parent profit', 'Operating CF', 'Investing CF'], lines)}
        <p class="muted">Millions in the stated reporting currency. Each date links to its filed annual report. Parent profit is the amount attributable to owners of the parent. Investing cash flow includes asset sales and acquisitions. It cannot stand in for capital spending. A dash means unavailable.${annual.some(r => r.flag) ? ' * The source flagged a filing issue. No five-year calculation uses this row.' : ''}</p>
      </details>
    </section>`
  }

  function obligationDetails(inputs, link) {
    const { bridge, debt, snapshotDebt } = inputs
    if (!bridge) return `<p class="muted">Debt remains at the snapshot amount. The available filings do not fully reconcile borrowing and lease components for this period. Check whether operating leases also appear in debt.</p>`
    const { current, nonCurrent, operatingLeases, financeLeases, otherBorrowings, preferred, minorities } = bridge
    return `<details><summary>Borrowings and lease reconciliation</summary>
      <p>USD millions · ${link(bridge.accn, bridge.end)}. Operating rent reduces operating profit. Counting the same lease liability again as financial debt would lower the equity estimate twice.</p>
      ${table(['Component', 'Amount'], [
        ['Current borrowings', num(current)], ['Long-term borrowings', num(nonCurrent)],
        ...(financeLeases ? [['Finance leases', num(financeLeases)]] : []),
        ...(otherBorrowings ? [['Other financing obligations', num(otherBorrowings)]] : []),
        ['Debt used in DCF', num(debt)], ['Operating leases', num(operatingLeases)],
        ['Reconstructed total', num(debt + operatingLeases)], ['Snapshot debt', num(snapshotDebt)],
        ...(preferred ? [['Preferred capital', num(preferred)]] : []),
        ...(minorities ? [['Minority interests', num(minorities)]] : [])
      ])}
      <p class="muted">Borrowings plus identified operating leases agree with the snapshot to within USD 5 million. Finance leases remain in debt.${inputs.otherClaims ? ' The book amounts of other investor claims are deducted separately in other net assets.' : ''}</p>
    </details>`
  }

  function recentResults({ filings, history }, checks) {
    if (history.recentMargin == null) return ''
    return `<details><summary>Last four quarters and margin trend</summary>
      ${table(['Quarter ended', 'Sales', 'Operating profit', 'Margin'], filings.quarters.map(r =>
        [r.end, num(r.sales), num(r.operating), pct(r.operating / r.sales)]))}
      <p>The latest two quarters together earned an operating margin of ${pct(history.recentMargin)}.
      ${checks.recentPx == null ? '' : `Using this as the exit margin gives ${quote(checks.recentPx)} per share.`}
      Seasonality and one-off costs can affect a six-month comparison.</p>
      <p class="muted">USD millions. The sum of the quarters agrees with the trailing accounts within USD 2 million of rounding.</p>
    </details>`
  }

  function mixReview(m, mix) {
    if (!mix) return ''
    const { source, accn, lines, initial, final, keepPx, shiftPx } = mix
    const report = `https://www.sec.gov/Archives/edgar/data/${m.filings.cik}/${accn.replaceAll('-', '')}/${accn}-index.htm`
    return `<details class="cash-check">
      <summary>How a changing sales mix affects value</summary>
      <p>Using the latest reporting period’s margin throughout gives <b>${quote(keepPx)} ${m.ccy}</b> per share. If faster-growing businesses gain share for three years, the margin moves from ${pct(initial)} to ${pct(final)} and the value becomes <b>${quote(shiftPx)} ${m.ccy}</b>.</p>
      ${table(['USD million', 'Prior sales', 'Latest sales', source.profitType, 'Sales share', 'Year 3 share'], lines.map(r =>
        [r.name, num(r.prior), num(r.sales), num(r.profit), pct(r.share), pct(r.later)]))}
      <p>${source.period} · <a href="${report}" target="_blank" rel="noopener">${source.source}</a>. ${source.sharedCosts ? `Deduct ${num(source.sharedCosts)} million in group costs from total ${source.profitType.toLowerCase()} to reconcile operating income. Those costs keep the same share of sales.` : 'The business lines sum to group operating income.'}</p>
      <p class="muted">Both cases keep the base revenue path and discount rates. The second case repeats each business’s relative growth, then holds the year-three mix. Each business keeps its reported margin. Seasonality, capacity needs and competition can change the result. Neither case replaces the base assumptions.</p>
    </details>`
  }

  function riskCheck(m, { mid, checks }) {
    if (!m.hasReturns) return ''
    const { monthly, weekly } = m.market
    const cash = checks.cashCheck
    const ratio = ([beta, error, r2]) => [num(beta), num(error), pct(r2)]
    return `<section>
      <h2>Company risk and cash flow</h2>
      <p>${m.rate === m.finalRate ? `The middle beta estimate matches the industry benchmark, so the cost of capital stays at ${pct(m.rate)}.` : `The starting cost of capital is <b>${pct(m.rate)}</b>. From year ${m.forecastYears + 1} it moves towards the industry rate of <b>${pct(m.finalRate)}</b>. Keeping each rate fixed shows how much the choice matters.`}</p>
      ${m.rate === m.finalRate ? '' : table(['Discount assumption', 'Initial', 'Mature', 'Value per share'], [
        ['Industry throughout', pct(m.finalRate), pct(m.finalRate), quote(checks.industryRiskPx)],
        ['Base case', pct(m.rate), pct(m.finalRate), quote(mid.px)],
        ['Starting rate throughout', pct(m.rate), pct(m.rate), quote(checks.persistentRiskPx)]
      ], (i, j) => i === 1 && j === 3)}
      <details><summary>How the starting risk was estimated</summary>
        ${table(['S&amp;P 500 price returns', 'Equity beta', 'Std. error', 'R²'], [
          ['60 months to 30 Nov 2026', ...ratio(monthly)],
          ['156 weeks to 27 Nov 2026', ...ratio(weekly)],
          ['Industry at target leverage', num(m.finalBeta), '—', '—']
        ])}
        <p>The middle of the three beta estimates is ${num(m.initialBeta)}. This limits the effect of a single extreme result. Both stock estimates use overlapping periods and exclude the December close. A low R² means the index explains little of the stock’s variation. Even a low beta can coexist with high business risk.</p>
        <p class="muted">The rate comparison holds operating cash flows, industry debt weights and tax shields fixed. The constant-rate cases use the same rate for continuing operations.</p>
      </details>
      ${!cash ? '<p class="muted">An incomplete five-year cash series prevents the shareholder cash check.</p>'
        : cash.px == null ? `<p>Cash after investment and share compensation was ${pct(cash.margin)} of sales over five years. A non-positive starting amount cannot support a growing perpetuity in this check.</p>`
        : `<h3>Shareholder cash check</h3>
           <p>Five years of cash after investment and stock compensation equal ${pct(cash.margin)} of sales. Applying this ratio to the same sales forecast gives <b>${num(cash.px)} ${m.ccy}</b> per share.</p>
           ${cash.growth == null ? '' : `<p>Starting from ${num(cash.today)} ${m.ccy} per share, the closing price would require this cash flow to grow <b>${pct(cash.growth)} a year for ten years</b>, followed by ${pct(m.stableGrowth)} annually.</p>`}
           <details><summary>What this comparison assumes</summary>
             <p>We divide total operating cash flow less capital spending and stock compensation by total sales for five fiscal years. This approximates cash available to shareholders after interest, with no new net borrowing. We discount at the cost of equity and make no extra adjustments for debt, cash or future buybacks.</p>
             <p class="muted">This check shares the revenue and risk assumptions of the operating model. It can mislead when acquisitions, working capital, leverage or the cost of expansion change. The ten-year growth rate is a separate break-even calculation.</p>
           </details>`}
    </section>`
  }

  function noticePanel(m, { notices, pipeline: p }) {
    if (!notices) return ''
    const context = !p ? '' : p.priorTotal ? `<p>The <a href="${p.source}">Q3 release</a> shows a September backlog of NOK ${num(p.total)}m, up ${pct(p.bookGrowth)} year on year. Nine-month sales rose ${pct(p.ytdGrowth)}. The NOK ${num(p.change)}m increase in outstanding work is the net change after deliveries and other adjustments.</p>
      <p>If all project revenue draws on this book and there are no other adjustments, the model needs NOK ${num(p.flat)}m in new orders in year one to keep the book flat. Repeating the net increase would require ${num(p.repeated)}m. The announcement gives no year-by-year schedule.</p>
      <p>Using the nine-month EBIT margin of ${pct(p.margin9M)} in year one gives <b>NOK ${num(p.px)} per share</b>. The test leaves later margins unchanged. We keep nominations separate from signed agreements.</p>`
      : `<p>The <a href="${p.source}">Q3 release</a> reported ${p.ccy} ${num(p.intake)}m in orders and a backlog of ${num(p.total)}m at ${p.end}.</p>
      ${p.scheduled ? `<p>Management expected ${pct(p.nextTwelve)} of the backlog to convert within twelve months. That is NOK ${num(p.scheduled)}m, covering ${pct(p.cover)} of model year one if it starts after September. Orders scheduled over twelve months rose ${pct(p.scheduledGrowth)} year on year.</p>
        <p>Last September’s implied schedule was NOK ${num(p.priorScheduled)}m. If we repeat the difference between that schedule and trailing sales, year-one sales become NOK ${num(p.first)}m. Returning to base sales by year three gives <b>NOK ${num(p.px)} per share</b>. The trailing period and scope still need confirmation.</p>
        <p>${p.count} selected contracts totalling about NOK ${num(p.amounts)}m were designated for the Q4 order book. NTNU and Lund were already in Q3. Execution spans several years.</p>`
      : `<p>The order figures exclude the sold well data business. Quarterly EBIT of USD ${num(p.quarterEbit)}m included a USD ${num(p.gain)}m disposal gain. Excluding the gain leaves ${pct(p.margin)} on USD ${num(p.quarterSales)}m of revenue. Substituting this margin for year one alone gives <b>${m.ccy} ${num(p.px)} per share</b>.</p>
        <p>The quarterly result may be seasonal. The trailing inputs do not establish whether they include the gain, so we make no automatic deduction. The company gives no full annual schedule for the backlog.</p>`}`
    return `<details id="order-notices">
      <summary>Which announcements count as new orders?</summary>
      ${context}
      <p>Selected announcements after September. Dates link to exchange filings. Q3 and Q4 refer to the stated order book period. Contract sizes are approximate and can span several years.</p>
      <ul class="announcements">${notices.map(r => `<li>
        <a href="${r.source}">${r.date}</a>
        <div><b>${r.project}</b> · ${r.status}<br>${r.timing}</div>
        ${r.ccy ? `<strong>${r.ccy} ${num(r.low)}${r.high ? '–' + num(r.high) : ''}m</strong>` : ''}
      </li>`).join('')}</ul>
      <p class="muted">This list covers part of the quarter. We show amounts only where disclosed. No award is added to forecast sales at face value. <a href="reviews/2026-12-20-orders.csv" download>Download all selected announcements (CSV)</a></p>
    </details>`
  }

  function contractPanel(m, { contracts, guidance }) {
    if (guidance) {
      const { source, asOf, intake, total, ccy, rate, calendar, cover, scheduled, note } = guidance
      const [low, high] = guidance.guidance
      const range = low === high ? 'about ' + num(low) : num(low) + '–' + num(high)
      return `<details id="contract-check">
        <summary>How does the forecast compare with the order book?</summary>
        <p>The <a href="${source}">Q3 update on ${asOf}</a> reported ${ccy} ${num(intake)}m of orders and ${num(total)}m of outstanding work. Management expects 2027 sales of ${ccy} ${range}m.</p>
        ${cover == null ? '' : `<p>About ${ccy} ${num(scheduled)}m was scheduled for 2027, covering <b>${pct(cover)}</b> of guidance. The remaining ${num(low - scheduled)}m needs additional work or changes to the delivery schedule.</p>`}
        <p>We use ${low === high ? 'the reported estimate' : 'the midpoint'} for year one.${rate === 1 ? '' : ` We translate at <a href="${usdNok.source}">${rate} NOK per USD</a> with no separate FX forecast.`} Sales then grow at a constant rate to the same year-three level.</p>
        ${table(['Sales path', 'Year 1 · NOK m', 'NOK / share'], [
          ['Uniform growth', num(guidance.priorFirst), num(guidance.prior)],
          ['Guidance · base', num(guidance.first), num(guidance.firstPx)],
          ...(low === high ? [] : [['Low guidance', num(guidance.low), num(guidance.lowPx)],
            ['High guidance', num(guidance.high), num(guidance.highPx)]])
        ], (i, j) => i === 1 && j > 0)}
        <p>${note}</p>
        <p>The Q3 release puts net cash ${guidance.cashDefinition} at ${ccy} ${num(guidance.netCash)}m. In NOK the reported amount is ${num(guidance.disclosedCash)}m versus ${num(guidance.cashInModel)}m of cash less debt in the DCF. The difference is NOK ${num(guidance.cashDifference)} per share. The definitions and translation dates need reconciliation before any adjustment.</p>
        ${guidance.holding ? holdingPanel(m, guidance.holding) : ''}
        <p class="muted">The first forecast year approximates calendar 2027. If the old uniform path instead started after September 2026, weighting its first two years by 75% and 25% would give about ${ccy} ${num(calendar)}m for 2027. Seasonality and reporting scope may differ. The order book adds no separate revenue.</p>
      </details>`
    }
    if (!contracts) return ''
    const { accn, total, end, windows, scope } = contracts
    const report = `https://www.sec.gov/Archives/edgar/data/${m.filings.cik}/${accn.replaceAll('-', '')}/${accn}-index.htm`
    return `<details id="contract-check">
      <summary>How much revenue is under contract?</summary>
      <p>The <a href="${report}">filing for ${end}</a> shows USD ${num(total)}m of remaining performance obligations. ${scope}</p>
      ${windows.length ? table(['Model years', 'Scheduled', 'Group sales', 'Covered'], windows.map(w =>
        [w.start === w.end ? w.start : w.start + '–' + w.end, num(w.amount), num(w.sales), pct(w.cover)])) : ''}
      <p class="muted">USD millions. Each comparison uses the same months on both sides, starting after the reporting date. These contracts can support forecast sales and are never added on top. Coverage depends on the disclosure rules, timing and customer usage.</p>
    </details>`
  }

  function holdingPanel(m, h) {
    return `<details id="associate-check">
      <summary>What could the ${h.name} stake contribute?</summary>
      <p>Management expected about USD ${num(h.annualUsd)}m in 2026 distributions to all owners. A ${pct(h.owned)} stake implies about NOK ${num(h.cash)}m at <a href="${usdNok.source}">the December rate</a>. Reported Q3 receipts were NOK ${num(h.receivedQ3)}m.</p>
      <p>If the same annual amount were paid in the future, one payment in a year would be worth NOK ${num(h.year)} per share. Five annual payments would be worth NOK ${num(h.five)} in total today, using the parent’s ${pct(m.equityCost)} cost of equity as a proxy and no residual value.</p>
      <p class="muted">These are gross illustrations before potential taxes. They assume neither growth nor proceeds from a sale. We do not add them to the DCF. Doing so could count earnings already in the model twice.</p>
    </details>`
  }

  function deliveryPanel(m, mid, test) {
    if (!test) return ''
    const { schedule, base, external, ratio, permanentPx, temporaryPx, prebookGrowth, preserveGrowth } = test
    const { orders } = m.notes
    const amount = n => num(n / 1000)
    return `<p>Using the external sales figures in 2027–28 and keeping our margins gives <b>NOK ${num(temporaryPx)}</b> per share. If the ${pct(ratio - 1)} difference in 2028 sales persists into every later year, value reaches <b>NOK ${num(permanentPx)}</b>. That case exceeds both company ambitions by the same percentage.</p>
      <details id="delivery-check">
        <summary>How much business is still needed?</summary>
        <p>The company groups all scheduled work from 2028 onward. Our 2028 forecast is the geometric midpoint of 2027 and the 2029 ambition. No annual breakdown supports a specific 2028 share.</p>
        ${table(['IFRS · NOK bn', 'Model', 'External sales¹'], [
          ['2027 beyond scheduled revenue', amount(base.extra27), amount(external.extra27)],
          ['Minimum extra for 2028 and 2029', amount(base.beyond27), amount(external.beyond27)],
          ['Minimum extra for 2027–29', amount(base.minAdditional), amount(external.minAdditional)],
          ['Share of 2028+ needed in 2028²', pct(base.laterShare), pct(external.laterShare)]
        ])}
        <p class="muted">¹ Both paths return to ${amount(mid.rows[2].sales)}bn in 2029. The minimum uses all ${amount(orders.scheduledLater)}bn of later work by then and keeps Q4 2026 and 2027 deliveries on schedule. Any deliveries after 2029 raise the requirement. Changes in scope or schedules can also fill the gap.</p>
        <p class="muted">² This separate test repeats our ${amount(m.orderPlan.unbooked)}bn allowance for sales beyond the September schedule in 2028. The percentage shows the resulting share required from the later bucket.</p>
      </details>
      <details id="intake-check">
        <summary>Can new orders sustain the sales plan?</summary>
        <p>The first nine months brought in NOK ${amount(orders.management.intake9M)}bn of orders including joint ventures. Keeping that pace gives ${amount(schedule.annualised)}bn a year. Maintaining the September backlog through 2033 requires an average of <b>${amount(schedule.flatBook)}bn a year</b> if sales follow the plan.</p>
        <label for="intake-pace">Starting intake · % of nine-month pace
          <output for="intake-pace" id="intake-label"></output>
        </label>
        <input id="intake-pace" type="range" min="0" max="200" value="100" step="1">
        <label for="intake-growth">Annual change in orders from 2027
          <output for="intake-growth" id="intake-growth-label"></output>
        </label>
        <input id="intake-growth" type="range" min="-20" max="20" value="0" step="0.1">
        <button id="intake-reset" type="button">Reset order assumptions</button>
        <div id="intake-result" aria-live="polite"></div>
        <div id="intake-table"></div>
        <p id="delivery-floor"></p>
        <h3>How quickly would orders need to grow?</h3>
        <p>Both tests start at the reported nine-month pace. The external case uses different sales in 2027 and 2028, then returns to the same plan. Each row solves for annual growth in new orders from 2027.</p>
        ${table(['Goal', 'Model', 'External sales'], [
          ['Cover 2033 sales with orders by end of 2032', pct(prebookGrowth), pct(external.prebookGrowth)],
          ['Restore September’s backlog at end of 2033', pct(preserveGrowth), pct(external.preserveGrowth)]
        ])}
        <p class="muted">These thresholds are independent of the sliders. They measure total amounts. We lack a delivery schedule for individual orders.</p>
        <p class="muted">Even using up the entire backlog by the end of 2033 requires an average of ${amount(schedule.minimumPace)}bn in new orders a year. To win all the work by the end of 2032 would require ${amount(schedule.priorYearPace)}bn a year through 2032. Both figures assume every necessary contract can be delivered on time.</p>
        <p class="muted">Start with ${amount(orders.includingJVs)}bn including joint ventures. Add orders and subtract sales, using one quarter of annual intake for Q4. We scale IFRS sales by ${num(orders.management.sales9M)} / ${num(orders.nineMonths)} to match management’s reporting basis. Negative figures show demand missing from the plan. A positive balance cannot guarantee delivery on time.</p>
        <p class="muted">Reported Q3 backlog rose by about ${amount(orders.management.q3Change)}bn. Orders less revenue explain ${amount(orders.management.q3Intake - orders.management.q3Sales)}bn. The residual of about ${amount(schedule.q3Residual)}bn remains unexplained. Currency effects, acquisitions and revisions need separate evidence. This test assumes no further adjustments and leaves the DCF unchanged.</p>
      </details>`
  }

  function connectIntake(m, mid) {
    const slider = root.querySelector('#intake-pace')
    if (!slider) return
    const growth = root.querySelector('#intake-growth')
    const start = OrderChecks.balance(m, mid)
    const bn = n => num(n / 1000)
    const update = () => {
      const pace = Number(slider.value)
      const test = OrderChecks.balance(m, mid, start.annualised * pace / 100, Number(growth.value) / 100)
      const text = pace + '% · NOK ' + bn(test.intake) + 'bn'
      root.querySelector('#intake-label').textContent = text
      slider.setAttribute('aria-valuetext', text)
      root.querySelector('#intake-growth-label').textContent = pct(test.annualGrowth)
      growth.setAttribute('aria-valuetext', pct(test.annualGrowth))
      root.querySelector('#intake-result').textContent = test.firstShortfall
        ? `At this pace the first shortfall appears in ${test.firstShortfall}.`
        : `At this pace, NOK ${bn(test.path.at(-1).closing)}bn of orders remain at the end of 2033.`
      root.querySelector('#intake-table').innerHTML = table(['NOK bn', 'Orders', 'Sales', 'Balance'],
        test.path.map((r, i) => [i ? r.year : 'Q4 2026', bn(r.orders), bn(r.revenue), bn(r.closing)]))
      const floor = root.querySelector('#delivery-floor')
      floor.hidden = test.sameYear == null
      floor.textContent = test.sameYear == null ? '' : test.sameYear === 0
        ? 'In total, orders by the end of 2032 could cover the 2033 sales plan. The actual delivery schedule is unknown.'
        : `Even if all NOK ${bn(test.path.at(-2).closing)}bn outstanding at the start of 2033 converts that year, at least NOK ${bn(test.sameYear)}bn must be won and recognised in 2033. That is ${pct(test.sameYearShare)} of that year’s new orders.`
    }
    slider.addEventListener('input', update)
    growth.addEventListener('input', update)
    root.querySelector('#intake-reset').addEventListener('click', () => {
      slider.value = slider.defaultValue
      growth.value = growth.defaultValue
      update()
    })
    update()
  }

  function fundingPanel(wc, mid) {
    if (!wc) return ''
    return `<details id="contract-funding">
      <summary>How much could customer advances add?</summary>
      <p>Working capital moved from NOK ${num(wc.decemberPrior)}m in December 2025 to ${num(wc.september)}m in September 2026. This tied up ${num(wc.september - wc.decemberPrior)}m of cash even though customers paid in advance.</p>
      <p>The base case assumes no further release in 2027 or 2028. The full test applies the September ratio of ${pct(wc.ratio)} to each year’s increase in sales, starting with estimated 2026 sales. That releases NOK ${num(wc.flows[0])}m and ${num(wc.flows[1])}m. The entire extra balance of ${num(wc.total)}m reverses as orders are delivered.</p>
      ${table(['Temporary funding', 'NOK / share'], [
        ['No change · base', quote(mid.px)],
        ['Half ratio, reversal over 2029–33', quote(wc.halfPx)],
        ['Full ratio, reversal in 2029', quote(wc.nextPx)],
        ['Full ratio, reversal over 2029–33', quote(wc.gradualPx)]
      ], (i, j) => i === 0 && j === 1)}
      <p class="muted">Only timing changes. The September ratio includes inventory and receivables as well as contract balances. We assume no permanent funding benefit and add no existing customer deposits to equity. <a href="research.html#cashReview">Quarterly evidence</a></p>
    </details>`
  }

  function orderMarginPanel(check) {
    const mix = check.segmentMix
    if (!mix) return ''
    const second = check.byYear[1]
    const { comparison, rows, booked, residual, other } = mix
    return `<details id="order-margins">
      <summary>Can the order mix explain the EBIT difference?</summary>
      <p>Of the NOK ${num(second.salesEffect + second.marginEffect)}m difference in 2028 EBIT, higher sales at our margin explain ${num(second.salesEffect)}m. Earning a higher margin on all external sales explains the remaining ${num(second.marginEffect)}m.</p>
      ${table(['Division', 'Trailing mix', '2027 orders', '2028+ orders', '9M EBIT margin'], rows.map(r =>
        [r.name.replace('Aerostructures', 'Aero&shy;struc&shy;tures'), pct(r.trailing), pct(r.next), pct(r.later), pct(r.margin)]))}
      <p>Using nine-month margins gives ${pct(booked)} for scheduled 2027 work and ${pct(other)} for additional work at the trailing sales mix. This includes a group adjustment of ${pp(residual)}. At the external revenue estimate, the additional work alone would need a margin of ${pct(comparison[0].requiredOther)} to meet external EBIT if scheduled margins stay fixed.</p>
      <p>For 2028, we keep the base allowance for additional work and test which divisions could deliver first. At the external sales level, filling capacity in order of profitability gives a group margin between <b>${pct(comparison[1].low)} and ${pct(comparison[1].high)}</b>. The external estimate implies <b>${pct(check.external.annual[1].ebit / check.external.annual[1].sales)}</b>.</p>
      <p>With base sales, applying the reported mix in both years gives NOK ${num(mix.blendedPx)} per share. Changing the 2028 delivery sequence gives NOK ${num(mix.lowPx)}–${num(mix.highPx)}. All cases return to the base path in 2029.</p>
      <p class="muted">We scale gross order shares to IFRS totals and keep the trailing group margin adjustment fixed. Divisional margins can change with pricing and productivity. Actual contract margins and annual delivery slots are unavailable. <a href="research.html#report">Segment data</a></p>
    </details>`
  }

  function orderReview(m, { mid, checks }) {
    const check = checks.orderCheck
    if (!check?.external) return ''
    const { external } = check
    const { orders } = m.notes
    const cover = orders.scheduledNext / mid.rows[0].sales
    const margin = external.annual[1].ebit / external.annual[1].sales
    const betaSources = ['Thesis · Oslo', '60 months · Europe', 'Regional industry']
    return `<section>
      <h2>From orders to revenue</h2>
      <p>The September order book covers <b>${pct(cover)}</b> of the NOK ${num(mid.rows[0].sales / 1000)}bn estimated for 2027. That would mean ${pct(mid.rows[0].sales / m.orderPlan.currentYear - 1)} growth from our 2026 estimate of NOK ${num(m.orderPlan.currentYear / 1000)}bn. The IFRS schedule excludes Maritime and the proportionate share of joint ventures.</p>
      ${table(['NOK million', 'Q4 2026', '2027', '2028 and later', 'Total'], [
        ['Scheduled revenue', ...[orders.scheduledQ4, orders.scheduledNext, orders.scheduledLater, orders.total].map(num)]
      ])}
      <p class="muted">The reported total differs by NOK 1 million from the rounded entries. The headline backlog of ${num(orders.includingJVs)} million includes joint ventures. The two totals overlap.</p>
      ${deliveryPanel(m, mid, check.deliveries)}
      <details><summary>How new orders, investment and timing enter the model</summary>
        <p>Including joint ventures, Q3 orders were NOK ${num(orders.management.q3Intake / 1000)}bn versus ${num(orders.management.priorQ3Intake / 1000)}bn a year earlier. Book-to-bill was ${num(orders.management.q3Intake / orders.management.q3Sales)}. The forecast already allows for new orders. We make no separate addition for the December contract worth approximately NOK 1.17bn or for partnerships without a firm order.</p>
        <p>The <a href="https://newsweb.oslobors.no/message/689162">Danish order for about NOK 2.4bn</a> was announced on 16 December, after the 11 December valuation. It is excluded from this snapshot.</p>
        <p>Last year’s Q4 sales divided by September’s scheduled Q4 amount (${num(orders.lastQ4)} / ${num(orders.priorScheduledQ4)}) gives a timing proxy. Applying this ratio to scheduled Q4 sales gives estimated 2026 revenue of ${num(m.orderPlan.currentYear)} million including nine months already reported. That exceeds the 2026 deliveries scheduled last September by ${num(m.orderPlan.unbooked)} million. We assume the same net difference for 2027. Changes in timing, currency and business scope can contribute alongside new contracts.</p>
        <p>Sales grow at a constant rate from 2027 to the 2029 ambition, then towards the 2033 ambition. The timing proxy rests on a single prior cycle. The estimates for 2027 and 2028 use capex of ${pct(orders.capexRate)} of sales less depreciation of ${pct(orders.depreciationRate)}. The model assumes no incremental working capital benefit from advances.</p>
        <p class="muted">The first full year approximates calendar 2027. No separate Q4 stub enters this valuation. The <a href="research.html#report">original forecast</a> starts in September and uses a separate customer funding model.</p>
        <p class="muted"><a href="https://newsweb.oslobors.no/message/685054">Q3 release</a> · <a href="https://www.kongsberg.com/investor-relations/financial-calendar/Q-3/2026/">Report, note 5</a> · <a href="https://newsweb.oslobors.no/message/688233">7 December order</a> · <a href="https://newsweb.oslobors.no/message/688507">9 December announcement</a></p>
      </details>
      ${fundingPanel(check.workingCapital, mid)}
      <h3>Comparison with external estimates</h3>
      <p>Our base estimate of <b>NOK ${num(mid.px)} per share</b> uses the delivery schedule and reported margins for the business that remains after the Maritime separation. Using the external revenue and EBIT forecasts for 2027 and 2028, then gradually returning to the base margin by 2033, gives <b>NOK ${num(check.marginCases[1].px)}</b>. Two forecast years give us little evidence that the higher margin will last indefinitely.</p>
      ${table(['NOK million', '2027 model', '2027 external', '2028 model', '2028 external'], [
        ['Revenue', ...external.annual.flatMap((row, i) => [num(mid.rows[i].sales), num(row.sales)])],
        ['EBIT', ...external.annual.flatMap((row, i) => [num(mid.rows[i].sales * mid.rows[i].operatingMargin), num(row.ebit)])],
        ['EBIT margin', ...external.annual.flatMap((row, i) => [pct(mid.rows[i].operatingMargin), pct(row.ebit / row.sales)])]
      ])}
      ${orderMarginPanel(check)}
      ${table(['Assumption', 'NOK per share'], [
        ['Base case', quote(mid.px)],
        ['Uniform growth to 2029 and standard investment', quote(check.smooth)],
        ['Move 5% of 2027 scheduled sales into 2028', quote(check.delayed)],
        ['Same delay, keep cash spending on schedule', quote(check.delayedFixed)],
        ['10% below the 2029 and 2033 sales ambitions', quote(check.slower)],
        ['20% higher initial investment budget', quote(check.funding)],
        ...check.byYear.map(r => ['External sales and EBIT for ' + r.year + ' only', quote(r.px)]),
        ['Base cash flows at the former group WACC of ' + pct(external.historicalWacc), quote(check.priorRatePx)]
      ], (i, j) => i === 0 && j === 1)}
      <p class="muted">Both delays assume full catch-up and no penalties. Only the first moves related net spending with sales. Lower milestones imply a lasting loss of sales. The final row applies the <a href="projects/kongsberg-thesis/Kongsberg%20Gruppen.xlsx">thesis workbook</a> rate from before the Maritime separation and share split.</p>
      <h3>How long does the higher margin last?</h3>
      <p>All three cases use the <a href="https://www.marketscreener.com/quote/stock/KONGSBERG-GRUPPEN-ASA-1413189/finances/">external sales and EBIT estimates</a> for 2027 and 2028. In the first case, a return to the base margin in 2029 causes EBIT to fall from NOK ${num(external.annual[1].ebit)}m despite sales growth of ${pct(mid.rows[2].sales / external.annual[1].sales - 1)}. The other two cases test a slower decline and a lasting improvement.</p>
      ${table(['Margin after 2028', '2029 margin', '2029 EBIT (NOK m)', 'NOK per share'], check.marginCases.map((r, i) =>
        [['Base path from 2029', 'Gradual return by 2033', 'Hold at ' + pct(margin)][i], pct(r.margin), num(r.ebit), quote(r.px)]))}
      <p class="muted">Sales from 2029, the investment rules and the ${pct(m.rate)} WACC are the same in each case. The gradual case moves in equal annual steps to the 2033 base margin, then follows the base path.</p>
      ${check.laterSales == null ? '' : `<p>At the base margins and discount rate, matching the close through growth after 2029 alone would take <b>${pct(check.laterGrowth)} a year</b> through 2033. That means IFRS sales of NOK ${num(check.laterSales / 1000)}bn versus NOK ${num(mid.rows[6].sales / 1000)}bn in the model.</p>`}
      ${check.sustainedRate == null ? '' : `<p>Even at a sustained ${pct(margin)} margin from 2028, the closing price would require a constant WACC of <b>${pct(check.sustainedRate)}</b>.</p>`}
      <details><summary>How risk and margins work together</summary>
        <p>The thesis used a risk-free rate of ${pct(external.thesis.riskFree)}, a market premium of ${pct(external.thesis.premium)} and zero weight on net debt. That gave a WACC of ${pct(external.historicalWacc)} for the combined group.</p>
        <p>First, change only the equity beta. The current rates, country premium and industry debt weight apply to every row.</p>
        ${table(['Beta source', 'Beta', 'Initial WACC', 'Fade to industry', 'Constant WACC'], check.risk.map((r, i) =>
          [betaSources[i], num(r.beta), pct(r.rate), quote(r.fadePx), quote(r.constantPx)]))}
        <p>Now use the external estimates through 2028 and maintain their ${pct(margin)} margin. The same three risk assumptions produce the following values.</p>
        ${table(['Beta source', 'Initial WACC', 'Fade to industry', 'Constant WACC'], check.risk.map((r, i) =>
          [betaSources[i], pct(r.rate), quote(r.heldFadePx), quote(r.heldConstantPx)]))}
        <p class="muted">Values are in NOK per share. In the first valuation column WACC moves towards the industry rate over years 8–14. In the second it stays fixed in perpetuity. The two historical samples include the combined business. The European market explained only ${pct(external.historicalR2)} of monthly excess return variation. <a href="research.html#capital">Regression details</a></p>
        ${check.impliedBeta == null ? '' : `<p>At the base cash flows the close implies an equity beta of ${num(check.impliedBeta)} held constant. This is a break-even test, separate from the estimated risk.</p>`}
      </details>
      <p class="muted"><a href="#analyst-comparison">Analyst comparison</a> · <a href="https://stockanalysis.com/quote/osl/KOG/forecast/">Latest analyst targets</a></p>
    </section>`
  }

  function interimReview(m, { quarters }) {
    if (!quarters) return ''
    const { rows, ccy, fetched } = m.interims
    const { sales, operating, cfo, capex, margin, status } = quarters
    const note = {
      'Different currency': 'The reporting and trading currencies differ. Compare ratios only.',
      Matched: 'Both sales and operating income agree with the model inputs within NOK 5 million.',
      Review: 'The totals do not reconcile within NOK 5 million. Check definitions, one-off items and changes in group structure.',
      'Missing data': 'Some quarterly records are incomplete.'
    }[status]
    return `<section>
      <h2>Quarterly cross-check</h2>
      <p>Through ${rows.at(-1).end}, four quarters total ${num(sales)} million ${ccy} of sales and ${num(operating)} million of operating income. The resulting margin is ${pct(margin)} versus ${pct(m.margin)} used in the DCF. ${note}</p>
      <details><summary>View four quarterly statements</summary>
        ${table([ccy + ' million', 'Sales', 'Operating profit', 'Operating CF', 'Capital spending'], [
          ...rows.map(r => [r.end, num(r.sales), num(r.operating), num(r.cfo), num(r.capex)]),
          ['Total', num(sales), num(operating), num(cfo), num(capex)]
        ])}
        <p class="muted">Yahoo Finance quarterly series archived ${fetched}. Capital spending is shown as a cash outflow. The series is a secondary check. Cash flow can include discontinued operations or changes in working capital. Figures do not replace the model inputs.</p>
      </details>
      ${m.ticker === 'KMAR' ? '<p>The four quarters span the separation. No five-year standalone series is assumed. Kongsberg Maritime announced completion of the Berg Propulsion acquisition on 1 October, after the balance sheet date. <a href="https://newsweb.oslobors.no/message/685178">Q3 announcement</a> · <a href="https://newsweb.oslobors.no/message/683448">Acquisition notice</a></p>' : ''}
    </section>`
  }

  function accounts(inputs, checks) {
    const { filings, history, snapshotSales, snapshotEbit, ebit, sales, notes } = inputs
    if (!filings) {
      const annual = inputs.esef ? osloAccounts(inputs, checks) : ''
      if (!notes.basis && inputs.interims) return annual
      if (!notes.basis) return annual || `<section><h2>Financial coverage</h2>
        <p>Only snapshot figures are available for this company. No multi-year statements were verified for this model. Growth after year three relies on the industry data and initial returns.</p></section>`
      return `<section><h2>Company report</h2><p>${notes.basis}</p>
        ${notes.operatingMargin == null ? '' : `<p class="muted">The derived trailing margin gives EBIT of ${num(ebit)} million ${inputs.ccy} on trailing sales of ${num(sales)} million. Snapshot EBIT was ${num(snapshotEbit)} million.</p>`}
        <p><a href="${notes.source}">${notes.sourceLabel ?? 'View the underlying research'}</a></p></section>${annual}`
    }
    const { cik, annual, interim } = filings
    const latest = annual.at(-1)
    const link = (id, label) => `<a href="https://www.sec.gov/Archives/edgar/data/${cik}/${id.replaceAll('-', '')}/${id}-index.htm" target="_blank" rel="noopener">${label}</a>`
    const cash = row => row.cfo == null || row.capex == null ? null : row.cfo - row.capex
    const cashAfterPay = row => cash(row) == null || row.sbc == null ? null : cash(row) - row.sbc
    const lines = annual.map(row => [
      link(row.accn, row.end), num(row.sales),
      row.opAccn ? link(row.opAccn, num(row.operating)) : num(row.operating),
      pct(row.operating == null ? null : row.operating / row.sales),
      num(row.cfo), num(row.capex), num(cash(row)), num(row.sbc), num(cashAfterPay(row)),
      row.interestAccn ? link(row.interestAccn, num(row.interest)) : num(row.interest),
      pct(Financials.cashProxy(row, inputs.shield))
    ])
    const capital = annual.filter(r => Financials.tangibleCapital(r) != null).map(r => {
      const dates = (r.assetAccn ?? [r.accn]).map((accn, index) => link(accn, index ? '+' + index : r.end))
      return [dates.join(' '), ...r.assets.map(num), num(Financials.tangibleCapital(r))]
    })
    const bridge = [
      [link(latest.accn, 'Fiscal year · ' + latest.end), num(latest.sales), num(latest.operating)]
    ]
    if (interim) bridge.push(
      [link(interim.accn, 'Add YTD · ' + interim.end), num(interim.sales), num(interim.operating)],
      [link(interim.accn, 'Less YTD · ' + interim.priorEnd), num(interim.priorSales), num(interim.priorOperating)]
    )
    bridge.push(['Filing total', num(history.revenue), num(history.operating)],
      ['Snapshot', num(snapshotSales), num(snapshotEbit)], ['Used in DCF', num(sales), num(ebit)])
    return `<section>
      <h2>Financial statements</h2>
      <p>${history.matched
        ? `Revenue through ${history.end} agrees with the snapshot within its rounding precision. The DCF uses reported operating profit of <b>${num(history.operating)}</b> million USD. The snapshot shows ${num(snapshotEbit)} million.`
        : `The available reports through ${history.end} do not establish a matching trailing period with usable operating income. The DCF retains snapshot sales and EBIT.`}</p>
      <p>Annual sales grew at ${pct(history.salesCagr)} compounded across ${annual.length - 1} years. In the fiscal year ending ${latest.end}, cash from operations less capital spending was ${num(cash(latest))} million USD. The median cash margin across available years was ${pct(history.cashMargin)}.</p>
      ${cycleCheck(inputs, checks)}
      <details><summary>Reconcile trailing figures in USD millions</summary>
        ${table(['Period', 'Sales', 'Operating profit'], bridge)}
        <p class="muted">The latest annual filing plus year-to-date flows less the same period a year earlier forms a trailing year. Snapshot revenue is rounded to the nearest USD 10 million. A match within USD 5 million checks scale and timing but does not validate every line item.</p>
      </details>
      ${recentResults(inputs, checks)}
      ${obligationDetails(inputs, link)}
      <details><summary>Five years of operating and cash flow data</summary>
        ${table(['Year ended', 'Sales', 'Operating profit', 'Margin', 'CFO', 'Capex', 'CFO − capex', 'SBC', 'After SBC', 'Interest', 'Adjusted cash margin'], lines)}
        <p class="muted">Adjusted margin equals CFO less capex and SBC plus interest expense after a ${pct(inputs.shield)} tax shield, divided by sales. Interest expense approximates interest paid. Missing inputs leave a blank result.</p>
        <p class="muted">USD millions. Dates link to SEC filings, including later comparative statements. A dash means unavailable. CFO is operating cash flow, generally after interest. Deducting stock-based compensation (SBC) from CFO less capex approximates a cost of dilution. These figures are cross-checks and are never deducted again from model cash flows.</p>
      </details>
      ${capital.length ? `<details><summary>Capital tied up in operations</summary>
        ${table(['Year ended', 'Net PP&amp;E', 'Inventory', 'Receivables', 'Payables', 'Capital / sales'], capital)}
        <p class="muted">USD millions. Net property, plant and equipment plus inventory and receivables less trade payables. ${history.capitalPerSale == null ? 'Too few complete years for a reliable median.' : `The median ratio of ${num(history.capitalPerSale)} is used as a proxy for investment per unit of new sales.`} This excludes acquisitions, proprietary technology and other intangibles.</p>
      </details>` : ''}
    </section>`
  }

  const fundingNotes = {
    balance: 'The budget uses the median tangible capital per sale from the available annual statements.',
    report: 'Company report figures determine the initial capital budget.',
    issuer: 'After-tax margin divided by the company’s historical ROIC sets capital per unit of new sales.',
    industry: 'The inverse of industry sales to invested capital sets capital per unit of new sales.',
    mixed: 'The model uses the geometric mean of two capital estimates. One uses the company’s after-tax margin divided by ROIC. The other uses the inverse of regional industry capital turnover.',
    earnings: 'The geometric mean of company and industry returns sets initial incremental ROIC. Investment equals after-tax profit times the following year’s positive sales growth divided by incremental ROIC.'
  }

  function assumptionsPanel(inputs, mid) {
    const { ticker, sector, growth, margin, initialReturn, finalTax, tax, beta, roc, years, ccy,
      initialBeta, rate, stableGrowth, stableReturn, forecastYears, industry, capitalPerSale, notes, funding } = inputs
    const region = sector.members[ticker].startsWith('EU') ? 'Europe' : 'United States'
    const transition = inputs.resetGrowth ? 'Growth resets to the long-term rate in year four.'
      : `After year ${forecastYears}, growth fades to ${pct(stableGrowth)} over ${sector.fadeYears} years. The transition starts from the latest outlook, limited to 0–${pct(inputs.bridgeLimit)} using historical growth and initial capital returns.`
    const cycle = sector.cyclical
      ? `Peak margin normalisation compares the unlevered required return with historical ROIC after any forecast three-year sales decline. The ratio cannot exceed one.${sector.id === 'energy' ? ' Oil and gas producers use the square root of this ratio.' : ''} A company margin assumption takes precedence.`
      : ''
    return `<section>
      <h2>Operating assumptions</h2>
      ${table(['Driver', 'Starting input', 'Year 1', 'Year ' + years], [
        ['Sales growth', pct(growth), pct(mid.rows[0].salesGrowth), pct(stableGrowth)],
        ['EBIT margin', pct(margin), pct(mid.rows[0].operatingMargin), pct(inputs.exitMargin)],
        ['Return on capital', pct(roc), pct(initialReturn), pct(stableReturn)],
        ['Tax rate', pct(tax), pct(mid.rows[0].taxRate), pct(finalTax)],
        ['Equity beta', num(beta), num(initialBeta), num(inputs.finalBeta)],
        ['WACC', '—', pct(rate), pct(inputs.finalRate)]
      ])}
      <p>${fundingNotes[funding]} ${inputs.orderPlan ? `Net capital spending in 2027 and 2028 is ${pct(inputs.netCapexRates[0])} of sales. From 2029 each additional ${ccy} of sales needs ${num(capitalPerSale)} ${ccy} of investment, gradually moving to a return-based budget from year ${forecastYears + 1}.` : inputs.incomeBased
        ? `The return on new capital moves towards ${pct(stableReturn)}.`
        : `The early budget is ${num(capitalPerSale)} ${ccy} for each additional ${ccy} of sales. From year ${forecastYears + 1}, the model gradually shifts to profit times next year’s positive growth divided by the mature return.`}</p>
      <details><summary>Growth, margins and tax</summary>
        <p>${inputs.orderPlan ? 'The starting input is the three-year compound growth rate. The first year compares 2027 with the four quarters through September 2026.' : inputs.guidance
          ? 'Year one uses company sales guidance. Year two is the geometric midpoint of years one and three. Growth shocks scale the full path, including the guided year.' : 'Years 1–3 compound the full sales outlook.'} ${transition} ${cycle}</p>
        ${inputs.peerReturn == null ? '' : `<p>Median seafood ROIC is ${pct(inputs.peerReturn)} across ${sector.tickers.join(', ')}.</p>`}
        <p>${inputs.orderPlan ? 'The explicit capital budget includes capacity expansion.' : 'Year-one capacity is assumed to be funded already.'} Lower sales do not release capital. ${tax == null ? `The missing starting tax rate is replaced by ${pct(inputs.initialTax)}.` : ''} ${inputs.cyclical ? 'The effective starting tax rate is held flat.' : 'Tax rates below the domestic assumption gradually rise to that level.'}</p>
        <p class="muted">${sector.watch}</p>
      </details>
      <details><summary>Industry data and cost of capital</summary>
        <p>${region} · ${industry.name} · ${industry.firms} firms in the beta sample. NYU Stern, January 2026.</p>
        ${table(['Sales / capital', 'EBIT margin', 'Return on capital', 'Sales CAGR', 'Asset beta', 'Debt / equity'], [[
          num(industry.turnover), pct(industry.margin), pct(industry.roc), pct(industry.growth), num(industry.assetBeta), pct(industry.de)
        ]])}
        <p>The weighted average cost of capital (WACC) uses industry financing. Asset beta is adjusted once for debt and the tax shield. ${inputs.hasReturns ? 'Initial equity beta is the median of this industry estimate and the two stock return estimates. Only the industry estimate remains at maturity.' : 'The model uses the regional industry throughout. A historical company beta, where available, is shown for comparison.'}</p>
        <p>Risk-free rate ${pct(inputs.rf)} · Equity risk premium ${pct(inputs.erp)} · Country premium ${pct(notes.countryPremium ?? 0)} · Debt spread ${pct(notes.spread ?? .02)} · Tax shield ${pct(inputs.shield)} · Debt weight ${pct(inputs.weight)}.</p>
        <p>Cost of equity ${pct(inputs.equityCost)} → ${pct(inputs.finalEquityCost)} · After-tax cost of debt ${pct(inputs.debtCost)} · WACC ${pct(rate)} → ${pct(inputs.finalRate)}.</p>
        <p class="muted"><a href="https://github.com/Vemkos/vskbanken/blob/main/FINANCIALS.md">Sources and formulas</a> · <a href="https://github.com/Vemkos/vskbanken/blob/main/js/models/${sector.id}.js">View this sector model</a></p>
      </details>
    </section>`
  }

  function cashBridge(inputs, mid) {
    const { ccy, sales, ebit, cash, debt, shares, notes, stableGrowth, years } = inputs
    const flows = mid.rows.map(row => [
      row.year, pct(row.salesGrowth), num(row.sales), pct(row.operatingMargin), pct(row.taxRate),
      num(row.nopat), num(row.investment), num(row.cashFlow), pct(row.rate), num(row.pv)
    ])
    return `<section>
      <h2>From cash flow to equity</h2>
      <p>Millions of ${ccy}, shares in millions. Trailing sales ${num(sales)} · EBIT ${num(ebit)}.</p>
      ${table(['Forecast PV', 'Terminal PV', 'Enterprise value', 'Cash', 'Debt', 'Other net assets', 'Equity', 'Shares'], [[
        mid.forecastPV, mid.terminal, mid.enterprise, cash, debt, notes.otherAssets ?? 0, mid.equity, shares
      ].map(num)])}
      <p class="muted">${mid.enterprise > 0 ? `Terminal value accounts for ${pct(mid.terminal / mid.enterprise)} of enterprise value.` : ''} Add cash and other net assets, subtract debt and divide by shares. The table retains any equity deficit. Per-share results with no residual equity are marked uncovered.</p>
      <details><summary>Annual cash flows and discounting</summary>
        ${table(['Year', 'Growth', 'Sales', 'EBIT margin', 'Tax', 'NOPAT', 'Investment', 'FCFF', 'WACC', 'PV'], flows)}
        <p>Free cash flow to the firm (FCFF) equals after-tax operating profit (NOPAT) less net reinvestment. Each cash flow is discounted to today. The final year funds stable growth of ${pct(stableGrowth)}. The following year’s cash flow is divided by the spread between WACC and stable growth, then discounted back ${years} years.</p>
      </details>
    </section>`
  }

  function show(ticker) {
    const inputs = DCF.assumptions(ticker, listings)
    const result = DCF.evaluate(inputs)
    const { name, ccy, date, sector, notes } = inputs
    const checked = inputs.market?.close === inputs.price
    const priceSource = checked ? ' · <a href="https://github.com/Vemkos/vskbanken/blob/main/FINANCIALS.md#closing-prices-and-market-risk">Closing price checked</a>' : ''
    const listing = ccy === 'USD' ? 'stocks/' + ticker.toLowerCase() : 'quote/osl/' + ticker
    const source = notes.source
      ? `<a href="${notes.source}">${notes.sourceLabel ?? 'Q3 figures and prototype'}</a>`
      : `<a href="https://stockanalysis.com/${listing}/statistics/" target="_blank" rel="noopener">Stock Analysis</a>`
    root.innerHTML = `
      <div class="intro"><small>${ticker} · ${ccy} · ${sector.name} DCF</small>
        <h2>${name}</h2><p>Data snapshot · ${date} · ${source}${priceSource}</p>
      </div>
      ${overview(inputs, result)}
      ${orderReview(inputs, result)}
      ${riskCheck(inputs, result)}
      ${interimReview(inputs, result.checks)}
      ${sensitivity(inputs, result)}
      ${scenarioLab(inputs)}
      ${accounts(inputs, result.checks)}
      ${assumptionsPanel(inputs, result.mid)}
      ${cashBridge(inputs, result.mid)}`
    connectLab(inputs, result)
    connectGrowthPanel(inputs)
    connectIntake(inputs, result.mid)
  }

  function normalize(value) {
    const symbol = value.trim().toUpperCase().replace(/^OSL:|^\$/, '').replace(/\.OL$/, '').trim()
    return symbol === 'ELKM' ? 'ELK' : symbol
  }
  const recentKey = 'vskbank.research.recentTickers'
  const shortcuts = [...document.querySelectorAll('.quick a')]
  const suggestions = shortcuts.map(link => link.textContent)

  function refreshShortcuts(opened) {
    let saved = []
    try {
      const stored = JSON.parse(localStorage.getItem(recentKey))
      if (Array.isArray(stored)) saved = stored.filter(key => symbols.includes(key))
    } catch { /* Storage can be blocked or contain invalid JSON. */ }

    // Only real visits count. Fill unused positions with the original suggestions.
    const recent = [...new Set(opened ? [opened, ...saved] : saved)].slice(0, shortcuts.length)
    if (opened) {
      try {
        localStorage.setItem(recentKey, JSON.stringify(recent))
      } catch { /* Keep the shortcuts usable even when storage is unavailable. */ }
    }
    const keys = [...recent, ...suggestions.filter(key => !recent.includes(key))]
    shortcuts.forEach((link, index) => {
      const key = keys[index]
      link.textContent = key
      link.href = '?ticker=' + encodeURIComponent(key)
      link.title = listings[key].name
    })
  }

  const raw = new URLSearchParams(location.search).get('ticker')?.trim() || ''
  const query = normalize(raw)
  const ticker = Object.hasOwn(listings, query) ? query : symbols.find(key =>
    normalize(listings[key].name).replace(/ ASA$/, '') === query.replace(/ ASA$/, ''))
  let opened
  if (ticker) {
    field.value = ticker
    try {
      show(ticker)
      opened = ticker
    } catch (error) {
      console.error(error)
      root.textContent = 'An estimate is unavailable for this company. Check the model inputs and try again.'
    }
  } else if (raw) {
    field.value = raw
    root.textContent = 'This ticker is outside current coverage. Open the company directory below to see available tickers.'
  }

  refreshShortcuts(opened)
  window.addEventListener('pageshow', event => {
    if (event.persisted) refreshShortcuts(opened)
  })
  window.addEventListener('storage', event => {
    if (event.key === recentKey || event.key === null) refreshShortcuts()
  })

  const directory = document.querySelector('#directory')
  function list(filter = '') {
    const term = normalize(filter)
    directory.replaceChildren()
    for (const key of symbols) {
      const label = listings[key].name
      if (!(key + ' ' + label).toUpperCase().includes(term)) continue
      const link = document.createElement('a')
      link.href = '?ticker=' + key
      link.textContent = key + ' · ' + label
      directory.append(link)
    }
    if (!directory.children.length) directory.textContent = 'No match in current coverage.'
  }
  list()
  field.addEventListener('input', () => list(field.value))
})()
