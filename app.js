/* Times Tables Tracker. All data stays in this browser (localStorage). */
(() => {
'use strict';

const KEY = 'ttt.v1';
const APP_URL = 'https://ashley-pettit.github.io/times-tables-tracker/';
const FLAG = { risk: 'At risk', track: 'On track', high: 'High performing', none: 'Not yet assessed' };
const DEFAULT_LEVELS = [
  { id: '0-5', top: 5, max: 50, risk: 80, high: 96, code: 'AC9M3A03', note: 'Year 3 facts' },
  { id: '0-10', top: 10, max: 50, risk: 70, high: 94, code: 'AC9M4A02', note: 'Year 4 facts' },
  { id: '0-12', top: 12, max: 50, risk: 60, high: 90, code: 'AC9M5A01, AC9M5N06', note: 'Year 5 consolidation' },
  { id: '0-15', top: 15, max: 40, risk: 0, high: 85, code: 'AC9M5N02', note: 'Extension' },
];
const EXAMPLE = { '0-5': { high: 20, track: 3, risk: 1 }, '0-10': { high: 13, track: 9, risk: 2 }, '0-12': { high: 7, track: 13, risk: 4 }, '0-15': { high: 2, track: 14, none: 8 } };
const RANGE = { '0-5': [0, 5], '0-10': [6, 10], '0-12': [11, 12], '0-15': [13, 15] };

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
    const m = s.levels.find(x => x && (x.id === d.id || (d.id === '0-10' && x.id === '0-9'))) || {};
    return { ...d, max: clampNum(m.max, 1, 500, d.max), risk: clampNum(m.risk, 0, 100, d.risk), high: clampNum(m.high, 0, 100, d.high) };
  });
  if (Array.isArray(s.students)) b.students = s.students.filter(x => x && x.id && x.name).slice(0, 200).map(x => ({ id: String(x.id), name: String(x.name).slice(0, 60), group: String(x.group || '').slice(0, 40) }));
  const ids = new Set(b.students.map(x => x.id));
  if (Array.isArray(s.quizzes)) b.quizzes = s.quizzes.map(q => q && q.level === '0-9' ? { ...q, level: '0-10' } : q).filter(q => q && b.levels.some(l => l.id === q.level)).slice(0, 2000).map(q => {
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
  if (st['0-5'].flag === 'risk') return 'Rebuild the 0 to 5 facts (AC9M3A03): small group, short daily practice.';
  if (st['0-10'].flag === 'risk') return 'Target the 6 to 10 facts (AC9M4A02): fact families and derived facts.';
  if (st['0-12'].flag === 'risk') return 'Practise the 11 and 12 facts and link them to fact families (AC9M5A01).';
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
function bandOf(r, c) { const m = Math.max(r, c); return m <= 5 ? '0-5' : m <= 10 ? '0-10' : m <= 12 ? '0-12' : '0-15'; }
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
    const k = [5, 10, 12, 15].includes(i) ? ' key' : '';
    h += `<text class="hd${k}" x="${O + i * S + S / 2}" y="${O / 2}">${i}</text><text class="hd${k}" x="${O / 2}" y="${O + i * S + S / 2}">${i}</text>`;
  }
  for (let r = 0; r < 16; r++) for (let c = 0; c < 16; c++) {
    const f = cf[r][c];
    h += `<g class="cg" style="--i:${r + c}"><rect class="c ${f}${r === c ? ' d' : ''}" data-r="${r}" data-c="${c}" x="${O + c * S}" y="${O + r * S}" width="${S}" height="${S}" rx="4"/>${numbers ? `<text class="p" x="${O + c * S + S / 2}" y="${O + r * S + S / 2 + .5}">${r * c}</text>` : ''}</g>`;
  }
  for (const t of [6, 11, 13, 16]) h += `<rect class="band" x="${O}" y="${O}" width="${t * S}" height="${t * S}" rx="6"/>`;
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
  const t = { '0-5': 6, '0-10': 11, '0-12': 13, '0-15': 16 }[id], u = 2;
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
    openModal(`<div class="sheet-grab" aria-hidden="true"></div><h2>${esc(title)}</h2><p class="muted">${esc(body)}</p><div class="sharebtns"><button class="btn ${danger ? 'danger' : 'sun'} big" data-x="yes">${esc(yes)}</button><button class="btn ghost big" data-x="no">Cancel</button></div>`);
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
let waved = false;
let draft = null;
const GROUPS = [
  ['risk', 'At risk', 'Below the cut-off on at least one quiz. Start here.'],
  ['high', 'High performing', 'Strong on the Year 5 levels. Ready to stretch.'],
  ['track', 'On track', 'Doing fine. Keep practising.'],
  ['none', 'No scores yet', 'Enter a quiz to see how they are going.'],
];
const chip = (l, x) => `<span class="chip ${x.flag}"><i>${l.id}</i><b>${x.n ? pct(x.latestPct) : ''}</b></span>`;

function intro() {
  return `<section class="welcome">
    <div class="welcome-text">
      <h1>Track your class's times tables.</h1>
      <p class="lede">Enter quiz scores and see who needs help, who's on track and who's flying.</p>
      <ol class="steps">
        <li><b>Add your class</b><span>Paste in your students' names once.</span></li>
        <li><b>Enter scores</b><span>After each 0-5, 0-10, 0-12 or 0-15 quiz.</span></li>
        <li><b>See who needs help</b><span>Every student gets a flag straight away.</span></li>
      </ol>
      <div class="row"><a class="btn sun big" href="#/students">Add your class</a><button class="btn ghost big" data-act="demo">Try a demo class</button></div>
      <p class="small muted privacy">Names and scores stay on this device. Nothing is uploaded.</p>
    </div>
    <div class="gridwrap welcome-grid" aria-hidden="true">${gridSVG(EXAMPLE, { wave: !waved, label: 'Times table grid' })}</div>
  </section>`;
}

function dashboard() {
  if (!state.students.length) { view.innerHTML = intro(); waved = true; return; }
  const { all, lv } = everything();
  const c = { risk: 0, track: 0, high: 0, none: 0 }; all.forEach(a => c[a.ov]++);
  const hasQuiz = state.quizzes.length > 0;
  view.innerHTML = `
  <section class="home-head">
    <h1>${hasQuiz ? headline(c) : 'Your class is ready. Enter your first quiz.'}</h1>
    <a class="btn sun big" href="#/record"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>Enter quiz scores</a>
  </section>
  ${hasQuiz ? `<section aria-label="Class average for each quiz">
    <h2 class="sect">Class average</h2>
    <div class="tiles">${state.levels.map(l => { const x = lv[l.id]; return `<div class="tile ${x.flag}"><span class="tl">${l.id}</span><span class="tp">${x.avg == null ? '' : pct(x.avg)}</span><span class="ts">${x.avg == null ? 'No quiz yet' : x.counts.risk ? `${x.counts.risk} at risk` : 'Nobody at risk'}</span></div>`; }).join('')}</div>
  </section>` : ''}
  ${GROUPS.map(([k, name, sub]) => {
    const list = all.filter(a => a.ov === k); if (!list.length) return '';
    return `<section class="group">
      <h2 class="ghead ${k}"><span class="dot"></span>${name}<span class="gcount">${list.length}</span></h2>
      <p class="gsub">${sub}</p>
      <div class="cards">${list.map(a => `<a class="scard" href="#/student/${a.s.id}"><span class="nm">${esc(a.s.name)}</span><span class="chips">${state.levels.map(l => chip(l, a.st[l.id])).join('')}</span><svg class="go" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></a>`).join('')}</div>
    </section>`;
  }).join('')}
  <div class="foot no-print"><button class="linkbtn" data-act="print">Print this page</button><a href="#/curriculum">How the levels link to the curriculum</a></div>`;
  waved = true;
}
function headline(c) {
  if (!c.risk && !c.high) return 'Everyone assessed is on track.';
  const a = c.risk ? `${c.risk} ${c.risk > 1 ? 'students need' : 'student needs'} help` : 'Nobody is at risk';
  return `${a}${c.high ? `, ${c.high} ${c.high > 1 ? 'are' : 'is'} flying` : ''}.`;
}

function newDraft(levelId = null) { const lv = levelId ? level(levelId) : null; return { id: null, level: levelId, date: today(), max: lv ? lv.max : 50, scores: {} }; }
function record(arg) {
  if (arg && (!draft || draft.id !== arg)) { const q = state.quizzes.find(x => x.id === arg); if (q) draft = { id: q.id, level: q.level, date: q.date, max: q.max, scores: Object.fromEntries(Object.entries(q.scores).map(([k, v]) => [k, String(v)])) }; }
  if (!arg && draft && draft.id) draft = null;
  if (!draft) draft = newDraft();
  if (!state.students.length) { view.innerHTML = `<h1 class="page-title">Enter scores</h1><div class="panel empty"><p>Add your class first, then come back to enter a quiz.</p><p style="margin-top:16px"><a class="btn sun big" href="#/students">Add your class</a></p></div>`; return; }
  const qs = state.quizzes.slice().sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : b.created - a.created);
  const lv = draft.level ? level(draft.level) : null;
  view.innerHTML = `
  <h1 class="page-title">${draft.id ? 'Edit quiz' : 'Enter scores'}</h1>
  <div class="stepbox">
    <h2 class="stephead"><span class="sn">1</span>Which quiz?</h2>
    <div class="lvpick" role="radiogroup" aria-label="Quiz">
      ${state.levels.map(l => `<button class="lvbtn${l.id === draft.level ? ' on' : ''}" role="radio" aria-checked="${l.id === draft.level}" data-act="pick" data-l="${l.id}"><b>${l.id}</b><span>out of ${l.max}</span></button>`).join('')}
    </div>
  </div>
  ${lv ? `<div class="stepbox">
    <h2 class="stephead"><span class="sn">2</span>Type each score</h2>
    <details class="opts"><summary><span>${draft.date === today() ? 'Today' : fmtDate(draft.date)}, out of ${draft.max}</span><span class="chg">Change</span></summary>
      <div class="optgrid"><label class="field">Quiz date<input type="date" value="${draft.date}" data-input="date"></label><label class="field">Out of<input type="number" inputmode="numeric" min="1" max="500" value="${draft.max}" data-input="max"></label></div>
    </details>
    <p class="small muted" style="margin:10px 2px 12px">Leave it blank if a student was away.</p>
    <div class="scores">
      ${state.students.map((s, i) => `<div class="srow2" data-sid="${s.id}"><label class="nm" for="sc${i}">${esc(s.name)}</label><input id="sc${i}" type="number" inputmode="numeric" enterkeyhint="${i === state.students.length - 1 ? 'done' : 'next'}" min="0" max="${draft.max}" step="1" placeholder="away" value="${esc(draft.scores[s.id] ?? '')}" data-input="score" aria-describedby="pc${i}"><span class="pc" id="pc${i}"></span></div>`).join('')}
    </div>
  </div>
  <div class="savebar"><span id="saveinfo"></span><div class="row">${draft.id ? '<a class="btn ghost sm onink" href="#/record">Cancel</a>' : ''}<button class="btn sun" data-act="saveQuiz">${draft.id ? 'Save changes' : 'Save quiz'}</button></div></div>` : ''}
  ${qs.length ? `<details class="past"><summary>Past quizzes (${qs.length})</summary><div class="qlist">${qs.map(q => { const v = Object.values(q.scores); const a = v.length ? v.reduce((x, y) => x + y, 0) / v.length / q.max : null; return `<div class="qitem"><span class="lv">${q.level}</span><div><b>${fmtDate(q.date)}</b><div class="small muted">${v.length} students${a == null ? '' : ', average ' + pct(a)}</div></div><div class="row"><a class="btn ghost sm" href="#/record/${q.id}">Edit</a><button class="btn ghost sm" data-act="delQuiz" data-id="${q.id}" aria-label="Delete ${q.level} quiz from ${fmtDate(q.date)}">Delete</button></div></div>`; }).join('')}</div></details>` : ''}`;
  if (lv) { $$('.srow2').forEach(updateRow); updateSaveInfo(); }
}
function updateRow(row) {
  const lv = level(draft.level), inp = $('input', row), raw = inp.value.trim(), pc = $('.pc', row);
  inp.classList.remove('bad'); pc.className = 'pc';
  if (raw === '') { pc.textContent = ''; return; }
  const v = Number(raw);
  if (!isFinite(v) || v < 0 || v > draft.max) { inp.classList.add('bad'); pc.classList.add('err'); pc.textContent = `Max ${draft.max}`; return; }
  const p = v / draft.max; pc.textContent = pct(p); pc.classList.add(flagFor(p, lv));
}
function updateSaveInfo() {
  const n = Object.values(draft.scores).filter(v => String(v).trim() !== '').length;
  const el = $('#saveinfo'); if (el) el.textContent = `${n} of ${state.students.length} done`;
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
  toast(`${was ? 'Changes saved' : 'Quiz saved'}. ${up ? `${up} newly high performing on ${lv.id}!` : risk ? `${risk} at risk on ${lv.id}.` : ''}`);
  if (up) confetti();
  location.hash = '#/';
}

