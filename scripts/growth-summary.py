"""Summarise sales transition errors from the two growth-study.py exports."""
import argparse
import csv
import random
import statistics
import sys
from collections import defaultdict
from pathlib import Path


def load(path):
    with path.open(encoding='utf-8') as f:
        rows = list(csv.DictReader(f))
    if not rows or len({(r['ticker'], r['fiscal_year'], r['fade_years']) for r in rows}) != len(rows):
        raise ValueError('Missing or repeated company, fiscal year and fade length')
    return rows


def score(group, policy, test, rows):
    def errors(model):
        return [float(r[model + '_error_pct']) for r in rows]

    def mae(values):
        return statistics.mean(map(abs, values))

    history, sector = errors('history'), errors('sector')
    # Average the paired absolute error differences for each issuer. Sample
    # entire issuers, so several overlapping windows do not act as independent
    # evidence. Common macro shocks and sample selection still matter.
    differences = defaultdict(list)
    for r, a, b in zip(rows, history, sector):
        differences[r['ticker']].append(abs(a) - abs(b))
    per_issuer = [statistics.mean(values) for values in differences.values()]
    rng = random.Random(20261211)
    sample = sorted(sum(rng.choices(per_issuer, k=len(per_issuer))) / len(per_issuer) for _ in range(5000))
    margins = [r for r in rows if r['latest_margin_error_pp'] and r['pooled_margin_error_pp']]
    values = dict(group=group, policy=policy, test=test, firms=len(per_issuer), windows=len(rows),
                  binding=sum(int(r['cap_binds']) for r in rows),
                  history_mae_pct=mae(history), sector_mae_pct=mae(sector),
                  pooled_mae_pct=mae(errors('pooled')), direct_mae_pct=mae(errors('direct')),
                  stable_mae_pct=mae(errors('stable')),
                  history_median_abs_pct=statistics.median(map(abs, history)),
                  sector_median_abs_pct=statistics.median(map(abs, sector)),
                  history_bias_pct=statistics.mean(history), sector_bias_pct=statistics.mean(sector),
                  firm_weighted_mae_delta_pp=statistics.mean(per_issuer),
                  resampled_delta_p025_pp=sample[124], resampled_delta_p975_pp=sample[4874],
                  margin_firms=len({r['ticker'] for r in margins}), margin_windows=len(margins),
                  latest_margin_mae_pp=mae(float(r['latest_margin_error_pp']) for r in margins) if margins else '',
                  pooled_margin_mae_pp=mae(float(r['pooled_margin_error_pp']) for r in margins) if margins else '')
    return {k: round(v, 4) if isinstance(v, float) else v for k, v in values.items()}


def summary(site, controls):
    peers = {years: [r for r in controls if r['fade_years'] == years] for years in ('7', '12')}
    keys = lambda rows: {(r['ticker'], r['fiscal_year'], r['origin_accn'], r['outcome_accn']) for r in rows}
    if len(controls) != sum(map(len, peers.values())) or keys(peers['7']) != keys(peers['12']):
        raise ValueError('Mismatched control policies')
    if {r['ticker'] for r in site} & {r['ticker'] for r in controls}:
        raise ValueError('Control group overlaps site')
    for group, policy, rows in [('Site', 'by sector', site), ('Control', '7y 2%', peers['7']),
                                 ('Control', '12y 3%', peers['12'])]:
        tests = {
            'all': rows,
            'origins 2020 to 2022': [r for r in rows if int(r['fiscal_year']) >= 2020],
            'spaced origins': [r for r in rows if r['fiscal_year'] in ('2016', '2019', '2022')],
            'comparatives within 1bp': [r for r in rows if float(r['max_revision_pct']) < .01],
            'recent CAGR above 15%': [r for r in rows if float(r['recent_cagr_pct']) > 15],
            'history binds': [r for r in rows if r['cap_binds'] == '1']
        }
        for test, subset in tests.items():
            if subset:
                yield score(group, policy, test, subset)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('site', type=Path)
    parser.add_argument('controls', type=Path)
    args = parser.parse_args()
    results = list(summary(load(args.site), load(args.controls)))
    writer = csv.DictWriter(sys.stdout, fieldnames=results[0], lineterminator='\n')
    writer.writeheader()
    writer.writerows(results)
