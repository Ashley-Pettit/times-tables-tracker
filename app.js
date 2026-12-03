/* Times Tables Tracker. All data stays in this browser (localStorage). */
(() => {
'use strict';

const KEY = 'ttt.v1';
const APP_URL = 'https://ashley-pettit.github.io/times-tables-tracker/';
const FLAG = { risk: 'At risk', track: 'On track', high: 'High performing', none: 'Not yet assessed' };
const DEFAULT_LEVELS = [
  { id: '0-5', top: 5, max: 50, risk: 80, high: 96, code: 'AC9M3A03', note: 'Year 3 facts' },
  { id: '0-9', top: 9, max: 50, risk: 70, high: 94, code: 'AC9M4A02', note: 'Year 4 facts' },
  { id: '0-12', top: 12, max: 50, risk: 60, high: 90, code: 'AC9M5A01, AC9M5N06', note: 'Year 5 consolidation' },
  { id: '0-15', top: 15, max: 40, risk: 0, high: 85, code: 'AC9M5N02', note: 'Extension' },
];
const EXAMPLE = { '0-5': { high: 20, track: 3, risk: 1 }, '0-9': { high: 13, track: 9, risk: 2 }, '0-12': { high: 7, track: 13, risk: 4 }, '0-15': { high: 2, track: 14, none: 8 } };
const RANGE = { '0-5': [0, 5], '0-9': [6, 9], '0-12': [10, 12], '0-15': [13, 15] };

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 10);
const pct = v => (v == null || isNaN(v)) ? '' : Math.round(v * 100) + '%';
const today = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const fmtDate = iso => { if (!iso) return ''; const d = new Date(iso + 'T00:00:00'); return d.toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : '2-digit' }); };

/* ---------- state ---------- */
const blank = () => ({ v: 1, className: '', teacher: '', levels: structuredClone(DEFAULT_LEVELS), students: [], quizzes: [] });
let memoryOnly = false;
function normalise(s) {
  const b = blank();
  if (!s || typeof s !== 'object') return b;
  b.className = String(s.className || '').slice(0, 60);
  b.teacher = String(s.teacher || '').slice(0, 60);
  if (Array.isArray(s.levels)) b.levels = b.levels.map(d => {
    const m = s.levels.find(x => x && x.id === d.id) || {};
    return { ...d, max: clampNum(m.max, 1, 500, d.max), risk: clampNum(m.risk, 0, 100, d.risk), high: clampNum(m.high, 0, 100, d.high) };
  });
  if (Array.isArray(s.students)) b.students = s.students.filter(x => x && x.id && x.name).slice(0, 200).map(x => ({ id: String(x.id), name: String(x.name).slice(0, 60), group: String(x.group || '').slice(0, 40) }));
  const ids = new Set(b.students.map(x => x.id));
  if (Array.isArray(s.quizzes)) b.quizzes = s.quizzes.filter(q => q && b.levels.some(l => l.id === q.level)).slice(0, 2000).map(q => {
    const scores = {};
    for (const [k, v] of Object.entries(q.scores || {})) if (ids.has(k) && typeof v === 'number' && isFinite(v) && v >= 0) scores[k] = v;
    return { id: String(q.id || uid()), level: q.level, date: /^\d{4}-\d{2}-\d{2}$/.test(q.date) ? q.date : today(), max: clampNum(q.max, 1, 500, b.levels.find(l => l.id === q.level).max), created: Number(q.created) || 0, scores };
  });
  return b;
}
function clampNum(v, lo, hi, dflt) { v = Number(v); return isFinite(v) ? Math.min(hi, Math.max(lo, v)) : dflt; }
function load() { try { const raw = localStorage.getItem(KEY); return raw ? normalise(JSON.parse(raw)) : blank(); } catch (e) { memoryOnly = true; return blank(); } }
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { memoryOnly = true; } }
let state = load();

/* ---------- maths ---------- */
const level = id => state.levels.find(l => l.id === id);
function quizzesFor(id) { return state.quizzes.filter(q => q.level === id).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.created - b.created); }
function flagFor(p, lv) { const x = p * 100 + 1e-9; return x < lv.risk ? 'risk' : x >= lv.high ? 'high' : 'track'; }
function stat(sid, lv) {
  const hist = [];
  for (const q of quizzesFor(lv.id)) { const v = q.scores[sid]; if (typeof v === 'number') hist.push({ date: q.date, score: v, max: q.max, pct: Math.min(1, v / q.max) }); }
  const n = hist.length;
  if (!n) return { n, hist, flag: 'none' };
  const latest = hist[n - 1], avg = hist.reduce((a, h) => a + h.pct, 0) / n;
  return { n, hist, latest, latestPct: latest.pct, best: Math.max(...hist.map(h => h.pct)), avg, delta: n > 1 ? latest.pct - avg : null, flag: flagFor(latest.pct, lv) };
}
function studentStats(sid) { const o = {}; for (const lv of state.levels) o[lv.id] = stat(sid, lv); return o; }
function overall(st) {
  const f = Object.values(st).map(s => s.flag);
  if (f.every(x => x === 'none')) return 'none';
  if (f.includes('risk')) return 'risk';
  return (st['0-12'].flag === 'high' || st['0-15'].flag === 'high') ? 'high' : 'track';
}
function nextStep(st) {
  if (overall(st) === 'none') return '';
  if (st['0-5'].flag === 'risk') return 'Rebuild 0-5 facts (AC9M3A03): small group, short daily practice.';
  if (st['0-9'].flag === 'risk') return 'Target 6-9 facts (AC9M4A02): fact families and derived facts.';
  if (st['0-12'].flag === 'risk') return 'Consolidate 10-12 facts and link them to fact families (AC9M5A01).';
  if (st['0-15'].flag === 'high') return 'Extend: multi-digit multiplication (AC9M5N06) and factors (AC9M5N02).';
  if (st['0-12'].flag === 'high') return 'Ready for the 0-15 extension quiz.';
  return 'Keep practising at the current level.';
}
function classLevel(lv, all) {
  const c = { risk: 0, track: 0, high: 0, none: 0 }; let sum = 0, n = 0;
  for (const s of all) { const x = s.st[lv.id]; c[x.flag]++; if (x.n) { sum += x.latestPct; n++; } }
  const trend = quizzesFor(lv.id).map(q => { const v = Object.values(q.scores); return v.length ? v.reduce((a, b) => a + b, 0) / v.length / q.max : null; }).filter(v => v != null);
  const avg = n ? sum / n : null;
  return { counts: c, avg, flag: avg == null ? 'none' : flagFor(avg, lv), trend, quizzes: quizzesFor(lv.id).length };
}
function everything() {
  const all = state.students.map(s => { const st = studentStats(s.id); return { s, st, ov: overall(st), next: nextStep(st) }; });
  const lv = {}; for (const l of state.levels) lv[l.id] = classLevel(l, all);
  return { all, lv };
}

