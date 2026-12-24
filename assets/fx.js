/* Crema Signal effects: background noise field, CREMA particle hero, decoding text, scroll reveals. */
(function () {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  let STILL = still.matches; still.addEventListener && still.addEventListener('change', () => { STILL = still.matches; });
  const mouse = { x: -9999, y: -9999, t: -1e9 };
  window.addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.t = performance.now(); });
  const T0 = performance.now();

  function probe(now, w, h) {
    if (now - mouse.t < 2500) return { x: mouse.x, y: mouse.y };
    const s = (now - T0) / 1000;
    return { x: w * (0.5 + 0.38 * Math.sin(s * 0.23)), y: h * (0.5 + 0.32 * Math.sin(s * 0.31 + 1)) };
  }
  function size(el) {
    const w = el.clientWidth, h = el.clientHeight, d = window.devicePixelRatio || 1;
    let fresh = false;
    if (el.width !== Math.round(w * d) || el.height !== Math.round(h * d)) { el.width = Math.round(w * d); el.height = Math.round(h * d); fresh = true; }
    const c = el.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); return { c, w, h, fresh };
  }
  function wave(x, base, t, i, near) {
    const noise = (Math.sin(x * 0.11 + t * 3 + i) * Math.sin(x * 0.037 - t * 1.7 + i * 2) + Math.sin(x * 0.29 + t * 5.3 + i * 7) * 0.6) * 16;
    const clean = Math.sin(x * 0.012 + t * 0.8 + i * 0.4) * 20;
    return base + noise * (1 - near) + clean * near;
  }

  /* ---------- background field (every page) */
  const field = document.createElement('canvas'); field.id = 'field'; field.setAttribute('aria-hidden', 'true');
  document.body.prepend(field);
  function drawField(now, t) {
    const { c, w, h } = size(field); c.clearRect(0, 0, w, h);
    const p = probe(now, w, h);
    for (let i = 0; i < 4; i++) {
      const base = h * (0.18 + i * 0.22); c.beginPath();
      for (let x = 0; x <= w; x += 6) {
        const dx = x - p.x, dy = base - p.y;
        const near = Math.exp(-(dx * dx) / 30000) * Math.exp(-(dy * dy) / 26000);
        const y = wave(x, base, t, i + 3, near); x === 0 ? c.moveTo(x, y) : c.lineTo(x, y);
      }
      c.strokeStyle = 'rgba(91,227,138,0.07)'; c.lineWidth = 1; c.stroke();
    }
  }

  /* ---------- hero (home only) */
  let hero = null;
  let parts = null, glitch = { letter: -1, until: 0, next: 4000 }, heroT0 = T0;
  function build(w) {
    const fs = Math.min(170, w / 5.6), left = Math.max(w < 760 ? 20 : 32, (w - 1240) / 2 + 32);
    const off = document.createElement('canvas'); off.width = w; off.height = 240; const o = off.getContext('2d');
    o.fillStyle = '#fff'; o.font = '600 ' + fs + 'px "IBM Plex Mono", monospace'; o.textBaseline = 'middle'; o.fillText('CREMA', left, 120);
    const lw = o.measureText('C').width; const d = o.getImageData(0, 0, w, 240).data; const pts = [];
    const step = w < 760 ? 3 : 4;
    for (let y = 0; y < 240; y += step) for (let x = 0; x < w; x += step) if (d[(y * w + x) * 4 + 3] > 128) {
      const sx = Math.random() * w;
      pts.push({ tx: x, ty: y + 70, sx, line: Math.floor(Math.random() * 5), delay: Math.random() * 0.9, vx: 0, vy: 0, ox: 0, oy: 0, size: 1.4 + Math.random() * 1.8, ph: Math.random() * 6.28, letter: Math.min(4, Math.max(0, Math.floor((x - left) / lw))) });
    }
    parts = pts;
  }
  function drawHero(now, t) {
    const { c, w, h, fresh } = size(hero);
    if (fresh || !parts) build(w);
    c.clearRect(0, 0, w, h);
    const r = hero.getBoundingClientRect(); if (r.bottom < 0 || r.top > window.innerHeight) return;
    const pg = probe(now, window.innerWidth, window.innerHeight); const p = { x: pg.x - r.left, y: pg.y - r.top };
    const by = h - 100, bases = [by, by + 18, by + 36, by + 54, by + 72];
    for (let i = 0; i < 5; i++) {
      c.beginPath();
      for (let x = 0; x <= w; x += 4) {
        const dx = x - p.x, dy = bases[i] - p.y;
        const near = Math.exp(-(dx * dx) / 26000) * Math.exp(-(dy * dy) / 30000);
        const y = wave(x, bases[i], t, i, near); x === 0 ? c.moveTo(x, y) : c.lineTo(x, y);
      }
      c.strokeStyle = i === 2 ? 'rgba(91,227,138,0.9)' : 'rgba(216,230,218,0.14)'; c.lineWidth = i === 2 ? 1.6 : 1; c.stroke();
    }
    const ht = (now - heroT0) / 1000;
    const asm = STILL ? 1 : Math.min(1, ht / 2.4);
    if (!STILL && now > glitch.next) glitch = { letter: Math.floor(Math.random() * 5), until: now + 220, next: now + 3500 + Math.random() * 3000 };
    const gl = now < glitch.until ? glitch.letter : -1;
    for (const q of parts) {
      const k = Math.max(0, Math.min(1, (asm - q.delay * 0.55) / 0.45)); const e = 1 - Math.pow(1 - k, 3);
      const sy = wave(q.sx, bases[q.line], t, q.line, 0);
      let x = q.sx + (q.tx - q.sx) * e, y = sy + (q.ty - sy) * e;
      if (k >= 1 && !STILL) {
        const dx = x + q.ox - p.x, dy = y + q.oy - p.y, d2 = dx * dx + dy * dy;
        if (d2 < 6400) { const f = (1 - d2 / 6400) * 2.2, dd = Math.sqrt(d2) || 1; q.vx += dx / dd * f; q.vy += dy / dd * f; }
        q.vx += -q.ox * 0.06; q.vy += -q.oy * 0.06; q.vx *= 0.86; q.vy *= 0.86; q.ox += q.vx; q.oy += q.vy;
        x += q.ox + Math.sin(t * 1.3 + q.ph) * 0.6; y += q.oy + Math.cos(t * 1.1 + q.ph) * 0.6;
      }
      const shimmer = STILL ? 0.8 : 0.55 + 0.45 * Math.max(0, Math.sin((q.tx / w) * 9 - t * 2.2));
      c.globalAlpha = (0.2 + 0.8 * e) * shimmer;
      if (q.letter === gl) { c.fillStyle = 'rgba(255,80,120,0.7)'; c.fillRect(x - 5, y, q.size, q.size); c.fillStyle = 'rgba(80,200,255,0.7)'; c.fillRect(x + 5, y, q.size, q.size); }
      c.fillStyle = e > 0.98 ? '#D8E6DA' : '#5BE38A'; c.fillRect(x, y, q.size, q.size);
    }
    c.globalAlpha = 1;
  }

  /* ---------- decoding text: words slide in, decode letter by letter, cursor runs along */
  const G = '01<>/\\[]{}#*+=~$%';
  const rnd = () => G[Math.floor(Math.random() * G.length)];
  const typers = [];
  function makeTyper(el, startS, perWord, glitchable) {
    const text = el.getAttribute('data-type') || el.textContent.trim();
    el.textContent = ''; el.setAttribute('aria-label', text);
    const words = text.split(' ').map((w, i) => {
      const s = document.createElement('span'); s.className = 'w'; s.textContent = w; s.setAttribute('aria-hidden', 'true');
      el.appendChild(s); if (i < text.split(' ').length - 1) el.appendChild(document.createTextNode(' '));
      return { w, s };
    });
    const cur = document.createElement('span'); cur.className = 'cur'; cur.textContent = '▌'; cur.setAttribute('aria-hidden', 'true'); cur.style.display = 'none';
    const tp = { el, words, cur, startS, perWord, glitchable, t0: performance.now(), reg: { idx: [], until: 0, next: performance.now() + 16000 } };
    typers.push(tp); return tp;
  }
  function drawTyper(tp, now) {
    const LOCK = 0.42, SLIDE = 0.35, t = (now - tp.t0) / 1000; let active = -1;
    if (tp.glitchable && now > tp.reg.next && t > 12) tp.reg = { idx: [0, 1, 2].map(() => Math.floor(Math.random() * tp.words.length)), until: now + 650, next: now + 9000 + Math.random() * 6000 };
    tp.words.forEach(({ w, s }, i) => {
      let txt = w, css = '';
      if (STILL) { css = ''; }
      else if (tp.glitchable && now < tp.reg.until && tp.reg.idx.includes(i)) {
        const n = Math.floor((1 - (tp.reg.until - now) / 650) * w.length);
        txt = w.slice(0, n) + w.slice(n).replace(/./g, rnd);
        css = 'color:#5BE38A;text-shadow:-2px 0 rgba(255,80,120,.6),2px 0 rgba(80,200,255,.6);transform:translateX(' + ((Math.random() - 0.5) * 6).toFixed(1) + 'px)';
      } else {
        const d = t - (tp.startS + i * tp.perWord);
        if (d < -SLIDE) { css = 'opacity:0'; }
        else if (d < 0) { const k = 1 + d / SLIDE, e = 1 - Math.pow(1 - k, 3); txt = w.replace(/./g, rnd); css = 'color:#3E6B4C;opacity:' + e.toFixed(2) + ';filter:blur(' + ((1 - e) * 6).toFixed(1) + 'px);transform:translate(' + ((1 - e) * -34).toFixed(1) + 'px,' + ((1 - e) * 8).toFixed(1) + 'px)'; }
        else if (d < LOCK) { active = i; const n = Math.floor((d / LOCK) * w.length); txt = w.slice(0, n) + w.slice(n).replace(/./g, rnd); css = 'color:#5BE38A;text-shadow:0 0 14px rgba(91,227,138,.9)'; }
        else if (d < LOCK + 0.25) { css = 'color:#fff;text-shadow:0 0 18px rgba(91,227,138,1)'; }
      }
      if (s.textContent !== txt) s.textContent = txt;
      if (s.style.cssText !== css) s.style.cssText = css;
    });
    const last = tp.words.length - 1, end = tp.startS + last * tp.perWord + LOCK;
    const ci = active >= 0 ? active : (t >= end || STILL ? last : -1);
    if (ci >= 0 && (active >= 0 || Math.floor(t * 2) % 2 === 0)) { tp.words[ci].s.after(tp.cur); tp.cur.style.display = ''; } else tp.cur.style.display = 'none';
  }
  window.CremaFX = { typer: makeTyper };

  /* ---------- hero meter */
  function drawMeter(now) {
    const meter = document.getElementById('meter'), status = document.getElementById('status');
    if (!meter) return;
    const t = (now - heroT0) / 1000; const pct = STILL ? 100 : Math.round(Math.max(0, Math.min(1, (t - 2.2) / 5.6)) * 100);
    meter.textContent = String(pct).padStart(3, '0') + '%'; meter.style.color = pct >= 100 ? '#5BE38A' : '#D8E6DA';
    status.textContent = pct >= 100 ? 'LOCKED' : 'TUNING…';
  }

  /* ---------- scroll reveals + number decode */
  function scrambleNums(el) {
    const final = el.getAttribute('data-final') || el.textContent; el.setAttribute('data-final', final);
    if (STILL) { el.textContent = final; return; }
    const t0 = performance.now();
    (function step(now) { const k = (now - t0) / 1400; if (k >= 1) { el.textContent = final; return; } el.textContent = final.replace(/[0-9]/g, () => '0123456789'[Math.floor(Math.random() * 10)]); requestAnimationFrame(step); })(t0);
  }
  function arm() {
    if (STILL || !('IntersectionObserver' in window)) { document.querySelectorAll('.rv').forEach((s) => s.classList.add('on')); return; }
    hero = document.getElementById('hero-canvas');
    document.body.classList.add('armed');
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting && !e.target.classList.contains('on')) { e.target.classList.add('on'); e.target.querySelectorAll('[data-num]').forEach(scrambleNums); io.unobserve(e.target); }
    }), { threshold: 0.12 });
    document.querySelectorAll('.rv').forEach((s) => io.observe(s));
    if (hero) {
      let gone = false;
      new IntersectionObserver((es) => es.forEach((e) => { if (!e.isIntersecting) gone = true; else if (gone) { gone = false; typers.forEach((tp) => { tp.t0 = performance.now() - 1500; }); } }), { threshold: 0.1 }).observe(hero);
    }
  }
  window.CremaFX.arm = arm;

  function loop(now) {
    requestAnimationFrame(loop);
    const t = STILL ? 0 : (now - T0) / 1000;
    drawField(now, t);
    if (!hero) hero = document.getElementById('hero-canvas');
    if (hero) drawHero(now, t);
    drawMeter(now);
    typers.forEach((tp) => drawTyper(tp, now));
  }
  requestAnimationFrame(loop);
})();
