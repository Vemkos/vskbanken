// Selected announcements. No aggregation of currencies, framework limits or options.
const { DCF, listings, OrderChecks } = require('./load-models')
const { csv } = require('./valuation-report')
const archive = 'https://github.com/Kozienice/oslo-bors-dane-/blob/dfd6de7c37a47098b97bf79b6a99cce93ab1ce06/data/raw/newsweb/tresc/'

function events(ticker) {
  const m = DCF.assumptions(ticker, listings)
  return (OrderChecks.notices(m) ?? []).map(r => ({
    ticker, published: r.date, project: r.project, status: r.status, timing: r.timing,
    currency: r.ccy ?? '', size_or_low_m: String(r.low ?? ''), high_m: String(r.high ?? ''),
    source: r.source, archive: archive + r.id + '.txt'
  }))
}

if (require.main === module) console.log(csv(Object.keys(listings).sort().flatMap(events)))

module.exports = { events }
