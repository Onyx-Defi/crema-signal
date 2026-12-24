"""v0.2: one row per funding round (rounds of the same project <90 days apart merged), only week-2 information."""
import numpy as np, pandas as pd
fr = pd.read_csv('funded_projects_all.csv'); fr['raise_date'] = pd.to_datetime(fr['raise_date'])
tv = pd.read_csv('tvl_history_all.csv', parse_dates=['date'])
fe = pd.read_csv('fees_history.csv', parse_dates=['date'])
mk = pd.read_csv('market_tvl.csv', parse_dates=['date']).set_index('date')['tvl'].sort_index()
TODAY = tv['date'].max()
tvg = {k: g.set_index('date')['tvl'].sort_index() for k, g in tv.groupby('slug')}
feg = {k: g.set_index('date')['fees'].sort_index() for k, g in fe.groupby('slug')}

def at(s, d, w=3):
    sub = s[(s.index >= d - pd.Timedelta(days=w)) & (s.index <= d + pd.Timedelta(days=w))]
    return float(sub.mean()) if len(sub) else np.nan

def rtype(r):
    r = str(r).lower()
    if 'seed' in r: return 'seed'
    if 'series' in r: return 'series'
    if 'public' in r or 'ico' in r or 'token sale' in r or 'ido' in r: return 'public'
    if 'strategic' in r: return 'strategic'
    return 'other'

fr = fr.sort_values(['slug', 'raise_date'])
keep, last = [], {}
for i, r in fr.iterrows():
    p = last.get(r.slug)
    if p is None or (r.raise_date - p).days >= 90:
        keep.append(i); last[r.slug] = r.raise_date
rounds = fr.loc[keep].copy()
rounds['n_prev_rounds'] = rounds.groupby('slug').cumcount()

rows = []
for _, r in rounds.iterrows():
    s = tvg.get(r.slug)
    if s is None or s.empty: continue
    d0 = r.raise_date
    w_4, w0, w2, w12 = (at(s, d0 + pd.Timedelta(weeks=k)) for k in (-4, 0, 2, 12))
    win = s[(s.index >= d0) & (s.index <= d0 + pd.Timedelta(weeks=2))]
    f = feg.get(r.slug)
    fees02 = float(f[(f.index >= d0) & (f.index < d0 + pd.Timedelta(weeks=2))].mean()) if f is not None else np.nan
    feesm4 = float(f[(f.index >= d0 - pd.Timedelta(weeks=4)) & (f.index < d0)].mean()) if f is not None else np.nan
    listed = pd.to_datetime(r.listed_on_llama, errors='coerce')
    m_now, m_prev = at(mk, d0 + pd.Timedelta(weeks=2), 2), at(mk, d0 - pd.Timedelta(weeks=4), 2)
    rows.append(dict(
        slug=r.slug, name=r['name'], category=r.category, raise_date=d0.date(), round_type=rtype(r['round']),
        amount_m=r.amount_musd, has_token=bool(r.has_token), has_lead=isinstance(r.lead_investors, str) and len(r.lead_investors) > 0,
        lead_investors=r.lead_investors, n_prev_rounds=r.n_prev_rounds,
        tvl_wm4=w_4, tvl_w0=w0, tvl_w2=w2, tvl_w12=w12,
        growth_0_2=(w2 / w0) if w0 and w0 > 0 else np.nan, pre_trend=(w0 / w_4) if w_4 and w_4 > 0 else np.nan,
        vol_0_2=float(np.std(np.diff(np.log(win.clip(lower=1))))) if len(win) > 3 else np.nan,
        fees_0_2=fees02, fees_growth=(fees02 / feesm4) if feesm4 and feesm4 > 0 and fees02 == fees02 else np.nan,
        fees_to_tvl=(fees02 * 365 / w2) if w2 and w2 > 0 and fees02 == fees02 else np.nan,
        age_days=(d0 - listed).days if pd.notna(listed) else np.nan,
        market_6w=(m_now / m_prev) if m_prev and m_prev > 0 else np.nan,
        week12_due=(d0 + pd.Timedelta(weeks=12)) <= TODAY,
    ))
d = pd.DataFrame(rows)
d['label'] = np.where(d.week12_due & (d.tvl_w2 >= 10_000) & d.tvl_w12.notna(), (d.tvl_w12 >= 2 * d.tvl_w2).astype(float), np.nan)
d.to_csv('dataset.csv', index=False)
lab = d[d.label.notna()]
print('rounds with TVL', len(d), '| graded', len(lab), '| doubled', int(lab.label.sum()), f"({lab.label.mean():.0%})")
print(lab.groupby(pd.to_datetime(lab.raise_date).dt.year).label.agg(['size', 'mean']).round(2))
print(lab.groupby('label')[['growth_0_2', 'pre_trend', 'vol_0_2', 'fees_growth', 'fees_to_tvl', 'age_days', 'market_6w']].median().round(3))