/* ---------- pieces ---------- */
const pill = f => `<span class="pill ${f}">${FLAG[f]}</span>`;
function bandOf(r, c) { const m = Math.max(r, c); return m <= 5 ? '0-5' : m <= 9 ? '0-9' : m <= 12 ? '0-12' : '0-15'; }
/* src[level] is a flag (whole square one colour) or counts by flag (tiles shared out like a waffle chart) */
function cellFlags(src) {
  const out = Array.from({ length: 16 }, () => Array(16).fill('none'));
  for (const b of Object.keys(RANGE)) {
    const [lo, hi] = RANGE[b], cells = [], v = src[b];
    for (let m = lo; m <= hi; m++) { for (let r = 0; r <= m; r++) cells.push([r, m]); for (let c = m - 1; c >= 0; c--) cells.push([m, c]); }
    if (!v) continue;
    if (typeof v === 'string') { cells.forEach(([r, c]) => out[r][c] = v); continue; }
    const order = ['high', 'track', 'risk', 'none'], tot = order.reduce((a, k) => a + (v[k] || 0), 0);
    if (!tot) continue;
    const raw = order.map(k => (v[k] || 0) / tot * cells.length), n = raw.map(Math.floor);
    raw.map((x, i) => [x - n[i], i]).sort((a, z) => z[0] - a[0]).slice(0, cells.length - n.reduce((a, z) => a + z, 0)).forEach(([, i]) => n[i]++);
    let k = 0; order.forEach((f, i) => { for (let j = 0; j < n[i]; j++) { const [r, c] = cells[k++]; out[r][c] = f; } });
  }
  return out;
}
function gridSVG(flags, { numbers = true, wave = false, label = 'Times table grid' } = {}) {
  const S = 22, O = numbers ? 20 : 2, W = O + 16 * S + 2, cf = cellFlags(flags);
  let h = `<svg class="tgrid${wave ? ' wave' : ''}" viewBox="0 0 ${W} ${W}" role="img" aria-label="${esc(label)}">`;
  if (numbers) for (let i = 0; i < 16; i++) {
    const k = [5, 9, 12, 15].includes(i) ? ' key' : '';
    h += `<text class="hd${k}" x="${O + i * S + S / 2}" y="${O / 2}">${i}</text><text class="hd${k}" x="${O / 2}" y="${O + i * S + S / 2}">${i}</text>`;
  }
  for (let r = 0; r < 16; r++) for (let c = 0; c < 16; c++) {
    const f = cf[r][c];
    h += `<g class="cg" style="--i:${r + c}"><rect class="c ${f}${r === c ? ' d' : ''}" data-r="${r}" data-c="${c}" x="${O + c * S}" y="${O + r * S}" width="${S}" height="${S}" rx="4"/>${numbers ? `<text class="p" x="${O + c * S + S / 2}" y="${O + r * S + S / 2 + .5}">${r * c}</text>` : ''}</g>`;
  }
  for (const t of [6, 10, 13, 16]) h += `<rect class="band" x="${O}" y="${O}" width="${t * S}" height="${t * S}" rx="6"/>`;
  return h + '</svg>';
}
function spark(vals) {
  if (!vals.length) return `<svg class="spark" viewBox="0 0 120 44" aria-hidden="true"></svg>`;
  const w = 120, h = 44, p = 6, n = vals.length;
  const lo = Math.max(0, Math.min(...vals) - .06), hi = Math.min(1.02, Math.max(...vals) + .06), span = hi - lo || 1;
  const X = i => n === 1 ? w / 2 : p + i * (w - 2 * p) / (n - 1), Y = v => h - p - (v - lo) / span * (h - 2 * p);
  const d = vals.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join(' ');
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" vector-effect="non-scaling-stroke"/><path class="dot2" d="M${X(n - 1).toFixed(1)} ${Y(vals[n - 1]).toFixed(1)}h0" vector-effect="non-scaling-stroke"/><path class="dot" d="M${X(n - 1).toFixed(1)} ${Y(vals[n - 1]).toFixed(1)}h0" vector-effect="non-scaling-stroke"/></svg>`;
}
function miniBand(id) {
  const t = { '0-5': 6, '0-9': 10, '0-12': 13, '0-15': 16 }[id], u = 2;
  return `<svg viewBox="0 0 36 36" aria-hidden="true"><rect x="2" y="2" width="32" height="32" rx="4" fill="none" stroke="currentColor" stroke-width="1.5" opacity=".35"/><rect x="2" y="2" width="${t * u}" height="${t * u}" rx="3" fill="#FFD43B" stroke="currentColor" stroke-width="1.5"/></svg>`;
}

/* ---------- toast, modal, confetti ---------- */
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 3400); }
const modal = $('#modal');
function openModal(html) { $('#modalBody').innerHTML = html; if (!modal.open) modal.showModal(); }
function closeModal() { if (modal.open) modal.close(); }
modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
function confirmBox(title, body, yes, danger = true) {
  return new Promise(res => {
    openModal(`<h2>${esc(title)}</h2><p class="muted">${esc(body)}</p><div class="row" style="justify-content:flex-end"><button class="btn ghost" data-x="no">Cancel</button><button class="btn ${danger ? 'danger' : 'sun'}" data-x="yes">${esc(yes)}</button></div>`);
    const done = v => { modal.removeEventListener('close', onClose); $('#modalBody').removeEventListener('click', onClick); closeModal(); res(v); };
    const onClick = e => { const x = e.target.closest('[data-x]'); if (x) done(x.dataset.x === 'yes'); };
    const onClose = () => done(false);
    $('#modalBody').addEventListener('click', onClick); modal.addEventListener('close', onClose);
  });
}
function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cv = $('#confetti'), ctx = cv.getContext('2d'), dpr = devicePixelRatio || 1;
  cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; ctx.scale(dpr, dpr);
  const cols = ['#FFD43B', '#2B5FC4', '#0F7A52', '#C92A34', '#1B2A4A'];
  const ps = Array.from({ length: 110 }, () => ({ x: innerWidth / 2, y: innerHeight * .62, vx: (Math.random() - .5) * 15, vy: -Math.random() * 15 - 5, s: 6 + Math.random() * 7, r: Math.random() * 6, c: cols[Math.random() * cols.length | 0], t: ['×', '■'][Math.random() * 2 | 0] }));
  let f = 0;
  (function tick() {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of ps) { p.x += p.vx; p.y += p.vy; p.vy += .42; p.r += .12; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; if (p.t === '■') ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s); else { ctx.font = `900 ${p.s * 2.2}px Gabarito, sans-serif`; ctx.fillText('×', 0, 0); } ctx.restore(); }
    if (++f < 130) requestAnimationFrame(tick); else ctx.clearRect(0, 0, innerWidth, innerHeight);
  })();
}

