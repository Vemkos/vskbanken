// NOK per USD. Dated separately from the operating inputs.
const usdNok = {
  from: 'USD', to: 'NOK', date: '2026-12-11', rate: 9.9131,
  source: 'https://github.com/AllRates-Today/norges-bank-exchange-rate/blob/ebcfce1ee3befb0cd468345d277fe17685fb9c5c/README.md#L35-L72'
}

// Name, currency, date, price, shares (m), sales, EBIT, cash, debt (m), beta, tax, ROIC, 3Y sales growth.
const snapshot = {
  "EQNR": ["Equinor ASA", "NOK", "Dec 11, 2026", 366.2, 2370, 1160000, 371270, 230120, 284470, -0.6, 0.7042, 0.22940000000000002, 0.0151],
  "AKRBP": ["Aker BP ASA", "NOK", "Dec 11, 2026", 296.2, 630.73, 126350, 86880, 25000, 92780, 0.01, 0.7637, 0.1155, 0.0837],
  "TEL": ["Telenor ASA", "NOK", "Dec 11, 2026", 133.8, 1360, 74770, 17700, 37130, 83610, 0.27, 0.1313, 0.1085, -0.0111],
  "NHY": ["Norsk Hydro ASA", "NOK", "Dec 11, 2026", 63.04, 1970, 206220, 44820, 19540, 35130, 0.78, 0.3135, 0.24350000000000002, 0.0044],
  "ORK": ["Orkla ASA", "NOK", "Dec 11, 2026", 108.8, 961.73, 70420, 7350, 1440, 23950, 0.18, 0.1749, 0.0904, 0.011399999999999999],
  "MOWI": ["Mowi ASA", "NOK", "Dec 11, 2026", 230, 527.29, 70320, 10720, 1770, 40680, 0.49, 0.27399999999999997, 0.1001, 0.0941],
  "YAR": ["Yara International ASA", "NOK", "Dec 11, 2026", 383.6, 254.73, 161940, 18850, 8380, 36740, 0.29, 0.2248, 0.12689999999999999, 0.0184],
  "SALM": ["SalMar ASA", "NOK", "Dec 11, 2026", 577.5, 135.44, 30840, 5710, 581, 21000, 0.6, 0.252, 0.1018, 0.128],
  "TOM": ["Tomra Systems ASA", "NOK", "Dec 11, 2026", 78.65, 295.7, 16190.000000000002, 1860, 729.69, 7140, 1.26, 0.2444, 0.1079, 0.0956],
  "ATEA": ["Atea ASA", "NOK", "Dec 11, 2026", 170.4, 111.57, 41190, 1540, 583, 3430, 0.71, 0.2095, 0.184, 0.068],
  "AKSO": ["Aker Solutions ASA", "NOK", "Dec 11, 2026", 35.24, 486.05, 55730, 2490, 5770, 2680, -0.12, 0.21550000000000002, 0.256, -0.1549],
  "AUTO": ["AutoStore Holdings", "NOK", "Dec 11, 2026", 15.49, 3360, 7000, 2230, 1450, 1850, 2.13, 0.2169, 0.1061, 0.1974],
  "GENO": ["General Oceans ASA", "NOK", "Dec 11, 2026", 13.28, 190.11, 1370, 138.56, 504.42, 112.62, null, 0.18780000000000002, 0.1278, 0.0788],
  "KMAR": ["Kongsberg Maritime ASA", "NOK", "Dec 11, 2026", 60.56, 879.61, 27510, 3130, 6140, 4400, null, 0.2336, 0.3412, 0.0835],
  "VAR": ["V\u00e5r Energi ASA", "NOK", "Dec 11, 2026", 42.09, 2750, 116220, 71400, 45570, 77430, -0.39, 0.7701000000000001, 0.2983, 0.1149],
  "SUBC": ["Subsea 7", "NOK", "Dec 11, 2026", 373.4, 296.15, 74320, 11420, 14440, 7400, 0.57, 0.2949, 0.1936, 0.0417],
  "BWLPG": ["BW LPG", "NOK", "Dec 11, 2026", 223.2, 151.86, 35610, 8070, 3780, 8500, 0.14, 0.0707, 0.2846, -0.44229999999999997],
  "HAFNI": ["Hafnia", "NOK", "Dec 11, 2026", 91.35, 535.33, 26580, 6250, 2870, 9340, -0.21, 0.0012, 0.19039999999999999, -0.26920000000000005, {
    // Unconsolidated shares, outside operating income and cash. Oslo VPS dates.
    distribution: {
      name: 'TORM', symbol: 'TRMD', stakeShares: 20.356061,
      announced: '2026-12-09', exDate: '2026-12-17', source: 'https://newsweb.oslobors.no/message/688436',
      quote: 35.50, currency: 'USD', quoted: '2026-12-11', fx: usdNok,
      priceSource: 'https://github.com/curry1004angel/us-stock-data/blob/dd2c86ce8465da251f17f1c019c96f57b5ccc646/data/prices/2026.parquet',
      nav: 94.16, navDate: '2026-09-30', navSource: 'https://newsweb.oslobors.no/message/686774'
    }
  }],
  "BAKKA": ["P/F Bakkafrost", "NOK", "Dec 11, 2026", 405.4, 59.22, 10880, 2050, 761.54, 7910, 0.46, 0.2364, 0.0684, 0.1585],
  "LSG": ["Ler\u00f8y Seafood Group ASA", "NOK", "Dec 11, 2026", 44.6, 611.98, 33280, 1600, 4220, 13900, 0.52, 0.08220000000000001, 0.050199999999999995, 0.032],
  "ODF": ["Odfjell SE", "NOK", "Dec 11, 2026", 125.2, 79.19, 11520, 2040, 1590, 10980, -0.27, 0.0074, 0.1101, 0.0575],
  "BOUV": ["Bouvet ASA", "NOK", "Dec 11, 2026", 50.6, 102.36, 3880, 433.17, 210.56, 304.67, 0.39, 0.24280000000000002, 0.8304, 0.0487],
  "NORBT": ["Norbit ASA", "NOK", "Dec 11, 2026", 182.7, 63.98, 3030, 654.9, 191.4, 1070, 0.48, 0.21600000000000003, 0.2681, 0.19469999999999998],
  "VEI": ["Veidekke ASA", "NOK", "Dec 11, 2026", 238.5, 135.48, 45890, 2260, 4860, 153, 0.74, 0.2107, 0.5766, 0.0575],
  "SNI": ["Stolt-Nielsen", "NOK", "Dec 11, 2026", 331.5, 53.12, 27330, 2990, 2029.9999999999998, 21830, -0.55, 0.1041, 0.059800000000000006, 0.0438],
  "NOD": ["Nordic Semiconductor ASA", "NOK", "Dec 11, 2026", 177.1, 198.46, 7830, 607.16, 2560, 1440, 1.05, null, 0.1107, 0.1966, {
    // Q3 2026, pp. 14–17 and the NWC reconciliation. Ratios use USD millions throughout.
    operatingMargin: (23.191 + 59.700 - 21.586) / (667.619 + 646.478 - 498.110),
    normalMargin: 59.700 / 646.478,
    capitalPerSale: (233.7 + 45.004 + 39.234 + 56.056 + 49.591) / (667.619 + 646.478 - 498.110),
    source: 'https://www.nordicsemi.com/-/media/Investor-Relations-and-QA/Quartely-Reports/2026/NOD-Q3-2026_Report.pdf',
    sourceLabel: 'Q3 2026 report (PDF)',
    basis: 'In USD millions, FY 2025 plus nine months of 2026 less nine months of 2025 gives sales of 815.99 and operating profit of 61.31. The nine-month EBIT margin is the recovery case. Capital includes working capital, fixed assets, leased assets, capitalised development and software. Only ratios transfer to the NOK model.'
  }],
  "WAWI": ["Wallenius Wilhelmsen ASA", "NOK", "Dec 11, 2026", 166.5, 440.02, 50070, 8080, 5040, 25380, 0.9, 0.0487, 0.1499, 0.0152],
  "BONHR": ["Bonheur ASA", "NOK", "Dec 11, 2026", 287, 42.53, 12460, 2400, 7080, 7070, 0.42, 0.16, 0.1557, -0.0001],
  "LINK": ["LINK Mobility Group Holding ASA", "NOK", "Dec 11, 2026", 24.46, 282.32, 8050.000000000001, 506.53, 721.31, 2770, 1.06, 0.23760000000000003, 0.0567, 0.1002],
  "AUSS": ["Austevoll Seafood ASA", "NOK", "Dec 11, 2026", 88.8, 201.82, 37110, 2180, 6340, 16170.000000000002, 0.47, 0.1468, 0.05, 0.037200000000000004],
  "PHO": ["Photocure ASA", "NOK", "Dec 11, 2026", 43.8, 26.97, 684.69, 102.38, 162.4, 9.4, 0.26, 0.30760000000000004, 0.2082, 0.10490000000000001],
  "HEX": ["Hexagon Composites ASA", "NOK", "Dec 11, 2026", 12.18, 332.98, 3060, 135.39, 660.93, 1390, 0.78, null, 0.0345, 0.2194],
  "KIT": ["Kitron ASA", "NOK", "Dec 11, 2026", 91.5, 218.7, 11640, 1110, 1040, 1460, 0.99, 0.1863, 0.24050000000000002, 0.2842],
  "AFG": ["AF Gruppen ASA", "NOK", "Dec 11, 2026", 217, 114.04, 35120, 2020, 2100, 1570, 0.53, 0.2299, 0.4186, 0.0571],
  "OKEA": ["OKEA ASA", "NOK", "Dec 11, 2026", 44.85, 103.91, 9550, 3390, 4560, 3610, -0.36, 0.8181999999999999, 0.08750000000000001, 0.0911],
  "VEND": ["Vend Marketplaces ASA", "NOK", "Dec 11, 2026", 228.4, 200.87, 6390, 1900, 3220, 2740, 0.76, null, 0.08140000000000001, 0.075],
  "AKVA": ["AKVA group ASA", "NOK", "Dec 11, 2026", 160.5, 36.48, 4390, 330.61, 192.3, 1690, 0.1, 0.09369999999999999, 0.1063, 0.0853],
  "SATS": ["Sats ASA", "NOK", "Dec 11, 2026", 48, 192.08, 5680, 1010, 280, 6300, 0.81, 0.2213, 0.10460000000000001, 0.0487],
  "TGS": ["TGS ASA", "NOK", "Dec 11, 2026", 134.4, 196.76, 13050, 3460, 1420, 7100, 0.01, 0.4213, 0.0801, 0.0349],
  "NAS": ["Norwegian Air Shuttle ASA", "NOK", "Dec 11, 2026", 14.2, 1050, 38590, 1670, 11260, 17320, 0.98, 0.1968, 0.0855, 0.0455],
  "DOFG": ["DOF Group ASA", "NOK", "Dec 11, 2026", 140.6, 246.28, 21770, 5650, 3840, 15700, -0.01, 0.16519999999999999, 0.1496, 0.0631],
  "EPR": ["Europris ASA", "NOK", "Dec 11, 2026", 84.5, 163.65, 15080, 1390, 1040, 5790, 0.48, 0.2666, 0.11380000000000001, 0.0394],
  "SCATC": ["Scatec ASA", "NOK", "Dec 11, 2026", 92.3, 159.85, 4360, 1250, 3770, 33120, 1.22, null, 0.0183, 0.4261],
  "MULTI": ["Multiconsult ASA", "NOK", "Dec 11, 2026", 133, 27.56, 5880, 345.24, 81.16, 1510, 0.01, 0.2593, 0.0987, 0.1469],
  "AAPL": ["Apple", "USD", "Dec 11, 2026", 338.65, 14530, 478830, 158060, 136940, 94480, 1.07, 0.1699, 0.9329000000000001, 0.0821],
  "MSFT": ["Microsoft", "USD", "Dec 11, 2026", 439.91, 7430, 346450, 163190, 64510.00000000001, 133930, 1.06, 0.1968, 0.2845, 0.21059999999999998],
  "NVDA": ["NVIDIA", "USD", "Dec 11, 2026", 127.53, 24060, 361810, 239090, 97730, 38710, 2.32, 0.16460000000000002, 1.4464, 0.6215999999999999],
  "TSLA": ["Tesla", "USD", "Dec 11, 2026", 349.17, 3950, 103570, 3520, 45450, 16450, 1.71, 0.22190000000000001, 0.04820000000000001, 0.15109999999999998],
  "GOOGL": ["Alphabet", "USD", "Dec 11, 2026", 268.85, 12290, 471100, 156980, 265100, 150330, 1.2, 0.18059999999999998, 0.2873, 0.2493],
  "AMZN": ["Amazon.com", "USD", "Dec 11, 2026", 252.39, 10810, 797460, 104370, 114230, 304840, 1.46, 0.22390000000000002, 0.1306, 0.1617],
  "META": ["Meta Platforms", "USD", "Dec 11, 2026", 687.34, 2560, 241610, 91270, 82450, 114840, 1.26, 0.0458, 0.3446, 0.2306],
  "AMD": ["Advanced Micro Devices", "USD", "Dec 11, 2026", 420.28, 1660, 45440, 8100, 15780, 9210, 2.57, 0.0481, 0.1293, 0.5705],
  "NFLX": ["Netflix", "USD", "Dec 11, 2026", 61.89, 4110, 49730, 15560, 8220, 17530, 1.59, 0.16570000000000001, 0.3592, 0.11170000000000001],
  "AVGO": ["Broadcom", "USD", "Dec 11, 2026", 350.8, 4770, 106530, 55120, 28620, 57220, 1.5, 0.12990000000000002, 0.3518, 0.509],
  "PLTR": ["Palantir Technologies", "USD", "Dec 11, 2026", 179.83, 2410, 7290, 3330, 10560, 225.27, 1.64, 0.013600000000000001, 4.39, 0.6306],
  "LMT": ["Lockheed Martin", "USD", "Dec 11, 2026", 610.34, 231, 79120, 8570, 5960, 20500, 0.1, 0.1492, 0.2944, 0.0729],
  "RTX": ["RTX Corporation", "USD", "Dec 11, 2026", 206.04, 1350, 95990, 12580, 9170, 38870, 0.29, 0.1872, 0.1014, 0.0849],
  "COST": ["Costco Wholesale", "USD", "Dec 11, 2026", 1048.88, 443.8, 311610, 11970, 23200, 8500, 0.82, 0.2359, 0.6004, 0.0802],
  "WMT": ["Walmart", "USD", "Dec 11, 2026", 124.17, 7920, 745180, 30350, 13430, 82530, 0.51, 0.2285, 0.1393, 0.048600000000000004],
  "KO": ["The Coca-Cola Company", "USD", "Dec 11, 2026", 94.18, 4300, 51050, 16430, 16600, 42480, 0.26, 0.1736, 0.2071, 0.022799999999999997],
  "XOM": ["ExxonMobil Holdings", "USD", "Dec 11, 2026", 152.54, 4080, 388230, 49990, 12150, 34250, 0.19, 0.2457, 0.1276, 0.0804],
  "CVX": ["Chevron", "USD", "Dec 11, 2026", 198.47, 1950, 227180, 34180, 12800, 33530, 0.49, 0.2948, 0.10710000000000001, 0.059699999999999996],
  "ORCL": ["Oracle", "USD", "Dec 11, 2026", 97.18, 3120, 71780, 24600, 37080, 169140, 1.81, 0.1295, 0.132, 0.39549999999999996],
  "ADBE": ["Adobe", "USD", "Dec 11, 2026", 207.89, 389.2, 26640, 9430, 5950, 6540, 1.39, 0.2236, 0.5991, 0.0414],
  "CRM": ["Salesforce", "USD", "Dec 11, 2026", 164.55, 796, 45310, 9740, 7330, 42260, 1.27, 0.2384, 0.10890000000000001, 0.1002],
  "INTC": ["Intel", "USD", "Dec 11, 2026", 54.65, 5320, 59890, 6180, 54010, 50130, 2.44, null, 0.0475, 0.1654],
  "QCOM": ["QUALCOMM", "USD", "Dec 11, 2026", 155.65, 1070, 43120, 8990, 7680, 15990, 1.73, null, 0.2749, 0.1328],
  "DIS": ["The Walt Disney Company", "USD", "Dec 11, 2026", 131.7, 1710, 102340, 16950, 6680, 47890, 1.35, 0.25079999999999997, 0.0808, 0.0504],
  "NKE": ["NIKE, Inc.", "USD", "Dec 11, 2026", 34.16, 1490, 45890, 4140, 8370, 11130, 1.03, 0.20670000000000002, 0.1937, -0.0181],
  "PEP": ["PepsiCo", "USD", "Dec 11, 2026", 133.97, 1380, 98240, 15760, 11160, 51880, 0.3, 0.201, 0.2016, 0.038700000000000005],
  "MCD": ["McDonald's", "USD", "Dec 11, 2026", 283.78, 705.78, 27780, 12800, 1190, 54540, 0.4, 0.2126, 0.18100000000000002, 0.006999999999999999],
  "V": ["Visa Inc.", "USD", "Dec 11, 2026", 429.4, 1880, 45900, 30440, 14080, 22960, 0.77, 0.1634, 0.5660000000000001, 0.11230000000000001],
  "MA": ["Mastercard", "USD", "Dec 11, 2026", 661.33, 871.18, 36290, 21800, 10460, 23940, 0.75, 0.18920000000000003, 0.9693, 0.1295],
  "IBM": ["International Business Machines", "USD", "Dec 11, 2026", 275.3, 945.12, 69870, 12840, 11060, 67140, 0.78, null, 0.1494, 0.0467],
  "CSCO": ["Cisco Systems", "USD", "Dec 11, 2026", 117.58, 3940, 66960, 18190, 15850, 31460, 1.01, 0.1741, 0.2348, 0.1106],
  "KOG": ["Kongsberg Gruppen ASA", "NOK", "Dec 11, 2026", 387.8, 879.609245, 39263, 6483,
    3477 + 2888, 3477, .767111207, .198, (6483 / 39263) * (1 - .198) / (1309 / 7701),
    (100000 * (29670 / 30951) / 39263) ** (1 / 3) - 1, {
      otherAssets: 5235 - 1188, capitalPerSale: 1309 / 7701, sectorReturn: .13720753, spread: .0136, countryPremium: .00405544,
      outlook: Array(4).fill((150 / 100) ** .25 - 1), normalMargin: .16210705,
      // Q3 note 5. Keep comparable IFRS orders separate from the headline including JVs.
      orders: {
        end: '2026-09-30',
        lastQ4: 31562 - 21969, priorScheduledQ4: 8266, nineMonths: 29670,
        lastSeptemberForCurrentYear: 26633, scheduledQ4: 11488, scheduledNext: 51299,
        scheduledLater: 107002, total: 169788, includingJVs: 174243,
        // Press release and management figures include proportional joint ventures.
        management: { sales9M: 30951, intake9M: 67000, q3Sales: 11328,
          q3Intake: 23300, q3Change: 16700, priorQ3Intake: 9500 },
        capexRate: (1918 + 256) / 29670, depreciationRate: (174 + 110) / 10842
      },
      source: 'research.html#report',
      basis: 'Continuing operations. The 2029 and 2033 sales ambitions of NOK 100bn and 150bn are scaled to IFRS at 29,670 / 30,951. Years 4–7 assume 10.67% annual growth. The exit margin uses the nine-month segment mix adjustment. Initial ROIC uses NOK 1,309m of net investment per NOK 7,701m of sales growth. Other assets include associates less minorities.'
    }],
  "ELK": ["Elkem ASA", "NOK", "Dec 11, 2026", 33.22, 362.547608, 14554, 1016,
    11918 - 6459, 11918, 1.386278626, .24, .14938346, .02, {
      otherAssets: 4213 - 790 - 130, normalMargin: .11296891, sectorReturn: .14938346,
      spread: .01775, countryPremium: .01069564, source: 'elkem.html#report',
      basis: 'The operating scenario assumes 2% sales growth and a recovery to FY 2025 segment margins at the trailing mix. ROIC uses sector returns. Other assets include net assets held for sale less minorities.'
    }]
}

const dateLabel = new Intl.DateTimeFormat('en-US', {
  month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'
})
const closeLabel = dateLabel.format(new Date(closeDate))
const listings = Object.fromEntries(Object.entries(snapshot).map(([ticker, values]) => {
  const [name, ccy, date, price, shares, sales, ebit, cash, debt, beta, tax, roc, growth, notes = {}] = values
  const filings = filingHistory[ticker]
  const esef = esefHistory[ticker]
  const market = date === closeLabel ? marketEvidence[ticker] : undefined
  const interims = osloInterims[ticker]
  return [ticker, { name, ccy, date, price, shares, sales, ebit, cash, debt, beta, tax, roc, growth, notes, filings, esef, market, interims }]
}))
