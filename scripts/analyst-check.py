"""Extract reference data for the December valuation review. Python 3.11+, no API keys."""
import argparse
import csv
import json
import math
import sys
from bisect import bisect_left
from datetime import date
from pathlib import Path
from urllib.parse import urlparse
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
SESSION = '2026-12-11'
US = 'rogergmg/stock-upside-weekly/5c9d633ab5e976c547481606a71d383110d24448/data/aggregate/2026-12-11.json'
WEEKLY = US.replace('/aggregate/', '/weekly/')
PULSE = 'Shimon-Tugeman/sp500-pulse-data/032bacac944eb7033213a0fdc76e6df491ab7b46/data/latest.json'
SECOND = 'jhyunkn/market-analysis/ae73a3206a68a5a0b8989bc56883fcd5692b5258/config/analyst_targets.json'
OSLO = 'keresell-coder/oslo-market-workspace/dc6be0566d36bc72d6af3a381bf46d2e62848389/docs/data/'


def source(path):
    with urlopen('https://raw.githubusercontent.com/' + path, timeout=60) as response:
        return json.load(response)


def target(row):
    count = row['analysts']
    low, mean, high = (row[k] for k in ('low', 'mean', 'high'))
    if not (all(isinstance(v, (int, float)) and math.isfinite(v) and v > 0
                for v in (count, low, mean, high)) and int(count) == count and low <= mean <= high):
        raise ValueError(f'Invalid analyst range: {row}')
    return dict(count=int(count), low=low, mean=mean, high=high)


def paired_target(entry, history):
    """Only pair the same analyst and firm on the day of the rating.

    A separate report may carry a different horizon. A missing horizon
    stays unknown and rules the target out of any discount calculation.
    """
    matches = [item for item in history if item['field'] == 'target'
               and item.get('status_at_cutoff') in ('active', 'unknown or different horizon')
               and item['firm'] == entry['firm'] and item['analyst'] == entry['analyst']
               and item['issued_at'][:10] == entry['issued_at'][:10]]
    if len(matches) != 1:
        return None
    row, = matches
    assert math.isfinite(row['value']) and row['value'] > 0 and row['source'].startswith('https://')
    assert row.get('horizon_months') in (None, 12)
    return row


def recent_calls(ticker, detail, dates, closes):
    """One vote per named firm. Do not use the publisher's forecast weights."""
    aliases = {
        'Citi': ['Citigroup'], 'J.P. Morgan': ['JP Morgan', 'JPMorgan'],
        'Bank of America': ['B of A Securities', 'BofA', 'BofA Securities', 'Bank of America Securities'],
        'Truist': ['Truist Financial', 'Truist Securities'],
    }
    names = {name.casefold(): firm for firm, other in aliases.items() for name in [firm, *other]}
    latest = {}
    assert detail['coverage'] == 'partial'
    entries = detail['ratings']['contributors']
    assert len(entries) == detail['ratings']['count']
    for entry in entries:
        issued = entry['issued_at'][:10]
        age = (date.fromisoformat(SESSION) - date.fromisoformat(issued)).days
        if not 0 <= age <= 90:
            continue
        assert entry['age_days'] == age
        name = entry['firm'].strip()
        firm = names.get(name.casefold(), name)
        key = firm.casefold()
        label = entry['bucket']
        assert label in ('Buy', 'Hold', 'Sell') and name[0].isalpha() and entry['value'][0].isalpha()
        prior = latest.get(key)
        if prior and prior['issued'] >= issued:
            if prior['issued'] == issued and prior['category'] != label:
                raise ValueError(f'Conflicting same-day calls by {firm} for {ticker}')
            continue
        price = paired_target(entry, detail['history'])
        # Intraday times are incomplete. Compare to the last session strictly
        # before the stated date, including for weekend publications.
        pos = bisect_left(dates, issued) - 1
        assert pos >= 0 and 1 <= (date.fromisoformat(issued) - date.fromisoformat(dates[pos])).days <= 5
        assert closes[pos] > 0 and entry['source'].startswith('https://')
        latest[key] = dict(ticker=ticker, firm=firm, original_firm=name, issued=issued, age_days=age,
                           original_rating=entry['value'], category=label,
                           source_domain=urlparse(entry['source']).hostname,
                           prior_session=dates[pos], prior_close_usd=closes[pos], reference_close_usd=closes[-1],
                           paired_target_usd=price['value'] if price else '',
                           horizon_months=price['horizon_months'] if price else '',
                           rating_source=entry['source'], target_source=price['source'] if price else '')
    return [latest[k] for k in sorted(latest)]


