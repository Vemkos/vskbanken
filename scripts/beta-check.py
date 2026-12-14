"""Test two historical US beta estimates on later returns. Python 3.11+, duckdb, xlrd."""
import csv
import json
import sys
from collections import defaultdict
from datetime import date
from importlib import import_module

import xlrd

market = import_module('market-check')
INDUSTRY = ('Manan-S26/Valuation-Agent/8a532322254d847fb9b5fe678d418ade75f5dd04/'
            'data/damodaran/risk_discount_rate/betas.xls')


def industry_betas():
    sheet = xlrd.open_workbook(file_contents=market.source(INDUSTRY)).sheet_by_name('Industry Averages')
    assert sheet.cell_value(9, 15) == 'Average (2022-2026)'
    # Use only January inputs. A fixed statutory shield avoids importing
    # annual effective tax rates that could become known later in 2026.
    result = {}
    for i in range(10, sheet.nrows):
        row = sheet.row_values(i)
        name, raw, de, asset_beta = row[0], row[2], row[3], row[15]
        if isinstance(name, str) and all(isinstance(v, (int, float)) for v in (raw, de, asset_beta)):
            result[name.strip()] = (raw, asset_beta * (1 + (1 - .21) * de))
    return result


def usa():
    with (market.ROOT / 'reviews/2026-12-14.csv').open(encoding='utf-8') as f:
        sectors = {r['ticker']: r['industry'] for r in csv.DictReader(f) if r['currency'] == 'USD'}
    industry = industry_betas()
    index = dict(market.prices(market.US + '/indices/US500.parquet'))
    weeks = {date.fromisoformat(d).isocalendar()[:2]: d for d in sorted(index) if d <= '20261204'}
    before = [d for d in weeks.values() if d <= '20260102'][-157:]
    after = [d for d in weeks.values() if d >= '20260109']
    assert (before[0], before[-1], len(before)) == ('20230106', '20260102', 157)
    assert (after[0], after[-1], len(after)) == ('20260109', '20261204', 48)
    required = set(before + after)
    histories = defaultdict(dict)
    for year in range(2023, 2027):
        for day, close, ticker in market.prices(f'{market.US}/prices/{year}.parquet', list(sectors)):
            if day in required:
                assert close > 0 and day not in histories[ticker]
                histories[ticker][day] = close
    for ticker, sector in sectors.items():
        series = histories[ticker]
        assert set(series) == required
        raw, mature = industry[sector]
        past = market.estimate(series, index, before)[0]
        yield [ticker, 'US500 weekly', len(after) - 1, past, round(raw, 6), round(mature, 6),
               *market.estimate(series, index, after)]


def post_separation():
    # Different index and frequency. No pre-separation projection or pooled score.
    feed = json.loads(market.source(market.OSLO_ALT))
    assert feed['idx']['n'] == 'OSEBX' and feed['dates'][-1] == market.SESSION
    dates = feed['dates'][:-1]
    assert dates[0] == '2026-10-01' and dates[-1] == '2026-12-10' and len(dates) == 51
    stock = dict(zip(feed['dates'], feed['t']['KOG']['c'], strict=True))
    index = dict(zip(feed['dates'], feed['idx']['c'], strict=True))
    return ['KOG', 'OSEBX daily', len(dates) - 1, '', '', '', *market.estimate(stock, index, dates)]


if __name__ == '__main__':
    writer = csv.writer(sys.stdout, lineterminator='\n')
    writer.writerow(['ticker', 'sample', 'returns', 'prior_beta', 'raw_industry_beta', 'industry_proxy',
                     'observed_beta', 'standard_error', 'r_squared'])
    writer.writerows(usa())
    writer.writerow(post_separation())