function students() {
  view.innerHTML = `
  <h1 class="page-title">Students</h1>
  <div class="panel">
    <label class="field">Add students<span class="hint">One name per line. You can paste a whole class list.</span><textarea id="names" rows="5" placeholder="Ava M&#10;Noah T&#10;Mia K" autocapitalize="words"></textarea></label>
    <div class="row" style="margin-top:12px"><button class="btn sun big" data-act="addStudents">Add students</button></div>
  </div>
  <h2 class="sect">${state.students.length ? `${state.students.length} in class` : 'No students yet'}</h2>
  ${state.students.length ? `<div class="slist">${state.students.map(s => `<div class="sitem" data-sid="${s.id}"><input type="text" value="${esc(s.name)}" aria-label="Name" data-input="sname" autocapitalize="words"><button class="btn ghost sm" data-act="delStudent" data-id="${s.id}" aria-label="Remove ${esc(s.name)}">Remove</button></div>`).join('')}</div><p class="small muted" style="margin-top:10px">Tap a name to fix a typo. Changes save as you type.</p>` : `<div class="panel empty"><p>Add names above, or look around first.</p><p style="margin-top:14px"><button class="btn ghost" data-act="demo">Try a demo class</button></p></div>`}`;
}

function studentPage(id) {
  const s = state.students.find(x => x.id === id);
  if (!s) { location.hash = '#/'; return; }
  const st = studentStats(id), ov = overall(st), next = nextStep(st);
  view.innerHTML = `
  <a class="back" href="#/"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>My class</a>
  <h1 class="page-title" style="margin-top:6px">${esc(s.name)}</h1>
  <div class="row">${pill(ov)}</div>
  ${next ? `<div class="callout"><b>Work on next</b><p>${esc(next)}</p></div>` : ''}
  <div class="lrows">
    ${state.levels.map(l => { const x = st[l.id]; return `<div class="lrow ${x.flag}">
      <span class="lv">${l.id}</span>
      <div class="lmain">${x.n ? `<b class="lp">${pct(x.latestPct)}</b><span class="small muted">${x.latest.score} out of ${x.latest.max}, ${fmtDate(x.latest.date)}</span>${x.n > 1 ? `<span class="small muted">Before: ${x.hist.slice(0, -1).slice(-4).map(h => pct(h.pct)).join(', ')}</span>` : ''}` : '<span class="muted">No score yet</span>'}</div>
      ${x.n ? pill(x.flag) : ''}
    </div>`; }).join('')}
  </div>
  <p class="small muted" style="margin-top:16px">Flags use the latest score for each quiz.</p>`;
}

