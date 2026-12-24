"""v0.2 training and honest testing: compare a simple and a tree model, test on unseen and on future raises."""
import json, numpy as np, pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
from sklearn.model_selection import StratifiedKFold, cross_val_predict
from sklearn.metrics import roc_auc_score, brier_score_loss, average_precision_score

d = pd.read_csv('dataset.csv', parse_dates=['raise_date'])
d = d[~d.category.isin(['CEX', 'Chain', 'Canonical Bridge'])].copy()  # exchanges and chains are not startups
FEATS = ['early_growth', 'size_w2', 'pre_trend', 'volatility', 'fees_to_tvl', 'fees_growth', 'has_fees', 'young',
         'market_mood', 'has_token', 'round_size', 'size_missing', 'later_round', 'public_sale']
def features(df):
    X = pd.DataFrame(index=df.index)
    X['early_growth'] = np.log(df.growth_0_2.clip(0.2, 10)).fillna(0)
    X['size_w2'] = np.log10(df.tvl_w2.clip(lower=1)).fillna(4)
    X['pre_trend'] = np.log(df.pre_trend.clip(0.2, 5)).fillna(0)
    X['volatility'] = np.log1p(df.vol_0_2.clip(upper=2)).fillna(0)
    X['fees_to_tvl'] = np.log1p(df.fees_to_tvl.clip(0, 5)).fillna(0)
    X['fees_growth'] = np.log(df.fees_growth.clip(0.1, 10)).fillna(0)
    X['has_fees'] = df.fees_0_2.notna().astype(float)
    X['young'] = np.log1p(df.age_days.clip(0, 2000)).fillna(np.log1p(200))
    X['market_mood'] = np.log(df.market_6w.clip(0.5, 2)).fillna(0)
    X['has_token'] = df.has_token.astype(float)
    X['round_size'] = np.log10(df.amount_m.fillna(5).clip(0.1, 300))
    X['size_missing'] = df.amount_m.isna().astype(float)
    X['later_round'] = (df.n_prev_rounds > 0).astype(float)
    X['public_sale'] = (df.round_type == 'public').astype(float)
    return X[FEATS]

lab = d[d.label.notna()].sort_values('raise_date').reset_index(drop=True)
X, y = features(lab), lab.label.astype(int).values
logit = lambda: make_pipeline(StandardScaler(), LogisticRegression(C=0.03, max_iter=2000))
tree = lambda: HistGradientBoostingClassifier(max_depth=3, learning_rate=0.05, max_iter=200, min_samples_leaf=15, l2_regularization=1.0)

def cv_scores(mk, reps=10):
    aucs, aps, briers, preds = [], [], [], np.zeros(len(y))
    for s in range(reps):
        p = cross_val_predict(mk(), X, y, cv=StratifiedKFold(5, shuffle=True, random_state=s), method='predict_proba')[:, 1]
        aucs.append(roc_auc_score(y, p)); aps.append(average_precision_score(y, p)); briers.append(brier_score_loss(y, p)); preds += p / reps
    return {'auc': round(np.mean(aucs), 3), 'auc_range': [round(np.percentile(aucs, 5), 3), round(np.percentile(aucs, 95), 3)],
            'precision_score': round(np.mean(aps), 3), 'brier': round(np.mean(briers), 4)}, preds

res = {'graded': int(len(y)), 'doubled': int(y.sum()), 'base_rate': round(y.mean(), 3), 'brier_base_rate': round(brier_score_loss(y, np.full(len(y), y.mean())), 4)}
res['logistic'], p_log = cv_scores(logit)
res['tree'], p_tree = cv_scores(tree)
# future test: train on raises before 2025, test on 2025-2026
past = lab.raise_date < '2025-01-01'
for nm, mk in (('logistic', logit), ('tree', tree)):
    m = mk().fit(X[past], y[past]); p = m.predict_proba(X[~past])[:, 1]
    res[nm]['future_test'] = {'train_n': int(past.sum()), 'test_n': int((~past).sum()), 'test_doubled': int(y[~past].sum()),
                              'auc': round(roc_auc_score(y[~past], p), 3), 'brier': round(brier_score_loss(y[~past], p), 4),
                              'brier_base_rate_on_test': round(brier_score_loss(y[~past], np.full((~past).sum(), y[past].mean())), 4)}
best = 'logistic' if res['logistic']['auc'] >= res['tree']['auc'] - 0.01 else 'tree'
res['chosen'] = best
p = p_log if best == 'logistic' else p_tree
res['calibration'] = [{'bin': f'{lo:.0%}-{hi:.0%}', 'n': int(((p > lo) & (p <= hi)).sum()), 'predicted': round(float(p[(p > lo) & (p <= hi)].mean()), 2),
                       'actual': round(float(y[(p > lo) & (p <= hi)].mean()), 2)} for lo, hi in ((0, .1), (.1, .2), (.2, .35), (.35, .5), (.5, 1)) if ((p > lo) & (p <= hi)).sum()]
order = np.argsort(-p); top = order[: max(1, len(y) // 10)]
res['top10pct'] = {'n': int(len(top)), 'doubled': int(y[top].sum()), 'hit_rate': round(float(y[top].mean()), 2)}
rule = (lab.growth_0_2.fillna(1) >= 1.3).values
res['rule_growth_30pct'] = {'flagged': int(rule.sum()), 'doubled': int((rule & (y == 1)).sum()), 'hit_rate': round(float(y[rule].mean()), 2), 'share_of_all_doublers': round(float((rule & (y == 1)).sum() / y.sum()), 2)}
final = logit().fit(X, y)
res['logistic_weights'] = dict(sorted(zip(FEATS, final[-1].coef_[0].round(3)), key=lambda kv: -abs(kv[1])))
json.dump(res, open('model_report.json', 'w'), indent=2)
print(json.dumps(res, indent=2))
pd.DataFrame({'name': lab.name, 'raise_date': lab.raise_date.dt.date, 'chance_oos': p.round(3), 'doubled': y}).sort_values('chance_oos', ascending=False).to_csv('backtest.csv', index=False)
