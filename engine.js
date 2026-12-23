(function (root) {
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const last = (a, k = 1) => a[a.length - k];

  const ema = (a, n) => {
    if (!a.length) return [];
    const k = 2 / (n + 1);
    let e = a[0];
    const o = [e];
    for (let i = 1; i < a.length; i++) { e = a[i] * k + e * (1 - k); o.push(e); }
    return o;
  };

  const rsiSeries = (c, n = 14) => {
    const o = c.map(() => 50);
    if (c.length <= n) return o;
    let g = 0, l = 0;
    for (let i = 1; i <= n; i++) { const d = c[i] - c[i - 1]; if (d >= 0) g += d; else l -= d; }
    g /= n; l /= n;
    o[n] = l === 0 ? 100 : 100 - 100 / (1 + g / l);
    for (let i = n + 1; i < c.length; i++) {
      const d = c[i] - c[i - 1];
      g = (g * (n - 1) + Math.max(d, 0)) / n;
      l = (l * (n - 1) + Math.max(-d, 0)) / n;
      o[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l);
    }
    return o;
  };

  const atrOf = (cs, n = 14) => {
    if (cs.length < 2) return 0;
    const tr = [];
    for (let i = 1; i < cs.length; i++) {
      const p = cs[i - 1].c;
      tr.push(Math.max(cs[i].h - cs[i].l, Math.abs(cs[i].h - p), Math.abs(cs[i].l - p)));
    }
    const m = Math.min(n, tr.length);
    let a = tr.slice(0, m).reduce((s, x) => s + x, 0) / m;
    for (let i = m; i < tr.length; i++) a = (a * (m - 1) + tr[i]) / m;
    return a;
  };

  const pivots = (cs, k = 2) => {
    const hi = [], lo = [];
    for (let i = k; i < cs.length - k; i++) {
      let isH = true, isL = true;
      for (let j = 1; j <= k; j++) {
        if (cs[i].h < cs[i - j].h || cs[i].h < cs[i + j].h) isH = false;
        if (cs[i].l > cs[i - j].l || cs[i].l > cs[i + j].l) isL = false;
      }
      if (isH) hi.push({ i, p: cs[i].h });
      if (isL) lo.push({ i, p: cs[i].l });
    }
    return { hi, lo };
  };

  const cluster = (points, tol) => {
    const pts = [...points].sort((a, b) => a.p - b.p);
    const out = [];
    for (const q of pts) {
      const l = last(out);
      if (l && q.p - l.lo <= tol * 2) { l.items.push(q); l.hi = q.p; }
      else out.push({ lo: q.p, hi: q.p, items: [q] });
    }
    return out.map((c) => {
      const w = c.items.reduce((s, x) => s + x.w, 0);
      const price = c.items.reduce((s, x) => s + x.p * x.w, 0) / w;
      return { price, lo: c.lo, hi: c.hi, w, touches: c.items.length };
    });
  };

  const niceStep = (p) => { const m = Math.pow(10, Math.floor(Math.log10(p))); return p / m >= 5 ? m : m / 2; };
  const hasRound = (lo, hi, p) => { const s = niceStep(p); return Math.floor(hi / s) * s >= lo; };

  function fmt(p) {
    if (p == null || !isFinite(p)) return '—';
    const a = Math.abs(p);
    const d = a >= 1000 ? 0 : a >= 100 ? 1 : a >= 1 ? 2 : a >= 0.1 ? 4 : a >= 0.01 ? 5 : 6;
    return p.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  }

  /* ---------- parsing helpers for connector payloads ---------- */
  function parseJsonish(x) {
    if (x == null) return null;
    if (typeof x === 'object') return x;
    if (typeof x === 'string') {
      const i = x.indexOf('{');
      if (i < 0) return null;
      try { return JSON.parse(x.slice(i)); } catch (e) { return null; }
    }
    return null;
  }
  function parseCandles(payload) {
    const j = parseJsonish(payload);
    const d = j && Array.isArray(j.data) ? j.data : null;
    if (!d) return null;
    const cs = d.map((x) => ({
      t: Date.parse(x.timestamp), o: +x.open, h: +x.high, l: +x.low, c: +x.close, v: +x.volume
    })).filter((x) => isFinite(x.t) && isFinite(x.c) && isFinite(x.h) && isFinite(x.l));
    cs.sort((a, b) => a.t - b.t);
    return cs;
  }

  /* Data-quality gate (idea from the Nabz method): drop malformed rows, keep the last gap-free run,
     and flag a series whose newest candle started more than two intervals ago (stale copy). */
  function cleanCandles(cs, ivMs, now) {
    if (!cs || !cs.length) return { cs: null, issue: 'missing' };
    const eps = 1e-9;
    let ok = cs.filter((c) => [c.t, c.o, c.h, c.l, c.c, c.v].every(isFinite) && c.l > 0 && c.v >= 0 &&
      c.h >= Math.max(c.o, c.c) * (1 - eps) && c.l <= Math.min(c.o, c.c) * (1 + eps));
    const bad = cs.length - ok.length;
    ok.sort((a, b) => a.t - b.t);
    ok = ok.filter((c, i) => i === 0 || c.t !== ok[i - 1].t);
    let s = ok.length - 1;
    while (s > 0 && ok[s].t - ok[s - 1].t === ivMs) s--;
    const run = ok.slice(s);
    const gaps = ok.length - run.length;
    const ageMs = now ? now - last(run).t : 0;
    const stale = !!now && ageMs > 2 * ivMs;
    return { cs: run, bad, gaps, stale, ageH: ageMs / 3.6e6, issue: stale ? 'stale' : null };
  }

  /* ---------- analysis ---------- */
  function analyze(inp) {
    const full = inp.quality === 'full';
    let D = inp.D || [];
    const H4 = inp.H4 || [];
    if (D.length < 12) return { error: 'داده‌ی کافی برای تحلیل نیست.' };

    const live = last(D);
    const Dc = full ? D.slice(0, -1) : D;
    const price = inp.price || live.c;

    let ATR = full ? atrOf(Dc, 14) : 0;
    if (!full) {
      let s = 0;
      for (let i = 1; i < Dc.length; i++) s += Math.abs(Dc[i].c - Dc[i - 1].c);
      ATR = 1.5 * s / Math.max(1, Dc.length - 1);
    }
    if (!(ATR > 0)) ATR = price * 0.03;

    /* macro regime (slow) */
    const M = inp.M && inp.M.length >= 25 ? inp.M : null;
    let macro = 'range', pos52 = null, mslope = 0;
    if (M) {
      const e = ema(M, 20);
      const lastE = last(e);
      mslope = (lastE - e[e.length - 6]) / lastE;
      const lo = Math.min(...M), hi = Math.max(...M);
      pos52 = hi > lo ? (last(M) - lo) / (hi - lo) : null;
      macro = last(M) > lastE && mslope > 0.01 ? 'up' : last(M) < lastE && mslope < -0.01 ? 'down' : 'range';
    }

    /* swing structure */
    const pv = pivots(Dc, 2);
    const ph = pv.hi.slice(-2), pl = pv.lo.slice(-2);
    let struct = 'range';
    if (ph.length === 2 && pl.length === 2) {
      const hh = ph[1].p > ph[0].p, hl = pl[1].p > pl[0].p;
      if (hh && hl) struct = 'up'; else if (!hh && !hl) struct = 'down';
    }
    const closesD = Dc.map((c) => c.c).concat(full ? [live.c] : []);
    const e9 = ema(closesD, 9), e21 = ema(closesD, 21);
    const E9 = last(e9), E21 = last(e21);
    const emaTrend = price > E21 && E9 > E21 ? 'up' : price < E21 && E9 < E21 ? 'down' : 'range';
    const sc = (t) => (t === 'up' ? 1 : t === 'down' ? -1 : 0);
    const trendScore = sc(macro) + sc(struct) + sc(emaTrend);
    const bias = trendScore >= 2 ? 'bull' : trendScore <= -2 ? 'bear' : 'mixed';

    /* timing data */
    const h4c = H4.map((c) => c.c);
    const rsi4 = h4c.length > 16 ? rsiSeries(h4c, 14) : rsiSeries(closesD, 14);
    const rsiD = last(rsiSeries(closesD, 14));
    const e20h4 = h4c.length > 20 ? last(ema(h4c, 20)) : E21;
    const H4closed = full && H4.length > 3 ? H4.slice(0, -1) : H4;

    /* levels */
    const pts = [];
    pv.hi.forEach((x) => pts.push({ p: x.p, w: 1.2 }));
    pv.lo.forEach((x) => pts.push({ p: x.p, w: 1.2 }));
    if (full && H4closed.length > 10) {
      const p4 = pivots(H4closed, 3);
      p4.hi.concat(p4.lo).forEach((x) => pts.push({ p: x.p, w: 0.6 }));
    }
    if (M) {
      const pm = pivots(M.map((c) => ({ h: c, l: c })), 3);
      pm.hi.concat(pm.lo).forEach((x) => pts.push({ p: x.p, w: 1.5 }));
    }
    const win = Dc.slice(-20);
    const rangeHi = Math.max(...win.map((c) => c.h));
    const rangeLo = Math.min(...win.map((c) => c.l));
    pts.push({ p: rangeHi, w: 1 }, { p: rangeLo, w: 1 });
    const zones = cluster(pts, 0.6 * ATR).map((z) => ({
      price: z.price, lo: z.lo - 0.1 * ATR, hi: z.hi + 0.1 * ATR, touches: z.touches, w: z.w
    }));
    const supports = zones.filter((z) => z.price <= price).sort((a, b) => b.price - a.price);
    const resists = zones.filter((z) => z.price > price).sort((a, b) => a.price - b.price);

    /* confirmation signals */
    const volAvg = full ? Dc.slice(-21, -1).reduce((s, c) => s + c.v, 0) / Math.max(1, Dc.slice(-21, -1).length) : 0;
    const lc = last(Dc);
    const volRel = full && volAvg > 0 ? lc.v / volAvg : null;
    const c4 = H4closed.length >= 2 ? [H4closed[H4closed.length - 2], H4closed[H4closed.length - 1]] : null;
    const candleSig = (side) => {
      if (!c4) return false;
      const [pr, cu] = c4;
      const body = Math.abs(cu.c - cu.o) || 1e-9, rng = cu.h - cu.l || 1e-9;
      if (side === 'long') {
        const eng = pr.c < pr.o && cu.c > cu.o && cu.o <= pr.c && cu.c >= pr.o;
        const ham = Math.min(cu.o, cu.c) - cu.l >= 2 * body && (cu.c - cu.l) / rng >= 0.6;
        return eng || ham;
      }
      const eng = pr.c > pr.o && cu.c < cu.o && cu.o >= pr.c && cu.c <= pr.o;
      const star = cu.h - Math.max(cu.o, cu.c) >= 2 * body && (cu.h - cu.c) / rng >= 0.6;
      return eng || star;
    };
    const confirm = (side) => {
      const r = rsi4.slice(-6);
      const turn = side === 'long' ? last(rsi4) > last(rsi4, 2) && Math.min(...r) < 45 : last(rsi4) < last(rsi4, 2) && Math.max(...r) > 55;
      const vol = full && volRel != null && volRel >= 1.1 && (side === 'long' ? lc.c > lc.o : lc.c < lc.o);
      return { rsiTurn: turn, candle: full ? candleSig(side) : false, volume: vol };
    };

    const cost = inp.cost != null ? inp.cost : 0.0015;
    const ctx = { price, ATR, full, bias, macro, struct, emaTrend, trendScore, E9, E21, e20h4, rsiD, rsi4, supports, resists, zones, Dc, rangeHi, rangeLo, pv, confirm, volRel,
      live: full ? live : null, lastClosedT: lc.t, cost, rejected: [] };
    const setups = buildSetups(ctx);

    return {
      price, ATR, quality: inp.quality, bias, macro, struct, emaTrend, trendScore, pos52, rsiD,
      rsi4h: last(rsi4), E9, E21, e20h4, volRel, zones, supports, resists, rangeHi, rangeLo,
      lastClosed: lc.t, setups, rejected: ctx.rejected, candles: D.slice(-40)
    };
  }

  const WEIGHTS = [0.4, 0.35, 0.25];
  /* Net reward per unit after costs on both legs; c is the one-side cost fraction (fees + slippage). */
  function netUnits(side, em, stop, tps, c) {
    const sgn = side === 'long' ? 1 : -1;
    const loss = Math.abs(em - stop) + c * (em + stop);
    const reward = tps.reduce((a, t, i) => a + WEIGHTS[i] * (sgn * (t - em) - c * (em + t)), 0);
    return { loss, reward, rr: reward / loss };
  }

  function buildSetups(x) {
    const { price: p, ATR, Dc, supports, resists, pv, full } = x;
    const out = [];
    const SIDE_FA = { long: 'خرید (لانگ)', short: 'فروش (شورت)' };

    const finish = (o) => {
      const em = (o.zone[0] + o.zone[1]) / 2;
      const sgn = o.side === 'long' ? 1 : -1;
      /* stop distance bounds from the Nabz method: at least 1 ATR (noise), at most 3 ATR (reject) */
      let stop = o.stop;
      let risk = (em - stop) * sgn;
      if (!(risk > 0)) return;
      let widened = false;
      if (risk < ATR) { stop = em - sgn * ATR; risk = ATR; widened = true; }
      if (risk > 3 * ATR) {
        x.rejected.push({ side: o.side, type: o.type, title: o.title, atr: risk / ATR });
        return;
      }
      o = Object.assign({}, o, { stop });
      let tps = o.tps.filter((t) => (t - em) * sgn >= 0.8 * risk).sort((a, b) => (a - b) * sgn);
      const mult = [1.5, 2.5, 4];
      let mi = 0;
      while (tps.length < 3) {
        const t = em + sgn * risk * mult[mi++];
        if (!tps.some((q) => Math.abs(q - t) < 0.3 * risk)) tps.push(t);
        if (mi > 3) break;
      }
      tps = tps.sort((a, b) => (a - b) * sgn).slice(0, 3);
      const rr = tps.map((t) => ((t - em) * sgn) / risk);
      const blend = 0.4 * rr[0] + 0.35 * rr[1] + 0.25 * rr[2];
      if (blend < 1.5) return;
      const net = netUnits(o.side, em, stop, tps, x.cost);
      if (net.rr < 1.2) {
        x.rejected.push({ side: o.side, type: o.type, title: o.title, net: net.rr });
        return;
      }

      const cf = x.confirm(o.side);
      const trendAligned = (o.side === 'long' && x.bias === 'bull') || (o.side === 'short' && x.bias === 'bear');
      const counter = (o.side === 'long' && x.bias === 'bear') || (o.side === 'short' && x.bias === 'bull');
      const sTrend = trendAligned ? 25 : counter ? (o.reversal ? 6 : 0) : 12;
      const nConf = o.confl.filter((c) => c.ok).length;
      const sLoc = nConf >= 3 ? 20 : nConf === 2 ? 14 : nConf === 1 ? 8 : 0;
      const sConf = (cf.rsiTurn ? 7 : 0) + (cf.candle ? 7 : 0) + (cf.volume ? 6 : 0);
      const sRR = blend >= 3 ? 20 : blend >= 2 ? 15 : 8;
      const macroOk = (o.side === 'long' && x.macro === 'up') || (o.side === 'short' && x.macro === 'down');
      const sCtx = (macroOk ? 8 : x.macro === 'range' ? 4 : 0) +
        ((o.side === 'long' ? p > x.e20h4 : p < x.e20h4) ? 4 : 0) +
        ((o.side === 'long' ? x.rsiD < 75 : x.rsiD > 25) ? 3 : 0);
      let score = sTrend + sLoc + sConf + sRR + sCtx;
      if (!full) score = Math.min(score, 70);

      const lo = Math.min(...o.zone), hi = Math.max(...o.zone);
      const inZone = p >= lo - 0.15 * ATR && p <= hi + 0.15 * ATR;
      /* the still-open daily candle: any touch of the stop or TP1 today already spent the setup */
      const L = x.live;
      const dead = (o.side === 'long' ? p <= stop : p >= stop) || (L && (o.side === 'long' ? L.l <= stop : L.h >= stop));
      const missed = (p - tps[0]) * sgn >= 0 || (L && (o.side === 'long' ? L.h >= tps[0] : L.l <= tps[0]));
      if (dead || missed) return;
      const touched = !!(L && (o.side === 'long' ? (L.l <= hi && p > hi) : (L.h >= lo && p < lo)));
      const be = em * (1 + sgn * x.cost) / (1 - sgn * x.cost);
      const dist = o.side === 'long' ? Math.max(0, p - hi) : Math.max(0, lo - p);
      const breach = o.side === 'long' ? p < lo - 0.15 * ATR : p > hi + 0.15 * ATR;
      let state = 'watch';
      if (inZone) state = score >= 65 ? 'ready' : 'zone';
      else if (breach) state = 'breach';
      if (score < 50) return;
      out.push({
        id: o.type + '-' + o.side, type: o.type, side: o.side, sideFa: SIDE_FA[o.side], title: o.title,
        zone: [lo, hi], entry: em, stop, tps, rr, blend, rrNet: net.rr, risk, riskAtr: risk / ATR, widened, touched, be,
        expiryT: x.lastClosedT + 8 * 86400000,
        score, parts: { trend: [sTrend, 25], location: [sLoc, 20], confirm: [sConf, 20], rr: [sRR, 20], context: [sCtx, 15] },
        confl: o.confl, checks: [
          { ok: cf.rsiTurn, text: 'RSI چهارساعته برگشت کرده است' },
          { ok: cf.candle, text: full ? 'کندل برگشتی ۴ ساعته (انگلف یا پین‌بار) دیده شده' : 'کندل ۴ ساعته در دسترس نیست' },
          { ok: cf.volume, text: full ? 'حجم کندل روزانه ≥ ۱٫۱ برابر میانگین و هم‌جهت' : 'حجم در دسترس نیست' }
        ],
        state, far: dist > 4 * ATR, distPct: dist / p, counter, reversal: !!o.reversal,
        ladder: o.ladder || 'single', trigger: o.trigger, invalid: o.invalid,
        expiryDays: 7, timeStopDays: 14, approx: !full
      });
    };

    /* A. pullback in trend direction */
    const lastHi = last(pv.hi), lastLo = last(pv.lo);
    if (lastHi) {
      const lowsBefore = pv.lo.filter((q) => q.i < lastHi.i).slice(-3);
      if (lowsBefore.length) {
        const L = Math.min(...lowsBefore.map((q) => q.p)), H = lastHi.p, R = H - L;
        if (R > 2 * ATR && p <= H && p >= L) {
          const zone = [H - 0.618 * R, H - 0.5 * R];
          const ema = x.E21 >= zone[0] - 0.3 * ATR && x.E21 <= zone[1] + 0.3 * ATR;
          finish({
            type: 'pullback', side: 'long', title: 'پولبک به ناحیه تقاضا (فیبو ۰٫۵–۰٫۶۱۸)', zone,
            stop: Math.max(L - 0.3 * ATR, zone[0] - 1.2 * ATR),
            tps: [H, L + 1.272 * R, L + 1.618 * R], ladder: 'three',
            confl: [
              { ok: true, text: 'ناحیه‌ی فیبوناچی ۰٫۵ تا ۰٫۶۱۸ از آخرین موج صعودی' },
              { ok: supports.some((z) => z.hi >= zone[0] - 0.3 * ATR && z.lo <= zone[1] + 0.3 * ATR && z.touches >= 2), text: 'هم‌پوشانی با حمایت چندلمسی' },
              { ok: ema, text: 'نزدیکی به EMA21 روزانه' },
              { ok: hasRound(zone[0], zone[1], p), text: 'عدد رُند روانی داخل ناحیه' }
            ],
            trigger: 'سفارش لیمیت پله‌ای داخل ناحیه؛ ورود کامل فقط پس از برگشت RSI یا کندل برگشتی ۴ ساعته.',
            invalid: 'بسته‌شدن کندل روزانه زیر حد ضرر، یا شکست کف موج (' + fmt(L) + ').'
          });
        }
      }
    }
    if (lastLo) {
      const highsBefore = pv.hi.filter((q) => q.i < lastLo.i).slice(-3);
      if (highsBefore.length) {
        const H = Math.max(...highsBefore.map((q) => q.p)), L = lastLo.p, R = H - L;
        if (R > 2 * ATR && p >= L && p <= H) {
          const zone = [L + 0.5 * R, L + 0.618 * R];
          const ema = x.E21 >= zone[0] - 0.3 * ATR && x.E21 <= zone[1] + 0.3 * ATR;
          finish({
            type: 'pullback', side: 'short', title: 'پولبک به ناحیه عرضه (فیبو ۰٫۵–۰٫۶۱۸)', zone,
            stop: Math.min(H + 0.3 * ATR, zone[1] + 1.2 * ATR),
            tps: [L, L - 0.272 * R, L - 0.618 * R], ladder: 'three',
            confl: [
              { ok: true, text: 'ناحیه‌ی فیبوناچی ۰٫۵ تا ۰٫۶۱۸ از آخرین موج نزولی' },
              { ok: resists.some((z) => z.hi >= zone[0] - 0.3 * ATR && z.lo <= zone[1] + 0.3 * ATR && z.touches >= 2), text: 'هم‌پوشانی با مقاومت چندلمسی' },
              { ok: ema, text: 'نزدیکی به EMA21 روزانه' },
              { ok: hasRound(zone[0], zone[1], p), text: 'عدد رُند روانی داخل ناحیه' }
            ],
            trigger: 'سفارش لیمیت پله‌ای داخل ناحیه؛ ورود کامل فقط پس از برگشت نزولی RSI یا کندل برگشتی ۴ ساعته.',
            invalid: 'بسته‌شدن کندل روزانه بالای حد ضرر، یا شکست سقف موج (' + fmt(H) + ').'
          });
        }
      }
    }

    /* B. breakout and retest */
    const recent = Dc.slice(-8);
    for (const z of x.zones) {
      if (z.touches < 2 && z.w < 2) continue;
      // long: broke above
      let j = -1;
      for (let k = 1; k < recent.length; k++) if (recent[k].c > z.hi + 0.2 * ATR && recent[k - 1].c <= z.hi) { j = k; break; }
      if (j >= 0 && recent.slice(j).every((c) => c.c > z.lo) && p >= z.lo - 0.3 * ATR && p <= z.hi + 1.0 * ATR) {
        const zone = [z.lo, z.hi + 0.25 * ATR];
        const ups = x.zones.filter((q) => q.price > z.hi + 0.5 * ATR).sort((a, b) => a.price - b.price).map((q) => q.price);
        finish({
          type: 'retest', side: 'long', title: 'ریتست شکست مقاومت', zone, stop: z.lo - 0.8 * ATR,
          tps: ups.slice(0, 3),
          confl: [
            { ok: true, text: 'بسته‌شدن روزانه بالای مقاومت با فاصله‌ی ۰٫۲ ATR' },
            { ok: z.touches >= 3, text: 'ناحیه‌ی شکسته‌شده حداقل سه لمس داشته' },
            { ok: x.volRel != null && x.volRel >= 1.1, text: 'حجم بالاتر از میانگین' }
          ],
          trigger: 'ورود پس از ریتست و واکنش مثبت ناحیه (فلیپ مقاومت به حمایت)، نه همزمان با شکست.',
          invalid: 'بسته‌شدن روزانه دوباره زیر ناحیه (' + fmt(z.lo) + ').'
        });
        break;
      }
    }
    for (const z of x.zones) {
      if (z.touches < 2 && z.w < 2) continue;
      let j = -1;
      for (let k = 1; k < recent.length; k++) if (recent[k].c < z.lo - 0.2 * ATR && recent[k - 1].c >= z.lo) { j = k; break; }
      if (j >= 0 && recent.slice(j).every((c) => c.c < z.hi) && p <= z.hi + 0.3 * ATR && p >= z.lo - 1.0 * ATR) {
        const zone = [z.lo - 0.25 * ATR, z.hi];
        const dns = x.zones.filter((q) => q.price < z.lo - 0.5 * ATR).sort((a, b) => b.price - a.price).map((q) => q.price);
        finish({
          type: 'retest', side: 'short', title: 'ریتست شکست حمایت', zone, stop: z.hi + 0.8 * ATR,
          tps: dns.slice(0, 3),
          confl: [
            { ok: true, text: 'بسته‌شدن روزانه زیر حمایت با فاصله‌ی ۰٫۲ ATR' },
            { ok: z.touches >= 3, text: 'ناحیه‌ی شکسته‌شده حداقل سه لمس داشته' },
            { ok: x.volRel != null && x.volRel >= 1.1, text: 'حجم بالاتر از میانگین' }
          ],
          trigger: 'ورود پس از ریتست و رد‌شدن قیمت از زیر ناحیه (فلیپ حمایت به مقاومت).',
          invalid: 'بسته‌شدن روزانه دوباره بالای ناحیه (' + fmt(z.hi) + ').'
        });
        break;
      }
    }

    /* C. liquidity sweep and reclaim */
    const tail = Dc.slice(-3);
    const lowsPv = pv.lo.filter((q) => q.i >= Dc.length - 22 && q.i < Dc.length - 2);
    const highsPv = pv.hi.filter((q) => q.i >= Dc.length - 22 && q.i < Dc.length - 2);
    for (const P of lowsPv.slice().reverse()) {
      const c = tail.find((k) => k.l < P.p - 0.05 * ATR && k.l > P.p - 1.8 * ATR && k.c > P.p && (Math.min(k.o, k.c) - k.l) >= 0.4 * (k.h - k.l));
      if (c && p >= P.p && p <= P.p + 1.2 * ATR) {
        const ups = x.zones.filter((q) => q.price > p + 0.5 * ATR).sort((a, b) => a.price - b.price).map((q) => q.price);
        finish({
          type: 'sweep', side: 'long', reversal: true, title: 'جمع‌آوری نقدینگی زیر کف و بازگشت', zone: [P.p, P.p + 0.4 * ATR],
          stop: c.l - 0.25 * ATR, tps: ups.slice(0, 3),
          confl: [
            { ok: true, text: 'سایه‌ی کندل کف قبلی (' + fmt(P.p) + ') را شکسته و بالای آن بسته شده' },
            { ok: (Math.min(c.o, c.c) - c.l) >= 0.6 * (c.h - c.l), text: 'سایه‌ی پایینی بلند (≥ ۶۰٪ دامنه)' },
            { ok: x.volRel != null && x.volRel >= 1.1, text: 'حجم بالاتر از میانگین' }
          ],
          trigger: 'ورود پس از تثبیت بالای کف قبلی؛ حد ضرر زیر سایه.',
          invalid: 'بسته‌شدن روزانه زیر کف سایه (' + fmt(c.l) + ').'
        });
        break;
      }
    }
    for (const P of highsPv.slice().reverse()) {
      const c = tail.find((k) => k.h > P.p + 0.05 * ATR && k.h < P.p + 1.8 * ATR && k.c < P.p && (k.h - Math.max(k.o, k.c)) >= 0.4 * (k.h - k.l));
      if (c && p <= P.p && p >= P.p - 1.2 * ATR) {
        const dns = x.zones.filter((q) => q.price < p - 0.5 * ATR).sort((a, b) => b.price - a.price).map((q) => q.price);
        finish({
          type: 'sweep', side: 'short', reversal: true, title: 'جمع‌آوری نقدینگی بالای سقف و بازگشت', zone: [P.p - 0.4 * ATR, P.p],
          stop: c.h + 0.25 * ATR, tps: dns.slice(0, 3),
          confl: [
            { ok: true, text: 'سایه‌ی کندل سقف قبلی (' + fmt(P.p) + ') را شکسته و زیر آن بسته شده' },
            { ok: (c.h - Math.max(c.o, c.c)) >= 0.6 * (c.h - c.l), text: 'سایه‌ی بالایی بلند (≥ ۶۰٪ دامنه)' },
            { ok: x.volRel != null && x.volRel >= 1.1, text: 'حجم بالاتر از میانگین' }
          ],
          trigger: 'ورود پس از تثبیت زیر سقف قبلی؛ حد ضرر بالای سایه.',
          invalid: 'بسته‌شدن روزانه بالای سقف سایه (' + fmt(c.h) + ').'
        });
        break;
      }
    }

    /* D. range edge */
    const width = x.rangeHi - x.rangeLo;
    if (width < 7 * ATR && x.bias === 'mixed') {
      const mid = x.rangeLo + width / 2;
      if (p <= x.rangeLo + 0.6 * ATR) {
        finish({
          type: 'range', side: 'long', reversal: true, title: 'خرید در کف رنج ۲۰ روزه', zone: [x.rangeLo, x.rangeLo + 0.5 * ATR],
          stop: x.rangeLo - 0.9 * ATR, tps: [mid, x.rangeHi - 0.3 * ATR, x.rangeHi + 0.6 * ATR],
          confl: [
            { ok: true, text: 'قیمت در لبه‌ی پایین رنج ۲۰ روزه' },
            { ok: width < 5 * ATR, text: 'رنج فشرده (عرض کمتر از ۵ ATR)' },
            { ok: supports.some((z) => z.touches >= 2 && Math.abs(z.price - x.rangeLo) < 0.6 * ATR), text: 'کف رنج چندبار لمس شده' }
          ],
          trigger: 'خرید در ناحیه با تأیید برگشت؛ خروج سریع‌تر چون رنج احتمال شکست دارد.',
          invalid: 'بسته‌شدن روزانه زیر کف رنج (' + fmt(x.rangeLo) + ').'
        });
      }
      if (p >= x.rangeHi - 0.6 * ATR) {
        finish({
          type: 'range', side: 'short', reversal: true, title: 'فروش در سقف رنج ۲۰ روزه', zone: [x.rangeHi - 0.5 * ATR, x.rangeHi],
          stop: x.rangeHi + 0.9 * ATR, tps: [mid, x.rangeLo + 0.3 * ATR, x.rangeLo - 0.6 * ATR],
          confl: [
            { ok: true, text: 'قیمت در لبه‌ی بالای رنج ۲۰ روزه' },
            { ok: width < 5 * ATR, text: 'رنج فشرده (عرض کمتر از ۵ ATR)' },
            { ok: resists.some((z) => z.touches >= 2 && Math.abs(z.price - x.rangeHi) < 0.6 * ATR), text: 'سقف رنج چندبار لمس شده' }
          ],
          trigger: 'فروش در ناحیه با تأیید برگشت؛ خروج سریع‌تر چون رنج احتمال شکست دارد.',
          invalid: 'بسته‌شدن روزانه بالای سقف رنج (' + fmt(x.rangeHi) + ').'
        });
      }
    }

    out.sort((a, b) => b.score - a.score);
    return out;
  }

  /* ---------- risk sizing ---------- */
  function sizeSetup(s, o) {
    const capital = o.capital, riskPct = o.riskPct / 100, maxLev = o.maxLev;
    const mode = o.mode; // 'spot' | 'futures'
    const mult = s.counter ? 0.5 : 1;
    const riskUsd = capital * riskPct * mult;
    const c = o.cost != null ? o.cost : 0.0015;
    const sgn = s.side === 'long' ? 1 : -1;
    const em = s.entry, dist = Math.abs(em - s.stop), stopPct = dist / em;
    const lossUnit = dist + c * (em + s.stop);   /* risk per unit including fees and slippage on both legs */
    let qty = riskUsd / lossUnit;
    const res = { riskUsd, mult, stopPct, capped: false, cost: c };
    if (mode === 'spot') {
      const maxNotional = capital * 0.4;
      if (qty * em > maxNotional) { qty = maxNotional / em; res.capped = true; }
      res.qty = qty; res.notional = qty * em; res.realRisk = qty * lossUnit;
    } else {
      const levSafe = Math.floor(1 / (2 * stopPct + 0.005));
      const lev = clamp(Math.min(maxLev, levSafe, 10), 1, 10);
      let notional = qty * em;
      const maxMargin = capital * 0.35;
      if (notional / lev > maxMargin) { notional = maxMargin * lev; qty = notional / em; res.capped = true; }
      const mmr = 0.005;
      res.lev = lev; res.qty = qty; res.notional = notional; res.margin = notional / lev; res.realRisk = qty * lossUnit;
      res.liq = s.side === 'long' ? em * (1 - 1 / lev + mmr) : em * (1 + 1 / lev - mmr);
      res.liqGap = Math.abs(em - res.liq) / em;
    }
    res.exits = WEIGHTS.map((w, i) => ({ w, price: s.tps[i], qty: res.qty * w, r: s.rr[i],
      gain: res.qty * w * (sgn * (s.tps[i] - em) - c * (em + s.tps[i])) }));
    res.expect = res.exits.reduce((a, e) => a + e.gain, 0);
    res.costPlan = res.qty * c * (em + WEIGHTS.reduce((a, w, i) => a + w * s.tps[i], 0)); /* fees and slippage if all targets fill */
    res.rrNet = netUnits(s.side, em, s.stop, s.tps, c).rr;
    res.be = em * (1 + sgn * c) / (1 - sgn * c);
    return res;
  }

  /* ---------- تشخیص تغییر روند: مدل هفتگی سه‌حالته + هشدار روزانه (CUSUM) ----------
     بر پایه‌ی سند «نبض | تشخیص تغییر روند»؛ توصیفی است و پیش‌بینی نیست. */
  const DAYMS = 86400000, WEEKMS = 7 * DAYMS;
  const clip = (x, b) => Math.max(-b, Math.min(b, x));
  const median = (a) => { const s = a.slice().sort((p, q) => p - q), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const rmsOf = (a) => Math.sqrt(a.reduce((s, x) => s + x * x, 0));
  const ratio = (a, b) => (b ? a / b : 0);

  function weeklyScoreAt(p, r, e, i) {
    const z = [4, 13].map((k) => ratio(Math.log(p[i] / p[i - k]), rmsOf(r.slice(i - k + 1, i + 1))));
    z.push(ratio(Math.log(p[i] / e[i]), rmsOf(r.slice(i - 12, i + 1)) / Math.sqrt(13)));
    return (clip(z[0], 2) + clip(z[1], 2) + clip(z[2], 2)) / 3;
  }
  function jumpStates(p, lam) {
    const r = [0]; for (let i = 1; i < p.length; i++) r.push(Math.log(p[i] / p[i - 1]));
    const e = []; let acc = 0; for (let i = 0; i < 13; i++) acc += p[i]; e[12] = acc / 13;
    for (let i = 13; i < p.length; i++) e[i] = e[i - 1] + (p[i] - e[i - 1]) / 7;
    const ST = [0, 1, -1]; let cost = { 0: 0, 1: 0, '-1': 0 };
    const out = new Array(13).fill(0), sc = new Array(13).fill(0);
    for (let i = 13; i < p.length; i++) {
      const x = weeklyScoreAt(p, r, e, i); const nc = {};
      ST.forEach((s) => { let m = Infinity; ST.forEach((j) => { m = Math.min(m, cost[j] + (j !== s ? lam : 0)); }); nc[s] = (x - s) * (x - s) + m; });
      const mn = Math.min(nc[0], nc[1], nc[-1]); ST.forEach((s) => { nc[s] -= mn; });
      cost = nc; let best = 0; ST.forEach((s) => { if (nc[s] < nc[best]) best = s; });
      out.push(best); sc.push(x);
    }
    return { J: out, score: sc, ema: e[p.length - 1] };
  }
  function nextWeek(p, lam, price) {
    const q = p.concat([price]); return jumpStates(q, lam).J[q.length - 1];
  }
  function solveLevel(p, lam, target, dir) {
    let lo = p[p.length - 1] * 0.25, hi = p[p.length - 1] * 4;
    const ok = (v) => nextWeek(p, lam, v) >= target;
    if (!ok(hi)) return null;
    if (ok(lo)) return null;
    for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (ok(m)) hi = m; else lo = m; }
    return hi;
  }

  /* o: { M (آرایه‌ی قیمت CoinGecko با خصوصیت t0 و t1), D (کندل‌های روزانه‌ی تمیز، اختیاری), now } */
  function regime(o) {
    const now = o.now || Date.now(), M = o.M, D = o.D || [], lam = 1.5;
    const res = { ok: false };
    if (!M || M.length < 60 || !(M.t0 > 0) || !(M.t1 > M.t0)) return res;
    const n = M.length, step = (M.t1 - M.t0) / (n - 1);
    const at = (x) => { if (x < M.t0 || x > M.t1) return null; const f = (x - M.t0) / step, i = Math.min(n - 2, Math.floor(f)), q = f - i; return M[i] * (1 - q) + M[i + 1] * q; };
    const dmap = new Map(D.map((c) => [c.t, c.c]));
    const lastMon = 4 * DAYMS + Math.floor((now - 4 * DAYMS) / WEEKMS) * WEEKMS;
    const mons = [], p = [];
    for (let m = lastMon; m >= M.t0 + 2 * DAYMS; m -= WEEKMS) {
      const v = dmap.has(m - DAYMS) ? dmap.get(m - DAYMS) : at(m);
      if (v == null || !isFinite(v) || v <= 0) continue;
      mons.unshift(m); p.unshift(v);
    }
    if (p.length < 30) return res;
    const W = jumpStates(p, lam), J = W.J, L = p.length - 1;
    let since = L; while (since > 13 && J[since - 1] === J[L]) since--;
    const sma40 = p.length >= 40 ? (p[L] > p.slice(L - 39).reduce((s, x) => s + x, 0) / 40 ? 1 : -1) : null;
    res.ok = true;
    res.weekly = {
      state: J[L], score: W.score[L], ema13: W.ema, close: p[L], weekEnd: mons[L] - DAYMS, sinceWeekEnd: mons[since] - DAYMS,
      sma40, weeks: p.length, exitBear: J[L] < 0 ? solveLevel(p, lam, 0) : null, enterBull: J[L] < 1 ? solveLevel(p, lam, 1) : null,
      exactWeeks: p.filter((_, i) => dmap.has(mons[i] - DAYMS)).length,
      prev: (() => { let k = since - 1; return k >= 13 ? J[k] : null; })()
    };
    /* لایه‌ی روزانه */
    const cl = D.filter((c) => c.t + DAYMS <= now).map((c) => ({ t: c.t, c: c.c }));
    if (cl.length >= 32) {
      const C = cl.map((c) => c.c), nn = C.length; const rd = [0];
      for (let i = 1; i < nn; i++) rd.push(Math.log(C[i] / C[i - 1]));
      const scaleAt = (i) => { const w = rd.slice(i - 30, i), md = median(w); return Math.max(0.005, 1.4826 * median(w.map((u) => Math.abs(u - md)))); };
      let up = 0, dn = 0, active = null;
      const wk = (t) => { let k = mons.length - 1; while (k > 0 && mons[k] - DAYMS > t) k--; return J[k] || 0; };
      for (let i = 31; i < nn; i++) {
        const z = clip(rd[i] / scaleAt(i), 3);
        up = Math.max(0, up + z - 0.25); dn = Math.max(0, dn - z - 0.25);
        const js = wk(cl[i].t);
        if (active) {
          if (js === active.d) active = null;
          else if (active.d * (C[i] - active.level) <= 0 || i - active.i >= 28) active = null;
        }
        [-1, 1].forEach((k) => {
          if (active) return;
          const w20 = C.slice(i - 20, i), level = k === 1 ? Math.max(...w20) : Math.min(...w20);
          if ((k === 1 ? up : dn) >= 4 && k * (C[i] - level) > 0 && k !== js) { active = { d: k, i, level, t: cl[i].t }; up = 0; dn = 0; }
        });
      }
      const w20 = C.slice(nn - 20), hi = Math.max(...w20), lo = Math.min(...w20), sc = scaleAt(nn);
      const need = (k, g) => (4.25 - g) <= 3 && (4.25 - g) > 0 ? C[nn - 1] * Math.exp(k * (4.25 - g) * sc) : ((4.25 - g) <= 0 ? C[nn - 1] : null);
      const cu = need(1, up), cd = need(-1, dn);
      res.daily = {
        up, dn, scale: sc, last: C[nn - 1], lastT: cl[nn - 1].t, hi20Next: Math.max(...C.slice(nn - 19)), lo20Next: Math.min(...C.slice(nn - 19)), histDays: nn - 31, hi20: hi, lo20: lo, cusumUpPrice: cu, cusumDownPrice: cd,
        trigUp: cu == null ? null : Math.max(hi, cu), trigDown: cd == null ? null : Math.min(lo, cd),
        active: active ? { d: active.d, level: active.level, t: active.t, age: nn - 1 - active.i } : null
      };
    }
    return res;
  }

  root.SwingEngine = { regime, analyze, sizeSetup, parseCandles, cleanCandles, parseJsonish, fmt, ema, rsiSeries, atrOf, pivots, netUnits };
  if (typeof module !== 'undefined') module.exports = root.SwingEngine;
})(typeof window !== 'undefined' ? window : globalThis);