function settings() {
  view.innerHTML = `
  <h1 class="page-title">Settings</h1>
  <div class="stack">
    <div class="panel"><h2 class="sect" style="margin-top:0">Class</h2>
      <div class="optgrid"><label class="field">Class name<input type="text" value="${esc(state.className)}" placeholder="5B" data-input="className"></label><label class="field">Teacher<input type="text" value="${esc(state.teacher)}" placeholder="Ms Nguyen" data-input="teacher"></label></div>
    </div>
    <div class="panel"><h2 class="sect" style="margin-top:0">Download and back up</h2>
      <p class="small muted" style="margin-bottom:12px">Your data lives on this device only${memoryOnly ? '. This browser is blocking storage, so back up before you close the tab' : ''}.</p>
      <div class="actions">
        <button class="btn" data-act="xlsx">Download results (Excel)</button>
        <button class="btn ghost" data-act="backup">Back up</button>
        <button class="btn ghost" data-act="restore">Restore a backup</button>
        <a class="btn ghost" href="Year-5-Multiplication-Quiz-Tracker.xlsx" download>Blank Excel tracker</a>
      </div>
      <input type="file" id="restoreFile" accept="application/json,.json" hidden>
    </div>
    <details class="panel adv"><summary><span><b>Flag cut-offs</b><span class="small muted">Change the marks that count as at risk or high performing</span></span></summary>
      <div class="ltable">${state.levels.map(l => `<div class="lt" data-l="${l.id}"><b>${l.id}</b><label>Out of<input type="number" inputmode="numeric" min="1" max="500" value="${l.max}" data-input="lmax"></label><label>At risk below %<input type="number" inputmode="numeric" min="0" max="100" value="${l.risk}" data-input="lrisk"></label><label>High from %<input type="number" inputmode="numeric" min="0" max="100" value="${l.high}" data-input="lhigh"></label></div>`).join('')}</div>
      <p class="small muted" style="margin:12px 0">0-15 is extension work, so it never flags at risk unless you set a number.</p>
      <button class="btn ghost sm" data-act="resetLevels">Reset to defaults</button>
    </details>
    <div class="panel linkrows">
      <a href="#/curriculum">Curriculum links (V9)<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></a>
      <button data-act="demo">Load the demo class<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>
      <button class="danger-text" data-act="wipe">Delete all data<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>
    </div>
  </div>
  <p class="foot">Times Tables Tracker v${esc(window.APP_VERSION || 'dev')}</p>`;
}

