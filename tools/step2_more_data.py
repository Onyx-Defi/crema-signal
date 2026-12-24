"""
Step 2: pull everything the model can learn from (free sources, resumes if stopped).

  1. Every DefiLlama protocol page (reuses step 1's cache) -> all funding rounds since mid-2022 + daily deposits
  2. Daily fees for each funded project (real usage)
  3. Total DeFi deposits over time (market mood)
  4. GitHub commits around each raise (team activity) - uses GITHUB_TOKEN from Crema's secrets if present

Output next to this file: funded_projects_all.csv, tvl_history_all.csv, fees_history.csv,
market_tvl.csv, github_activity.csv, step2_summary.txt, step2_log.txt
"""
import json, os, re, sys, time, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone, timedelta
import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, "cache")          # same cache folder as step 1
LLAMA = "https://api.llama.fi"
RAISED_SINCE = datetime(2022, 6, 1, tzinfo=timezone.utc).timestamp()
os.makedirs(CACHE, exist_ok=True)
os.makedirs(os.path.join(CACHE, "fees"), exist_ok=True)
os.makedirs(os.path.join(CACHE, "gh"), exist_ok=True)


def log(msg):
    line = f"[{datetime.now():%H:%M:%S}] {msg}"
    print(line, flush=True)
    with open(os.path.join(HERE, "step2_log.txt"), "a", encoding="utf-8") as f:
        f.write(line + "\n")


def get(url, cache_path=None, max_age_h=24 * 14, tries=3, headers=None):
    if cache_path and os.path.exists(cache_path) and time.time() - os.path.getmtime(cache_path) < max_age_h * 3600:
        with open(cache_path, encoding="utf-8") as f:
            return json.load(f)
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (CremaSignal/0.2)", **(headers or {})})
            with urllib.request.urlopen(req, timeout=60) as r:
                data = json.loads(r.read().decode("utf-8"))
            if cache_path:
                with open(cache_path, "w", encoding="utf-8") as f:
                    json.dump(data, f)
            return data
        except urllib.error.HTTPError as e:
            if e.code in (404, 400):
                if cache_path:
                    with open(cache_path, "w", encoding="utf-8") as f:
                        json.dump(None, f)
                return None
            last = e
            time.sleep(4 * (i + 1) if e.code != 429 else 30)
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(4 * (i + 1))
    raise last


def to_ts(v):
    if v is None:
        return None
    try:
        return float(v)
    except (TypeError, ValueError):
        try:
            return pd.Timestamp(str(v)).timestamp()
        except Exception:  # noqa: BLE001
            return None


def day(ts):
    return datetime.fromtimestamp(ts, timezone.utc).strftime("%Y-%m-%d") if ts else ""


def find_github_token():
    for p in (os.path.join(os.path.expanduser("~"), "OneDrive", "Desktop", "Crema", ".streamlit", "secrets.toml"),
              os.path.join(os.path.expanduser("~"), "Desktop", "Crema", ".streamlit", "secrets.toml")):
        try:
            txt = open(p, encoding="utf-8").read()
            m = re.search(r'^\s*GITHUB_TOKEN\s*=\s*"([^"]+)"', txt, re.M)
            if m:
                return m.group(1).strip()
        except OSError:
            pass
    return os.environ.get("GITHUB_TOKEN", "")


def part1_protocols():
    protos = get(f"{LLAMA}/protocols", os.path.join(CACHE, "protocols.json"), max_age_h=12)
    log(f"Part 1/4: {len(protos)} protocols on DefiLlama, checking every one for funding rounds (cached ones are instant)")
    rounds, tvl_rows, done, failed = [], [], [0], [0]

    def one(p):
        slug = p.get("slug")
        if not slug:
            return p, None
        try:
            return p, get(f"{LLAMA}/protocol/{slug}", os.path.join(CACHE, f"p_{slug}.json"), max_age_h=int(os.environ.get("CREMA_PAGE_MAX_AGE_H", 24 * 30)))
        except Exception:  # noqa: BLE001
            failed[0] += 1
            return p, None

    with ThreadPoolExecutor(4) as ex:
        for p, d in ex.map(one, protos):
            done[0] += 1
            if done[0] % 250 == 0:
                log(f"  checked {done[0]} of {len(protos)} ({len(rounds)} funding rounds so far)")
            if not d:
                continue
            rs = [(to_ts(r.get("date")), r) for r in (d.get("raises") or [])]
            rs = [(ts, r) for ts, r in rs if ts and ts >= RAISED_SINCE]
            if not rs:
                continue
            has_token = (p.get("symbol") or "-").strip() not in ("", "-") or bool(p.get("gecko_id"))
            gh = d.get("github") or p.get("github") or []
            gh = gh if isinstance(gh, list) else [gh]
            for ts, r in rs:
                amt = r.get("amount")
                try:
                    amt = float(amt); amt = amt / 1e6 if amt > 100_000 else amt
                except (TypeError, ValueError):
                    amt = None
                rounds.append({"slug": p["slug"], "name": p.get("name"), "category": p.get("category"),
                               "chains": ", ".join(p.get("chains") or [])[:120], "has_token": has_token,
                               "raise_date": day(ts), "round": r.get("round") or "", "amount_musd": amt,
                               "lead_investors": ", ".join(r.get("leadInvestors") or [])[:200],
                               "other_investors": ", ".join(r.get("otherInvestors") or [])[:300],
                               "tvl_now": p.get("tvl"), "change_7d": p.get("change_7d"),
                               "listed_on_llama": day(to_ts(p.get("listedAt"))), "twitter": p.get("twitter") or "",
                               "website": p.get("url") or "", "github": ", ".join(str(g) for g in gh if g)})
            for pt in d.get("tvl") or []:
                ts, v = to_ts(pt.get("date")), pt.get("totalLiquidityUSD")
                if ts and v is not None:
                    tvl_rows.append({"slug": p["slug"], "date": day(ts), "tvl": v})
    fr = pd.DataFrame(rounds); tv = pd.DataFrame(tvl_rows)
    fr.to_csv(os.path.join(HERE, "funded_projects_all.csv"), index=False)
    tv.to_csv(os.path.join(HERE, "tvl_history_all.csv"), index=False)
    log(f"Part 1 done: {len(fr)} funding rounds, {fr['slug'].nunique() if len(fr) else 0} projects (pages that failed: {failed[0]})")
    return fr


