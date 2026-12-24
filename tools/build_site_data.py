"""Crema Signal: turn the model + DefiLlama data into site/data/site.json (the only file the website reads).

Run after the data pull and training:  python build_site_data.py [site_folder]
"""
import json, os, sys, datetime as dt
import numpy as np, pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
os.chdir(HERE)
SITE = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, 'site')
TODAY = pd.Timestamp(os.environ.get('CREMA_TODAY', dt.date.today().isoformat()))
HIGH, MED = 0.20, 0.10                       # chance bands, honest in testing
EXCLUDE = ['CEX', 'Chain', 'Canonical Bridge']

# ---------------- model (same features as train.py)
exec(open('train.py').read().split("res = {")[0])          # gives d, lab, X, y, FEATS, features, logit, cv_scores
final = logit().fit(X, y)
sc, coef = final[0], final[-1].coef_[0]
rep = json.load(open('model_report.json'))
tiers = json.load(open('tiers.json')) if os.path.exists('tiers.json') else None

def band(p):
    return 'HIGH' if p >= HIGH else ('MEDIUM' if p >= MED else 'LOW')

if tiers is None:                                           # rebuild honest band rates
    _, p = cv_scores(logit, reps=10)
    def rates(pp, yy):
        out = {}
        for k in ('HIGH', 'MEDIUM', 'LOW'):
            m = np.array([band(v) == k for v in pp])
            out[k] = {'n': int(m.sum()), 'doubled': int(yy[m].sum()), 'rate': round(float(yy[m].mean()), 3) if m.sum() else None}
        return out
    past = (lab.raise_date < '2025-01-01').values
    pf = logit().fit(X[past], y[past]).predict_proba(X[~past])[:, 1]
    tiers = {'tiers': rates(p, y), 'future_tiers': rates(pf, y[~past])}
    json.dump(tiers, open('tiers.json', 'w'))

LABELS = {  # feature -> (label when it pushes up, label when it pushes down)
    'early_growth': ('Deposits growing since the raise', 'Deposits flat or falling since the raise'),
    'size_w2': ('Still small, room to grow', 'Already big at week 2'),
    'pre_trend': ('Rising before the raise', 'Falling before the raise'),
    'volatility': ('Deposits moving a lot', 'Deposits very steady'),
    'fees_to_tvl': ('Earns a lot of fees for its size', 'Earns little for its size'),
    'fees_growth': ('Fees growing (real users)', 'Fees shrinking'),
    'has_fees': ('Earns fees', 'No fee data yet'),
    'young': ('Young project', 'Older project'),
    'market_mood': ('Crypto market rising', 'Crypto market falling'),
    'has_token': ('Has a token', 'No token'),
    'round_size': ('Big raise', 'Small raise'),
    'size_missing': ('Raise size disclosed', 'Raise size kept secret'),
    'later_round': ('Raised before', 'First raise'),
    'public_sale': ('Private investors', 'Public token sale'),
}
def reasons(row):
    z = features(pd.DataFrame([row])).values[0]
    contrib = (z - sc.mean_) / sc.scale_ * coef
    out = []
    for f, c in sorted(zip(FEATS, contrib), key=lambda t: -abs(t[1]))[:5]:
        if abs(c) < 0.02: continue
        out.append({'label': LABELS[f][0] if c > 0 else LABELS[f][1], 'dir': 'up' if c > 0 else 'down', 'size': round(float(abs(c)), 3)})
    m = max([r['size'] for r in out] or [1])
    for r in out: r['w'] = round(r['size'] / m * 100)
    return out

# ---------------- projects + weekly deposits
fp = pd.read_csv('funded_projects_all.csv', parse_dates=['raise_date'])
fp = fp[~fp.category.isin(EXCLUDE)]
tv = pd.read_csv('tvl_history_all.csv', parse_dates=['date'])
tv = tv[tv.slug.isin(fp.slug.unique())]
start = TODAY - pd.Timedelta(weeks=26)
wk = (tv[tv.date >= start - pd.Timedelta(days=7)].set_index('date').groupby('slug').tvl.resample('W-SUN').last().reset_index())
series = {s: [(r.date.strftime('%Y-%m-%d'), round(float(r.tvl))) for r in g.itertuples() if r.date >= start and pd.notna(r.tvl)] for s, g in wk.groupby('slug')}