const CODES = [
  ['AC9M3A03', 'Year 3', 'Recall and use the 3, 4, 5 and 10 multiplication facts, and the related division facts.', ['0-5']],
  ['AC9M4A02', 'Year 4', 'Recall multiplication facts up to 10 x 10 and related division facts, and use them for mental strategies.', ['0-10']],
  ['AC9M5A01', 'Year 5', 'Explain multiplication and division as inverse operations and build families of number facts.', ['0-10', '0-12']],
  ['AC9M5A02', 'Year 5', 'Find unknown values in multiplication and division number sentences.', ['0-12']],
  ['AC9M5N02', 'Year 5', 'Express numbers as products of factors, recognise multiples and work out divisibility.', ['0-12', '0-15']],
  ['AC9M5N06', 'Year 5', 'Multiply larger numbers by one- or two-digit numbers with efficient strategies, and check answers are reasonable.', ['0-12', '0-15']],
  ['AC9M5N07', 'Year 5', 'Solve division problems with efficient strategies and interpret remainders.', ['0-12', '0-15']],
];
function curriculum() {
  view.innerHTML = `
  <a class="back" href="#/settings"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>Settings</a>
  <h1 class="page-title" style="margin-top:6px">Curriculum links</h1>
  <p class="lede" style="margin-bottom:18px">Australian Curriculum v9. Plain-language summaries: see ACARA for the full wording.</p>
  <div class="callout" style="margin-bottom:18px"><b>Why the levels are set this way</b><p>By the end of Year 4, V9 expects students to know their facts to 10 x 10. So in Year 5, trouble with the 0-5 or 0-10 quiz is the main warning sign. The 11, 12 and 15 times tables are not a V9 requirement: 0-12 is Year 5 practice and 0-15 is extension.</p></div>
  <div class="codes">${CODES.map(([id, yr, txt, lv]) => `<div class="code"><div class="codetop"><span class="id">${id}</span><span class="yr">${yr}</span><span class="tags">${lv.map(x => `<span class="tag">${x}</span>`).join('')}</span></div><p>${txt}</p></div>`).join('')}</div>
  <p class="small muted" style="margin-top:18px">Sources: <a href="https://v9.australiancurriculum.edu.au/" target="_blank" rel="noopener">ACARA Australian Curriculum v9.0</a> (CC BY 4.0) and the <a href="https://www.qcaa.qld.edu.au/downloads/aciqv9/mathematics/curriculum/ac9_maths_yr5_as_cd_alignment.pdf" target="_blank" rel="noopener">QCAA Year 5 alignment guide</a>.</p>`;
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
async function copy(text, msg) { try { await navigator.clipboard.writeText(text); toast(msg); } catch (e) { openModal(`<h2>Copy this link</h2><textarea readonly rows="4">${esc(text)}</textarea><button class="btn wide" data-act="close">Done</button>`); } }
function loadScript(src) { return new Promise((res, rej) => { if ($(`script[src="${src}"]`)) return res(); const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
async function shareModal() {
  const url = here();
  openModal(`<div class="sheet-grab" aria-hidden="true"></div><h2>Share the app</h2>
    <div class="preview"><img src="og-image.png" alt="The picture people see when you share the link"><div class="meta"><b>Times Tables Tracker</b><span class="small muted">${esc(url.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</span></div></div>
    <p class="small muted">Other teachers get their own empty class. Your students and scores are not shared.</p>
    <div class="sharerow"><div class="qr" id="qr" aria-label="QR code for the app link"></div><div class="sharebtns">${navigator.share ? '<button class="btn sun big" data-act="shareApp">Share</button>' : ''}<button class="btn ${navigator.share ? 'ghost' : 'sun'} big" data-act="copyApp">Copy link</button></div></div>
    ${state.students.length ? '<button class="linkbtn" data-act="shareData">Move my class to another device instead</button>' : ''}
    <button class="btn ghost wide" data-act="close">Close</button>`);
  try { await loadScript('vendor/qrcode.js'); const q = window.qrcode(0, 'M'); q.addData(url); q.make(); const el = $('#qr'); if (el) el.innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); } catch (e) { $('#qr')?.remove(); }
}
async function shareData() {
  if (!state.students.length) { toast('Add students first.'); return; }
  const link = here() + '#data=' + await pack(state);
  openModal(`<div class="sheet-grab" aria-hidden="true"></div><h2>Move your class</h2><p class="muted">Open this link on your other device (or send it to a co-teacher) to load your ${state.students.length} students and ${state.quizzes.length} quiz${state.quizzes.length === 1 ? '' : 'zes'} there.</p>
    <div class="warn">It holds student names and scores. Only send it to school staff.</div>
    <textarea readonly id="dlink" rows="3" style="font-size:.8125rem">${esc(link)}</textarea>
    <div class="sharebtns">${navigator.share ? '<button class="btn sun big" data-act="sendData">Share link</button>' : ''}<button class="btn ${navigator.share ? 'ghost' : 'sun'} big" data-act="copyData">Copy link</button><button class="btn ghost big" data-act="close">Close</button></div>`);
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
  const hard = { '0-5': -.2, '0-10': -.04, '0-12': .08, '0-15': .24 }, dates = ['2026-10-13', '2026-10-27', '2026-11-10', '2026-11-24'];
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
  const map = { '': 'dashboard', record: 'record', students: 'students', student: 'dashboard', settings: 'settings', curriculum: 'settings' };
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
    state = demoData(); save(); waved = false; draft = null; toast('Demo class loaded. Have a look around.'); if (location.hash === '#/' || location.hash === '') render(); else location.hash = '#/';
  }
  else if (act === 'student') location.hash = '#/student/' + el.dataset.id;
  else if (act === 'print') print();
  else if (act === 'pick') { const lv = level(el.dataset.l), first = !draft.level; if (first || draft.max === level(draft.level).max) draft.max = lv.max; draft.level = lv.id; record(draft.id); if (first) { const i = $('.srow2 input'); if (i) { i.closest('.stepbox').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); } } }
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
  if (e.key === 'Enter' && e.target.matches('.srow2 input')) { e.preventDefault(); const all = $$('.srow2 input'); const n = all[all.indexOf(e.target) + 1]; if (n) { n.focus(); n.select(); } else { e.target.blur(); $('[data-act="saveQuiz"]').focus(); } }
});
document.addEventListener('input', e => {
  const t = e.target, k = t.dataset.input; if (!k) return;
  if (k === 'score') { const row = t.closest('.srow2'); draft.scores[row.dataset.sid] = t.value; updateRow(row); updateSaveInfo(); }
  else if (k === 'date') { draft.date = t.value || today(); $('.opts summary span').textContent = `${draft.date === today() ? 'Today' : fmtDate(draft.date)}, out of ${draft.max}`; }
  else if (k === 'max') { draft.max = clampNum(t.value, 1, 500, level(draft.level).max); $('.opts summary span').textContent = `${draft.date === today() ? 'Today' : fmtDate(draft.date)}, out of ${draft.max}`; $$('.srow2').forEach(updateRow); }
  else if (k === 'className' || k === 'teacher') { state[k] = t.value.slice(0, 60); save(); $('#classname').textContent = state.students.length ? `${state.className || 'Year 5'}${state.teacher ? ', ' + state.teacher : ''}` : ''; }
  else if (k === 'sname') { const s = state.students.find(x => x.id === t.closest('.sitem').dataset.sid); if (t.value.trim()) { s.name = t.value.trim().slice(0, 60); save(); } }
  else if (k === 'lmax' || k === 'lrisk' || k === 'lhigh') { const l = level(t.closest('.lt').dataset.l); if (t.value === '') return; if (k === 'lmax') l.max = clampNum(t.value, 1, 500, l.max); if (k === 'lrisk') l.risk = clampNum(t.value, 0, 100, l.risk); if (k === 'lhigh') l.high = clampNum(t.value, 0, 100, l.high); save(); }
});
document.addEventListener('change', e => {
  if (e.target.id === 'restoreFile' && e.target.files[0]) { restore(e.target.files[0]); e.target.value = ''; }
});

/* phone keyboard: hide the tab bar and keep Save above the keyboard while typing scores */
let typingT;
document.addEventListener('focusin', e => { if (e.target.matches('.srow2 input, .sitem input, textarea, .opts input')) { clearTimeout(typingT); document.body.classList.add('typing'); } });
document.addEventListener('focusout', () => { typingT = setTimeout(() => document.body.classList.remove('typing'), 120); });
if (window.visualViewport) {
  const kb = () => document.documentElement.style.setProperty('--kb', Math.max(0, innerHeight - visualViewport.height - visualViewport.offsetTop) + 'px');
  visualViewport.addEventListener('resize', kb); visualViewport.addEventListener('scroll', kb);
}

/* grid tooltip */
const tip = $('#tip');
function hideTip() { tip.hidden = true; }
function showTip(cell, x, y) {
  const r = +cell.dataset.r, c = +cell.dataset.c, b = bandOf(r, c);
  let extra = '';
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
