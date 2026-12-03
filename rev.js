/* LETF Sniper · hard reversal detector, and the fastest 1-minute and 5-minute moves.
   A hard reversal: in the last 30 minutes price made a big leg (8+ times its normal 1-minute move and 0.6%+), then gave
   back half or more of that leg within 8 minutes of the high (a top) or the low (a bottom). Score = share given back ×
   speed (the give-back in normal 1-minute moves) × volume (more volume after the turn counts more). Score 1+ = HARD.
   Data: 1-minute bars (the Worker's /chart) for the underlyings of the biggest movers and the most traded index funds,
   checked every minute; every other fund from this page's own quotes (every 12 s; kept for 50 minutes in this browser).
   Same underlying = same reading: a turn on AXTI shows on every AXTI fund, a bottom is "up" for the long funds and "down"
   for the inverse funds.
   Test: the same rule on the last 5 days of 1-minute bars of those markets: after each turn (one per 15 minutes per market),
   did price keep going the new way 5, 15 and 30 minutes later? Hit rate vs 50%, mean move, to the knowledge hub. */
(function () {
  "use strict";
  if (window.REVD) return; window.REVD = 1;
  const host = document.getElementById("scanCard"); if (!host) return;
  const card = document.createElement("section"); card.className = "card"; card.id = "revCard"; card.style.marginBottom = "12px"; host.before(card);
  const st = document.createElement("style"); st.textContent = `#revCard table{width:100%;border-collapse:collapse;font:12px var(--mono,monospace)}#revCard th,#revCard td{padding:4px 6px;border-bottom:1px solid var(--line);text-align:right;white-space:nowrap}#revCard th{color:var(--dim,var(--faint));font-weight:600}#revCard td.l,#revCard th.l{text-align:left}#revCard .r3{display:grid;grid-template-columns:2fr 1fr 1fr;gap:12px}@media(max-width:1100px){#revCard .r3{grid-template-columns:1fr}}#revCard .hard{background:rgba(255,77,94,.08)}#revCard .tg{display:inline-block;font:700 10.5px var(--mono,monospace);border-radius:5px;padding:1px 6px;color:#fff}#revCard tr[data-f]{cursor:pointer}`;
  document.head.appendChild(st);
  const P = () => { try { return (localStorage.getItem("soxx_fred_proxy") || "").trim().replace(/\/+$/, "") || "https://soxx-sniper-fred.sharpventures.workers.dev"; } catch (e) { return "https://soxx-sniper-fred.sharpventures.workers.dev"; } };
  const pc = (x, d) => isFinite(x) ? (x >= 0 ? "+" : "") + (x * 100).toFixed(d == null ? 2 : d) + "%" : "--", cl = x => x > 0 ? "up" : x < 0 ? "down" : "";
  const E = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  // ---------- this page's quotes: kept in this browser for 50 minutes (a reload keeps the 1-min and 5-min moves) ----------
  const SK = "letf_snap_v1";
  try { const o = JSON.parse(sessionStorage.getItem(SK) || localStorage.getItem(SK) || "null"); if (o && Date.now() - o.at < 50 * 6e4) for (const s in o.d) { const a = o.d[s].filter(x => Date.now() - x[0] < 50 * 6e4); if (!a.length) continue; const cur = SNAP[s] || []; SNAP[s] = a.filter(x => !cur.length || x[0] < cur[0][0]).concat(cur); } } catch (e) { }
  setInterval(() => { try { const d = {}; (typeof ROWS !== "undefined" ? ROWS : []).filter(r => r.dv >= 1e6).forEach(r => { const a = SNAP[r.s]; if (!a) return; const o = []; let lt = 0; a.forEach(x => { if (x[0] - lt >= 2e4) { o.push(x); lt = x[0]; } }); d[r.s] = o; }); const j = JSON.stringify({ at: Date.now(), d }); try { localStorage.setItem(SK, j); } catch (e) { sessionStorage.setItem(SK, j); } } catch (e) { } }, 30000);
  // price n minutes ago from the quotes (within a tolerance)
  window.snapAt = (s, min) => { const a = SNAP[s]; if (!a || !a.length) return null; const t = Date.now() - min * 6e4, tol = Math.max(0.6, min * 0.5) * 6e4; let best = null; for (const x of a) { if (Math.abs(x[0] - t) <= tol && (!best || Math.abs(x[0] - t) < Math.abs(best[0] - t))) best = x; } return best; };
  // minute closes from the quotes (forward-filled)
  function minutes(s) { const a = SNAP[s]; if (!a || a.length < 3) return null; const now = Date.now(), n = Math.min(45, Math.floor((now - a[0][0]) / 6e4)); if (n < 15) return null; const C = []; let k = 0, last = a[0][1];
    for (let m = n; m >= 0; m--) { const t = now - m * 6e4; while (k < a.length && a[k][0] <= t) { last = a[k][1]; k++; } C.push(last); } return { c: C, h: C, l: C, v: null }; }
  // ---------- the rule ----------
  const rsd = a => { const v = a.filter(x => isFinite(x) && x !== 0).map(Math.abs).sort((x, y) => x - y); return v.length >= 8 ? v[Math.floor(v.length / 2)] * 1.4826 : NaN; };
  function detect(S, end) {   // S: {c, h, l, v}; end: index of the last closed minute
    const n = end + 1; if (n < 16) return null; const r = []; for (let i = Math.max(1, n - 120); i < n; i++) r.push(Math.log(S.c[i] / S.c[i - 1]));
    const sg = Math.max(0.0004, rsd(r) || 0); const W = Math.min(30, n - 1), a = n - W, last = S.c[end]; let best = null;
    for (const side of [-1, 1]) {   // −1 = a top (turning down), +1 = a bottom (turning up)
      let e = -1; for (let i = a; i <= end - 1; i++) if (e < 0 || (side < 0 ? S.h[i] > S.h[e] : S.l[i] < S.l[e])) e = i;
      if (e < 0 || end - e > 8 || end - e < 1) continue; const ex = side < 0 ? S.h[e] : S.l[e];
      let b = a; for (let i = a; i <= e; i++) if (side < 0 ? S.l[i] < S.l[b] : S.h[i] > S.h[b]) b = i; const base = side < 0 ? S.l[b] : S.h[b];
      const leg = Math.abs(Math.log(ex / base)), back = side < 0 ? Math.log(ex / last) : Math.log(last / ex); if (leg < Math.max(8 * sg, 0.006) || back <= 0) continue;
      const ret = back / leg; if (ret < 0.5) continue;
      let vf = 1; if (S.v) { const pre = S.v.slice(Math.max(a, b), e + 1), post = S.v.slice(e + 1, end + 1), mu = z => z.length ? z.reduce((p, q) => p + q, 0) / z.length : 0; if (mu(pre) > 0 && post.length) vf = Math.max(0.7, Math.min(1.5, mu(post) / mu(pre))); }
      const score = Math.min(1.5, ret) * Math.min(2.5, back / (4 * sg)) / 1.5 * vf;
      if (!best || score > best.score) best = { side, leg, back, ret, ago: end - e, ex, last, base, legMin: e - b, score, sg, vf }; }
    return best;
  }
  // ---------- 1-minute bars from the Worker ----------
  const BARS = {}, LIVE = {}, BT = {}; let busy = false, btT = 0;
  async function bars(t, range) { const j = await (await fetch(`${P()}/chart?t=${encodeURIComponent(t)}&range=${range}&interval=1m`)).json().catch(() => null); if (!j || j.status !== "ok") return null; const B = (j.bars || []).filter(b => b[4] != null && b[2] != null && b[3] != null); return B.length ? B : null; }
  const toS = B => ({ c: B.map(b => b[4]), h: B.map(b => b[2]), l: B.map(b => b[3]), v: B.map(b => b[5] || 0), t: B.map(b => b[0]) });
  // one reading per underlying: every fund with an underlying (single stocks, indexes, commodities, crypto) reads the
  // underlying's 1-minute bars, so the long and the inverse funds on it can never disagree (before: index funds such as
  // SOXL and SOXS each read their own bars and could show different turns and scores)
  const uT = u => /\.X$/.test(u) ? u.replace(/\.X$/, "-USD") : u, keyOf = r => r.u ? uT(r.u) : r.s;
  function targets() { const R = typeof ROWS !== "undefined" ? ROWS : [], W = typeof WATCH !== "undefined" ? WATCH : [], U = new Map();
    const add = (t, k) => { if (t && !U.has(t)) U.set(t, k); };
    R.filter(r => W.includes(r.s)).forEach(r => add(keyOf(r)));
    R.filter(r => r.kind === "stock" && r.u && r.dv >= 1e6).sort((a, b) => Math.abs(b.m5 || b.pct || 0) - Math.abs(a.m5 || a.pct || 0)).slice(0, 10).forEach(r => add(keyOf(r)));
    R.filter(r => r.kind !== "stock" && r.dv >= 5e6).sort((a, b) => b.dv - a.dv).slice(0, 6).forEach(r => add(keyOf(r)));
    return [...U.keys()].slice(0, 16); }
  // without 1-minute bars: the underlying's own quotes; if the page has no quotes for the underlying, the most traded fund
  // on it (its reading is mapped to every other fund through the sign of the leverage)
  let REF = {}, refAt = 0;
  function refOf(u) { if (Date.now() - refAt > 2e4) { refAt = Date.now(); REF = {}; (typeof ROWS !== "undefined" ? ROWS : []).forEach(r => { if (r.u && r.L && (!REF[r.u] || r.dv > REF[r.u].dv)) REF[r.u] = { s: r.s, L: r.L, dv: r.dv }; }); } return REF[u] || null; }
  async function pull() { if (busy || !P()) return; const ph = typeof phaseAt === "function" ? phaseAt(Date.now()) : "regular"; busy = true;
    try { const T = targets(); for (let k = 0; k < T.length; k += 4) await Promise.all(T.slice(k, k + 4).map(async t => { const B = await bars(t, "1d"); if (B) { BARS[t] = B; const S = toS(B); LIVE[t] = ph === "closed" ? null : detect(S, S.c.length - 2); } }));
      if (Date.now() - btT > 30 * 6e4) { btT = Date.now(); for (let k = 0; k < T.length; k += 4) await Promise.all(T.slice(k, k + 4).map(async t => { if (BT[t] && Date.now() - BT[t].at < 6 * 36e5) return; const B = await bars(t, "5d"); if (B) BT[t] = { at: Date.now(), r: backtest(B) }; })); report(); }
    } catch (e) { } busy = false; draw(); }
  // ---------- the test ----------
  function backtest(B) { const out = []; const days = new Map(); B.forEach(b => { const d = new Date(b[0] - 5 * 36e5).toISOString().slice(0, 10); if (!days.has(d)) days.set(d, []); days.get(d).push(b); });
    for (const D of days.values()) { if (D.length < 60) continue; const S = toS(D); let skip = -1;
      for (let i = 20; i < D.length - 31; i++) { if (i < skip) continue; const x = detect(S, i); if (!x || x.score < 0.6) continue; skip = i + 15; const f = h => x.side * Math.log(S.c[i + h] / S.c[i]); out.push({ s: x.score, h5: f(5), h15: f(15), h30: f(30) }); } }
    return out; }
  let SUM = null;
  function report() { const all = Object.values(BT).flatMap(x => x.r); if (!all.length) { SUM = null; return; } SUM = {};
    for (const [lab, F] of [["All turns", all], ["HARD (score 1+)", all.filter(x => x.s >= 1)]]) { SUM[lab] = {}; for (const h of ["h5", "h15", "h30"]) { const v = F.map(x => x[h]).filter(isFinite), n = v.length; if (!n) continue; const m = v.reduce((p, q) => p + q, 0) / n, s = Math.sqrt(v.reduce((p, q) => p + (q - m) ** 2, 0) / Math.max(1, n - 1)) || 1e-9; SUM[lab][h] = { n, m, w: v.filter(x => x > 0).length / n, z: m / (s / Math.sqrt(n)) }; } }
    try { if (window.Hub) Hub.report(["h5", "h15", "h30"].filter(h => SUM["All turns"][h]).map(h => ({ eng: "LETF · hard reversal", mkt: "pooled 1-min bars", rule: "turn: 8σ leg, half given back within 8 min", h: h.slice(1) + "m", n: SUM["All turns"][h].n, m: SUM["All turns"][h].m, unit: "log ret", z: SUM["All turns"][h].z, oos: true }))); } catch (e) { } }
  // ---------- every fund gets a reading (same underlying = same reading) ----------
  // called by the scanner for each row: 1-min and 5-min moves, and the reversal reading
  const QC = {};   // quote-based readings, kept for 20 s per fund (cheap)
  // Mute hold (Nov 16 2026): a follow rule for turns stays muted while its test loses on the older half AND on the newer half.
  // Before, the mute came off when the 7-day window moved and z went above -2 (Nov 16: rev.all.15m -0.04%, older -0.07%,
  // newer -0.01%, ruling WATCH), so the scanner flagged turns again with a negative EV. On all 28 scorecards Nov 8 - 16 both
  // halves of rev.all.15m and rev.hard.15m were below 0. The flag comes back by itself when one half is above 0.
  // Nov 19 2026 (LETF agent): the hold also applies while the test mean AND the newer half are below 0, with the older half
  // at about 0 (rev.all.15m: mean -0.07%, older +0.02%, newer -0.15%). The mean of rev.all.15m was below 0 on 34 of 37
  // scorecards (Nov 8 - 19); on the 2 market days the flags were shown again (Nov 18, 19) the limit fade of the turns made
  // +0.14% and +0.77% (the turns failed). No fitted value: level 0, as before. The flag comes back when the mean or the
  // newer half is above 0.
  // Dec 3 2026 (LETF agent): the hold above still leaked. The follow test of all turns stays near 0 (mean between -0.23% and
  // +0.06% on all 26 scorecards Nov 8 - Dec 3, never BACK), so a small move above 0 brought the flags back. Live record of
  // the market days on which the page showed the turn flags (ruling of the evening before; per-day result from the
  // scorecard days field): Nov 18 -0.13% (11), Nov 19 -0.67% (17), Nov 23 -0.18% (37), Nov 24 -0.19% (8), Nov 25 -0.41% (5),
  // Dec 2 +0.05% (16), Dec 3 -0.09% (10): 6 of 7 days lost, -0.22% per turn (104 turns); older 4 days and newer 3 days both
  // below 0. On the same 7 days the limit fade of the turns (fade.rev.15m) was above 0 on 7 of 7 days. New rule, no fitted
  // value: a follow flag for turns shows only while its test is BACK (proven positive EV). The flags come back by themselves
  // when the scorecard backs the rule. loses() keeps the old condition for the card text.
  const loses = id => { const x = window.EVR && EVR.item("letf", id); return !!(x && x.status !== "back" && x.ev < 0 && x.recent < 0); };
  // HARD turns are a subset of all turns: they show only while all turns are backed (min of the two factors below), and
  // their own test keeps the old loss hold, so a backed all-turns rule does not hide the stronger HARD turns.
  const held = id => { const x = window.EVR && EVR.item("letf", id); return id === "rev.hard.15m" ? loses(id) : !!(x && x.status !== "back"); };
  const heldWhy = id => { const x = window.EVR && EVR.item("letf", id); return !x ? "no test" : loses(id) ? (x.older < 0 ? "both test halves lose" : "the test and its newer half lose") : `no proven edge (${x.status.toUpperCase()}): turn flags show only when the test backs them`; };
  // default OFF (Nov 19): the turn rule was proven negative (MUTE, Nov 8). Before the scorecard is loaded (first visit, no
  // cache for 2 days, or the fetch failed) the factor was 1, so the scanner showed turn flags at full weight in that gap.
  // Nov 20 (council task): the default-OFF case now comes from the shared EVR.factor(tr, id, { off: true }) (evrules.js v2),
  // the same result as the own check before. evOk() stays for the card text.
  const evOk = () => !!(window.EVR && EVR.ready);
  const revF = id => !window.EVR || held(id) ? 0 : EVR.factor("letf", id, { off: true });
  window.revRow = r => { const a = snapAt(r.s, 1), b = snapAt(r.s, 5); r.m1 = a && a[1] > 0 ? r.last / a[1] - 1 : NaN; r.m5 = b && b[1] > 0 ? r.last / b[1] - 1 : r.m5;
    const u = r.u || null, ut = u ? uT(u) : null; let x = null, src = "", k = 1;   // k: sign that maps the reading to this fund
    const fromQuotes = s => { const c = QC[s]; if (c && Date.now() - c.at < 2e4) return c.x; const M = minutes(s), y = M ? detect(M, M.c.length - 1) : null; QC[s] = { at: Date.now(), x: y }; return y; };
    if (u) { if (LIVE[ut]) { x = LIVE[ut]; src = u; k = Math.sign(r.L) || 1; }
      else if (!BARS[ut]) { if (SNAP[u] && SNAP[u].length >= 3) { x = fromQuotes(u); src = u + " (quotes)"; k = Math.sign(r.L) || 1; }
        else { const f = refOf(u), y = f && f.dv >= 1e5 ? fromQuotes(f.s) : null; if (y) { x = { ...y, side: y.side * (Math.sign(f.L) || 1) }; src = u + " (" + f.s + " quotes)"; k = Math.sign(r.L) || 1; } } } }
    else if (LIVE[r.s]) { x = LIVE[r.s]; src = r.s; } else if (r.dv >= 1e5 && !BARS[r.s]) { x = fromQuotes(r.s); src = r.s + " (quotes)"; }
    r.rev = x ? { ...x, dir: x.side * k, src } : null;
    // EV governor: a muted rule shows no flag. HARD turns are a subset of all turns, so they take the lower factor of the
    // two rulings (before: a HARD turn read only rev.hard.15m, and its "cut" brought the follow flag back while all turns were muted)
    const evf = r.rev && r.rev.score >= 1 ? Math.min(revF("rev.all.15m"), revF("rev.hard.15m")) : revF("rev.all.15m"); if (r.rev) r.rev.evf = evf;
    if (r.rev && r.rev.score >= 0.6 && evf > 0) r.sig.unshift(["⤾", `${r.rev.score >= 1 ? "HARD " : ""}reversal ${r.rev.dir > 0 ? "up" : "down"} (${src}: leg ${pc(r.rev.leg, 1)}, ${Math.round(r.rev.ret * 100)}% given back, ${r.rev.ago} min ago)`]); };
  function readings() { return (typeof ROWS !== "undefined" ? ROWS : []).filter(r => r.rev); }
  // the EV governor's ruling (ev.json, after each US close; 7 days of 1-minute bars on 30 markets)
  // the limit-entry test of the opposite reading (fade.*), as the scorecard reports it. The fade was found on the same
  // 7 days as the mute, so the page shows no fade flag until it stays backed on new market days (council, Nov 8).
  // New market days = days after the 7 days on which the fades were found (council, Nov 8: a fade flag needs 3 positive new
  // days in a row). The scorecard gives fade.*.days (per ET market day); the streak counts the newest days only.
  const NEW_FROM = "2026-11-09", MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const dayRec = f => { if (!f || !f.days) return null; const D = Object.entries(f.days).filter(([d, x]) => d >= NEW_FROM && x && x.n > 0).sort((a, b) => a[0] < b[0] ? -1 : 1); let st = 0; for (let i = D.length - 1; i >= 0 && D[i][1].m > 0; i--) st++;
    return { st, txt: D.length ? D.map(([d, x]) => `${MON[+d.slice(5, 7) - 1]} ${+d.slice(8)} <b class="${cl(x.m)}">${pc(x.m, 2)}</b> (${x.n})`).join(", ") : "none yet" }; };
  const limTxt = id => { const f = id && window.EVR && EVR.item("letf", id); if (!f) return "Not yet tested with limit entries.";
    const ok = f.status === "back" && f.older > 0 && f.recent > 0, dr = dayRec(f), tg = id === "fade.rev.15m" && EVR.item("letf", "fade.rev.15m.tgate");
    const nd = dr ? ` New market days: ${dr.txt} · ${dr.st} of 3 positive days in a row.` : " No per-day record of new market days yet.";
    const gate = tg ? ` Time gate chosen on the older half (${E((tg.keep || []).join(", ") || "none")}), newer half only: ${pc(tg.ev, 2)}, ${tg.n} trades, z ${isFinite(tg.z) ? tg.z.toFixed(1) : "–"}, ${tg.status.toUpperCase()}.` : "";
    const verdict = ok && dr && dr.st >= 3 ? "Passed 3 new market days: the next step is a flag with a limit entry and a stated stop." : ok ? "Not yet proven on new market days: no flag, no order yet." : "No proven edge yet: no flag, no order.";
    return `Limit-entry test (${E(f.desc.split(":")[0])}): <b class="${ok ? "up" : ""}">${f.status.toUpperCase()}</b>, ${f.n} fills${isFinite(f.fill) ? " (" + Math.round(f.fill * 100) + "% of limits touched)" : ""}, ${pc(f.ev, 2)} per trade after cost, older half ${pc(f.older, 2)}, newer half ${pc(f.recent, 2)}.${nd}${gate} ${verdict}`; };
  // the fast-move and turn tests enter at the signal close; the limit-entry tests are the tradable version (Steven's order rule)
  const LIM = { "fast.1m.15m": "fade.fast1m.15m", "fast.5m.15m": "fade.fast5m.15m", "rev.all.15m": "fade.rev.15m" };
  const evTxt = (id, lab) => { const x = window.EVR && EVR.item("letf", id); if (!x) return ""; const fast = /^fast/.test(id), col = x.status === "mute" ? "down" : x.status === "back" ? "up" : x.status === "cut" ? "" : "";
    const lim = LIM[id] && EVR.item("letf", LIM[id]), limOk = lim && lim.status === "back" && lim.older > 0 && lim.recent > 0 && (dayRec(lim) || { st: 0 }).st >= 3;
    // a negative follow test does not make the fade a trade: the fade counts only when its limit-entry test passes
    const what = fast ? (x.older * x.recent < 0 ? "no clear edge: the two halves of the test disagree" : x.ev > 0 ? "follow fast moves" : lim && !limOk ? "do not follow; the limit-entry fade is not proven yet" : "fade fast moves") : x.status === "mute" ? "muted: no flags in the scanner" : id === "rev.hard.15m" && revF("rev.all.15m") === 0 ? "muted with all turns: HARD turns are part of them" : held(id) ? "kept muted: " + heldWhy(id) + ", no flags in the scanner" : x.status === "back" ? "backed" : x.status === "cut" ? (id === "rev.hard.15m" && revF("rev.all.15m") === 0 ? "muted with all turns: HARD turns are part of them" : "half weight") : "watch";
    // the opposite reading counts only when it holds on the older half AND on the newer half of the test (walk-forward)
    const both = x.ev < 0 && x.older < 0 && x.recent < 0 && (x.status === "mute" || x.status === "cut" || (!fast && held(id)));
    const fade = both ? ` · <b style="color:var(--amber,#ffb547)">Opposite reading:</b> ${fast ? "after a fast move, price tended to come back" : "a turn tended to fail and the old direction came back"} (${isFinite(x.hit) ? Math.round((1 - x.hit) * 100) + "% of cases, " : ""}${LIM[id] && EVR.item("letf", LIM[id]) ? "close to close, not a price a limit order gets: " : ""}older half ${pc(-x.older, 2)}, newer half ${pc(-x.recent, 2)} per 15 min). Do not chase it. ${id === "rev.hard.15m" ? "" : limTxt(LIM[id])}` : "";
    return `<div class="sub" style="font-size:11.5px;margin-top:4px">EV governor${lab ? " · " + lab : ""}: <b class="${col}">${x.status.toUpperCase()}</b> (${what}) · ${x.n} cases, next 15 min mean ${pc(x.ev, 3)}, z ${isFinite(x.z) ? x.z.toFixed(1) : "–"}, ${isFinite(x.hit) ? Math.round(x.hit * 100) + "% right" : ""}${fade}</div>`; };
  // the card: open or closed as the reader left it (before: every redraw opened it again, every 12 s)
  let OPEN = null, LASTOP = null; card.addEventListener("toggle", e => { if (e.target.tagName === "DETAILS" && e.target.open !== LASTOP) OPEN = LASTOP = e.target.open; }, true);
  function draw() {
    const R = typeof ROWS !== "undefined" ? ROWS : [], rd = readings();
    // EV governor: when the reversal rule is muted (proven negative EV), the card starts closed (one line above the
    // scanner), its turns are grey, and it says that the turn tended to fail. The page order is set by layout.js (shared).
    const mut = !evOk() || !!(EVR.item("letf", "rev.all.15m") && revF("rev.all.15m") === 0);
    const op = OPEN == null ? !mut : OPEN; LASTOP = op; if (card.hasAttribute("data-muted") !== mut) card.toggleAttribute("data-muted", mut);   // layout.js puts a muted card below the scanner
    // one line per market (underlying or fund), with its funds
    const G = new Map(); rd.filter(r => r.rev.score >= 0.6).forEach(r => { const k = r.rev.src; const g = G.get(k) || { k, x: r.rev, funds: [] }; g.funds.push(r); G.set(k, g); });
    const L = [...G.values()].sort((a, b) => b.x.score - a.x.score).slice(0, 10);
    const fundsTxt = g => { const up = g.funds.filter(f => f.rev.dir > 0).sort((a, b) => b.dv - a.dv).slice(0, 2), dn = g.funds.filter(f => f.rev.dir < 0).sort((a, b) => b.dv - a.dv).slice(0, 2); return `${up.length ? `<span class="up">▲ ${up.map(f => `<b data-f="${f.s}">${E(f.s)}</b>`).join(" ")}</span>` : ""} ${dn.length ? `<span class="down">▼ ${dn.map(f => `<b>${E(f.s)}</b>`).join(" ")}</span>` : ""}`; };
    const m1 = R.filter(r => isFinite(r.m1) && r.dv >= 1e6).sort((a, b) => Math.abs(b.m1) - Math.abs(a.m1)).slice(0, 8), m5 = R.filter(r => isFinite(r.m5) && r.dv >= 1e6).sort((a, b) => Math.abs(b.m5) - Math.abs(a.m5)).slice(0, 8);
    const mt = (A, k, lab) => `<table><tr><th class="l">${lab}</th><th>Move</th><th>Price</th></tr>${A.map(r => `<tr data-f="${r.s}"><td class="l"><b>${E(r.s)}</b> <span class="sub">${r.L > 0 ? "+" : ""}${r.L}× ${E(r.u || "")}</span></td><td class="${cl(r[k])}"><b>${pc(r[k], 1)}</b></td><td>${typeof fmtPx === "function" ? fmtPx(r.last) : r.last}</td></tr>`).join("") || `<tr><td class="l sub" colspan="3">Needs ${k === "m1" ? "1" : "5"}+ minutes of live quotes.</td></tr>`}</table>`;
    const S = SUM && SUM["All turns"], H = SUM && SUM["HARD (score 1+)"], bt = (x, lab) => x && x.h15 ? `${lab}: next 15 min kept going the new way <b class="${x.h15.w >= 0.55 ? "up" : x.h15.w < 0.45 ? "down" : ""}">${Math.round(x.h15.w * 100)}%</b> of ${x.h15.n} (mean ${pc(x.h15.m, 2)}; 5 min ${x.h5 ? Math.round(x.h5.w * 100) + "%" : "–"}, 30 min ${x.h30 ? Math.round(x.h30.w * 100) + "%" : "–"})` : "";
    card.innerHTML = `<details${op ? " open" : ""}><summary class="label" style="cursor:pointer">⤾ Hard reversal detector · and the fastest 1-minute and 5-minute moves${mut ? ` <span class="tg" style="background:var(--dim,#7a8699)">MUTED · ${!evOk() ? "the test scorecard is not loaded yet" : EVR.item("letf", "rev.all.15m").status === "mute" ? "proven negative EV" : heldWhy("rev.all.15m")}</span>` : ""}</summary>
      <div class="r3"><div><div class="tw" style="overflow-x:auto"><table><tr><th class="l">Market</th><th class="l">Turn</th><th>Leg</th><th>Given back</th><th>Since</th><th>Score</th><th class="l">Funds</th></tr>
        ${L.map(g => `<tr class="${g.x.score >= 1 && !mut ? "hard" : ""}" data-f="${g.funds[0].s}"${mut ? ' style="opacity:.55"' : ""}><td class="l"><b>${E(g.k)}</b></td><td class="l"><span class="tg" style="background:${g.x.side > 0 ? "var(--up,#19d38a)" : "var(--down,#ff4d5e)"}">${g.x.score >= 1 ? "HARD " : ""}${g.x.side > 0 ? "BOTTOM ▲" : "TOP ▼"}</span></td><td>${pc(g.x.side > 0 ? -g.x.leg : g.x.leg, 1)} <span class="sub">${g.x.legMin} min</span></td><td>${Math.round(g.x.ret * 100)}%</td><td>${g.x.ago} min</td><td><b>${g.x.score.toFixed(2)}</b></td><td class="l">${fundsTxt(g)}</td></tr>`).join("") || `<tr><td class="l sub" colspan="7">${P() ? "No reversal now. A reversal = a big leg in the last 30 minutes, then half or more given back within 8 minutes." : "Add the Worker URL in Settings for 1-minute bars (the page's own quotes still work after 15 minutes)."}</td></tr>`}</table></div>
        <div class="sub" style="font-size:11.5px;margin-top:4px;line-height:1.45">${S ? `Test on the last 5 days of 1-minute bars (${Object.keys(BT).length} markets). ${bt(S, "All turns")}. ${bt(H, "HARD only")}. 50% = a coin flip.` : "The test on the last 5 days of 1-minute bars runs after the first minute."} A bottom is ▲ for long funds and ▼ for inverse funds on the same underlying. ${mut ? `<b>Muted:</b> on the EV test, trading the new direction after these turns lost money (the old direction tended to come back). Do not trade a turn from this table.` : "A reversal is a warning and a chance, not an order: wait for the next 1-minute bar to hold, and use a limit entry."}</div></div>
        <div>${mt(m1, "m1", "Fastest 1 min")}${evTxt("fast.1m.15m")}</div><div>${mt(m5, "m5", "Fastest 5 min")}${evTxt("fast.5m.15m")}</div></div>
      ${evTxt("rev.all.15m", "Reversal rule")}${evTxt("rev.hard.15m", "HARD reversals")}</details>`;
  }
  setTimeout(pull, 3000); setInterval(pull, 60000); setInterval(draw, 12000);
})();