def part2_fees(fr):
    slugs = sorted(set(fr["slug"]))
    log(f"Part 2/4: daily fees for {len(slugs)} funded projects")
    rows = []

    def one(slug):
        try:
            return slug, get(f"{LLAMA}/summary/fees/{slug}?dataType=dailyFees", os.path.join(CACHE, "fees", f"{slug}.json"))
        except Exception:  # noqa: BLE001
            return slug, None

    with ThreadPoolExecutor(4) as ex:
        for i, (slug, d) in enumerate(ex.map(one, slugs), 1):
            if i % 100 == 0:
                log(f"  fees {i} of {len(slugs)}")
            for pt in (d or {}).get("totalDataChart") or []:
                if isinstance(pt, list) and len(pt) == 2 and pt[1] is not None:
                    rows.append({"slug": slug, "date": day(to_ts(pt[0])), "fees": pt[1]})
    pd.DataFrame(rows).to_csv(os.path.join(HERE, "fees_history.csv"), index=False)
    log(f"Part 2 done: fee history for {len({r['slug'] for r in rows})} projects")


def part3_market():
    log("Part 3/4: total DeFi deposits over time")
    d = get(f"{LLAMA}/v2/historicalChainTvl", os.path.join(CACHE, "market.json"), max_age_h=24) or []
    pd.DataFrame([{"date": day(to_ts(x.get("date"))), "tvl": x.get("tvl")} for x in d]).to_csv(os.path.join(HERE, "market_tvl.csv"), index=False)
    log(f"Part 3 done: {len(d)} days")


def part4_github(fr):
    token = find_github_token()
    if not token:
        log("Part 4/4: no GitHub token found, skipping team activity (the model works without it)")
        return
    log("Part 4/4: GitHub commits around each raise (using your GitHub token, never shown or saved)")
    H = {"Authorization": f"Bearer {token}", "Accept": "application/vnd.github+json"}
    first = fr.sort_values("raise_date").drop_duplicates("slug")
    first = first[first["github"].fillna("").str.len() > 0]
    rows = []
    for i, (_, r) in enumerate(first.iterrows(), 1):
        if i % 50 == 0:
            log(f"  github {i} of {len(first)}")
        org = r["github"].split(",")[0].strip().split("/")[-1]
        rd = pd.Timestamp(r["raise_date"])
        win = [("pre", rd - timedelta(days=28), rd), ("post", rd, rd + timedelta(days=14))]
        try:
            repos = get(f"https://api.github.com/users/{org}/repos?per_page=100&sort=pushed", os.path.join(CACHE, "gh", f"repos_{org}.json"), headers=H) or []
        except Exception:  # noqa: BLE001
            repos = []
        repos = [x for x in repos if isinstance(x, dict) and not x.get("fork")][:6]
        counts = {"pre": 0, "post": 0}
        for repo in repos:
            for k, a, b in win:
                url = (f"https://api.github.com/repos/{org}/{repo['name']}/commits?per_page=100"
                       f"&since={a:%Y-%m-%dT00:00:00Z}&until={b:%Y-%m-%dT00:00:00Z}")
                try:
                    c = get(url, os.path.join(CACHE, "gh", f"c_{org}_{repo['name']}_{k}_{rd:%Y%m%d}.json"), headers=H) or []
                    counts[k] += len(c) if isinstance(c, list) else 0
                except Exception:  # noqa: BLE001
                    pass
        rows.append({"slug": r["slug"], "github_org": org, "repos_checked": len(repos),
                     "commits_4w_before": counts["pre"], "commits_2w_after": counts["post"]})
    pd.DataFrame(rows).to_csv(os.path.join(HERE, "github_activity.csv"), index=False)
    log(f"Part 4 done: GitHub activity for {len(rows)} projects")


def main():
    fr = part1_protocols()
    part2_fees(fr)
    part3_market()
    if not os.environ.get("CREMA_SKIP_GITHUB"):
        part4_github(fr)
    first = fr.sort_values("raise_date").drop_duplicates("slug")
    lines = [f"Run: {datetime.now():%Y-%m-%d %H:%M}", f"Funding rounds since Jun 2022: {len(fr)}",
             f"Funded projects: {len(first)}", "Raises per year: " + ", ".join(
                 f"{k}: {v}" for k, v in pd.to_datetime(first['raise_date']).dt.year.value_counts().sort_index().items())]
    open(os.path.join(HERE, "step2_summary.txt"), "w", encoding="utf-8").write("\n".join(lines) + "\n")
    log("DONE\n" + "\n".join(lines))


if __name__ == "__main__":
    try:
        main()
    except Exception as e:  # noqa: BLE001
        log(f"ERROR: {type(e).__name__}: {e}")
        sys.exit(1)