def us(directory, calls):
    primary = source(US)
    secondary = source(SECOND)
    weekly = source(WEEKLY)
    tape = source(PULSE)
    dates = tape['dates']
    prices = {row['s']: row['px'] for row in tape['stocks']}
    assert dates == sorted(set(dates)) and tape['asOf'] == dates[-1] == SESSION
    assert weekly['reference_session'] == SESSION
    coverage = {row['symbol']: row for row in weekly['ranked']}
    assert primary['reference_session'] == SESSION and primary['fetched_at'][:10] == '2026-12-12'
    assert secondary['synced_at'] == '2026-12-13'
    result = {}
    for row in primary['issuers']:
        ticker = row['symbol']
        # A US symbol can identify a different business or an ADR for an Oslo listing.
        if directory.get(ticker, {}).get('currency') != 'USD' or row['status'] != 'eligible':
            continue
        assert ticker not in result and row['yf_symbol'] == ticker and row['currency'] == 'USD'
        assert row['close_date'] == SESSION and abs(row['close'] - float(directory[ticker]['reference'])) < .005
        assert row['aggregate']['provider'] == 'Yahoo Finance (via yfinance)'
        other = secondary['targets'][ticker]
        assert other['source'] == 'nasdaq' and other['as_of'] == secondary['synced_at']
        sample = coverage[ticker]
        assert sample['close_date'] == SESSION and sample['currency'] == 'USD' and sample['close'] == row['close']
        history = prices[ticker]
        assert len(history) == len(dates) and history[-1] == row['close']
        records = recent_calls(ticker, weekly['details'][ticker], dates, history)
        calls.extend(records)
        assert records and sample['coverage'] == 'partial'
        counts = {label: sum(r['category'] == label for r in records) for label in ('Buy', 'Hold', 'Sell')}
        literal = sum(r['original_rating'] in ('Buy', 'Strong Buy') for r in records)
        assert 0 <= literal <= counts['Buy']
        paired = [r for r in records if r['paired_target_usd']]
        higher = [r for r in paired if r['paired_target_usd'] > r['reference_close_usd']]
        pairs = dict(total=len(paired), higher=len(higher),
                     positive=sum(r['category'] == 'Buy' for r in higher),
                     year=sum(r['horizon_months'] == 12 for r in paired))
        result[ticker] = dict(ccy='USD', **target(row['aggregate']), nasdaq=target(other),
                              rating=row['aggregate']['recommendation'], ratings=counts,
                              literalBuys=literal, pairs=pairs)
        if row['dividend_rate'] is not None and row['dividend_rate'] > 0:
            result[ticker]['dividendRate'] = row['dividend_rate']
    return result


def oslo(directory):
    result = {}
    labels = {r['symbol']: r for r in source(OSLO + 'fundamentals-all.json')['rows']}
    for row in source(OSLO + 'consensus.json')['sources']:
        symbol = row['symbol']
        if not symbol.endswith('.OL') or directory.get(symbol[:-3], {}).get('currency') != 'NOK':
            continue
        ticker = symbol[:-3]
        assert ticker not in result and row['target_currency'] == 'NOK'
        assert row['source'] == 'Yahoo Finance via yfinance' and row['collected_at'][:10] == '2026-12-02'
        quotes = {k: row['target_' + k] for k in ('low', 'mean', 'high')}
        result[ticker] = dict(ccy='NOK', **target(dict(analysts=row['analyst_count'], **quotes)))
        # A recommendation label is independent of the number of price targets.
        detail = labels.get(symbol)
        if detail:
            assert detail['fetchedAt'][:10] == row['collected_at'][:10] and detail['currency'] == 'NOK'
            if detail['recommendationKey'] not in ('none', None):
                result[ticker]['rating'] = detail['recommendationKey']
            amount = detail['dividendRate']
            if amount is not None and amount > 0:
                # Provider yields can use inconsistent units. Verify that
                # the cash amount is relative to the quoted NOK price.
                assert math.isclose(amount / detail['price'] * 100, detail['dividendYield'])
                result[ticker]['dividendRate'] = amount
    return result


def peers():
    rows = source(OSLO + 'benchmarks/KOG.OL.json')['groups'][0]['items']
    # The provider's P/E is already dimensionless. In particular, dividing BA.L's
    # price in pence by its earnings in pounds without conversion gives a 100x error.
    assert all(r['priceObservedAt'][:10] == '2026-12-02' for r in rows)
    eps, = [r['epsForward'] for r in rows if r['symbol'] == 'KOG.OL' and r['currency'] == 'NOK']
    ratios = {r['symbol']: r['providerForwardPE'] for r in rows if r['symbol'] != 'KOG.OL'}
    assert len(ratios) == 10 and all(math.isfinite(v) and v > 0 for v in [eps, *ratios.values()])
    return dict(eps=eps, ratios=ratios)


def render(ratings_only=False):
    with (ROOT / 'reviews/2026-12-14.csv').open(encoding='utf-8') as f:
        directory = {r['ticker']: r for r in csv.DictReader(f) if r['gap_pct']}
    calls = []
    comparisons = us(directory, calls)
    if ratings_only:
        writer = csv.DictWriter(sys.stdout, fieldnames=calls[0].keys(), lineterminator='\n')
        writer.writeheader()
        writer.writerows(sorted(calls, key=lambda row: (row['ticker'], row['firm'].casefold())))
        return
    comparisons.update(oslo(directory))
    assert len(comparisons) == 48
    # Link the archived revisions rather than a live feed that may have changed.
    def link(path):
        owner, name, revision, rest = path.split('/', 3)
        return f'https://github.com/{owner}/{name}/blob/{revision}/{rest}'
    print('// Generated by scripts/analyst-check.py. Comparisons only. See FINANCIALS.md.')
    print('const analystSnapshot = {')
    print(f"  closeDate: '{SESSION}',")
    print(f"  USD: {{ collected: '2026-12-12', url: '{link(US)}' }},")
    print(f"  NOK: {{ collected: '2026-12-02', url: '{link(OSLO + 'consensus.json')}' }},")
    print(f"  nasdaq: {{ collected: '2026-12-13', url: '{link(SECOND)}' }},")
    print(f"  usRatings: '{link(WEEKLY)}',")
    print(f"  usCloses: '{link(PULSE)}',")
    print(f"  osloRatings: '{link(OSLO + 'fundamentals-all.json')}',")
    print(f"  peers: {{ collected: '2026-12-02', url: '{link(OSLO + 'benchmarks/KOG.OL.json')}',")
    for key, val in peers().items():
        print(f'    {key}: {json.dumps(val, allow_nan=False)},')
    print('  },')
    print('  quotes: {')
    for ticker, rec in sorted(comparisons.items()):
        print(f'    {ticker}: {json.dumps(rec, allow_nan=False)},')
    print('  }')
    print('}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--ratings', action='store_true', help='Print dated firm-level US rating sample as CSV')
    render(parser.parse_args().ratings)
