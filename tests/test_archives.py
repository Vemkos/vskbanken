"""Offline checks for the dates, denominators and samples used in the review."""
import csv
import gzip
import io
import json
import runpy
import tempfile
import unittest
from collections import Counter
from contextlib import redirect_stderr
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
STUDY = runpy.run_path(str(ROOT / 'scripts/growth-study.py'))
CALLS = runpy.run_path(str(ROOT / 'scripts/analyst-check.py'))


def report(suffix):
    with (ROOT / f'reviews/2026-12-20-{suffix}.csv').open(encoding='utf-8') as f:
        return list(csv.DictReader(f))


class BrokerArchive(unittest.TestCase):
    def test_one_rating_per_house_and_company_matches_report(self):
        rows = report('ratings')
        self.assertEqual(len(rows), 435)
        self.assertEqual(len({(r['ticker'], r['firm'].casefold()) for r in rows}), len(rows))
        sample = {r['ticker']: r for r in report('comparisons') if r['partial_buy']}
        self.assertEqual(len(sample), 29)
        self.assertEqual({r['ticker'] for r in rows}, set(sample))
        votes, actual, confirmed = Counter(), Counter(), Counter()
        for ticker, ref in sample.items():
            company = [r for r in rows if r['ticker'] == ticker]
            ratings = Counter(r['category'] for r in company)
            for k in ('Buy', 'Hold', 'Sell'):
                self.assertEqual(ratings[k], int(ref['partial_' + k.lower()]))
            direct = sum(r['original_rating'] in ('Buy', 'Strong Buy') for r in company)
            self.assertEqual(direct, int(ref['literal_buy_or_strong_buy']))
            paired = [r for r in company if r['paired_target_usd']]
            higher = [r for r in paired if float(r['paired_target_usd']) > float(ref['close'])]
            self.assertEqual(len(paired), int(ref['paired_targets']))
            self.assertEqual(len(higher), int(ref['paired_above_close']))
            self.assertEqual(sum(r['category'] == 'Buy' for r in higher), int(ref['positive_among_above']))
            self.assertEqual(sum(r['horizon_months'] == '12' for r in paired), int(ref['paired_horizon_12m']))
            for r in company:
                days = (date.fromisoformat(ref['close_date']) - date.fromisoformat(r['issued'])).days
                self.assertEqual(days, int(r['age_days']))
                self.assertTrue(0 <= days <= 90)
                self.assertLess(r['prior_session'], r['issued'])
                self.assertEqual(float(r['reference_close_usd']), float(ref['close']))
                self.assertEqual(bool(r['target_source']), bool(r['paired_target_usd']))
                self.assertIn(r['horizon_months'], ('', '12'))
                if not r['paired_target_usd']:
                    self.assertFalse(r['horizon_months'])
                    continue
                price = float(r['paired_target_usd'])
                above = price > float(ref['close'])
                votes[price > float(r['prior_close_usd']), above] += 1
                if above:
                    actual[r['category']] += 1
                    if r['horizon_months']:
                        confirmed[r['category']] += 1
        self.assertEqual(actual, {'Buy': 200, 'Hold': 53, 'Sell': 2})
        self.assertEqual(confirmed, {'Buy': 22, 'Hold': 4})
        self.assertEqual(votes, {(True, True): 243, (False, False): 23, (False, True): 12, (True, False): 11})

    def test_no_fuzzy_matches_for_targets(self):
        call = dict(firm='Citi', analyst='A', issued_at='2026-11-10')
        target = dict(call, field='target', status_at_cutoff='active', source='https://example.com',
                      horizon_months=12, value=101)
        pair = CALLS['paired_target']
        self.assertEqual(pair(call, [target]), target)
        self.assertIsNone(pair(call, [target, target]))
        for change in [dict(field='rating'), dict(firm='Citigroup'), dict(analyst='B'),
                       dict(issued_at='2026-11-11'), dict(status_at_cutoff='withdrawn')]:
            self.assertIsNone(pair(call, [target | change]))
        unknown = target | dict(status_at_cutoff='unknown or different horizon', horizon_months=None)
        self.assertIsNone(pair(call, [unknown])['horizon_months'])

    def test_latest_per_firm_and_prior_trading_session(self):
        first = dict(firm='Citi', analyst='A', issued_at='2026-12-04', age_days=7,
                     value='Hold', bucket='Hold', source='https://example.com')
        second = first | dict(firm='Citigroup', analyst='B', issued_at='2026-12-06', age_days=5,
                              value='Outperform', bucket='Buy')

        def recent(entries):
            detail = dict(coverage='partial', history=[], ratings=dict(count=len(entries), contributors=entries))
            return CALLS['recent_calls']('X', detail, ['2026-12-03', '2026-12-04', '2026-12-11'], [100, 110, 120])

        for order in [[first, second], [second, first]]:
            row, = recent(order + [first | dict(issued_at='2026-12-12'), first | dict(issued_at='2026-09-11')])
            self.assertEqual((row['firm'], row['original_rating'], row['prior_close_usd']), ('Citi', 'Outperform', 110))
        self.assertEqual(recent([first])[0]['prior_close_usd'], 100)
        with self.assertRaises(ValueError):
            recent([second, second | dict(bucket='Sell')])