/* ---------- views ---------- */
const view = $('#view');
let waved = false, filter = 'all', sortBy = 'list';
let draft = null;

function intro() {
  return `<section class="hero" style="margin-top:clamp(8px,6vh,70px)">
    <div class="hero-head">
      <h1>See your class's times tables at a glance.</h1>
      <p class="lede">Enter quiz scores for 0-5, 0-9, 0-12 and 0-15. The grid fills in, and every student gets a flag: at risk, on track or high performing. Linked to the Australian Curriculum v9.</p>
    </div>
    <div class="hero-rest">
      <div class="row"><a class="btn sun" href="#/students">Add your class</a><button class="btn ghost" data-act="demo">Try a demo class</button></div>
      <p class="small muted" style="margin-top:18px;max-width:46ch">Names and scores stay in this browser on this device. Nothing is uploaded.</p>
    </div>
    <div class="gridwrap">${gridSVG(EXAMPLE, { wave: !waved, label: 'Example times table grid with four quiz levels' })}<p class="small muted" style="margin-top:8px">Example class. Each outlined square is one quiz level, and its tiles show how many students are high performing, on track or at risk.</p></div>
  </section>`;
}

function dashboard() {
  if (!state.students.length) { view.innerHTML = intro(); waved = true; return; }
  const { all, lv } = everything();
  const counts = {}; for (const l of state.levels) counts[l.id] = lv[l.id].counts;
  const c = { risk: 0, track: 0, high: 0, none: 0 }; all.forEach(a => c[a.ov]++);
  const hasQuiz = state.quizzes.length > 0;
  let rows = all.slice();
  if (filter !== 'all') rows = rows.filter(a => a.ov === filter);
  const avgOf = a => { const v = Object.values(a.st).filter(x => x.n).map(x => x.latestPct); return v.length ? v.reduce((p, q) => p + q, 0) / v.length : -1; };
  if (sortBy === 'name') rows.sort((a, b) => a.s.name.localeCompare(b.s.name));
  if (sortBy === 'low') rows.sort((a, b) => ({ risk: 0, track: 1, high: 2, none: 3 }[a.ov] - { risk: 0, track: 1, high: 2, none: 3 }[b.ov]) || avgOf(a) - avgOf(b));
  if (sortBy === 'high') rows.sort((a, b) => avgOf(b) - avgOf(a));

  view.innerHTML = `
  <section class="hero">
    <div class="hero-head">
      <h1>${hasQuiz ? headline(c, all.length) : 'Class list is ready. Time for a quiz.'}</h1>
      <div class="counts no-print">
        ${['risk', 'track', 'high'].map(k => `<button class="count ${k}${filter === k ? ' sel' : ''}" data-act="filter" data-f="${k}" aria-pressed="${filter === k}"><span class="n">${c[k]}</span><span class="l">${FLAG[k]}</span></button>`).join('')}
      </div>
    </div>
    <div class="hero-rest">
      <div class="legend">
        ${state.levels.map(l => { const x = lv[l.id]; return `<div class="legend-row"><span class="sw ${x.flag}">${l.top}</span><div><b>${l.id} tables</b> <span class="small muted">${l.note}</span><div class="small muted">${x.quizzes ? `${x.counts.risk} at risk, ${x.counts.track} on track, ${x.counts.high} high performing` : 'No quiz yet'}</div></div>${spark(x.trend)}<span class="pct">${x.avg == null ? '' : pct(x.avg)}</span></div>`; }).join('')}
      </div>
      <div class="row no-print" style="margin-top:18px"><a class="btn sun" href="#/record">Enter quiz scores</a><button class="btn ghost" data-act="print">Print class report</button></div>
    </div>
    <div class="gridwrap">${gridSVG(counts, { wave: !waved, label: 'Times table grid. Each quiz level is a square, with tiles showing how many students are high performing, on track or at risk' })}
      <p class="small muted" style="margin-top:8px">Each outlined square is a quiz level. Its tiles show the share of students who are high performing, on track or at risk. Tap a tile to see the fact.</p></div>
  </section>

  <section class="stack">
    <div>
      <div class="tools">
        <h2>Students ${filter !== 'all' ? `<span class="pill ${filter}" style="vertical-align:middle">${FLAG[filter]}</span>` : ''}</h2>
        <div class="row no-print">
          ${filter !== 'all' ? '<button class="btn ghost sm" data-act="filter" data-f="all">Show everyone</button>' : ''}
          <label class="small muted" for="sortBy">Sort</label>
          <select id="sortBy" data-change="sort"><option value="list"${sortBy === 'list' ? ' selected' : ''}>Class list order</option><option value="name"${sortBy === 'name' ? ' selected' : ''}>Name</option><option value="low"${sortBy === 'low' ? ' selected' : ''}>Needs help first</option><option value="high"${sortBy === 'high' ? ' selected' : ''}>Highest first</option></select>
        </div>
      </div>
      ${rows.length ? `<table class="stable"><thead><tr><th>Student</th>${state.levels.map(l => `<th>${l.id}</th>`).join('')}<th>Overall</th><th class="next">Suggested next step</th></tr></thead><tbody>
        ${rows.map(a => `<tr class="srow" data-act="student" data-id="${a.s.id}" tabindex="0"><td class="name">${esc(a.s.name)}</td>${state.levels.map(l => { const x = a.st[l.id]; return `<td class="lv" data-l="${l.id}"><span class="cellpct ${x.flag}">${x.n ? pct(x.latestPct) : '·'}</span></td>`; }).join('')}<td class="ov">${pill(a.ov)}</td><td class="next">${esc(a.next)}</td></tr>`).join('')}
      </tbody></table>` : `<div class="panel empty">No students are ${FLAG[filter].toLowerCase()} right now.</div>`}
    </div>
  </section>
  <div class="foot"><span>Flags use each student's latest score at each level. The percentage beside each level is the class average, with its trend across quizzes.</span><a href="#/curriculum">How the levels map to the curriculum</a></div>`;
  waved = true;
}
function headline(c, n) {
  if (c.risk === 0 && c.high === 0) return `All ${n - c.none} students assessed are on track.`;
  const a = c.risk ? `${c.risk} student${c.risk > 1 ? 's' : ''} at risk` : 'Nobody at risk';
  const b = c.high ? `${c.high} high performing` : 'nobody high performing yet';
  return `${a}, ${b}.`;
}