def money(v):
    if v is None or (isinstance(v, float) and np.isnan(v)): return None
    v = float(v)
    if v <= 0: return 'none'
    if v < 1000: return 'under $1K'
    for div, suf in ((1e9, 'B'), (1e6, 'M'), (1e3, 'K')):
        if abs(v) >= div: return f'${v / div:.{2 if div == 1e9 else (2 if v / div < 10 and div == 1e6 else (1 if div == 1e6 else 0))}f}{suf}'
    return f'${v:.0f}'

def round_label(r):
    parts = []
    rt = r['round'] if isinstance(r['round'], str) and r['round'] else 'Funding round'
    amt = f"${r['amount_musd']:.1f}M" if pd.notna(r['amount_musd']) else None
    parts.append(rt + (' ' + amt if amt else ''))
    if isinstance(r['lead_investors'], str) and r['lead_investors']: parts.append(r['lead_investors'])
    return ' · '.join(parts)

latest = fp.sort_values('raise_date').groupby('slug').tail(1).set_index('slug')

# ---------------- calls: rounds raised in the last 12 weeks (the ones still in play)
dd = d.copy(); dd['slug'] = dd.slug.astype(str)
recent = dd[(dd.raise_date >= TODAY - pd.Timedelta(weeks=12)) & (dd.raise_date <= TODAY)].copy()
recent = recent.sort_values('raise_date').groupby('slug').tail(1)
calls = []
for _, r in recent.iterrows():
    L = latest.loc[r.slug] if r.slug in latest.index else None
    same = fp[(fp.slug == r.slug) & (fp.raise_date == r.raise_date)]
    R0 = same.iloc[-1] if len(same) else L
    callday = r.raise_date + pd.Timedelta(weeks=2); verdict = r.raise_date + pd.Timedelta(weeks=12)
    item = {'slug': r.slug, 'name': r['name'], 'sector': str(r.category).upper(),
            'round': round_label(R0) if R0 is not None else '', 'raised': r.raise_date.strftime('%Y-%m-%d'),
            'call_date': callday.strftime('%Y-%m-%d'), 'verdict': verdict.strftime('%Y-%m-%d'),
            'deposits': money(L.tvl_now) if L is not None else None,
            'chg7': round(float(L.change_7d), 1) if L is not None and pd.notna(L.change_7d) else None,
            'token': bool(r.has_token)}
    if callday > TODAY:
        item.update(call='DUE', status='due')
    elif pd.isna(r.tvl_w2) or r.tvl_w2 < 10_000:
        item.update(call='NO CALL', status='nodeposits')
    else:
        p = float(final.predict_proba(features(pd.DataFrame([r])))[:, 1][0])
        item.update(call=band(p), score=round(p, 3), status='live' if callday >= TODAY - pd.Timedelta(days=14) else 'preview',
                    reasons=reasons(r), week2=money(r.tvl_w2))
    calls.append(item)
order = {'HIGH': 0, 'MEDIUM': 1, 'LOW': 2, 'DUE': 3, 'NO CALL': 4}
calls.sort(key=lambda c: (order[c['call']], -c.get('score', 0), c['raised']))

# ---------------- searchable list (every funded project)
projects = []
callmap = {c['slug']: c for c in calls}
for slug, L in latest.iterrows():
    projects.append({'slug': slug, 'name': L['name'], 'sector': str(L.category).upper(), 'round': round_label(L),
                     'raised': L.raise_date.strftime('%Y-%m-%d'), 'deposits': money(L.tvl_now),
                     'chg7': round(float(L.change_7d), 1) if pd.notna(L.change_7d) else None, 'token': bool(L.has_token),
                     'call': callmap.get(slug, {}).get('call'), 'series': series.get(slug, [])})
projects.sort(key=lambda p: p['name'].lower())

# ---------------- lab + leaderboards (graded history)
g = (lab.tvl_w12 / lab.tvl_w2).values
hist_bins = [0, .5, .8, 1, 1.25, 1.5, 2, 3, 1e12]
hist = np.histogram(g, hist_bins)[0].tolist()
lab2 = lab.assign(g=g)
sec = lab2.groupby('category').agg(n=('g', 'size'), med=('g', 'median'), dbl=('label', 'mean')).query('n>=8').sort_values('med', ascending=False)
inv = lab2.assign(inv=lab2.lead_investors.fillna('').str.split(', ')).explode('inv'); inv = inv[inv.inv != '']
ivt = inv.groupby('inv').agg(n=('g', 'size'), med=('g', 'median'), dbl=('label', 'mean')).query('n>=4').sort_values('med', ascending=False)
top = lab2[lab2.raise_date >= TODAY - pd.Timedelta(days=548)].sort_values('g', ascending=False).head(8)
weights = sorted(zip(FEATS, coef), key=lambda t: -abs(t[1]))[:8]
wmax = abs(weights[0][1])
cal = rep['calibration']

