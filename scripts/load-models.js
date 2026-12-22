// Execute the site's data, engine and model scripts in page order, without a DOM.
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const { createContext, runInContext } = require('node:vm')

const root = join(__dirname, '..')
const page = readFileSync(join(root, 'valuation.html'), 'utf8')
const files = Array.from(page.matchAll(/<script src="([^"]+)"><\/script>/g), m => m[1].split('?')[0])
const context = createContext({})
for (const file of files) {
  if (file === 'js/valuation.js') continue
  runInContext(readFileSync(join(root, file), 'utf8'), context, { filename: file })
}

module.exports = {
  ...runInContext('({ DCF, Financials, Diagnostics, OrderChecks, analystSnapshot, listings, industries, marketInputs, filingHistory, esefHistory, reviewFocus, marketEvidence, closeDate, osloInterims })', context),
  files
}