function newDraft(levelId = '0-5') { const lv = level(levelId); return { id: null, level: lv.id, date: today(), max: lv.max, scores: {} }; }
function record(arg) {
  if (arg && (!draft || draft.id !== arg)) { const q = state.quizzes.find(x => x.id === arg); if (q) draft = { id: q.id, level: q.level, date: q.date, max: q.max, scores: Object.fromEntries(Object.entries(q.scores).map(([k, v]) => [k, String(v)])) }; }
  if (!arg && draft && draft.id) draft = null;
  if (!draft) draft = newDraft();
  if (!state.students.length) { view.innerHTML = `<div class="page-head"><div><h1>Enter scores</h1></div></div><div class="panel empty"><p>Add your class first, then come back to enter a quiz.</p><p style="margin-top:14px"><a class="btn sun" href="#/students">Add your class</a></p></div>`; return; }
  const lv = level(draft.level);
  const qs = state.quizzes.slice().sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : b.created - a.created);
  view.innerHTML = `
  <div class="page-head"><div><h1>${draft.id ? 'Edit quiz' : 'Enter scores'}</h1><p>Pick the quiz level, then type each student's raw score. Leave a score blank if the student was away.</p></div></div>
  <div class="panel">
    <div class="lvpick" role="radiogroup" aria-label="Quiz level">
      ${state.levels.map(l => `<button class="lvbtn${l.id === draft.level ? ' on' : ''}" role="radio" aria-checked="${l.id === draft.level}" data-act="pick" data-l="${l.id}">${miniBand(l.id)}<b>${l.id}</b><span>out of ${l.max}</span></button>`).join('')}
    </div>
    <div class="rform">
      <label class="field">Quiz date<input type="date" id="qdate" value="${draft.date}" data-input="date"></label>
      <label class="field">Marked out of<input type="number" id="qmax" inputmode="numeric" min="1" max="500" value="${draft.max}" data-input="max"><span class="hint">Usual max for ${lv.id} is ${lv.max}. Change it for a one-off quiz.</span></label>
    </div>
    <div class="scores">
      ${state.students.map((s, i) => `<div class="srow2" data-sid="${s.id}"><label class="nm" for="sc${i}">${esc(s.name)}</label><input id="sc${i}" type="number" inputmode="numeric" min="0" max="${draft.max}" step="1" placeholder="away" value="${esc(draft.scores[s.id] ?? '')}" data-input="score" aria-describedby="pc${i}"><span class="pc" id="pc${i}"></span><span class="fl"></span></div>`).join('')}
    </div>
    <div class="savebar"><span id="saveinfo"></span><div class="row">${draft.id ? '<a class="btn ghost sm" style="color:inherit" href="#/record">Cancel</a>' : ''}<button class="btn sun" data-act="saveQuiz">${draft.id ? 'Save changes' : 'Save quiz'}</button></div></div>
  </div>
  <h2 style="margin:34px 0 14px">Saved quizzes</h2>
  ${qs.length ? `<div class="qlist">${qs.map(q => { const v = Object.values(q.scores); const a = v.length ? v.reduce((x, y) => x + y, 0) / v.length / q.max : null; return `<div class="qitem"><span class="lv">${q.level}</span><div><b>${fmtDate(q.date)}</b><div class="small muted">${v.length} sat, out of ${q.max}${a == null ? '' : ', class average ' + pct(a)}</div></div><div class="row"><a class="btn ghost sm" href="#/record/${q.id}">Edit</a><button class="btn ghost sm" data-act="delQuiz" data-id="${q.id}">Delete</button></div></div>`; }).join('')}</div>` : '<div class="panel empty">No quizzes saved yet.</div>'}`;
  $$('.srow2').forEach(updateRow); updateSaveInfo();
}
function updateRow(row) {
  const lv = level(draft.level), inp = $('input', row), raw = inp.value.trim();
  const pc = $('.pc', row), fl = $('.fl', row);
  inp.classList.remove('bad');
  if (raw === '') { pc.textContent = ''; fl.innerHTML = ''; return; }
  const v = Number(raw);
  if (!isFinite(v) || v < 0 || v > draft.max) { inp.classList.add('bad'); pc.textContent = ''; fl.innerHTML = `<span class="small" style="color:var(--risk)">0 to ${draft.max}</span>`; return; }
  const p = v / draft.max; pc.textContent = pct(p); fl.innerHTML = pill(flagFor(p, lv));
}
function updateSaveInfo() {
  const n = Object.values(draft.scores).filter(v => String(v).trim() !== '').length;
  const el = $('#saveinfo'); if (el) el.textContent = `${n} of ${state.students.length} scores entered`;
}
async function saveQuiz() {
  const scores = {}; let bad = false;
  for (const s of state.students) { const raw = String(draft.scores[s.id] ?? '').trim(); if (raw === '') continue; const v = Number(raw); if (!isFinite(v) || v < 0 || v > draft.max) { bad = true; continue; } scores[s.id] = v; }
  if (bad) { toast(`Fix the scores in red. Each one must be between 0 and ${draft.max}.`); $('.srow2 input.bad')?.focus(); return; }
  if (!Object.keys(scores).length) { toast('Enter at least one score before saving.'); return; }
  const before = Object.fromEntries(state.students.map(s => [s.id, stat(s.id, level(draft.level)).flag]));
  if (draft.id) { const q = state.quizzes.find(x => x.id === draft.id); Object.assign(q, { level: draft.level, date: draft.date, max: draft.max, scores }); }
  else state.quizzes.push({ id: uid(), level: draft.level, date: draft.date, max: draft.max, created: Date.now(), scores });
  save();
  const lv = level(draft.level); let up = 0, risk = 0;
  for (const s of state.students) { const f = stat(s.id, lv).flag; if (f === 'high' && before[s.id] !== 'high') up++; if (f === 'risk') risk++; }
  const was = draft.id; draft = null;
  toast(`${was ? 'Changes saved' : 'Quiz saved'}. ${up ? `${up} student${up > 1 ? 's' : ''} newly high performing on ${lv.id}.` : risk ? `${risk} at risk on ${lv.id}.` : ''}`);
  if (up) confetti();
  location.hash = '#/';
}

function students() {
  view.innerHTML = `
  <div class="page-head"><div><h1>Students</h1><p>Type or paste your class list once. Tap a name on the Class page to see that student's progress.</p></div></div>
  <div class="two">
    <div class="panel">
      <label class="field">Add students<span class="hint">One name per line. Paste straight from a class list.</span><textarea id="names" placeholder="Ava M&#10;Noah T&#10;Mia K"></textarea></label>
      <div class="row" style="margin-top:12px"><button class="btn sun" data-act="addStudents">Add students</button></div>
    </div>
    <div>
      <h2 style="margin-bottom:12px">${state.students.length} in class</h2>
      ${state.students.length ? `<div class="slist">${state.students.map(s => `<div class="sitem" data-sid="${s.id}"><input type="text" value="${esc(s.name)}" aria-label="Name" data-input="sname"><input class="grp" type="text" value="${esc(s.group)}" placeholder="Group" aria-label="Group for ${esc(s.name)}" data-input="sgroup"><a class="btn ghost sm" href="#/student/${s.id}">View</a><button class="btn ghost sm" data-act="delStudent" data-id="${s.id}" aria-label="Remove ${esc(s.name)}">Remove</button></div>`).join('')}</div>` : `<div class="panel empty">No students yet. Add them on the left, or <button class="btn ghost sm" data-act="demo">try a demo class</button></div>`}
    </div>
  </div>`;
}

