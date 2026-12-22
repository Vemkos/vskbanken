// Contracted revenue and full-year project guidance, in millions.
// Dated disclosures only. No target prices or inferred conversion dates.
const contractEvidence = {
  PLTR: {
    end: '2026-09-30', accn: '0001321655-26-000048', total: 4900,
    windows: [[1, 1, 4900 * .44], [2, 3, 4900 * .37]],
    scope: 'Palantir expects about 44% in the next twelve months and 37% in months 13–36. The total excludes cancellable work and contracts of a year or less. Options and the broader deal value cannot be added to this amount.'
  },
  MSFT: {
    end: '2026-09-30', accn: '0001193125-26-436133', total: 683000,
    windows: [[1, 1, 683000 * .30]],
    scope: 'Microsoft expects about 30% within twelve months. The commercial portion of 677bn is included in the 683bn group total.'
  },
  ORCL: {
    end: '2026-08-31', accn: '0001193125-26-389274', total: 664000,
    windows: [[1, 1, 664000 * .13], [2, 3, 664000 * .37], [4, 5, 664000 * .34]],
    scope: 'Oracle expects about 13%, 37% and 34% over successive periods. The remaining 16% falls after year five. The filing excludes some variable consideration.'
  },
  GOOGL: {
    end: '2026-09-30', accn: '0001652044-26-000084', total: 567700,
    windows: [[1, 2, 567700 * .55]],
    scope: 'Alphabet expects just over 55% within two years. We use 55% as a rounded proxy. Google Cloud accounts for 560.8bn of the total. Short contracts entered the definition in 2026. The denominator includes all group revenue.'
  },
  AMD: {
    end: '2026-09-26', accn: '0000002488-26-000191', total: 246, windows: [[1, 1, 180]],
    scope: 'AMD excludes contracts with original terms of one year or less. The small disclosed amount gives little information about next year’s total chip demand.'
  },
  AMZN: {
    end: '2026-09-30', accn: '0001018724-26-000040', total: 578000, windows: [],
    scope: 'These commitments mainly relate to AWS contracts longer than a year. The weighted average remaining life of 6.1 years gives no annual schedule. Consumption and delivery determine recognition, so we leave annual coverage blank.'
  }
}

// Unlike the US data above these are calendar-year targets, not rolling years.
// The source dates and limits of the comparison are recorded in FINANCIALS.md.
const projectEvidence = {
  AKSO: {
    asOf: '2026-10-28', year: 2027, snapshot: '2026-12-11', source: 'https://newsweb.oslobors.no/message/684957',
    ccy: 'NOK', intake: 5400, total: 69300, guidance: [35000, 40000],
    netCash: 5800, cashDefinition: 'including liquid funds',
    associate: { name: 'SLB OneSubsea', owned: .20, annualUsd: 400, receivedQ3: 137 },
    note: 'Aker Solutions reported 0.4× book-to-bill for Q3. The total backlog spans several years. Management expects a 7–8% EBITDA margin in 2027 excluding net profit from SLB OneSubsea. This is different from the EBIT margin after depreciation.'
  },
  SUBC: {
    asOf: '2026-11-19', year: 2027, snapshot: '2026-12-11', source: 'https://newsweb.oslobors.no/message/686889',
    ccy: 'USD', intake: 900, total: 12544, guidance: [8000, 8000], scheduled: 6100,
    netCash: 734, cashDefinition: 'including lease liabilities',
    note: 'Q3 intake includes around USD 400m of new awards and 500m of escalations. The schedule allocates about 2.1bn to Q4, 6.1bn to 2027 and 4.3bn to later years. The 2027 margin guidance of about 25% is adjusted EBITDA, before depreciation and other adjustments.'
  }
}

