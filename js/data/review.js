// Evidence for scenarios and explanatory notes. No inputs to the base case.
// Existing research sources and thesis assumptions for comparison only.
const externalChecks = {
  KOG: {
    // Q3 working capital, NOK m, including contract balances. See research.html#cashReview.
    workingCapital: { september: -10997, decemberPrior: -13511 },
    // Q3 report, note 5 and segment tables transcribed in research.html.
    // Gross segment amounts, before other items and eliminations, NOK m.
    mix: {
      end: '2026-09-30', adjustments: [-350, -72],
      segments: [
        { name: 'Defence Systems', sales: 19161, ebit: 3746, nineSales: 14607, nineEbit: 2805, next: 29727, later: 50243 },
        { name: 'Missiles & Aerostructures', sales: 12629, ebit: 1872, nineSales: 9654, nineEbit: 1418, next: 17764, later: 53358 },
        { name: 'Discovery', sales: 8655, ebit: 1393, nineSales: 6363, nineEbit: 996, next: 4157, later: 3473 }
      ]
    },
    annual: [{ year: 2027, sales: 67291, ebit: 11759 }, { year: 2028, sales: 88361, ebit: 16243 }],
    target: {
      months: 12, count: 11, mean: 414.45, low: 320, high: 554, collected: '2026-12-11',
      url: 'research.html#report'
    },
    // WACC sheet O10–O14 and O19. Historical combined group with zero net debt weight.
    thesis: { beta: .60604061999038095, riskFree: .03859, premium: .045356 },
    historicalWacc: .06607757836028372,
    historicalR2: .11218503962080739 // 60 monthly European market returns in research.html
  }
}

// Sales by business, USD millions. The listed report's income and sales must
// reconcile to the SEC data before a mix sensitivity can run. No price inputs.
const businessLines = {
  AAPL: {
    period: 'FY 2024 to FY 2026', years: 2, end: '2026-09-26', profitType: 'Gross profit',
    sharedCosts: 75539, source: '10-K, pp. 26–27', lines: [
      { name: 'Products', prior: 294866, sales: 355533, profit: 139659 },
      { name: 'Services', prior: 96169, sales: 123301, profit: 93943 }
    ]
  },
  AMZN: {
    period: '9M 2025 to 9M 2026', years: 1, end: '2026-09-30', profitType: 'Operating profit',
    sharedCosts: 0, source: '10-Q, note 8', lines: [
      { name: 'North America', prior: 299222, sales: 333172, profit: 26113 },
      { name: 'International', prior: 111170, sales: 125094, profit: 4721 },
      { name: 'AWS', prior: 93146, sales: 125803, profit: 48555 }
    ]
  },
  AMD: {
    period: '9M 2025 to 9M 2026', years: 1, end: '2026-09-26', profitType: 'Operating profit',
    sharedCosts: 3193, source: '10-Q, segment reporting', lines: [
      { name: 'Data Center', prior: 11255, sales: 21039, profit: 6584 },
      { name: 'Client and Gaming', prior: 10610, sales: 11168, profit: 1730 },
      { name: 'Embedded', prior: 2504, sales: 2959, profit: 1177 }
    ]
  },
  TSLA: {
    period: '9M 2025 to 9M 2026', years: 1, end: '2026-09-30', profitType: 'Gross profit',
    sharedCosts: 12908, source: '10-Q, p. 28', lines: [
      { name: 'Automotive and services', prior: 60992, sales: 70241, profit: 12419 },
      { name: 'Energy generation and storage', prior: 8934, sales: 8428, profit: 2546 }
    ]
  }
}

// Compare cash and securities in the same balance sheet with the stored cash
// amount. Separate holdings are book-value sensitivities only (USD millions).
const investmentEvidence = {
  AAPL: { end: '2026-09-26', accn: '0000320193-26-000026', cash: 36305, liquid: 20417 + 80213,
    separate: 0, label: 'The cash input already includes both current and non-current marketable securities.' },
  AMZN: { end: '2026-09-30', accn: '0001018724-26-000040', cash: 55783, liquid: 58443,
    separate: 143700, label: 'Private equity investments outside the equity method, principally preferred stakes.' },
  MSFT: { end: '2026-09-30', accn: '0001193125-26-436133', cash: 20281, liquid: 44228,
    separate: 37808, label: 'Equity and other investments outside cash and short-term investments.' },
  META: { end: '2026-09-30', accn: '0001628280-26-066773', cash: 11222, liquid: 71227,
    separate: 32624, label: 'Non-marketable equity investments, including equity-method ventures.' },
  GOOGL: { end: '2026-09-30', accn: '0001652044-26-000084', cash: 56334, liquid: 208764,
    separate: 135230, label: 'Non-marketable securities including equity-method investments.' },
  AMD: { end: '2026-09-26', accn: '0000002488-26-000191', cash: 7404, liquid: 8372,
    separate: 1900, label: 'Non-marketable equity securities and other instruments, rounded to USD 0.1bn.' }
}

