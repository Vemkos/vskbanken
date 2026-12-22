"""Reconcile the Oslo entitlement to the separate US close, FX and quarterly statements.

Run with Python 3.11+, duckdb and network access. All inputs use pinned revisions.
"""
import json
import math
import re
import runpy
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
market = runpy.run_path(str(ROOT / 'scripts/market-check.py'))
source, prices, session = (market[k] for k in ('source', 'prices', 'SESSION'))
OSLO = 'Kozienice/oslo-bors-dane-/dfd6de7c37a47098b97bf79b6a99cce93ab1ce06/data/raw/newsweb/tresc/'
FX = 'AllRates-Today/norges-bank-exchange-rate/ebcfce1ee3befb0cd468345d277fe17685fb9c5c/README.md'


def main():
    script = """
      const { DCF, listings } = require('./scripts/load-models')
      const m = DCF.assumptions('HAFNI', listings)
      const { sales, ebit, cash, debt, shares, distribution } = m
      console.log(JSON.stringify({sales, ebit, cash, debt, shares, distribution}))
    """
    inputs = json.loads(subprocess.check_output(['node', '-e', script], cwd=ROOT))
    d = inputs['distribution']
    notice = source(OSLO + '688436.txt').decode()
    oslo = notice.split('Shares registered in Euronext VPS:')[1].split('Shares registered in the Depository')[0]
    assert 'Ex-date: 17 December 2026' in oslo and d['exDate'] == '2026-12-17'
    assert '9 December 2026' in notice and d['announced'] == '2026-12-09'
    assert 'both the third and fourth quarters of 2026' in notice
    shares = int(re.search(r'([0-9,]+) Class A shares of TORM', notice)[1].replace(',', ''))
    assert shares == round(d['stakeShares'] * 1e6) and d['symbol'] == 'TRMD'
    fx = source(FX).decode()
    assert 'published ' + session + ' by Norges Bank' in fx
    rate = float(re.search(r'\| USD \| NOK \| middle \| ([0-9.]+)', fx)[1])
    assert d['fx']['date'] == d['quoted'] == session and rate == d['fx']['rate']
    path = market['US'] + '/prices/2026.parquet'
    quote, = [px for day, px, _ in prices(path, [d['symbol']]) if day == session.replace('-', '')]
    assert quote == d['quote']
    value = shares / 1e6 * quote * rate
    assert math.isclose(value, d['value'])
    print(f'Oslo entitlement before ex-date: NOK {value:.3f}m, {value / inputs["shares"]:.4f} per share')

    interim, = [r['quarterlyStatements'] for r in json.loads(source(market['QUARTERS']))['rows']
                if r['symbol'] == 'HAFNI.OL']
    periods = interim['periods'][:4]
    assert interim['currency'] == 'USD' and [r['periodEnd'] for r in periods] == [
        '2026-09-30', '2026-06-30', '2026-03-31', '2025-12-31']
    # 9.59 is the common approximate translation rate inferred from the rounded
    # operating snapshot. It is not the date-specific market rate for the stake.
    for key, tag, n in [('sales', 'totalRevenue', 4), ('ebit', 'operatingIncome', 4),
                        ('cash', 'cash', 1), ('debt', 'totalDebt', 1)]:
        usd = sum(p['values'][tag] for p in periods[:n]) / 1e6
        delta = inputs[key] - usd * 9.59
        assert abs(delta) <= 5
        print(f'{key}: USD {usd:.3f}m, snapshot less translated = NOK {delta:.3f}m')


if __name__ == '__main__':
    main()
