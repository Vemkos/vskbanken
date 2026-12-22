"""Check sales transitions against subsequent 10-Ks. No stock prices or targets.

A completed three-year sales path stands in for the first three model years.
Forecast only the following three years. Use the sector convention, never a
present-day company ROIC, to limit growth in the historical experiment.
"""
import argparse
import csv
import gzip
import io
import json
import math
import subprocess
import sys
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
REPO = 'Xing-Agent/stock_data'
REVISION = 'd54086f9811af0b81588218f1267116a9edf17bb'
SOURCE = f'{REPO}/{REVISION}/fundamentals_ext'
ARCHIVE = 'https://raw.githubusercontent.com/'
LEDGER = 'weightedshares/sp500-buybacks-sbc-open-dataset/a01ecad30aac9489391752a107d059d936f21113/data/sp500-full-annual-ledger.csv'
FOLDERS = {'GOOGL': 'GOOG', 'AVGO': 'AVGO__1730168'}
TAGS = ('Revenues', 'RevenueFromContractWithCustomerExcludingAssessedTax', 'SalesRevenueNet')


def universe():
    code = """
      const { DCF, filingHistory, listings } = require('./scripts/load-models')
      console.log(JSON.stringify(Object.keys(filingHistory).sort().map(t => {
        const s = DCF.assumptions(t, listings).sector
        return [t, filingHistory[t].cik, s.id, s.fadeYears, s.stableGrowth, s.transitionCeiling ?? .15]
      })))
    """
    return json.loads(subprocess.check_output(['node', '-e', code], cwd=ROOT))


def controls(exclude):
    # Use the full nonfinancial sample outside the site, excluding utilities
    # and real estate. Apply each transition length to the same businesses.
    with urlopen(ARCHIVE + LEDGER, timeout=45) as response:
        issuers = {int(row['cik']): row for row in csv.DictReader(io.TextIOWrapper(response))}
    tree = f'https://api.github.com/repos/{REPO}/git/trees/{REVISION}'
    with urlopen(tree + '?recursive=1', timeout=60) as response:
        index = json.load(response)
    if index['truncated']:
        raise ValueError('Incomplete company file list')
    folders = {f['path'].split('/')[1] for f in index['tree'] if
               f['path'].startswith('fundamentals_ext/') and f['path'].endswith('/fundamentals.json.gz')}
    for cik, row in sorted(issuers.items()):
        sector = row['gics_sector']
        if cik in exclude or sector in ('Financials', 'Real Estate', 'Utilities'):
            continue
        ticker = row['ticker']
        if ticker not in folders and f'{ticker}__{cik}' not in folders:
            continue
        folder = ticker if ticker in folders else f'{ticker}__{cik}'
        yield ticker, cik, sector, folder


def read_facts(ticker, cik, cache, symbol):
    path = cache / (ticker + '.gz') if cache else None
    if path and path.exists():
        raw = path.read_bytes()
    else:
        url = f'{ARCHIVE}{SOURCE}/{symbol}/fundamentals.json.gz'
        with urlopen(url, timeout=45) as response:
            raw = response.read()
    obj = json.loads(gzip.decompress(raw))
    if int(obj['cik']) != cik:
        # A ticker may have been reused by a different issuer.
        print(f'Excluded {ticker} due to CIK mismatch', file=sys.stderr)
        return None
    if path and not path.exists():
        path.write_bytes(raw)
    return obj['financial_versions']


def days(start, end):
    return (date.fromisoformat(end) - date.fromisoformat(start)).days


def original(r):
    # Select the year first reported in this 10-K. The only comparative used
    # below is the prior-year denominator printed in this very same filing.
    return (r['unit'] == 'USD' and r['form'] == '10-K' and r['pit_eligible'] and
            r['acceptance_verified'] and r['period_verified'] and r['accepted_at'] and
            r['fiscal_year'] == r['reported_fiscal_year'] and r['fiscal_period'] == 'FY' and
            r['period_start'] and 355 <= days(r['period_start'], r['period_end']) <= 375 and
            0 < days(r['period_end'], r['accepted_at'][:10]) <= 150)