const reviewFocus = {
  KOG: 'The 2028 sales estimate interpolates between 2027 and the 2029 ambition. The company groups all deliveries from 2028 onward. Check the split, contract margins and the cost of new capacity in the order analysis below.',
  AKSO: 'Reconcile the 20% SLB OneSubsea stake with earnings before valuing it separately. The cash definition including liquid funds may differ from cash less debt in the DCF.',
  SUBC: 'Reconcile vessel utilisation and depreciation to the adjusted EBITDA outlook. The valuation reflects the standalone business and excludes merger synergies.',
  TGS: 'Check the effect of the well data disposal on trailing revenue and profit. Multi-client data investment and a survey contract can generate cash on very different schedules.',
  VEI: 'Check execution dates, inflation clauses and the margins on fixed-price work. Public contract values can already be in the last quarterly order book.',
  KMAR: 'Check aftermarket margins, the cost of the Berg Propulsion acquisition and whether cash is available to shareholders. The September balance sheet predates completion on 1 October.',
  AAPL: 'Separate device replacement cycles from recurring services. Check whether the services mix can support both growth and a higher margin after platform costs. Buybacks reduce the share count without raising operating income.',
  AKVA: 'Check how fast large equipment orders convert to revenue and cash. Compare customer advances with the inventory and installation work required before delivery.',
  AMD: 'The historical margin includes acquisition-related charges. Compare the cash cost of developing new products with amortisation, and check the mix of data centre and client sales.',
  AMZN: 'Model cloud capacity and fulfilment separately before relying on a group margin. The broad retail benchmark reflects only part of the business. Check lease-financed equipment as well as cash capex.',
  AUTO: 'Separate new warehouse orders from additions to existing installations. Check distributor inventories, acquisition-related intangibles and cash development spending.',
  AVGO: 'Acquisitions can change the software mix and the margin faster than the historical average suggests. Tangible capital excludes acquired technology and goodwill.',
  BAKKA: 'Separate the Faroese and Scottish operations. A change in harvest timing, biological losses or feed costs can materially change cash tied up in fish before harvest.',
  BWLPG: 'Check whether the sales outlook and the starting revenue include the same product trading activity. Compare freight earnings per vessel with charter cover and fleet value before extrapolating a contraction.',
  COST: 'Separate membership fee income from the merchandise margin. Check renewal rates, warehouse openings and the capital tied up before a new location reaches mature sales.',
  DIS: 'Reconcile reported operating profit with segment adjustments. Content production can absorb cash well before the related expense appears in earnings.',
  HAFNI: 'The sales forecast implies a decline of about 61% in three years. Check whether it refers to gross revenue or freight earnings after voyage costs. Compare vessel values, charter cover and net debt before extrapolating the decline.',
  HEX: 'Test whether existing factories can absorb higher volumes without another round of investment. Low utilisation and the timing of deliveries can make a constant capital budget misleading.',
  IBM: 'Separate customer financing receivables and their funding from operating debt. Check how much of software growth depends on acquisitions and how much comes from renewals.',
  INTC: 'The five-year average includes loss years. Compare factory utilisation, external foundry sales, government support and cash needed to complete plants before assuming a recovery.',
  KO: 'Separate unit case volume, price, currency and changes in bottler ownership. Check recurring concentrate margins against reported operating profit before extrapolating one year.',
  LSG: 'Separate farming earnings per kilogram from processing and distribution. Check biomass adjustments and the tax charge on farmed fish before assuming margins recover.',
  MCD: 'Franchise royalties, property rents and company-operated sales have different margins. Check rent commitments against lease liabilities and avoid counting the same obligation twice.',
  META: 'Compare the cash cost and useful lives of new computing assets with future advertising revenue. Reconcile reported operating expenses before carrying the margin forward.',
  NOD: 'Check whether sales growth can cover development spending and inventory needs. The nine-month recovery margin depends on the mix of products and the timing of customer orders.',
  NVDA: 'The three-year outlook compounds from an already large sales base. Compare it with regional chip growth below. Check customer concentration, purchase commitments and how long current pricing can last.',
  OKEA: 'Compare the production lives below with field-level reserves. Test the cost of reserves replacement, production decline, tax balances and abandonment liabilities before assuming perpetual cash flows.',
  ORCL: 'Compare the cash cost of data centre construction and lease commitments with the timing and profitability of contracted revenue. Review net debt alongside operating growth.',
  PLTR: 'Check recurring contract growth, remaining performance obligations and dilution. A very high return on a small book capital base may be difficult to repeat at larger scale.',
  RTX: 'Separate commercial aftermarket earnings from original equipment deliveries and programme charges. Test the timing of customer compensation and inventory build against cash flow.',
  SCATC: 'Consolidated debt includes financing at the project level. A project-by-project valuation needs ownership shares, debt service and cash available to the parent. The group DCF cannot resolve those claims.',
  TSLA: 'Separate vehicle volumes and pricing from storage and services. The projection assigns no separate value to unproven businesses. Check how much current capacity can support future demand.',
  V: 'Compare gross fees with client incentives, cross-border volumes and settlement risks. A high existing operating margin limits how much further margin expansion alone can explain.',
  WMT: 'Separate merchandise margins from membership and advertising income. Compare store remodels and distribution automation with growth in sales per store and cash after investment.'
}