function studentPage(id) {
  const s = state.students.find(x => x.id === id);
  if (!s) { location.hash = '#/'; return; }
  const st = studentStats(id), ov = overall(st), flags = {}; for (const l of state.levels) flags[l.id] = st[l.id].flag;
  view.innerHTML = `
  <p style="margin:10px 0"><a href="#/">Back to class</a></p>
  <div class="sp-head">
    <div><h1>${esc(s.name)}</h1><div class="row" style="margin-top:12px">${pill(ov)}${s.group ? `<span class="muted">${esc(s.group)}</span>` : ''}</div>
      ${nextStep(st) ? `<div class="callout" style="margin-top:16px"><b>Suggested next step</b><p>${esc(nextStep(st))}</p></div>` : ''}</div>
    <div class="gridwrap">${gridSVG(flags, { numbers: false, label: 'Grid coloured by this student\'s latest result at each level' })}</div>
  </div>
  <div class="lvcards">
    ${state.levels.map(l => { const x = st[l.id]; return `<div class="panel"><div class="level-top"><h3>${l.id} tables</h3>${pill(x.flag)}</div>
      ${x.n ? `<div class="stats3"><div><b>${pct(x.latestPct)}</b><span>Latest (${x.latest.score}/${x.latest.max})</span></div><div><b>${pct(x.best)}</b><span>Best</span></div><div><b>${pct(x.avg)}</b><span>Average${x.delta == null || Math.abs(x.delta) < .005 ? '' : `, latest is ${x.delta > 0 ? 'up' : 'down'} ${Math.abs(Math.round(x.delta * 100))} pts`}</span></div></div>
      ${x.n > 1 ? spark(x.hist.map(h => h.pct)) : ''}
      <div class="attempts">${x.hist.map(h => `<span>${fmtDate(h.date)}: <b>${h.score}</b>/${h.max}</span>`).join('')}</div>` : `<p class="muted" style="margin-top:10px">No ${l.id} quiz yet.</p>`}
      <p class="small muted" style="margin-top:10px">At risk below ${l.risk ? l.risk + '%' : 'n/a (extension level)'}. High performing from ${l.high}%.</p></div>`; }).join('')}
  </div>`;
}

function settings() {
  view.innerHTML = `
  <div class="page-head"><div><h1>Settings</h1><p>Set your marks and flag cut-offs, and move your data in or out.</p></div></div>
  <div class="stack">
    <div class="panel"><h2 style="margin-bottom:14px">Class</h2>
      <div class="rform" style="margin:0"><label class="field">Class name<input type="text" value="${esc(state.className)}" placeholder="5B" data-input="className"></label><label class="field">Teacher<input type="text" value="${esc(state.teacher)}" placeholder="Ms Nguyen" data-input="teacher"></label></div>
    </div>
    <div class="panel"><h2 style="margin-bottom:6px">Quiz levels and flags</h2><p class="muted small" style="margin-bottom:12px;max-width:70ch">Earlier-year facts get a higher bar. The 0-15 quiz is extension work, so its at-risk cut-off is 0 (off) by default.</p>
      <table class="ltable"><thead><tr><th>Level</th><th>Usually out of</th><th>At risk below (%)</th><th>High performing from (%)</th></tr></thead><tbody>
      ${state.levels.map(l => `<tr data-l="${l.id}"><td><b>${l.id}</b><div class="small muted">${l.note}</div></td><td><input type="number" inputmode="numeric" min="1" max="500" value="${l.max}" data-input="lmax" aria-label="${l.id} max mark"></td><td><input type="number" inputmode="numeric" min="0" max="100" value="${l.risk}" data-input="lrisk" aria-label="${l.id} at risk below"></td><td><input type="number" inputmode="numeric" min="0" max="100" value="${l.high}" data-input="lhigh" aria-label="${l.id} high performing from"></td></tr>`).join('')}
      </tbody></table>
      <div class="row" style="margin-top:12px"><button class="btn ghost sm" data-act="resetLevels">Reset to defaults</button></div>
    </div>
    <div class="panel"><h2 style="margin-bottom:6px">Your data</h2><p class="muted small" style="margin-bottom:14px;max-width:70ch">Names and scores are stored in this browser on this device only${memoryOnly ? '. This browser is blocking storage, so data will be lost when you close the tab: back it up before you leave' : ''}. Back up now and then, or send the class to another device with Share.</p>
      <div class="actions">
        <button class="btn" data-act="xlsx">Export results to Excel</button>
        <a class="btn ghost" href="Year-5-Multiplication-Quiz-Tracker.xlsx" download>Download blank Excel tracker</a>
        <button class="btn ghost" data-act="backup">Back up to a file</button>
        <button class="btn ghost" data-act="restore">Restore from a backup</button>
        <button class="btn ghost" data-act="shareData">Send class to another device</button>
        <button class="btn ghost" data-act="demo">Load demo class</button>
        <button class="btn danger" data-act="wipe">Delete all data</button>
      </div>
      <input type="file" id="restoreFile" accept="application/json,.json" hidden>
    </div>
  </div>
  <div class="foot"><span>Times Tables Tracker v${esc(window.APP_VERSION || 'dev')}</span><a href="#/curriculum">Curriculum links</a></div>`;
}