def fact(year, value, **overrides):
    return dict(unit='USD', form='10-K', pit_eligible=True, acceptance_verified=True,
                period_verified=True, accepted_at=f'{year + 1}-02-01', fiscal_year=year,
                reported_fiscal_year=year, fiscal_period='FY', period_start=f'{year}-01-01',
                period_end=f'{year}-12-31', filing_accession=f'A{year}', source_tag='Revenues',
                value=value) | overrides


class GrowthStudy(unittest.TestCase):
    def test_eligibility_and_reused_symbol(self):
        original = STUDY['original']
        self.assertTrue(original(fact(2016, 100)))
        for change in [dict(unit='EUR'), dict(form='10-K/A'), dict(period_verified=False),
                       dict(acceptance_verified=False), dict(pit_eligible=False), dict(fiscal_period='Q4'),
                       dict(accepted_at='2016-12-31'), dict(accepted_at='2017-07-01'), dict(reported_fiscal_year=2015)]:
            self.assertFalse(original(fact(2016, 100, **change)))
        for length in (354, 364, 371, 376):
            start = date(2016, 12, 31) - timedelta(days=length)
            self.assertEqual(bool(original(fact(2016, 100, period_start=start.isoformat()))), length in (364, 371))
        with tempfile.TemporaryDirectory() as directory, redirect_stderr(io.StringIO()):
            path = Path(directory)
            (path / 'X.gz').write_bytes(gzip.compress(json.dumps({'cik': '42'}).encode()))
            self.assertIsNone(STUDY['read_facts']('X', 100, path, 'X'))

    def test_same_filing_tag_and_period(self):
        prior = fact(2015, 100)
        current = fact(2016, 90, source_tag='SalesRevenueNet')
        comparative = prior | dict(reported_fiscal_year=2016, filing_accession='A2016',
                                   source_tag='SalesRevenueNet', value=75, accepted_at='2017-02-01')

        def annual(*others):
            data = dict(Revenue=[prior, current, *others], OperatingIncomeLoss=[
                fact(2016, 10, filing_accession='other'), fact(2016, 11)])
            return STUDY['annual'](data)

        year = annual(comparative, fact(2016, 91))[2016]
        self.assertEqual((year['previous'], year['sales'], year['ebit']), (75, 90, 11))
        self.assertIsNone(annual(comparative | dict(source_tag='Revenues'))[2016]['previous'])
        self.assertIsNone(annual(comparative | dict(filing_accession='A2015'))[2016]['previous'])
        self.assertIsNone(annual(comparative, comparative)[2016]['previous'])
        self.assertNotIn(2016, annual(current))

    def test_no_future_sales_or_ebit_in_predictors(self):
        records = {}
        for y in range(2009, 2020):
            sales = 100 * 1.05 ** min(y - 2009, 4) * 1.2 ** min(max(0, y - 2013), 3)
            prior = records[y - 1]['sales'] if y > 2009 else None
            records[y] = dict(sales=sales, previous=prior, ebit=sales * (.1 if y <= 2016 else .15),
                              end=f'{y}-12-31', filed=f'{y + 1}-02-01', accn=str(y))

        def study(data):
            return list(STUDY['forecasts'](data, 'X', 'tech', 7, .02, .15))

        r, = study(records)
        self.assertEqual((r['fiscal_year'], r['prior_cagr_pct'], r['recent_cagr_pct'], r['next_cagr_pct']),
                         (2016, 5, 20, 0))
        self.assertEqual((r['cap_binds'], r['latest_margin_error_pp'], r['pooled_margin_error_pp']), (1, -5, -5))
        self.assertLess(r['history_error_pct'], r['sector_error_pct'])
        revised = records[2019] | dict(sales=2 * records[2019]['sales'])
        new, = study(records | {2019: revised})
        for metric in ('history', 'sector', 'pooled', 'direct', 'stable'):
            k = metric + '_error_pct'
            self.assertAlmostEqual(100 + r[k], 2 * (100 + new[k]), places=5)
        for changes in [dict(previous=None), dict(end='2018-06-30'), dict(filed='2015-02-01')]:
            self.assertFalse(study(records | {2018: records[2018] | changes}))


if __name__ == '__main__':
    unittest.main()