def annual(facts):
    by_year = defaultdict(list)
    for row in facts['Revenue']:
        if original(row) and row['source_tag'] in TAGS:
            by_year[row['fiscal_year']].append(row)
    profits = [r for r in facts['OperatingIncomeLoss'] if original(r)]
    comparatives = defaultdict(list)
    for r in facts['Revenue']:
        if (r['form'] == '10-K' and r['unit'] == 'USD' and r['fiscal_period'] == 'FY' and
                r['pit_eligible'] and r['period_verified'] and r['acceptance_verified'] and
                r['period_start'] and 355 <= days(r['period_start'], r['period_end']) <= 375):
            comparatives[r['filing_accession'], r['source_tag'], r['period_end']].append(r)
    records = {}
    for year, rows in sorted(by_year.items()):
        # Prefer consolidated revenue including e.g. membership fees. Never
        # sum alternative XBRL tags, or combine different accessions.
        previous = records.get(year - 1)

        def comparative(r):
            if previous is None:
                return None
            matches = comparatives[r['filing_accession'], r['source_tag'], previous['end']]
            if len(matches) == 1 and float(matches[0]['value']) > 0:
                return float(matches[0]['value'])
            return None

        row = min(rows, key=lambda r: (comparative(r) is None, TAGS.index(r['source_tag'])))
        same = [r for r in rows if r['source_tag'] == row['source_tag']]
        if len(same) != 1 or float(row['value']) <= 0:
            continue
        match = [p for p in profits if all(p[k] == row[k] for k in
                 ('filing_accession', 'period_start', 'period_end'))]
        records[year] = dict(sales=float(row['value']), previous=comparative(row), end=row['period_end'],
                             filed=row['accepted_at'], accn=row['filing_accession'],
                             ebit=float(match[0]['value']) if len(match) == 1 else None)
    return records


def forecasts(records, ticker, sector, fade, stable, ceiling):
    for year in range(2016, 2023):
        window = [records.get(y) for y in range(year - 7, year + 4)]
        if not all(window) or any(not 355 <= days(a['end'], b['end']) <= 375 or
                                  a['filed'] >= b['filed'] for a, b in zip(window, window[1:])):
            continue
        sales = [r['sales'] for r in window]
        # Chain annual ratios from paired numbers in each filing. A change
        # of XBRL tag or a restated prior year cannot create a spurious jump.
        if any(r['previous'] is None for r in window[1:]):
            continue
        factors = [r['sales'] / r['previous'] for r in window[1:]]
        # Years 0–4 supply the old growth cap. Years 4–7 are the completed
        # three-year growth path. Only years 8–10 score the sales forecast.
        past = math.prod(factors[:4]) ** .25 - 1
        recent = math.prod(factors[4:7]) ** (1 / 3) - 1
        with_cap = max(0, min(recent, max(stable, min(ceiling, past))))
        without_cap = max(0, min(recent, ceiling))
        pooled_growth = max(0, min(math.prod(factors[:7]) ** (1 / 7) - 1, ceiling))
        actual = math.prod(factors[7:])
        largest_revision = max(abs(b['previous'] / a['sales'] - 1) for a, b in zip(window, window[1:]))

        def error(start):
            factor = math.prod(1 + start + (stable - start) * i / fade for i in (1, 2, 3))
            return 100 * (factor / actual - 1)
        result = dict(ticker=ticker, sector=sector, fade_years=fade, fiscal_year=year,
                      origin_filed=window[7]['filed'][:10], origin_accn=window[7]['accn'],
                      outcome_accn=window[10]['accn'], max_revision_pct=100 * largest_revision,
                      prior_cagr_pct=100 * past,
                      recent_cagr_pct=100 * recent, next_cagr_pct=100 * (actual ** (1 / 3) - 1),
                      cap_binds=int(with_cap < without_cap - 1e-10),
                      history_error_pct=error(with_cap), sector_error_pct=error(without_cap),
                      pooled_error_pct=error(pooled_growth),
                      direct_error_pct=error(recent), stable_error_pct=error(stable),
                      latest_margin_error_pp=None, pooled_margin_error_pp=None)
        prior = window[3:8]
        if all(r['ebit'] is not None for r in [*prior, window[10]]):
            target = window[10]['ebit'] / sales[10]
            latest = prior[-1]['ebit'] / sales[7]
            pooled = sum(r['ebit'] for r in prior) / sum(sales[3:8])
            result.update(latest_margin_error_pp=100 * (latest - target),
                          pooled_margin_error_pp=100 * (pooled - target))
        yield {k: round(v, 6) if isinstance(v, float) else v for k, v in result.items()}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache-dir', type=Path, help='Reuse files from this pinned archive only')
    parser.add_argument('--controls', action='store_true', help='Evaluate separate US comparison group')
    args = parser.parse_args()
    cache = args.cache_dir
    if cache:
        cache.mkdir(parents=True, exist_ok=True)

    companies = universe()
    if args.controls:
        companies = list(controls({cik for _, cik, *_ in companies}))

    def study(company):
        ticker, cik, sector, *policy = company
        folder = policy[0] if args.controls else FOLDERS.get(ticker, ticker)
        facts = read_facts(ticker, cik, cache, folder)
        if facts is None:
            if not args.controls:
                raise ValueError(f'CIK mismatch for {ticker}')
            return []
        records = annual(facts)
        policies = [(7, .02, .15), (12, .03, .15)] if args.controls else [policy]
        return [row for rules in policies for row in forecasts(records, ticker, sector, *rules)]

    with ThreadPoolExecutor(max_workers=4) as workers:
        rows = [row for batch in workers.map(study, companies) for row in batch]
    writer = csv.DictWriter(sys.stdout, fieldnames=rows[0], lineterminator='\n')
    writer.writeheader()
    writer.writerows(rows)


if __name__ == '__main__':
    main()