const CODES = [
  ['AC9M3A03', 'Year 3, Algebra', 'Recall and show proficiency with the 3, 4, 5 and 10 multiplication facts, and use them to work out related division facts.', ['0-5']],
  ['AC9M4A02', 'Year 4, Algebra', 'Recall multiplication facts up to 10 x 10 and related division facts, and use them to build efficient mental strategies with larger numbers.', ['0-9']],
  ['AC9M5A01', 'Year 5, Algebra', 'Explain multiplication and division as inverse operations and use this to build families of number facts.', ['0-9', '0-12']],
  ['AC9M5A02', 'Year 5, Algebra', 'Find unknown values in number sentences involving multiplication and division, using properties of numbers and operations.', ['0-12']],
  ['AC9M5N02', 'Year 5, Number', 'Express natural numbers as products of factors, recognise multiples and work out divisibility.', ['0-12', '0-15']],
  ['AC9M5N06', 'Year 5, Number', 'Solve problems multiplying larger numbers by one- or two-digit numbers, choosing efficient strategies and checking answers are reasonable.', ['0-12', '0-15']],
  ['AC9M5N07', 'Year 5, Number', 'Solve division problems with efficient strategies and interpret remainders in context.', ['0-12', '0-15']],
];
function curriculum() {
  view.innerHTML = `
  <div class="page-head"><div><h1>Australian Curriculum v9 links</h1><p>Plain-language summaries of the content descriptions each quiz level supports. Check the ACARA site for full wording and elaborations.</p></div></div>
  <div class="stack">
    <div class="callout"><b>Why the levels are set this way</b><p>V9 expects fact recall to 10 x 10 by the end of Year 4. A Year 5 student who struggles with 0-5 or 0-9 is working below year level, so those quizzes carry the main at-risk flags. The 11, 12 and 15 times tables are not an explicit V9 requirement: 0-12 is treated as Year 5 consolidation and 0-15 as extension.</p></div>
    <div class="codes">${CODES.map(([id, yr, txt, lv]) => `<div class="code"><div><div class="id">${id}</div><div class="yr">${yr}</div></div><p>${txt}</p><div class="tags">${lv.map(x => `<span class="tag">${x}</span>`).join('')}</div></div>`).join('')}</div>
    <div class="panel"><h3>Year 5 achievement standard (summary)</h3><p style="margin-top:8px;max-width:75ch">By the end of Year 5, students use their proficiency with multiplication facts and efficient calculation strategies to multiply large numbers by one- and two-digit numbers and divide by single-digit numbers.</p></div>
    <p class="small muted">Sources: <a href="https://v9.australiancurriculum.edu.au/" target="_blank" rel="noopener">ACARA Australian Curriculum v9.0 Mathematics</a> (CC BY 4.0) and the <a href="https://www.qcaa.qld.edu.au/downloads/aciqv9/mathematics/curriculum/ac9_maths_yr5_as_cd_alignment.pdf" target="_blank" rel="noopener">QCAA Year 5 alignment guide</a>.</p>
  </div>`;
}