# ---------------- public scorecard: log each live call once, grade it at week 12
SCF = os.path.join(SITE, 'data', 'scorecard.json')
scorecard = json.load(open(SCF)) if os.path.exists(SCF) else {'graded': 0, 'right': 0, 'calls': []}
logged = {(c['slug'], c['raised']) for c in scorecard['calls']}
for c in calls:
    if c.get('status') == 'live' and (c['slug'], c['raised']) not in logged:
        scorecard['calls'].append({k: c.get(k) for k in ('slug', 'name', 'call', 'score', 'raised', 'call_date', 'verdict')} | {'result': None})
tvd = tv.set_index('date')
def tvl_near(slug, day, w=3):
    s = tvd[tvd.slug == slug].tvl
    s = s[(s.index >= day - pd.Timedelta(days=w)) & (s.index <= day + pd.Timedelta(days=w))]
    return float(s.median()) if len(s) else None
for c in scorecard['calls']:
    if c['result'] is None and pd.Timestamp(c['verdict']) <= TODAY - pd.Timedelta(days=3):
        a, b2 = tvl_near(c['slug'], pd.Timestamp(c['call_date'])), tvl_near(c['slug'], pd.Timestamp(c['verdict']))
        if a and b2:
            doubled = b2 >= 2 * a
            c['growth'] = round(b2 / a, 2); c['doubled'] = bool(doubled)
            c['result'] = 'right' if (doubled == (c['call'] == 'HIGH')) else 'wrong'
done = [c for c in scorecard['calls'] if c['result']]
scorecard['graded'], scorecard['right'] = len(done), sum(c['result'] == 'right' for c in done)

site = {
    'generated': TODAY.strftime('%Y-%m-%d'), 'week_of': (TODAY - pd.Timedelta(days=TODAY.weekday())).strftime('%Y-%m-%d'),
    'bands': {'HIGH': f'{HIGH:.0%} or more', 'MEDIUM': f'{MED:.0%} to {HIGH:.0%}', 'LOW': f'under {MED:.0%}'},
    'model': {'graded': rep['graded'], 'doubled': rep['doubled'], 'base_rate': rep['doubled'] / rep['graded'],
              'auc': rep['logistic']['auc'], 'auc_future': rep['logistic']['future_test']['auc'],
              'tiers': tiers['tiers'], 'future_tiers': tiers['future_tiers'], 'calibration': cal,
              'signals': [{'label': LABELS[f][0] if c > 0 else LABELS[f][1], 'dir': 'up' if c > 0 else 'down', 'w': round(abs(c) / wmax * 100)} for f, c in weights]},
    'lab': {'projects_found': int(fp.slug.nunique()), 'rounds_found': int(len(fp)), 'median_growth': round(float(np.median(g)), 2),
            'hist': hist, 'hist_labels': ['<0.5x', '0.5-0.8x', '0.8-1x', '1-1.25x', '1.25-1.5x', '1.5-2x', '2-3x', '3x+']},
    'leaders': {'top': [{'name': r['name'], 'sector': str(r.category).upper(), 'growth': round(float(r.g), 2)} for _, r in top.iterrows()],
                'sectors': [{'name': k, 'n': int(v.n), 'growth': round(float(v.med), 2), 'doubled': round(float(v.dbl), 2)} for k, v in sec.iterrows()],
                'investors': [{'name': k, 'n': int(v.n), 'growth': round(float(v.med), 2), 'doubled': round(float(v.dbl), 2)} for k, v in ivt.iterrows()]},
    'scorecard': scorecard,
    'calls': calls, 'projects': projects,
}
os.makedirs(os.path.join(SITE, 'data'), exist_ok=True)
out = os.path.join(SITE, 'data', 'site.json')
json.dump(site, open(out, 'w'), separators=(',', ':'))
# also as a script, so the pages work when opened straight from a folder (no server)
open(os.path.join(SITE, 'data', 'site.js'), 'w').write('window.SITE=' + json.dumps(site, separators=(',', ':')) + ';')
os.makedirs(os.path.dirname(SCF), exist_ok=True); json.dump(scorecard, open(SCF, 'w'), indent=1)
print('wrote', out, '| calls', len(calls), '| projects', len(projects), '|', {k: sum(c['call'] == k for c in calls) for k in order})
