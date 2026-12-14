"""Rebuild the dated price checks and equity betas. Requires Python 3.11+ and duckdb."""
import csv
import json
import math
import statistics
from collections import defaultdict
from datetime import date
from pathlib import Path
from urllib.request import urlopen

import duckdb

ROOT = Path(__file__).resolve().parents[1]
REVIEW = ROOT / 'reviews/2026-12-13.csv'
SESSION = '2026-12-11'
US = 'curry1004angel/us-stock-data/dd2c86ce8465da251f17f1c019c96f57b5ccc646/data'
PULSE = 'Shimon-Tugeman/sp500-pulse-data/032bacac944eb7033213a0fdc76e6df491ab7b46/data/latest.json'
OSLO = 'keresell-coder/oslo-screener/ee2e52212de61d2e330040253691cebd16062c21/report_2026-12-13T131300Z.csv'
OSLO_ALT = 'junaidhaji-coder/tdn-julekuler/2d27a239a6a0786709356ff31a617278fe1ce661/data/market.json'
QUARTERS = 'keresell-coder/oslo-market-workspace/dc6be0566d36bc72d6af3a381bf46d2e62848389/docs/data/fundamentals-all.json'


def source(path):
    with urlopen('https://raw.githubusercontent.com/' + path, timeout=90) as response:
        return response.read()


def prices(path, tickers=None):
    # Keep archived inputs separate from the website. Read data, never source code.
    import tempfile
    with tempfile.NamedTemporaryFile(suffix='.parquet') as f:
        f.write(source(path))
        f.flush()
        sql = 'SELECT date, close FROM read_parquet(?)'
        params = [f.name]
        if tickers:
            sql = 'SELECT date, close, ticker FROM read_parquet(?) WHERE ticker IN (SELECT unnest(?))'
            params.append(tickers)
        return duckdb.execute(sql + ' ORDER BY date', params).fetchall()


def estimate(series, benchmark, ends):
    def returns(values):
        return [values[b] / values[a] - 1 for a, b in zip(ends, ends[1:])]
    x, y = returns(benchmark), returns(series)
    slope, intercept = statistics.linear_regression(x, y)
    residual = sum((yi - intercept - slope * xi) ** 2 for xi, yi in zip(x, y))
    avg = statistics.mean(x)
    error = math.sqrt(residual / (len(x) - 2) / sum((xi - avg) ** 2 for xi in x))
    return [round(n, 6) for n in (slope, error, statistics.correlation(x, y) ** 2)]


def risk_checks(tickers):
    # Use exactly the same dates for the stock and index. The close being tested
    # cannot enter either risk estimate, even through an incomplete last week.
    sp = dict(prices(US + '/indices/US500.parquet'))
    sessions = sorted(d for d in sp if '20211101' <= d <= '20261130')
    monthly = list({d[:6]: d for d in sessions}.values())
    weekly = list({date.fromisoformat(d).isocalendar()[:2]: d for d in sessions if d <= '20261127'}.values())[-157:]
    assert len(monthly) == 61 and monthly[-1] == '20261130'
    assert len(weekly) == 157 and weekly[-1] == '20261127'
    dates = set(monthly + weekly)
    last = SESSION.replace('-', '')
    histories = defaultdict(dict)
    for year in range(2021, 2027):
        for day, close, ticker in prices(f'{US}/prices/{year}.parquet', tickers):
            if day in dates or day == last:
                assert close > 0 and day not in histories[ticker]
                histories[ticker][day] = close
    cross = json.loads(source(PULSE))
    assert cross['asOf'] == cross['dates'][-1] == SESSION
    checks = {row['s']: row['px'][-1] for row in cross['stocks']}
    result = {}
    for ticker in tickers:
        series = histories[ticker]
        assert series[last] == checks[ticker], ticker
        result[ticker] = dict(close=series[last], monthly=estimate(series, sp, monthly),
                              weekly=estimate(series, sp, weekly))
    return result


def oslo_checks(tickers):
    feed = json.loads(source(OSLO_ALT))
    assert feed['last'] == feed['dates'][-1] == SESSION
    rows = csv.DictReader(line for line in source(OSLO).decode().splitlines() if not line.startswith('#'))
    valid = {row['ticker']: float(row['close']) for row in rows
             if row['data_status'] == 'current' and row['date'] == row['last_valid_ohlc_date'] == SESSION}
    result = {}
    for ticker in tickers:
        primary = valid.get(ticker + '.OL')
        secondary = feed['t'].get(ticker, {}).get('c', [None])[-1]
        if primary and secondary:
            assert primary == secondary, ticker
        assert primary or secondary, ticker
        result[ticker] = dict(close=primary or secondary,
                              sources='both' if primary and secondary else 'screener' if primary else 'market')
    return result


def quarters(tickers):
    result = {}
    for record in json.loads(source(QUARTERS))['rows']:
        symbol = record['symbol']
        if not symbol.endswith('.OL') or symbol[:-3] not in tickers:
            continue
        data = record['quarterlyStatements']
        periods = data['periods'][:4][::-1]
        if [p['periodEnd'] for p in periods] != ['2025-12-31', '2026-03-31', '2026-06-30', '2026-09-30']:
            continue
        rows = []
        for period in periods:
            values = period['values']
            def millions(key):
                v = values.get(key)
                return round(v / 1e6, 6) if v is not None else None
            rows.append(dict(end=period['periodEnd'], sales=millions('totalRevenue'),
                             operating=millions('operatingIncome'), cfo=millions('operatingCashFlow'),
                             capex=millions('capitalExpenditure')))
        result[symbol[:-3]] = dict(ccy=data['currency'], fetched=data['fetchedAt'][:10], rows=rows)
    return result


def render():
    with REVIEW.open(encoding='utf-8') as f:
        directory = {row['ticker']: row for row in csv.DictReader(f)}
    us = [t for t in directory if directory[t]['currency'] == 'USD']
    oslo = [t for t in directory if directory[t]['currency'] == 'NOK']
    market = {**risk_checks(us), **oslo_checks(oslo)}
    for t, row in directory.items():
        assert market[t]['close'] == float(row['reference']), t

    def emit(name, values):
        print('const ' + name + ' = {')
        for key, value in sorted(values.items()):
            print(f'  {key}: {json.dumps(value, allow_nan=False)},')
        print('}')

    print('// Generated by scripts/market-check.py. See FINANCIALS.md for sources and limitations.')
    print('// US monthly and weekly estimates = [equity beta, slope standard error, R-squared].')
    print(f"const closeDate = '{SESSION}'")
    emit('marketEvidence', market)
    print('\n// Last four quarters, local reporting currency in millions. Capex is a signed cash outflow.')
    emit('osloInterims', quarters(oslo))


if __name__ == '__main__':
    render()