/* ---------- sharing ---------- */
const b64u = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64u = str => { const s = atob(str.replace(/-/g, '+').replace(/_/g, '/')); const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; };
async function pack(obj) {
  const json = JSON.stringify(obj);
  if ('CompressionStream' in window) { try { const buf = await new Response(new Blob([json]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer(); return 'z' + b64u(new Uint8Array(buf)); } catch (e) { /* fall through */ } }
  return 'j' + b64u(new TextEncoder().encode(json));
}
async function unpack(str) {
  const kind = str[0], bytes = unb64u(str.slice(1));
  if (kind === 'z') { const buf = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer(); return JSON.parse(new TextDecoder().decode(buf)); }
  return JSON.parse(new TextDecoder().decode(bytes));
}
const here = () => (location.protocol.startsWith('http') ? location.origin + location.pathname : APP_URL);
async function copy(text, msg) { try { await navigator.clipboard.writeText(text); toast(msg); } catch (e) { openModal(`<h2>Copy this link</h2><textarea readonly style="min-height:140px">${esc(text)}</textarea><div class="row" style="justify-content:flex-end"><button class="btn" data-act="close">Done</button></div>`); } }
function loadScript(src) { return new Promise((res, rej) => { if ($(`script[src="${src}"]`)) return res(); const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
async function shareModal() {
  const url = here();
  openModal(`<h2>Share Times Tables Tracker</h2>
    <div class="preview"><img src="og-image.png" alt="Preview image that shows when the link is shared"><div class="meta"><b>Times Tables Tracker</b><span class="small muted">${esc(url.replace(/^https?:\/\//, ''))}</span></div></div>
    <div class="row" style="flex-wrap:nowrap;align-items:flex-start"><div class="qr" id="qr" aria-label="QR code for the app link"></div><div style="display:grid;gap:10px;flex:1"><p class="small muted">Send the app to another teacher. They start with an empty class: none of your students or scores go with this link.</p>
    <div class="row">${navigator.share ? '<button class="btn sun" data-act="shareApp">Share the app</button>' : ''}<button class="btn ${navigator.share ? 'ghost' : 'sun'}" data-act="copyApp">Copy link</button></div></div></div>
    <hr style="border:0;border-top:1.5px solid var(--line);width:100%;margin:0">
    <div><b>Send your class to another device</b><p class="small muted" style="margin:4px 0 10px">Makes a private link that holds your students and scores, for your own laptop or a co-teacher.</p><button class="btn ghost" data-act="shareData"${state.students.length ? '' : ' disabled'}>Create class link</button></div>
    <div class="row" style="justify-content:flex-end"><button class="btn ghost" data-act="close">Close</button></div>`);
  try { await loadScript('vendor/qrcode.js'); const q = window.qrcode(0, 'M'); q.addData(url); q.make(); const el = $('#qr'); if (el) el.innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); } catch (e) { $('#qr')?.remove(); }
}
async function shareData() {
  if (!state.students.length) { toast('Add students first.'); return; }
  const link = here() + '#data=' + await pack(state);
  openModal(`<h2>Class link is ready</h2><p class="muted">This link holds ${state.students.length} student names and ${state.quizzes.length} quiz${state.quizzes.length === 1 ? '' : 'zes'}. Only send it to school staff. Opening it on another device offers to load this class there.</p>
    <textarea readonly id="dlink" style="min-height:90px;font-size:.8125rem">${esc(link)}</textarea>
    <div class="row" style="justify-content:flex-end"><button class="btn ghost" data-act="close">Close</button>${navigator.share ? '<button class="btn ghost" data-act="sendData">Share link</button>' : ''}<button class="btn sun" data-act="copyData">Copy link</button></div>`);
}
async function incoming() {
  const m = location.hash.match(/^#data=(.+)$/);
  if (!m) return;
  history.replaceState(null, '', location.pathname + '#/');
  try {
    const d = normalise(await unpack(m[1]));
    if (!d.students.length) throw new Error('empty');
    const ok = await confirmBox('Load a shared class?', `${d.className ? d.className + ': ' : ''}${d.students.length} students and ${d.quizzes.length} quizzes. ${state.students.length ? 'This replaces the ' + state.students.length + ' students already on this device.' : 'It will be saved on this device.'}`, 'Load class', false);
    if (ok) { state = d; save(); toast('Class loaded.'); }
  } catch (e) { toast('That class link could not be read. Ask for a new one.'); }
}

/* ---------- import, export, demo ---------- */
function download(name, blob) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
async function exportXlsx() {
  toast('Building the Excel file...');
  try { await loadScript('vendor/xlsx.full.min.js'); } catch (e) { toast('Excel export could not load. Check your connection and try again.'); return; }
  const X = window.XLSX, wb = X.utils.book_new(), { all } = everything();
  const P = v => v == null ? '' : Math.round(v * 1000) / 1000;
  const sum = [['Student', 'Group', ...state.levels.flatMap(l => [l.id + ' latest', l.id + ' flag']), 'Overall flag', 'Suggested next step']];
  for (const a of all) sum.push([a.s.name, a.s.group, ...state.levels.flatMap(l => [a.st[l.id].n ? P(a.st[l.id].latestPct) : '', FLAG[a.st[l.id].flag]]), FLAG[a.ov], a.next]);
  const ws = X.utils.aoa_to_sheet(sum);
  for (let r = 1; r < sum.length; r++) for (let i = 0; i < 4; i++) { const c = ws[X.utils.encode_cell({ r, c: 2 + i * 2 })]; if (c && typeof c.v === 'number') c.z = '0%'; }
  ws['!cols'] = [{ wch: 26 }, { wch: 14 }, ...state.levels.flatMap(() => [{ wch: 11 }, { wch: 17 }]), { wch: 17 }, { wch: 62 }];
  X.utils.book_append_sheet(wb, ws, 'Class Summary');
  for (const l of state.levels) {
    const qs = quizzesFor(l.id), rows = [['Student', ...qs.map(q => `${fmtDate(q.date)} (/${q.max})`), 'Quizzes sat', 'Latest %', 'Best %', 'Average %', 'Flag']];
    for (const a of all) { const x = a.st[l.id]; rows.push([a.s.name, ...qs.map(q => q.scores[a.s.id] ?? ''), x.n, x.n ? P(x.latestPct) : '', x.n ? P(x.best) : '', x.n ? P(x.avg) : '', FLAG[x.flag]]); }
    const w = X.utils.aoa_to_sheet(rows);
    for (let r = 1; r < rows.length; r++) for (let i = 0; i < 3; i++) { const c = w[X.utils.encode_cell({ r, c: qs.length + 2 + i })]; if (c && typeof c.v === 'number') c.z = '0%'; }
    w['!cols'] = [{ wch: 26 }, ...qs.map(() => ({ wch: 13 })), { wch: 11 }, { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 17 }];
    X.utils.book_append_sheet(wb, w, 'Tables ' + l.id);
  }
  const set = [['Class', state.className], ['Teacher', state.teacher], ['Exported', new Date().toLocaleString('en-AU')], [], ['Level', 'Usually out of', 'At risk below %', 'High performing from %', 'V9 anchor'], ...state.levels.map(l => [l.id, l.max, l.risk, l.high, l.code])];
  const w2 = X.utils.aoa_to_sheet(set); w2['!cols'] = [{ wch: 12 }, { wch: 16 }, { wch: 16 }, { wch: 22 }, { wch: 24 }];
  X.utils.book_append_sheet(wb, w2, 'Settings');
  X.writeFile(wb, `Times tables ${state.className || 'class'} ${today()}.xlsx`);
  toast('Excel file downloaded.');
}
function backup() { download(`times-tables-backup-${today()}.json`, new Blob([JSON.stringify(state, null, 1)], { type: 'application/json' })); toast('Backup downloaded.'); }
async function restore(file) {
  try {
    const d = normalise(JSON.parse(await file.text()));
    if (!d.students.length) throw new Error('empty');
    if (state.students.length && !(await confirmBox('Restore this backup?', `It has ${d.students.length} students and ${d.quizzes.length} quizzes, and replaces the ${state.students.length} students on this device.`, 'Restore backup', false))) return;
    state = d; save(); toast('Backup restored.'); render();
  } catch (e) { toast('That file is not a Times Tables Tracker backup.'); }
}
function demoData() {
  let seed = 20261203; const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const names = ['Ava M', 'Noah T', 'Mia K', 'Jack W', 'Isla R', 'Leo S', 'Zoe P', 'Oscar L', 'Ruby H', 'Kai N', 'Ella B', 'Hugo D', 'Amelie C', 'Finn O', 'Sofia G', 'Ari J', 'Chloe V', 'Max F', 'Evie A', 'Jasper Q', 'Matilda Y', 'Luca E', 'Harper I', 'Archie Z'];
  const d = blank(); d.className = '5B (demo)'; d.teacher = 'Demo class';
  d.students = names.map((n, i) => ({ id: 'd' + i, name: n, group: ['Wombats', 'Quokkas', 'Emus'][i % 3] }));
  const ability = d.students.map((_, i) => i === 3 || i === 11 ? .38 + rnd() * .08 : i === 6 || i === 15 || i === 20 ? .97 + rnd() * .05 : .58 + rnd() * .34);
  const hard = { '0-5': -.2, '0-9': -.04, '0-12': .08, '0-15': .24 }, dates = ['2026-10-13', '2026-10-27', '2026-11-10', '2026-11-24'];
  let t = 1;
  for (const lv of d.levels) dates.forEach((date, qi) => {
    if (lv.id === '0-15' && qi < 2) return;
    const scores = {};
    d.students.forEach((s, i) => { if (rnd() < .05) return; const p = Math.max(.08, Math.min(1, ability[i] - hard[lv.id] + qi * .035 + (rnd() - .5) * .1)); scores[s.id] = Math.round(p * lv.max); });
    d.quizzes.push({ id: 'q' + t, level: lv.id, date, max: lv.max, created: t++, scores });
  });
  return d;
}

/* ---------- routing ---------- */
function render() {
  const h = location.hash.replace(/^#\/?/, ''), [name, arg] = h.split('/');
  const map = { '': 'dashboard', record: 'record', students: 'students', student: 'dashboard', settings: 'settings', curriculum: 'curriculum' };
  const navKey = map[name] ?? 'dashboard';
  $$('.nav').forEach(n => { const on = n.dataset.nav === navKey; n.classList.toggle('on', on); if (on) n.setAttribute('aria-current', 'page'); else n.removeAttribute('aria-current'); });
  $('#classname').textContent = state.students.length ? `${state.className || 'Year 5'}${state.teacher ? ', ' + state.teacher : ''}` : '';
  if (name === 'record') record(arg); else if (name === 'students') students(); else if (name === 'student') studentPage(arg); else if (name === 'settings') settings(); else if (name === 'curriculum') curriculum(); else dashboard();
  hideTip();
}
let lastRoute = '';
addEventListener('hashchange', () => { if (location.hash.startsWith('#data=')) { incoming().then(render); return; } render(); if (location.hash !== lastRoute) { scrollTo(0, 0); lastRoute = location.hash; } });

/* ---------- events ---------- */
document.addEventListener('click', async e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const act = el.dataset.act;
  if (act === 'close') closeModal();
  else if (act === 'demo') {
    if (state.students.length && !(await confirmBox('Load the demo class?', `This replaces the ${state.students.length} students and ${state.quizzes.length} quizzes on this device. Back up first if you need them.`, 'Load demo class'))) return;
    state = demoData(); save(); waved = false; filter = 'all'; toast('Demo class loaded. Have a look around.'); if (location.hash === '#/' || location.hash === '') render(); else location.hash = '#/';
  }
  else if (act === 'filter') { filter = filter === el.dataset.f ? 'all' : el.dataset.f; render(); }
  else if (act === 'student') location.hash = '#/student/' + el.dataset.id;
  else if (act === 'print') print();
  else if (act === 'pick') { const lv = level(el.dataset.l); if (draft.max === level(draft.level).max) draft.max = lv.max; draft.level = lv.id; record(draft.id); }
  else if (act === 'saveQuiz') saveQuiz();
  else if (act === 'delQuiz') { const q = state.quizzes.find(x => x.id === el.dataset.id); if (q && await confirmBox('Delete this quiz?', `The ${q.level} quiz from ${fmtDate(q.date)} and its ${Object.keys(q.scores).length} scores will be removed.`, 'Delete quiz')) { state.quizzes = state.quizzes.filter(x => x !== q); save(); if (draft && draft.id === q.id) draft = null; toast('Quiz deleted.'); render(); } }
  else if (act === 'addStudents') {
    const names = $('#names').value.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    if (!names.length) { toast('Type at least one name.'); return; }
    const have = new Set(state.students.map(s => s.name.toLowerCase())); let added = 0;
    for (const n of names) { if (have.has(n.toLowerCase()) || state.students.length >= 200) continue; state.students.push({ id: uid(), name: n.slice(0, 60), group: '' }); have.add(n.toLowerCase()); added++; }
    save(); toast(added ? `${added} student${added > 1 ? 's' : ''} added.` : 'Those names are already in the class.'); render();
  }
  else if (act === 'delStudent') { const s = state.students.find(x => x.id === el.dataset.id); if (s && await confirmBox(`Remove ${s.name}?`, 'Their scores are removed from every quiz too.', `Remove ${s.name}`)) { state.students = state.students.filter(x => x !== s); state.quizzes.forEach(q => delete q.scores[s.id]); save(); toast(`${s.name} removed.`); render(); } }
  else if (act === 'resetLevels') { state.levels = structuredClone(DEFAULT_LEVELS); save(); toast('Levels reset to defaults.'); render(); }
  else if (act === 'xlsx') exportXlsx();
  else if (act === 'backup') backup();
  else if (act === 'restore') $('#restoreFile').click();
  else if (act === 'wipe') { if (await confirmBox('Delete all data?', `This removes ${state.students.length} students and ${state.quizzes.length} quizzes from this device. It cannot be undone.`, 'Delete all data')) { state = blank(); draft = null; save(); toast('All data deleted.'); location.hash = '#/'; render(); } }
  else if (act === 'shareApp') { try { await navigator.share({ title: 'Times Tables Tracker', text: 'Track Year 5 times tables quizzes and see who needs a hand.', url: here() }); } catch (e) { /* cancelled */ } }
  else if (act === 'copyApp') copy(here(), 'Link copied.');
  else if (act === 'shareData') shareData();
  else if (act === 'copyData') copy($('#dlink').value, 'Class link copied.');
  else if (act === 'sendData') { try { await navigator.share({ title: 'Times tables class data', url: $('#dlink').value }); } catch (e) { /* cancelled */ } }
});
$('#shareBtn').addEventListener('click', shareModal);
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.matches('tr.srow')) location.hash = '#/student/' + e.target.dataset.id;
  if (e.key === 'Enter' && e.target.matches('.srow2 input')) { e.preventDefault(); const all = $$('.srow2 input'); const n = all[all.indexOf(e.target) + 1]; if (n) { n.focus(); n.select(); } else $('[data-act="saveQuiz"]').focus(); }
});
document.addEventListener('input', e => {
  const t = e.target, k = t.dataset.input; if (!k) return;
  if (k === 'score') { const row = t.closest('.srow2'); draft.scores[row.dataset.sid] = t.value; updateRow(row); updateSaveInfo(); }
  else if (k === 'date') draft.date = t.value || today();
  else if (k === 'max') { draft.max = clampNum(t.value, 1, 500, level(draft.level).max); $$('.srow2').forEach(updateRow); }
  else if (k === 'className' || k === 'teacher') { state[k] = t.value.slice(0, 60); save(); $('#classname').textContent = state.students.length ? `${state.className || 'Year 5'}${state.teacher ? ', ' + state.teacher : ''}` : ''; }
  else if (k === 'sname' || k === 'sgroup') { const s = state.students.find(x => x.id === t.closest('.sitem').dataset.sid); if (k === 'sname') { if (t.value.trim()) s.name = t.value.trim().slice(0, 60); } else s.group = t.value.trim().slice(0, 40); save(); }
  else if (k === 'lmax' || k === 'lrisk' || k === 'lhigh') { const l = level(t.closest('tr').dataset.l); if (t.value === '') return; if (k === 'lmax') l.max = clampNum(t.value, 1, 500, l.max); if (k === 'lrisk') l.risk = clampNum(t.value, 0, 100, l.risk); if (k === 'lhigh') l.high = clampNum(t.value, 0, 100, l.high); save(); }
});
document.addEventListener('change', e => {
  if (e.target.dataset.change === 'sort') { sortBy = e.target.value; render(); }
  if (e.target.id === 'restoreFile' && e.target.files[0]) { restore(e.target.files[0]); e.target.value = ''; }
});

/* grid tooltip */
const tip = $('#tip');
function hideTip() { tip.hidden = true; }
function showTip(cell, x, y) {
  const r = +cell.dataset.r, c = +cell.dataset.c, b = bandOf(r, c);
  let extra = '';
  if (state.students.length && !location.hash.startsWith('#/student')) { const a = classLevel(level(b), state.students.map(s => ({ st: studentStats(s.id) }))); extra = a.avg == null ? 'No quiz yet' : `${a.counts.high} high performing, ${a.counts.track} on track, ${a.counts.risk} at risk`; }
  tip.innerHTML = `<b>${r} × ${c} = ${r * c}</b><br>In the ${b} quiz${extra ? '<br>' + extra : ''}`;
  tip.hidden = false;
  const w = tip.offsetWidth, hgt = tip.offsetHeight;
  tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, x - w / 2)) + 'px';
  tip.style.top = Math.max(8, y - hgt - 14) + 'px';
}
document.addEventListener('pointermove', e => { const c = e.target.closest?.('.tgrid .c[data-r]'); if (c && e.pointerType === 'mouse') showTip(c, e.clientX, e.clientY); else if (e.pointerType === 'mouse') hideTip(); });
document.addEventListener('pointerdown', e => { const c = e.target.closest?.('.tgrid .c[data-r]'); if (c) showTip(c, e.clientX, e.clientY); else hideTip(); });
addEventListener('scroll', hideTip, { passive: true });

/* boot */
$('#version').textContent = 'v' + (window.APP_VERSION || 'dev');
incoming().then(() => { render(); lastRoute = location.hash; });
})();
