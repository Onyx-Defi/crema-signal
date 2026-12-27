/* Crema Signal pages. Everything is drawn from data/site.js (window.SITE), rebuilt each week by build_site_data.py. */
(function () {
  const S = window.SITE;
  const TG = 'https://t.me/onyx_defi';
  const page = document.body.dataset.page;
  const $ = (h) => h; // tagged for readability
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const day = (iso) => { const d = new Date(iso + 'T00:00:00Z'); return d.getUTCDate() + ' ' + MON[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); };
  const dayShort = (iso) => { const d = new Date(iso + 'T00:00:00Z'); return d.getUTCDate() + ' ' + MON[d.getUTCMonth()]; };
  const pct = (v) => v == null ? 'n/a' : (v > 0 ? '+' : '') + v.toFixed(1) + '%';
  const pctC = (v) => v == null ? 'var(--mute)' : v >= 0 ? 'var(--green)' : 'var(--amber)';
  const callCls = (c) => 'call-' + String(c || '').replace(/\s/g, '');
  const callText = (c) => c.call === 'DUE' ? 'DUE ' + dayShort(c.call_date) : c.call;
  const T = S.model.tiers, F = S.model.future_tiers;
  const rate = (k) => Math.round(T[k].rate * 100);
  const inN = (r) => r >= 0.35 ? 'about 4 in 10' : r >= 0.08 ? 'about 1 in 10' : r >= 0.03 ? 'about 1 in 20' : 'almost never';
  const BAND_NOTE = { HIGH: 'HIGH CALLS DOUBLED ' + rate('HIGH') + '% OF THE TIME IN TESTING', MEDIUM: 'MEDIUM CALLS DOUBLED ' + rate('MEDIUM') + '% OF THE TIME', LOW: 'LOW CALLS DOUBLED ' + rate('LOW') + '% OF THE TIME', DUE: 'CALL MADE 2 WEEKS AFTER THE RAISE', 'NO CALL': 'NOT ENOUGH DEPOSITS AT WEEK 2 TO GRADE' };
  const base = Math.round(S.model.base_rate * 100);

  /* ---------- shell */
  const links = [['index.html', 'CALLS', 'home'], ['lab.html', 'LAB', 'lab'], ['leaders.html', 'LEADERBOARDS', 'leaders'], ['check.html', 'CHECK A PROJECT', 'check'], ['report.html', 'SAMPLE REPORT', 'report']];
  const header = `<header class="top"><a class="brand" href="index.html"><img class="pfp" src="assets/onyx.jpg" alt="Onyx" width="34" height="34">crema_signal<i>_</i></a><nav class="menu" aria-label="Main">${links.map(([h, t, k]) => `<a href="${h}" class="${k === page ? 'here' : ''}">${t}</a>`).join('')}<a class="btn" href="${TG}">WORK WITH ONYX</a></nav></header>`;
  const footer = `<footer class="foot"><span>BUILT BY <a href="${TG}" style="color:inherit">ONYX</a> · POWERED BY CREMA · DATA: DEFILLAMA · UPDATED ${day(S.generated)}</span><span>NOT FINANCIAL ADVICE</span></footer>`;
  const onyxBox = (title, text) => `<section class="rv card panel" style="margin-top:96px;padding:40px;display:flex;flex-wrap:wrap;gap:24px;align-items:center;justify-content:space-between">
    <div style="max-width:660px"><div class="tag rv-t">BUILT BY ONYX · ON-CHAIN ANALYST</div><h2 class="sec rv-h" style="margin:10px 0 0;font-size:28px">${title}</h2><p class="note rv-i" style="--i:1;font-size:16px;color:var(--soft);margin:10px 0 0">${text}</p></div>
    <a class="btn rv-i" style="--i:3" href="${TG}">MESSAGE ONYX ON TELEGRAM</a></section>`;

  /* ---------- chart helper */
  function chart(series, opts) {
    const W = opts.w || 600, H = opts.h || 300, pad = { l: opts.axis ? 48 : 0, r: 8, t: 26, b: 26 };
    if (!series || series.length < 2) return `<div class="note" style="padding:40px 0">No deposit history on DefiLlama yet.</div>`;
    const v = series.map((p) => p[1]); const max = Math.max(...v) * 1.08 || 1;
    const X = (i) => pad.l + i * ((W - pad.l - pad.r) / (series.length - 1)), Y = (k) => H - pad.b - (k / max) * (H - pad.t - pad.b);
    const line = series.map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join(' ');
    const idx = (iso) => { let best = -1; series.forEach((p, i) => { if (p[0] <= iso) best = i; }); return best; };
    let marks = '';
    (opts.marks || []).forEach((m) => { const i = idx(m.date); if (i < 0) return; const x = X(i + (m.date > series[i][0] ? 0.5 : 0)); marks += `<line x1="${x}" y1="${pad.t - 10}" x2="${x}" y2="${H - pad.b}" stroke="${m.c}" stroke-dasharray="3 5" opacity=".7"/><text x="${Math.min(x + 6, W - 140)}" y="${pad.t - 12 + (m.row || 0) * 16}" fill="${m.c}" font-size="12" font-family="IBM Plex Mono, monospace">${m.label}</text>`; });
    const grid = [0.25, 0.5, 0.75].map((k) => { const y = Y(max * k); return `<line x1="${pad.l}" y1="${y}" x2="${W}" y2="${y}" stroke="#1A251D"/>` + (opts.axis ? `<text x="0" y="${y + 4}" fill="#8FA394" font-size="11" font-family="IBM Plex Mono, monospace">${money(max * k)}</text>` : ''); }).join('');
    const first = series[0][0], last = series[series.length - 1][0];
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opts.label || 'Weekly deposits')}" style="width:100%;height:auto">${grid}${marks}
      <path d="${line} L${X(series.length - 1)} ${H - pad.b} L${X(0)} ${H - pad.b} Z" fill="rgba(91,227,138,0.08)"/>
      <path class="rv-draw" d="${line}" fill="none" stroke="#5BE38A" stroke-width="2.2"/>
      <text x="${pad.l}" y="${H - 6}" fill="#8FA394" font-size="12" font-family="IBM Plex Mono, monospace">${dayShort(first)}</text>
      <text x="${W - 60}" y="${H - 6}" fill="#8FA394" font-size="12" font-family="IBM Plex Mono, monospace">${dayShort(last)}</text></svg>`;
  }
  function money(v) { if (v >= 1e9) return '$' + (v / 1e9).toFixed(1) + 'B'; if (v >= 1e6) return '$' + (v / 1e6).toFixed(1) + 'M'; if (v >= 1e3) return '$' + Math.round(v / 1e3) + 'K'; return '$' + Math.round(v); }
  const proj = (slug) => S.projects.find((p) => p.slug === slug);
  const reasonsHTML = (rs) => rs && rs.length ? rs.map((r, i) => `<div style="display:grid;grid-template-columns:minmax(150px,220px) 1fr 52px;gap:12px;align-items:center;font-size:13px">
      <span style="color:var(--soft)">${esc(r.label)}</span><span class="bar"><span class="rv-bar" style="--i:${i};width:${r.w}%;background:${r.dir === 'up' ? 'var(--green)' : 'var(--amber)'}"></span></span>
      <span class="${r.dir}" style="text-align:right">${r.dir === 'up' ? 'UP' : 'DOWN'}</span></div>`).join('') : '<p class="note">Reasons appear once the call is made.</p>';

  /* ---------- HOME */
  function home() {
    const live = S.calls.filter((c) => c.status === 'live');
    const scored = S.calls.filter((c) => c.score != null);
    const top = (live.length ? live : scored)[0];
    const preview = !live.length;
    const tp = top ? proj(top.slug) : null;
    const rows = S.calls.filter((c) => c.call !== 'NO CALL').map((c, i) => `<a class="row card rv-i" style="--i:${i}" href="project.html?p=${encodeURIComponent(c.slug)}">
        <span style="font-weight:600">${esc(c.name)}</span><span class="small">${esc(c.sector)}</span>
        <span style="color:var(--soft);font-size:12px">${esc(c.round)} · ${dayShort(c.raised)}</span><span>${esc(c.deposits || 'n/a')}</span>
        <span style="display:flex;align-items:center;gap:10px"><span class="bar" style="width:70px;display:inline-block"><span style="width:${c.chg7 == null ? 0 : Math.min(100, Math.abs(c.chg7) * 2)}%;background:${pctC(c.chg7)}"></span></span><span style="color:${pctC(c.chg7)}">${pct(c.chg7)}</span></span>
        <span class="${callCls(c.call)}" style="text-align:right;font-size:13px">${callText(c)}</span></a>`).join('');
    const sc = S.scorecard;
    return `
    <section class="hero" aria-label="Intro"><canvas id="hero-canvas" aria-hidden="true"></canvas>
      <div class="meter"><div>SIGNAL <span id="meter">000%</span></div><div id="status" style="margin-top:4px">TUNING…</div></div>
      <div class="txt"><p class="htag" id="htag">[ SIGNAL ON TOP OF THE NOISE ]</p>
      <p class="pitch" id="pitch">Crema reads the noise of crypto funding and pulls out the signal. Every week we call which newly funded projects will double, and keep score in public.</p></div></section>
    <main class="wrap">
      <section id="calls" class="rv" style="padding-top:80px">
        <div class="tag rv-t">01 / CALLS · WEEK OF ${day(S.week_of)}</div>
        <h1 class="big rv-h">Projects we think will double</h1>
        <p class="lede rv-i" style="--i:1">When a crypto project raises money from investors, we track how much money people deposit into it. Two weeks after the raise we make a call: how likely are those deposits to double by week 12?</p>
        <div class="legend rv-stag">
          <span style="--i:1"><b class="call-HIGH">HIGH</b> <span style="color:var(--soft)">· ${inN(T.HIGH.rate)} doubled in testing</span></span>
          <span style="--i:2"><b class="call-MEDIUM">MEDIUM</b> <span style="color:var(--soft)">· ${inN(T.MEDIUM.rate)} doubled</span></span>
          <span style="--i:3"><b class="call-LOW">LOW</b> <span style="color:var(--soft)">· ${inN(T.LOW.rate)} doubled</span></span>
          <span style="--i:4;background:none;color:var(--mute)">Average project: about 1 in ${Math.round(1 / S.model.base_rate)}</span>
        </div>
        ${preview ? `<p class="small rv-t" style="margin:0 0 32px">PREVIEW · NO PROJECT IS IN ITS CALL WINDOW THIS WEEK, SO THESE ARE RECENT RAISES PAST THEIR CALL POINT, SHOWN TO DEMO THE MODEL</p>` : ''}
        ${top ? `<a href="project.html?p=${encodeURIComponent(top.slug)}" class="card panel rv-i" style="--i:6;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(340px,100%),1fr));gap:32px;padding:36px;color:inherit;text-decoration:none">
          <div style="display:flex;flex-direction:column;gap:18px">
            <div class="tag">${preview ? 'TOP CALL · PREVIEW' : 'TOP CALL THIS WEEK'}</div>
            <div><div style="font-size:40px;font-weight:600">${esc(top.name)}</div><div class="small" style="font-size:13px;margin-top:6px">${esc(top.sector)} · ${esc(top.round)} · ${dayShort(top.raised)}</div></div>
            <div style="display:flex;align-items:baseline;gap:14px;flex-wrap:wrap"><span class="${callCls(top.call)}" style="font-size:88px;line-height:1">${top.call}</span>
              <span class="small" style="font-size:13px;line-height:1.6">${BAND_NOTE[top.call]}<br>(${base}% OF ALL PROJECTS) · VERDICT ${day(top.verdict)}</span></div>
            <div style="display:flex;flex-direction:column;gap:10px">${reasonsHTML((top.reasons || []).slice(0, 4))}</div>
            <span style="font-size:13px;color:var(--green)">OPEN DOSSIER →</span>
          </div>
          <div style="display:flex;flex-direction:column;gap:12px">
            <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--mute)"><span>MONEY DEPOSITED (TVL), WEEKLY</span><span>NOW ≈ ${esc(top.deposits)}</span></div>
            ${chart(tp && tp.series, { marks: [{ date: top.raised, label: 'RAISE ' + dayShort(top.raised), c: '#8FA394' }], label: top.name + ' weekly deposits' })}
          </div></a>` : ''}
        <div style="margin-top:40px;display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:8px"><h2 class="sm rv-h" style="margin:0">All calls this week</h2><span class="small">CLICK A ROW FOR ITS DOSSIER</span></div>
        <div class="tbl calls" style="margin-top:16px"><div class="in"><div class="row head"><span>PROJECT</span><span>SECTOR</span><span>ROUND</span><span>DEPOSITS</span><span>LAST 7 DAYS</span><span style="text-align:right">CALL</span></div>${rows}</div></div>
      </section>
      <section id="score" class="rv block">
        <div class="tag rv-t">02 / TRACK RECORD</div><h2 class="sec rv-h">${sc.graded ? 'How our calls have done' : 'How the model did on past raises'}</h2>
        <div class="grid g-auto rv-stag">
          ${sc.graded ? `<div class="kpi card" style="--i:0"><div class="v up" data-num>${Math.round(sc.right / sc.graded * 100)}%</div><div class="l">of graded calls right so far</div></div><div class="kpi card" style="--i:1"><div class="v" data-num>${sc.graded}</div><div class="l">calls graded</div></div>` : ''}
          <div class="kpi card" style="--i:2"><div class="v up" data-num>${rate('HIGH')}%</div><div class="l">of HIGH calls doubled, vs ${base}% of all projects</div></div>
          <div class="kpi card" style="--i:3"><div class="v" data-num>${Math.round(F.HIGH.rate * 100)}%</div><div class="l">of HIGH calls doubled on 2025-26 raises the model never saw</div></div>
          <div class="kpi card" style="--i:4"><div class="v" data-num>${S.model.graded}</div><div class="l">past funding rounds tested, since 2022</div></div>
        </div>
        <p class="note rv-i" style="--i:5;margin-top:16px">Tested only on raises the model never saw. ${sc.graded ? '' : 'The live scorecard starts with the first official calls. '}Every call stays, right or wrong. <a href="lab.html">See the full method →</a></p>
      </section>
      <section id="method" class="rv block">
        <div class="tag rv-t">03 / METHOD</div><h2 class="sec rv-h">How it works</h2>
        <div class="grid g-auto">${[['LISTEN', 'Crema watches every crypto project that announces a funding round.'], ['FILTER', 'It tracks deposits, fees and real users, week by week.'], ['CALL', 'A model trained on past raises calls who doubles. The scorecard grades it.']].map(([k, t], i) => `<div class="rv-i" style="--i:${i};position:relative;padding-top:16px"><span class="rv-line" aria-hidden="true" style="--i:${i};position:absolute;top:0;left:0;right:0;height:1px;background:var(--green)"></span><div class="up" style="font-size:12px">${k}</div><p class="note" style="font-size:16px;color:var(--soft);margin:8px 0 0">${t}</p></div>`).join('')}</div>
      </section>
      ${onyxBox('Want this for your project?', 'I\'ll send you a free weekly report on your deposits, users and growth. If it helps, we keep going.')}
    </main>`;
  }

  /* ---------- PROJECT */
  function project() {
    const slug = new URLSearchParams(location.search).get('p');
    const c = S.calls.find((x) => x.slug === slug); const p = proj(slug);
    if (!p && !c) return `<main class="wrap" style="padding-top:64px"><h1 class="big">Project not found</h1><p class="lede">It may not have a recorded funding round yet. <a href="check.html">Search the funded list →</a></p></main>`;
    const x = Object.assign({}, p || {}, c || {});
    document.title = x.name + ' · Crema Signal';
    const call = c ? c.call : (p.call || null);
    const kpis = [['DEPOSITS NOW', x.deposits || 'n/a', 'var(--ink)'], ['LAST 7 DAYS', pct(x.chg7), pctC(x.chg7)], ['WEEK-2 BASELINE', c && c.week2 ? c.week2 : (c ? 'Due ' + dayShort(c.call_date) : 'n/a'), 'var(--ink)'], ['TOKEN', x.token ? 'YES' : 'NO', 'var(--ink)']];
    const marks = [{ date: x.raised, label: 'RAISE · ' + dayShort(x.raised), c: '#5BE38A' }];
    if (c) marks.push({ date: c.call_date, label: 'WEEK 2: BASELINE', c: '#8FA394', row: 1 });
    return `<main class="wrap" style="padding-top:40px">
      <a href="index.html" class="small" style="text-decoration:none">← ALL CALLS</a>
      <section class="rv on" style="margin-top:24px;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:24px">
        <div><div class="tag rv-t">DOSSIER · ${esc(x.sector)}</div><h1 class="big rv-h" style="font-size:72px;line-height:1">${esc(x.name)}</h1>
          <p class="small rv-i" style="--i:1;font-size:13px;color:var(--soft);margin:14px 0 0">${esc(x.round)} · RAISED ${day(x.raised)} · ${x.token ? 'HAS A TOKEN' : 'NO TOKEN'}</p></div>
        <div class="rv-i" style="--i:2;text-align:right">${call ? `<div class="${callCls(call)}" style="font-size:96px;line-height:1">${c ? callText(c) : call}</div><div class="small" style="margin-top:6px;line-height:1.6">${c && c.score != null ? 'MODEL SCORE ' + Math.round(c.score * 100) + '% · ' : ''}${BAND_NOTE[call] || ''}<br>${c ? 'VERDICT ' + day(c.verdict) + (c.status === 'preview' ? ' · PREVIEW, PAST ITS CALL POINT' : '') : ''}</div>` : `<div class="small">NOT IN THIS ROUND OF CALLS</div>`}</div>
      </section>
      <section class="rv"><div class="grid g-auto rv-stag" style="margin-top:32px;gap:16px">${kpis.map((k, i) => `<div class="kpi card" style="--i:${i};padding:18px"><div class="small" style="letter-spacing:.1em">${k[0]}</div><div style="font-size:26px;margin-top:8px;color:${k[2]}">${esc(k[1])}</div></div>`).join('')}</div></section>
      <section class="rv panel" style="margin-top:32px">
        <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;font-size:12px;color:var(--mute)"><span>MONEY DEPOSITED (TVL), WEEKLY · LAST 6 MONTHS</span><span>SOURCE: DEFILLAMA</span></div>
        ${chart(x.series, { w: 1160, h: 360, axis: true, marks, label: x.name + ' weekly deposits' })}
      </section>
      <div class="grid g-2" style="margin-top:32px">
        <section class="rv panel"><div class="tag rv-t">WHY THIS CALL</div><p class="note">What pushed the chance up (green) or down (amber), from the model.</p><div style="display:flex;flex-direction:column;gap:14px;margin-top:16px">${reasonsHTML(c && c.reasons)}</div></section>
        <section class="rv panel"><div class="tag rv-t">TIMELINE</div><ol class="rv-stag" style="margin:16px 0 0;padding:0;list-style:none;display:flex;flex-direction:column;gap:14px;font-size:13px">
          <li style="--i:0"><span class="up">${day(x.raised)}</span> · Raised: ${esc(x.round)}</li>
          ${c ? `<li style="--i:1"><span class="up">${day(c.call_date)}</span> · Week 2: deposits measured, call made</li><li style="--i:2"><span class="up">${day(c.verdict)}</span> · Week 12: verdict. Right if deposits are at least 2x week 2</li>` : ''}
        </ol></section>
      </div>
      ${onyxBox('Is this your project?', 'I can send you a free weekly report like the <a href="report.html">sample</a>: deposits, users and how you compare.')}
    </main>`;
  }

  /* ---------- LAB */
  function lab() {
    const L = S.lab, M = S.model, hmax = Math.max(...L.hist);
    const dots = M.calibration.map((b) => { const x = 40 + 340 * b.predicted, y = 230 - 220 * b.actual, r = Math.max(4, Math.min(14, Math.sqrt(b.n) * 1.2)); return `<circle cx="${x}" cy="${y}" r="${r}" fill="#5BE38A" fill-opacity=".75"/><text x="${x + 14}" y="${y + 4}" fill="#A9BDAE" font-size="11" font-family="IBM Plex Mono, monospace">${Math.round(b.actual * 100)}%</text>`; }).join('');
    const tierRow = (k, c, i) => `<span class="${callCls(k)}" style="font-size:20px">${k}</span><span class="bar" style="height:10px"><span class="rv-bar" style="--i:${i};width:${Math.round(T[k].rate / T.HIGH.rate * 100)}%;background:${c}"></span></span><span>${Math.round(T[k].rate * 100)}% (${T[k].doubled} of ${T[k].n})</span><span style="color:var(--soft)">${F[k].rate == null ? 'n/a' : Math.round(F[k].rate * 100) + '% (' + F[k].doubled + ' of ' + F[k].n + ')'}</span>`;
    const words = [['Raise / funding round', 'When investors put money into a young project in exchange for a stake. Seed is usually the first big one.'], ['Deposits (TVL)', 'Total value locked: the money people have put into the project, like savings sitting in an app.'], ['Double (2x)', 'Deposits at week 12 after the raise are at least twice what they were at week 2.'], ['Week-2 baseline', 'Deposits two weeks after the raise, our starting point, so launch-week hype doesn\'t count.'], ['Lead investor', 'The fund that put in the most money and led the round.'], ['HIGH / MEDIUM / LOW', `Our call on each project. In testing, HIGH calls doubled ${inN(T.HIGH.rate)} times, MEDIUM ${inN(T.MEDIUM.rate)}, LOW ${inN(T.LOW.rate)}.`]];
    return `<main class="wrap" style="padding-top:48px">
      <section class="rv on"><div class="tag rv-t">THE LAB · HOW THE MODEL WORKS</div><h1 class="big rv-h">Every number on this site, explained</h1><p class="lede rv-i" style="--i:1">What we predict, what the model learned from, and how often it's right. No jargon.</p></section>
      <section class="rv"><div class="grid g-auto rv-stag" style="gap:16px">${[[L.projects_found, 'funded projects found since 2022 (' + L.rounds_found + ' funding rounds)', ''], [M.graded, 'rounds with enough deposit history to grade', ''], [base + '%', 'of those doubled within 12 weeks (' + M.doubled + ' of ' + M.graded + ')', 'up'], [L.median_growth + 'x', 'median change in deposits, week 2 to week 12', '']].map((f, i) => `<div class="kpi" style="--i:${i}"><div class="v ${f[2]}" data-num>${f[0]}</div><div class="l">${f[1]}</div></div>`).join('')}</div></section>
      <section class="rv panel" style="margin-top:32px"><div class="tag rv-t">01 / WHAT HAPPENS AFTER A RAISE</div><h2 class="sm rv-h">Most projects don't double. About 1 in ${Math.round(1 / M.base_rate)} do.</h2>
        <p class="note" style="margin:0 0 24px">Deposits 12 weeks after the raise compared with week 2, across ${M.graded} past funding rounds. Green bars doubled.</p>
        <div role="img" aria-label="Histogram of growth from week 2 to week 12" style="display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:12px;align-items:end;height:220px">${L.hist.map((n, i) => `<div style="display:flex;flex-direction:column;align-items:center;gap:6px;height:100%;justify-content:flex-end"><span style="font-size:12px;color:var(--soft)">${n}</span><span class="rv-grow" style="--i:${i};width:100%;height:${Math.round(n / hmax * 100)}%;background:${i >= 6 ? 'var(--green)' : '#2A3A2F'};border-radius:2px 2px 0 0"></span></div>`).join('')}</div>
        <div style="display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:12px;margin-top:8px;font-size:11px;color:var(--mute);text-align:center">${L.hist_labels.map((l) => `<span>${l}</span>`).join('')}</div></section>
      <div class="grid g-2" style="margin-top:32px">
        <section class="rv panel"><div class="tag rv-t">02 / WHICH SIGNALS MATTER</div><p class="note" style="margin:8px 0 20px">How strongly each signal pushes the chance up or down. Green raises it, amber lowers it.</p>
          <div style="display:flex;flex-direction:column;gap:14px">${M.signals.map((s, i) => `<div style="display:grid;grid-template-columns:minmax(160px,230px) 1fr 52px;gap:12px;align-items:center;font-size:13px"><span style="color:var(--soft)">${esc(s.label)}</span><span class="bar" style="height:8px"><span class="rv-bar" style="--i:${i};width:${s.w}%;background:${s.dir === 'up' ? 'var(--green)' : 'var(--amber)'}"></span></span><span class="${s.dir}" style="text-align:right;font-size:12px">${s.dir === 'up' ? 'UP' : 'DOWN'}</span></div>`).join('')}</div></section>
        <section class="rv panel"><div class="tag rv-t">03 / ARE THE CHANCES HONEST?</div><p class="note" style="margin:8px 0 16px">When the model says 20%, it should happen about 20% of the time. Dots on the dashed line are honest. Tested on raises it never saw.</p>
          <svg viewBox="0 0 400 260" role="img" aria-label="Calibration chart" style="width:100%;height:auto"><rect x="40" y="10" width="340" height="220" fill="none" stroke="#1E2B22"/><line x1="40" y1="230" x2="380" y2="10" stroke="#5BE38A" stroke-dasharray="5 5" opacity=".5"/>
          <text x="40" y="252" fill="#8FA394" font-size="11" font-family="IBM Plex Mono, monospace">0%</text><text x="150" y="252" fill="#8FA394" font-size="11" font-family="IBM Plex Mono, monospace">PREDICTED CHANCE</text><text x="352" y="252" fill="#8FA394" font-size="11" font-family="IBM Plex Mono, monospace">100%</text><text x="0" y="16" fill="#8FA394" font-size="11" font-family="IBM Plex Mono, monospace">100%</text>${dots}</svg>
          <p class="note" style="color:var(--soft)">Low chances are honest. The middle undersells and the very top oversells, so instead of exact percentages we show three plain calls: HIGH, MEDIUM and LOW. Those are honest (next section).</p></section>
      </div>
      <section class="rv panel" style="margin-top:32px"><div class="tag rv-t">04 / WHAT A CALL MEANS</div><h2 class="sm rv-h">A HIGH call doubled ${Math.round(T.HIGH.rate / T.MEDIUM.rate)} times as often as a MEDIUM one</h2>
        <p class="note" style="margin:0 0 24px">How often each call came true on past raises the model never saw. The right column is the toughest test: trained only on 2022-24, then tested on 2025-26.</p>
        <div style="overflow-x:auto"><div style="min-width:620px;display:grid;grid-template-columns:110px 1fr 170px 170px;gap:14px 20px;align-items:center;font-size:13px"><span class="small">CALL</span><span class="small">HOW OFTEN IT DOUBLED</span><span class="small">ALL TESTS</span><span class="small">FUTURE TEST</span>${tierRow('HIGH', 'var(--green)', 0)}${tierRow('MEDIUM', 'var(--ink)', 1)}${tierRow('LOW', 'var(--amber)', 2)}</div></div>
        <p class="note" style="margin-top:20px">For comparison, ${base}% of all projects doubled. Ranking score ${M.auc.toFixed(2)} in normal tests and ${M.auc_future.toFixed(2)} on the future test (0.5 is a coin flip, 1.0 is perfect).</p></section>
      <section class="rv panel" style="margin-top:32px"><div class="tag rv-t">WORDS WE USE, IN PLAIN ENGLISH</div><div class="grid rv-stag" style="grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr));gap:20px;margin-top:20px">${words.map((w, i) => `<div style="--i:${i}"><div style="color:var(--ink)">${w[0]}</div><p class="note" style="margin:6px 0 0">${w[1]}</p></div>`).join('')}</div></section>
      <section class="rv block" style="padding-top:64px"><div class="tag rv-t">THE RULES</div><div class="grid g-auto rv-stag" style="margin-top:20px">${[['DEFINE', 'A call is right if deposits at week 12 after the raise are at least 2x deposits at week 2.'], ['LEARN', 'A simple, explainable model learns from ' + M.graded + ' past funded projects and their deposit history.'], ['TEST', 'It is tested only on raises it never saw, in time order, so the scores are honest.'], ['GRADE', 'Every live call is graded on its verdict date and added to the public scorecard.']].map((s, i) => `<div class="panel" style="--i:${i}"><div class="up" style="font-size:12px">${s[0]}</div><p class="note" style="color:var(--soft);margin:8px 0 0">${s[1]}</p></div>`).join('')}</div></section>
    </main>`;
  }

  /* ---------- LEADERS */
  function leaders() {
    const L = S.leaders;
    const table = (rows, title, sub) => `<section class="rv panel"><div class="tag rv-t">${title}</div><p class="note" style="margin:8px 0 20px">${sub}</p>
      <div style="display:grid;grid-template-columns:28px 1.6fr .5fr 1.6fr .7fr;gap:12px;padding:0 0 10px;font-size:11px;color:var(--mute);letter-spacing:.1em;border-bottom:1px solid var(--line)"><span>#</span><span>NAME</span><span>RAISES</span><span>MEDIAN GROWTH</span><span style="text-align:right">DOUBLED</span></div>
      <div class="rv-stag">${rows.map((r, i) => `<div style="--i:${i};display:grid;grid-template-columns:28px 1.6fr .5fr 1.6fr .7fr;gap:12px;padding:12px 0;border-bottom:1px solid #16201A;align-items:center;font-size:13px"><span class="small">${i + 1}</span><span>${esc(r.name)}</span><span class="small">${r.n}</span><span style="display:flex;align-items:center;gap:10px"><span class="bar" style="flex:1"><span class="rv-bar" style="--i:${i};width:${Math.min(100, r.growth / 2.5 * 100)}%;background:${r.growth >= 1 ? 'var(--green)' : 'var(--amber)'}"></span></span><span style="width:52px">${r.growth.toFixed(2)}x</span></span><span style="text-align:right;color:var(--soft)">${Math.round(r.doubled * 100)}%</span></div>`).join('')}</div></section>`;
    return `<main class="wrap" style="padding-top:48px">
      <section class="rv on"><div class="tag rv-t">LEADERBOARDS</div><h1 class="big rv-h">Who grows after the money lands?</h1><p class="lede rv-i" style="--i:1">Growth = deposits 12 weeks after a raise divided by deposits at week 2. Based on ${S.model.graded} funded rounds since 2022, so small groups can still swing a lot.</p></section>
      <section class="rv" style="margin-top:8px"><div class="tag rv-t">BIGGEST GROWERS SINCE THEIR RAISE · LAST 18 MONTHS</div>
        <div class="grid rv-stag" style="margin-top:16px;grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr));gap:16px">${L.top.map((t, i) => `<div class="card panel" style="--i:${i};padding:20px;display:flex;justify-content:space-between;align-items:center;gap:12px"><div><div style="font-size:16px;font-weight:600">${esc(t.name)}</div><div class="small" style="font-size:11px;margin-top:4px">${esc(t.sector)}</div></div><div class="up" style="font-size:28px">${t.growth.toFixed(1)}x</div></div>`).join('')}</div></section>
      <div class="grid g-2" style="margin-top:32px">${table(L.sectors, 'SECTORS AFTER THEIR RAISE', 'Sectors with 8 or more graded raises since 2022. Growth shown is the median.')}${table(L.investors, 'LEAD INVESTORS AFTER THE RAISE', 'Lead investors with 4 or more graded raises since 2022. Small samples: fun, not proof.')}</div>
    </main>`;
  }

  /* ---------- CHECK */
  function check() {
    setTimeout(() => {
      const inp = document.getElementById('q'), list = document.getElementById('matches'), out = document.getElementById('sel');
      let sel = (S.calls.find((c) => c.score != null) || S.projects[0]).slug;
      const draw = () => {
        const q = inp.value.trim().toLowerCase();
        const hits = (q ? S.projects.filter((p) => p.name.toLowerCase().includes(q)) : S.calls.map((c) => proj(c.slug)).filter(Boolean)).slice(0, 12);
        if (q && hits.length && !hits.some((h) => h.slug === sel)) sel = hits[0].slug;
        list.innerHTML = hits.map((h) => `<button type="button" class="pick ${h.slug === sel ? 'on' : ''}" data-s="${esc(h.slug)}">${esc(h.name)}</button>`).join('');
        const p = proj(sel), c = S.calls.find((x) => x.slug === sel);
        if (q && !hits.length) { out.innerHTML = `<p class="note">Not in the funded list yet. Crema only covers projects with a recorded funding round on DefiLlama.</p>`; return; }
        const call = c ? c.call : null;
        out.innerHTML = p ? `<section class="panel" style="display:flex;flex-direction:column;gap:24px;padding:32px">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:16px"><div><div class="small">${esc(p.sector)}</div><div style="font-size:40px;font-weight:600;margin-top:6px">${esc(p.name)}</div><div style="font-size:13px;color:var(--soft);margin-top:8px">${esc(p.round)} · ${day(p.raised)}</div></div>
          <div style="text-align:right">${call ? `<div class="${callCls(call)}" style="font-size:56px;line-height:1">${callText(c)}</div><div class="small" style="margin-top:6px">${BAND_NOTE[call]}</div>` : `<div class="small">NO CALL: RAISED OUTSIDE THE LAST 12 WEEKS</div>`}</div></div>
          <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:16px">${[['DEPOSITS NOW', p.deposits || 'n/a', 'var(--ink)'], ['LAST 7 DAYS', pct(p.chg7), pctC(p.chg7)], ['TOKEN', p.token ? 'YES' : 'NO', 'var(--ink)']].map((k) => `<div style="border-top:1px solid var(--line);padding-top:12px"><div class="small" style="font-size:11px">${k[0]}</div><div style="font-size:24px;margin-top:6px;color:${k[2]}">${k[1]}</div></div>`).join('')}</div>
          <a class="btn" style="align-self:flex-start" href="project.html?p=${encodeURIComponent(p.slug)}">OPEN FULL DOSSIER</a></section>` : '';
      };
      inp.addEventListener('input', draw);
      list.addEventListener('click', (e) => { const b = e.target.closest('button[data-s]'); if (b) { sel = b.dataset.s; draw(); } });
      draw();
    });
    return `<main class="wrap" style="padding-top:48px">
      <section class="rv on"><div class="tag rv-t">CHECK A PROJECT</div><h1 class="big rv-h">Is your project on our radar?</h1><p class="lede rv-i" style="--i:1">Search ${S.projects.length} funded crypto projects. Recent raises get a call; everyone gets their deposit numbers.</p></section>
      <label for="q" class="small" style="display:block;margin-bottom:8px">PROJECT NAME</label><input id="q" class="search" type="search" autocomplete="off" placeholder="Type a project name, e.g. Birch Hill">
      <div id="matches" style="display:flex;flex-wrap:wrap;gap:10px;margin-top:16px"></div><div id="sel" style="margin-top:32px"></div>
    </main>`;
  }

  /* ---------- REPORT (sample, built from the top call) */
  function report() {
    const c = S.calls.find((x) => x.slug === 'birch-hill') || S.calls.find((x) => x.score != null);
    const p = proj(c.slug); const ser = p.series || [];
    const now = ser.length ? ser[ser.length - 1][1] : 0;
    const raiseW = ser.filter((s) => s[0] <= c.raised).pop(); const w2 = ser.filter((s) => s[0] <= c.call_date).pop();
    const vsW2 = w2 && w2[1] ? now / w2[1] : null, vsRaise = raiseW && raiseW[1] ? now / raiseW[1] : null;
    const weeks = Math.round((new Date(S.generated) - new Date(c.raised)) / 6048e5);
    const med = S.lab.median_growth;
    const bar = (v) => Math.min(100, v / Math.max(vsW2 || 1, med, 2.5) * 100);
    return `<main class="wrap" style="padding-top:48px">
      <section class="rv on"><div class="tag rv-t">SAMPLE REPORT · WHAT FOUNDERS GET EVERY WEEK</div><h1 class="big rv-h">One page, every Monday</h1></section>
      <article class="paper rv on"><div class="rv-i" style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:16px;border-bottom:1px solid #C9D6CC;padding-bottom:20px">
        <div><div style="font-family:var(--mono);font-size:12px;letter-spacing:.14em;color:#1F7A45">WEEKLY GROWTH REPORT</div><div style="font-size:36px;font-weight:600;margin-top:6px">${esc(c.name)}</div></div>
        <div style="text-align:right;font-family:var(--mono);font-size:12px;color:#3D5A46;line-height:1.7">WEEK OF ${day(S.week_of)}<br>PREPARED BY ONYX<br>DATA: DEFILLAMA</div></div>
        <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:16px;margin-top:24px">${[['DEPOSITS', '≈ ' + (c.deposits || 'n/a')], ['THIS WEEK', pct(c.chg7)], ['VS WEEK 2', vsW2 ? '≈ ' + vsW2.toFixed(1) + 'x' : 'n/a'], ['SINCE RAISE WEEK', vsRaise ? '≈ ' + vsRaise.toFixed(1) + 'x' : 'n/a']].map((k) => `<div style="background:#E6EDE7;border-radius:3px;padding:16px"><div style="font-family:var(--mono);font-size:11px;color:#3D5A46">${k[0]}</div><div style="font-size:26px;font-weight:600;margin-top:6px">${k[1]}</div></div>`).join('')}</div>
        <h3>This week in one line</h3><p style="line-height:1.6;margin:0">Deposits are at about ${esc(c.deposits)} (${pct(c.chg7)} on the week)${vsW2 ? `, about ${vsW2.toFixed(1)}x your week-2 level` : ''}${vsW2 && vsW2 > med ? ', well ahead of most funded projects we track' : ''}.</p>
        <h3>How you compare</h3><div style="display:flex;flex-direction:column;gap:12px">${[[c.name, vsW2 || 0, '#1F7A45'], ['Median funded project', med, '#8FA394']].map((r) => `<div style="display:grid;grid-template-columns:200px 1fr 60px;gap:12px;align-items:center;font-size:14px"><span>${esc(r[0])}</span><span style="height:10px;background:#DCE5DD;border-radius:3px;overflow:hidden"><span style="display:block;height:100%;width:${bar(r[1])}%;background:${r[2]}"></span></span><span style="font-family:var(--mono)">${r[1].toFixed(2)}x</span></div>`).join('')}</div>
        <p style="font-size:13px;color:#4C6455;margin:10px 0 0">${esc(c.name)}: week 2 after the raise to now (week ${weeks}). Median: week 2 to week 12 across ${S.model.graded} graded funded projects.</p>
        <h3>Worth watching</h3><ul style="line-height:1.7;margin:0;padding-left:20px"><li>[YOUR NOTE] What changed in deposits this week, and why.</li><li>[NEEDS WALLET DATA] How concentrated deposits are in the top 10 wallets.</li><li>[NEEDS DUNE DATA] Active depositors this week versus last.</li></ul>
        <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-top:32px;padding-top:16px;border-top:1px solid #C9D6CC;font-family:var(--mono);font-size:11px;color:#4C6455"><span>BUILT BY ONYX · POWERED BY CREMA</span><span>SAMPLE · NOT FINANCIAL ADVICE</span></div>
      </article>
      ${onyxBox('Want this for your project?', 'The first few weeks are free. If it helps, we keep going.')}
    </main>`;
  }

  const R = { home, project, lab, leaders, check, report };
  const age = Math.floor((Date.now() - new Date(S.generated + 'T00:00:00Z').getTime()) / 864e5);
  const stale = age > 8 ? `<div role="status" style="background:#2A2112;border-bottom:1px solid #5A4520;color:#E3A35B;font-size:12px;letter-spacing:.06em;padding:10px 32px;text-align:center">HEADS UP · THIS DATA IS FROM ${day(S.generated)} (${age} DAYS AGO). A FRESH UPDATE IS COMING.</div>` : '';
  document.getElementById('app').innerHTML = stale + header + (R[page] ? R[page]() : '') + footer;
  if (page === 'home') { CremaFX.typer(document.getElementById('htag'), 1.6, 0.16, false); CremaFX.typer(document.getElementById('pitch'), 2.6, 0.16, true); }
  CremaFX.arm();
})();