// These rows document the difference between publication and booking. Only
// "Q4" has an explicit fourth-quarter booking statement for a firm contract.
// No face value goes straight into forecast sales. Amounts are in millions.
// [date, NewsWeb id, project, status, timing, currency?, approximate amount or range?]
const orderEvents = {
  AFG: [
    ['2026-10-19', 684305, 'Vestre Sælemyr', 'Selected', 'About 29 months starting in Q1 2027', 'NOK', 300],
    ['2026-11-02', 685326, 'Fornebu offices', 'Agreement', 'Completion in the second half of 2028', 'NOK', 400],
    ['2026-11-24', 687305, 'Drammen Helsepark', 'Agreement', 'May 2027 to March 2030', 'NOK', 673],
    ['2026-12-10', 688549, 'Ørland Air Station', 'Nominated', 'Signature expected in December or January, completion in 2029', 'NOK', 355]
  ],
  KOG: [
    ['2026-10-22', 684651, 'Danish JSM', 'Intent', 'Terms pending at the valuation date'],
    ['2026-10-29', 685050, 'US underwater systems', 'Q3', 'Already described in Q3 results', 'USD', 54],
    ['2026-12-07', 688233, 'Australian NSM', 'Signed', 'Delivery schedule unavailable', 'NOK', 1170],
    ['2026-12-09', 688507, 'Vard collaboration', 'Cooperation', 'Pursuit of a programme']
  ],
  AKSO: [
    ['2026-11-05', 685703, 'Maydan Mahzam', 'Letter of award', 'Q4 booking expected', 'NOK', 500, 1500],
    ['2026-11-17', 686660, 'Statfjord A', 'Intent', 'Final award pending, arrival in 2029–31', 'NOK', 500, 1500],
    ['2026-11-20', 687045, 'Avalon', 'Limited notice', 'Final award subject to approval in 2027'],
    ['2026-11-23', 687164, 'Brunei', 'Superseded', 'Same award as 11 December', 'NOK', 2500, 4000],
    ['2026-12-11', 688721, 'Brunei', 'Q4', 'JV contract, five years from July 2027 plus option', 'NOK', 2500, 4000]
  ],
  SUBC: [
    ['2026-11-02', 685290, 'Lyra', 'Award', 'Execution over 2026–28', 'USD', 150, 300],
    ['2026-11-13', 686519, 'Kosmos Energy', 'Award', 'Offshore work expected from 2028', 'USD', 50, 150],
    ['2026-11-26', 687578, 'Seven Viking', 'Extension', 'Extends existing coverage from end-2027 to end-2028', 'USD', 50, 150]
  ],
  VEI: [
    ['2026-10-14', 684063, 'Terningmoen', 'Q4', 'Completion in 2028', 'NOK', 311],
    ['2026-10-14', 684098, 'NTNU campus', 'Q3', 'Already included in the September backlog', 'NOK', 520],
    ['2026-10-23', 684712, 'Storo', 'Q4', 'Completion in 2029', 'NOK', 745],
    ['2026-11-05', 685723, 'Bergen offices', 'Q4', 'Completion in 2028', 'NOK', 120],
    ['2026-11-11', 686161, 'Lund', 'Q3', 'Already included in the September backlog', 'SEK', 212],
    ['2026-11-23', 687141, 'Løvdahlsparken', 'Q4', 'Completion in 2029', 'NOK', 164],
    ['2026-11-25', 687412, 'Ålesund fire station', 'Q4', 'Completion in 2029', 'NOK', 130],
    ['2026-12-07', 688271, 'Sjøly phase one', 'Q4', 'First homes in 2028', 'NOK', 440],
    ['2026-12-09', 688451, 'Åremma', 'Q4', 'Completion in 2028', 'NOK', 120],
    ['2026-12-09', 688474, 'Øygarden', 'Q4', 'Nearly NOK 500m, completion in 2029', 'NOK', 500]
  ],
  TGS: [
    ['2026-10-13', 683966, 'Pelotas Sul', 'Multi-client', 'Completion in Q2 or Q3 2027'],
    ['2026-11-12', 686266, 'Namibia', 'Award', 'Q4 mobilisation, about 120 days'],
    ['2026-12-02', 687955, 'Canada', 'Multi-client', 'Three surveys starting in Q1 2027'],
    ['2026-12-03', 688039, 'Petrobras', 'Award', 'H2 2027 subject to permitting, about five months'],
    ['2026-12-04', 688173, 'West Africa', 'Award', 'From late February 2027, about 3.5 months'],
    ['2026-12-07', 688236, 'Ifeatu', 'Multi-client', 'Processing follows data collection'],
    ['2026-12-10', 688528, 'Walvis Basin', 'Multi-client', 'Started in November 2026, about 135 days'],
    ['2026-12-11', 688712, 'European offshore wind', 'Award', 'Q2 2027, about 50 days']
  ]
}

// Quarterly disclosures without a full calendar-year revenue guide.
const pipelineEvidence = {
  AFG: { end: '2026-09-30', asOf: '2026-11-13', source: 'https://newsweb.oslobors.no/message/686430',
    ccy: 'NOK', total: 45958, priorTotal: 44382, nineSales: 25910, priorNineSales: 22740, nineEbit: 1422 },
  VEI: { end: '2026-09-30', asOf: '2026-11-12', source: 'https://newsweb.oslobors.no/message/686272',
    ccy: 'NOK', intake: 8300, total: 52600, nextTwelve: .59, scheduledGrowth: .14 },
  TGS: { end: '2026-09-30', asOf: '2026-10-22', source: 'https://newsweb.oslobors.no/message/684582',
    ccy: 'USD', intake: 357, total: 679, quarterSales: 397, quarterEbit: 86, gain: 41 }
}
