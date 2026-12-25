/* Times Tables Tracker. A gradebook for Year 5 times tables quizzes.
   All data stays in this browser (localStorage). No accounts, no server. */
(() => {
'use strict';

const KEY = 'ttt.v2', OLD_KEY = 'ttt.v1', DRAFT = 'ttt.draft', QUIZ = 'ttt.quiz', BACKUP = 'ttt.backup';
const APP_URL = 'https://ashley-pettit.github.io/times-tables-tracker/';
const REPO_URL = 'https://github.com/Ashley-Pettit/times-tables-tracker';
const FLAG = { risk: 'At risk', track: 'On track', high: 'High performing', none: 'Not assessed' };
const ORDER = { risk: 0, track: 1, high: 2, none: 3 };
const DEFAULT_LEVELS = [
  { id: '0-5', top: 5, max: 50, risk: 80, high: 96, code: 'AC9M3A03', note: 'Year 3 facts' },
  { id: '0-10', top: 10, max: 50, risk: 70, high: 94, code: 'AC9M4A02', note: 'Year 4 facts' },
  { id: '0-12', top: 12, max: 50, risk: 60, high: 90, code: 'AC9M5A01, AC9M5N06', note: 'Year 5 practice' },
  { id: '0-15', top: 15, max: 40, risk: 0, high: 85, code: 'AC9M5N02', note: 'Extension' },
];

/* ---------- helpers ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 10);
const pct = v => (v == null || isNaN(v)) ? '' : Math.round(v * 100) + '%';
const today = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const fmtDate = iso => { if (!iso) return ''; const d = new Date(iso + 'T00:00:00'); return d.toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : '2-digit' }); };
const fmtLong = iso => new Date(iso + 'T00:00:00').toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
const clampNum = (v, lo, hi, d) => { v = Number(v); return isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
const icon = (id, cls = 'i') => `<svg class="${cls}" aria-hidden="true"><use href="#i-${id}"/></svg>`;
const plural = (n, a, b = a + 's') => `${n} ${n === 1 ? a : b}`;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const initials = n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
const hue = n => { let h = 0; for (const ch of String(n)) h = (h * 31 + ch.charCodeAt(0)) % 360; return h; };
const avatar = (n, cls = '') => `<span class="av ${cls}" style="--h:${hue(n)}" aria-hidden="true">${esc(initials(n))}</span>`;

/* ---------- state ---------- */
const newClass = (name = 'My class') => ({ id: uid(), name, teacher: '', year: '5', students: [], quizzes: [], created: Date.now() });
const blank = () => { const c = newClass(); return { v: 2, levels: structuredClone(DEFAULT_LEVELS), classes: [c], activeId: c.id }; };
function normLevels(src) {
  return DEFAULT_LEVELS.map(d => {
    const m = (Array.isArray(src) ? src : []).find(x => x && (x.id === d.id || (d.id === '0-10' && x.id === '0-9'))) || {};
    return { ...d, max: clampNum(m.max, 1, 500, d.max), risk: clampNum(m.risk, 0, 100, d.risk), high: clampNum(m.high, 0, 100, d.high) };
  });
}
function normClass(c, levels) {
  const out = newClass();
  if (!c || typeof c !== 'object') return out;
  out.id = String(c.id || uid()); out.name = String(c.name || c.className || 'My class').slice(0, 60);
  out.teacher = String(c.teacher || '').slice(0, 60); out.year = String(c.year || '5').slice(0, 4); out.created = Number(c.created) || Date.now(); if (c.demo || out.id === 'demo5b' || /\(demo\)\s*$/i.test(out.name)) out.demo = true;
  if (Array.isArray(c.students)) out.students = c.students.filter(x => x && x.id && x.name).slice(0, 300).map(x => ({ id: String(x.id), name: String(x.name).slice(0, 60), group: String(x.group || '').slice(0, 40) }));
  const ids = new Set(out.students.map(x => x.id));
  if (Array.isArray(c.quizzes)) out.quizzes = c.quizzes.map(q => q && q.level === '0-9' ? { ...q, level: '0-10' } : q).filter(q => q && levels.some(l => l.id === q.level)).slice(0, 3000).map(q => {
    const scores = {};
    for (const [k, v] of Object.entries(q.scores || {})) if (ids.has(k) && typeof v === 'number' && isFinite(v) && v >= 0) scores[k] = v;
    return { id: String(q.id || uid()), level: q.level, date: /^\d{4}-\d{2}-\d{2}$/.test(q.date) ? q.date : today(), max: clampNum(q.max, 1, 500, levels.find(l => l.id === q.level).max), created: Number(q.created) || 0, scores };
  });
  return out;
}
function normalise(s) {
  if (!s || typeof s !== 'object') return blank();
  const levels = normLevels(s.levels);
  let classes;
  if (Array.isArray(s.classes)) classes = s.classes.map(c => normClass(c, levels));
  else classes = [normClass({ name: s.className || 'My class', teacher: s.teacher, students: s.students, quizzes: s.quizzes }, levels)];
  if (!classes.length) classes = [newClass()];
  const activeId = classes.some(c => c.id === s.activeId) ? s.activeId : classes[0].id;
  return { v: 2, levels, classes, activeId, demoOff: !!s.demoOff };
}
let memoryOnly = false, lastSaved = null, lastRaw = null;
/* small notes kept beside the gradebook (half-typed quizzes, the last quiz sheet, backup dates) */
const getNote = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } };
const setNote = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } };
function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY) || localStorage.getItem(OLD_KEY); } catch (e) { memoryOnly = true; }
  if (raw) {
    try { const s = normalise(JSON.parse(raw)); lastRaw = raw; return s; }
    catch (e) { try { localStorage.setItem(KEY + '.unread', raw); } catch (x) { /* storage full or blocked */ } } // damaged: keep a copy, don't write over it
  }
  const levels = structuredClone(DEFAULT_LEVELS), k = demoClass(levels);
  return { v: 2, levels, classes: [k], activeId: k.id, demoOff: false };
}
/* demo data is on by default until the teacher turns it off */
function ensureDemo(s) {
  if (s.demoOff || s.classes.some(k => k.demo)) return s;
  const k = demoClass(s.levels);
  s.classes = s.classes.filter(c => c.students.length || c.quizzes.length || c.name !== 'My class');
  s.classes.push(k);
  const active = s.classes.find(c => c.id === s.activeId);
  if (!active || !active.students.length) s.activeId = k.id;
  return s;
}
function save() {
  clearTimeout(saveT); saveT = 0;
  const raw = JSON.stringify(state);
  try { localStorage.setItem(KEY, raw); lastRaw = raw; lastSaved = new Date(); memoryOnly = false; } catch (e) { memoryOnly = true; }
  const el = $('#saved');
  if (el) { el.hidden = false; el.textContent = memoryOnly ? 'Not saved: storage blocked' : 'All changes saved'; }
  updateChrome();
}
/* typing saves a moment later. Leaving the app, or the phone locking, saves straight away */
let saveT = 0, saveThen = null;
const saveSoon = (ms, then = null) => { clearTimeout(saveT); saveThen = then; saveT = setTimeout(flush, ms); };
function flush() { if (!saveT) return; const then = saveThen; saveThen = null; save(); if (then) then(); }
addEventListener('pagehide', flush);
/* the app is open in two tabs: take on what the other one saved, or the next save here would undo it */
function adopt(raw) {
  if (!raw || raw === lastRaw || saveT) return;
  let s; try { s = normalise(JSON.parse(raw)); } catch (e) { return; }
  const mine = state.activeId; state = s; lastRaw = raw;
  if (state.classes.some(c => c.id === mine)) state.activeId = mine; else draft = null;
  render();
}
addEventListener('storage', e => { if (e.key === KEY) adopt(e.newValue); });
document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); else { try { adopt(localStorage.getItem(KEY)); } catch (e) { /* storage blocked */ } } });
/* ask the browser not to clear this data when it tidies up */
const askToKeep = () => { try { navigator.storage?.persist?.().catch(() => {}); } catch (e) { /* not supported */ } };
/* scores live on one device, so nudge for a backup: after the third quiz, then every fortnight there's something new */
function backupDue() {
  const real = state.classes.filter(k => !k.demo && k.quizzes.length), b = getNote(BACKUP); if (!real.length) return false;
  const since = Math.max(b.at || 0, b.later || 0);
  if (!since) return real.reduce((n, k) => n + k.quizzes.length, 0) >= 3;
  return Date.now() - since > 14 * 864e5 && Math.max(...real.flatMap(k => k.quizzes.map(q => q.created || 0))) > (b.at || 0);
}

let state = ensureDemo(load());
const cls = () => state.classes.find(c => c.id === state.activeId) || state.classes[0];
const snapshot = () => JSON.stringify(state);
function restoreSnap(s) { state = normalise(JSON.parse(s)); save(); render(); }

/* ---------- maths ---------- */
const level = id => state.levels.find(l => l.id === id);
const sortQ = (a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.created - b.created;
const quizzesFor = id => cls().quizzes.filter(q => q.level === id).sort(sortQ);
function flagFor(p, lv) { const x = p * 100 + 1e-9; return x < lv.risk ? 'risk' : x >= lv.high ? 'high' : 'track'; }
function stat(sid, lv) {
  const hist = [];
  for (const q of quizzesFor(lv.id)) { const v = q.scores[sid]; if (typeof v === 'number') hist.push({ q, date: q.date, score: v, max: q.max, pct: Math.min(1, v / q.max) }); }
  const n = hist.length;
  if (!n) return { n, hist, flag: 'none' };
  const latest = hist[n - 1], avg = hist.reduce((a, h) => a + h.pct, 0) / n;
  return { n, hist, latest, latestPct: latest.pct, best: Math.max(...hist.map(h => h.pct)), avg, flag: flagFor(latest.pct, lv) };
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
  if (st['0-15'].flag === 'risk') return 'Go back over the 13, 14 and 15 facts before the next extension quiz.';
  if (st['0-15'].flag === 'high') return 'Extend: multi-digit multiplication (AC9M5N06) and factors (AC9M5N02).';
  if (st['0-12'].flag === 'high') return st['0-15'].n ? 'Keep building the 13, 14 and 15 facts.' : 'Ready for the 0-15 extension quiz.';
  return 'Keep practising at the current level.';
}
/* the at-risk level that drives the next step: foundation levels first */
function weakest(st) {
  for (const lv of state.levels) { const x = st[lv.id]; if (x.flag === 'risk') return { lv, x }; }
  return null;
}
/* run fn as if a quiz had not happened yet, for "since the last quiz" comparisons */
function without(qid, fn) { const c = cls(), keep = c.quizzes; c.quizzes = keep.filter(q => q.id !== qid); try { return fn(); } finally { c.quizzes = keep; } }
const qAvg = q => { const v = Object.values(q.scores); return v.length ? v.reduce((a, b) => a + Math.min(1, b / q.max), 0) / v.length : null; };
function everything() {
  const c = cls();
  const all = c.students.map((s, i) => { const st = studentStats(s.id); return { s, i, st, ov: overall(st), next: nextStep(st) }; });
  const lv = {};
  for (const l of state.levels) {
    const counts = { risk: 0, track: 0, high: 0, none: 0 }; let sum = 0, n = 0;
    for (const a of all) { const x = a.st[l.id]; counts[x.flag]++; if (x.n) { sum += x.latestPct; n++; } }
    const qs = quizzesFor(l.id);
    const trend = qs.map(qAvg).filter(v => v != null);
    const avg = n ? sum / n : null;
    lv[l.id] = { counts, avg, flag: avg == null ? 'none' : flagFor(avg, l), trend, quizzes: qs.length, last: qs[qs.length - 1] };
  }
  const counts = { risk: 0, track: 0, high: 0, none: 0 }; all.forEach(a => counts[a.ov]++);
  const latestAll = all.flatMap(a => Object.values(a.st).filter(x => x.n).map(x => x.latestPct));
  const lastQ = c.quizzes.slice().sort(sortQ).pop();
  return { all, lv, counts, avg: latestAll.length ? latestAll.reduce((a, b) => a + b, 0) / latestAll.length : null, lastQ };
}

/* ---------- small pieces ---------- */
const demoOn = () => state.classes.some(k => k.demo);
const poppySwitch = () => `<button type="button" class="switch" role="switch" aria-checked="${Poppy.on}" aria-label="Poppy the dog" data-act="togglePoppy"><span class="sw-track"><i></i></span></button>`;
const demoSwitch = label => `<button type="button" class="switch" role="switch" aria-checked="${demoOn()}" data-act="toggleDemo"><span class="sw-label">${label}</span><span class="sw-track"><i></i></span></button>`;
function delta(d, upIsBad, unit, tail) {
  if (d == null) return `<span class="k-sub">No earlier quiz to compare</span>`;
  if (d === 0) return `<span class="k-sub"><span class="delta flat">No change</span> ${tail}</span>`;
  const good = upIsBad ? d < 0 : d > 0;
  return `<span class="k-sub"><span class="delta ${good ? 'good' : 'bad'}">${d > 0 ? '+' : '-'}${Math.abs(d)} ${unit}${Math.abs(d) === 1 ? '' : 's'}</span> ${tail}</span>`;
}
const badge = f => `<span class="badge ${f}">${FLAG[f]}</span>`;
const pctChip = x => `<span class="pct ${x.flag}">${x.n ? pct(x.latestPct) : 'No score'}</span>`;
function dist(c) {
  const t = c.risk + c.track + c.high + c.none || 1;
  return `<div class="dist" role="img" aria-label="${c.risk} at risk, ${c.track} on track, ${c.high} high performing, ${c.none} not assessed">${['risk', 'track', 'high'].map(k => c[k] ? `<i class="${k}" style="width:${c[k] / t * 100}%"></i>` : '').join('')}</div>`;
}
function spark(vals) {
  if (vals.length < 2) return '<span class="subtle small">Needs 2 quizzes</span>';
  const w = 96, h = 28, n = vals.length, lo = Math.max(0, Math.min(...vals) - .05), hi = Math.min(1, Math.max(...vals) + .05), sp = hi - lo || 1;
  const X = i => 3 + i * (w - 6) / (n - 1), Y = v => h - 3 - (v - lo) / sp * (h - 6);
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" aria-label="Class average trend, latest ${pct(vals[n - 1])}" role="img"><path d="${vals.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join(' ')}"/><circle cx="${X(n - 1).toFixed(1)}" cy="${Y(vals[n - 1]).toFixed(1)}" r="3"/></svg>`;
}
function bars(x, lv) {
  const W = 440, H = 96, pad = 16, n = x.hist.length, bw = Math.min(44, (W - 10) / Math.max(n, 1) - 8);
  const Y = p => H - pad - p * (H - pad - 6);
  let s = `<svg class="bars" viewBox="0 0 ${W} ${H}" role="img" aria-label="${n} scores, latest ${pct(x.latestPct)}">`;
  if (lv.risk) s += `<line class="thr" x1="0" x2="${W}" y1="${Y(lv.risk / 100)}" y2="${Y(lv.risk / 100)}"/>`;
  s += `<line class="thr" x1="0" x2="${W}" y1="${Y(lv.high / 100)}" y2="${Y(lv.high / 100)}"/>`;
  x.hist.forEach((h, i) => { const bx = 6 + i * (bw + 8); s += `<rect class="b-${flagFor(h.pct, lv)}" x="${bx}" y="${Y(h.pct)}" width="${bw}" height="${H - pad - Y(h.pct)}" rx="3"/><text x="${bx + bw / 2}" y="${H - 3}" text-anchor="middle">${fmtDate(h.date).replace(/ \d{2}$/, '')}</text>`; });
  return s + '</svg>';
}
const RANGE = { '0-5': [0, 5], '0-10': [6, 10], '0-12': [11, 12], '0-15': [13, 15] };
function gridArt() {
  const ex = { '0-5': { high: 20, track: 3, risk: 1 }, '0-10': { high: 13, track: 9, risk: 2 }, '0-12': { high: 7, track: 13, risk: 4 }, '0-15': { high: 2, track: 14, none: 8 } };
  const cf = Array.from({ length: 16 }, () => Array(16).fill('none'));
  for (const b of Object.keys(RANGE)) {
    const [lo, hi] = RANGE[b], cells = [], v = ex[b];
    for (let m = lo; m <= hi; m++) { for (let r = 0; r <= m; r++) cells.push([r, m]); for (let c = m - 1; c >= 0; c--) cells.push([m, c]); }
    const order = ['high', 'track', 'risk', 'none'], tot = order.reduce((a, k) => a + (v[k] || 0), 0);
    const raw = order.map(k => (v[k] || 0) / tot * cells.length), n = raw.map(Math.floor);
    raw.map((x, i) => [x - n[i], i]).sort((a, z) => z[0] - a[0]).slice(0, cells.length - n.reduce((a, z) => a + z, 0)).forEach(([, i]) => n[i]++);
    let k = 0; order.forEach((f, i) => { for (let j = 0; j < n[i]; j++) { const [r, c] = cells[k++]; cf[r][c] = f; } });
  }
  const S = 22, O = 20, W = O + 16 * S + 2;
  let h = `<svg class="tgrid" viewBox="0 0 ${W} ${W}" aria-hidden="true">`;
  for (let i = 0; i < 16; i++) { const k = [5, 10, 12, 15].includes(i) ? ' key' : ''; h += `<text class="hd${k}" x="${O + i * S + S / 2}" y="${O / 2}">${i}</text><text class="hd${k}" x="${O / 2}" y="${O + i * S + S / 2}">${i}</text>`; }
  for (let r = 0; r < 16; r++) for (let c = 0; c < 16; c++) h += `<rect class="c ${cf[r][c]}${r === c ? ' d' : ''}" x="${O + c * S}" y="${O + r * S}" width="${S}" height="${S}" rx="4"/><text class="p" x="${O + c * S + S / 2}" y="${O + r * S + S / 2 + .5}">${r * c}</text>`;
  for (const t of [6, 11, 13, 16]) h += `<rect class="band" x="${O}" y="${O}" width="${t * S}" height="${t * S}" rx="6"/>`;
  return h + '</svg>';
}

/* ---------- toast, dialog, menu, drawer ---------- */
let toastT;
function toast(msg, action, kind = 'ok') {
  const t = $('#toast'); t.className = 'toast ' + kind;
  t.innerHTML = `${icon(kind === 'warn' ? 'alert' : 'check')}<span>${esc(msg)}</span>${action ? `<button type="button">${esc(action.label)}</button>` : ''}`;
  if (action) $('button', t).onclick = () => { t.classList.remove('show'); action.fn(); };
  requestAnimationFrame(() => t.classList.add('show')); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), action ? 6500 : 3200);
}
const dlg = $('#dialog');
function openDialog(html) { $('#dialogBody').innerHTML = `<div class="grab" aria-hidden="true"></div><button class="dlg-x btn ghost icon" data-act="closeDialog" aria-label="Close">${icon('x')}</button>${html}`; if (!dlg.open) dlg.showModal(); const f = $('#dialogBody [autofocus]'); if (f) setTimeout(() => f.focus(), 30); }
function closeDialog() { if (dlg.open) dlg.close(); }
dlg.addEventListener('click', e => { if (e.target === dlg) closeDialog(); });
function confirmBox(title, body, yes, danger = true) {
  return new Promise(res => {
    openDialog(`<h2>${esc(title)}</h2><p class="muted">${esc(body)}</p><div class="dlg-actions"><button class="btn secondary" data-x="no">Cancel</button><button class="btn ${danger ? 'danger' : ''}" data-x="yes">${esc(yes)}</button></div>`);
    const body_ = $('#dialogBody');
    let settled = false;
    const done = v => { if (settled) return; settled = true; dlg.removeEventListener('close', onClose); body_.removeEventListener('click', onClick); closeDialog(); res(v); };
    const onClick = e => { const x = e.target.closest('[data-x]'); if (x) done(x.dataset.x === 'yes'); };
    const onClose = () => done(false);
    body_.addEventListener('click', onClick); setTimeout(() => dlg.addEventListener('close', onClose), 0);
  });
}
const menu = $('#menu');
function openMenu(anchor, html) {
  menu.innerHTML = html; menu.hidden = false;
  const r = anchor.getBoundingClientRect(), w = Math.max(240, r.width);
  menu.style.minWidth = w + 'px';
  menu.style.left = Math.max(8, Math.min(innerWidth - menu.offsetWidth - 8, r.left)) + 'px';
  menu.style.top = Math.min(innerHeight - menu.offsetHeight - 8, r.bottom + 6) + 'px';
  setTimeout(() => $('button, a', menu)?.focus(), 10);
}
function closeMenu() { menu.hidden = true; }
document.addEventListener('pointerdown', e => { if (!menu.hidden && !menu.contains(e.target) && !e.target.closest('[data-act="classMenu"]')) closeMenu(); });
const drawer = $('#drawer'), scrim = $('#scrim');
let drawerSid = null, drawerReturn = null;
function openDrawer(sid) {
  drawerSid = sid; drawerReturn = document.activeElement; renderDrawer();
  drawer.classList.add('open'); scrim.classList.add('open'); document.body.style.overflow = 'hidden';
  setTimeout(() => $('[data-act="closeDrawer"]', drawer)?.focus(), 60);
}
function closeDrawer() {
  if (!drawerSid) return;
  drawerSid = null; drawer.classList.remove('open'); scrim.classList.remove('open'); document.body.style.overflow = '';
  drawerReturn?.focus?.();
}
scrim.addEventListener('click', closeDrawer);
document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (!menu.hidden) closeMenu(); else if (drawerSid && !dlg.open) closeDrawer(); } });

/* ---------- pages ---------- */
const view = $('#content');
let page = 'overview', gbLevel = 'all', gbSearch = '', stFilter = 'all', stSearch = '', stSort = 'list', stDir = 1, draft = null;
const head = (title, sub, actions = '') => `<div class="page-head"><div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${actions ? `<div class="actions">${actions}</div>` : ''}</div>`;

function overview() {
  const c = cls();
  if (!c.students.length) {
    view.innerHTML = `<div class="card welcome"><div>
      <h1>Set up ${esc(c.name === 'My class' ? 'your class' : c.name)}</h1>
      <p class="lede">Track 0-5, 0-10, 0-12 and 0-15 times tables quizzes. Every student is flagged as at risk, on track or high performing, with a next step linked to the Australian Curriculum v9.</p>
      <div class="checklist">
        <div class="check done"><span class="dot">${icon('check')}</span><div><b>Class created</b><span>${esc(c.name)}. You can rename it in Settings.</span></div></div>
        <div class="check"><span class="dot">2</span><div><b>Add your students</b><span>Type or paste names, one per line.</span></div></div>
        <div class="check"><span class="dot">3</span><div><b>Enter your first quiz</b><span>Use the gradebook or the quick score entry.</span></div></div>
      </div>
      <div class="row"><button class="btn lg" data-act="addStudents">${icon('plus')}Add students</button><button class="btn secondary lg" data-act="toggleDemo">Turn on demo data</button></div>
      <p class="small subtle" style="margin-top:14px">${icon('lock')} Names and scores stay in this browser on this device. Nothing is uploaded.</p>
    </div><div class="welcome-art">${gridArt()}</div></div>`;
    return;
  }
  const E = everything(), hasQ = c.quizzes.length > 0;
  const sub = `${plural(c.students.length, 'student')} and ${plural(c.quizzes.length, 'quiz', 'quizzes')}${E.lastQ ? `. Last quiz ${fmtLong(E.lastQ.date)}` : ''}.`;
  const risk = E.all.filter(a => a.ov === 'risk').sort((a, b) => { const wa = weakest(a.st), wb = weakest(b.st); return state.levels.indexOf(wa.lv) - state.levels.indexOf(wb.lv) || wa.x.latestPct - wb.x.latestPct; });
  const high = E.all.filter(a => a.ov === 'high');
  const prev = E.lastQ && c.quizzes.length > 1 ? without(E.lastQ.id, everything) : null;
  const lastDelta = prev && prev.avg != null && E.avg != null ? delta(Math.round((E.avg - prev.avg) * 100), false, 'pt', 'since last quiz') : `<span class="k-sub">${E.lastQ ? 'Latest scores, all levels' : 'No scores yet'}</span>`;
  const half = savedDraft(), typed = half ? Object.keys(half.scores).length : 0;
  view.innerHTML = head('Overview', sub, `<a class="btn secondary desktop-only" href="#/report">${icon('print')}Class report</a>`) + `
  ${half ? `<div class="nudge" role="note"><div><b>You have a ${half.level} quiz to finish.</b> ${typed ? `${plural(typed, 'score')} typed in, not saved to the gradebook yet.` : 'It is not saved to the gradebook yet.'}</div><a class="btn sm" href="#/enter">Keep going</a></div>` : ''}
  ${backupDue() ? `<div class="nudge" role="note"><div><b>Back up your scores.</b> They are only on this device, so keep a copy somewhere safe.</div><span class="row"><button class="btn sm" data-act="backup">${icon('download')}Back up</button><button class="btn ghost sm" data-act="backupLater">Later</button></span></div>` : ''}
  ${hasQ ? '' : `<div class="card" style="margin-bottom:16px"><div class="empty"><b>No quizzes yet</b>Enter your first quiz to see flags and averages.<br><a class="btn" href="#/enter">${icon('plus')}Enter scores</a></div></div>`}
  <div class="kpis">
    <a class="card kpi" href="#/students/all"><span class="k-top"><span class="k-label">Students</span><span class="k-icon">${icon('users')}</span></span><span class="k-val">${c.students.length}</span><span class="k-sub">${E.counts.none ? `${E.counts.none} not assessed yet` : 'All assessed'}</span></a>
    <a class="card kpi" href="#/students/risk"><span class="k-top"><span class="k-label">At risk</span><span class="k-icon risk">${icon('alert')}</span></span><span class="k-val">${E.counts.risk}<small>${c.students.length ? Math.round(E.counts.risk / c.students.length * 100) : 0}%</small></span>${delta(prev && E.counts.risk - prev.counts.risk, true, 'student', 'since last quiz')}</a>
    <a class="card kpi" href="#/students/high"><span class="k-top"><span class="k-label">High performing</span><span class="k-icon high">${icon('star')}</span></span><span class="k-val">${E.counts.high}<small>${c.students.length ? Math.round(E.counts.high / c.students.length * 100) : 0}%</small></span>${delta(prev && E.counts.high - prev.counts.high, false, 'student', 'since last quiz')}</a>
    <div class="card kpi"><span class="k-top"><span class="k-label">Class average</span><span class="k-icon">${icon('target')}</span></span><span class="k-val">${E.avg == null ? '<span class="subtle">None</span>' : pct(E.avg)}</span>${lastDelta}</div>
  </div>
  <div class="stack">
    <div class="card">
      <div class="card-head"><div><h2>Results by quiz level</h2><p>Latest score for each student. Select a level to open it in the gradebook.</p></div><div class="legend desktop-only"><span><i style="background:var(--risk)"></i>At risk</span><span><i style="background:var(--track)"></i>On track</span><span><i style="background:var(--high)"></i>High performing</span></div></div>
      <div class="table-wrap desktop-table"><table class="t"><thead><tr><th>Level</th><th>Quizzes</th><th>Class average</th><th style="min-width:200px">Students</th><th>Trend</th><th>Last quiz</th><th></th></tr></thead><tbody>
      ${state.levels.map(l => { const x = E.lv[l.id]; return `<tr class="click" data-go="#/gradebook/${l.id}" tabindex="0"><td class="cell-name">${l.id}<small>${l.note}</small></td><td>${x.quizzes}</td><td><span class="pct ${x.flag}">${x.avg == null ? 'No scores' : pct(x.avg)}</span></td><td>${dist(x.counts)}<div class="small muted" style="margin-top:4px">${x.counts.risk} at risk, ${x.counts.track} on track, ${x.counts.high} high</div></td><td>${spark(x.trend)}</td><td>${x.last ? fmtDate(x.last.date) : '<span class="subtle">None</span>'}</td><td class="chev">${icon('chev')}</td></tr>`; }).join('')}
      </tbody></table></div>
      <div class="mlist list">${state.levels.map(l => { const x = E.lv[l.id]; return `<a class="li" href="#/gradebook/${l.id}"><span class="li-main"><b>${l.id} tables</b><span>${x.counts.risk} at risk, ${x.counts.high} high, ${plural(x.quizzes, 'quiz', 'quizzes')}</span>${dist(x.counts)}</span><span class="pct ${x.flag}">${x.avg == null ? 'None' : pct(x.avg)}</span><span class="chev">${icon('chev')}</span></a>`; }).join('')}</div>
    </div>
    <div class="grid2">
      <div class="card"><div class="card-head"><div><h2>Needs attention</h2><p>Students below the cut-off on at least one quiz.</p></div>${risk.length ? `<a class="btn ghost sm" href="#/students/risk">View all</a>` : ''}</div>
        <div class="list">${risk.length ? risk.slice(0, 8).map(a => { const w = weakest(a.st); return `<button class="li av-li" data-act="student" data-id="${a.s.id}">${avatar(a.s.name)}<span class="li-main"><b>${esc(a.s.name)}</b><span>${esc(a.next)}</span></span><span class="pct risk">${w.lv.id}: ${pct(w.x.latestPct)}</span><span class="chev">${icon('chev')}</span></button>`; }).join('') : `<div class="empty"><b>Nobody at risk</b>${hasQ ? 'Every assessed student is at or above the cut-offs.' : 'Flags appear after the first quiz.'}</div>`}</div></div>
      <div class="card"><div class="card-head"><div><h2>High performing</h2><p>Strong on the Year 5 or extension levels.</p></div>${high.length ? `<a class="btn ghost sm" href="#/students/high">View all</a>` : ''}</div>
        <div class="list">${high.length ? high.slice(0, 8).map(a => { const on = a.st['0-12'].flag === 'high' ? '0-12' : '0-15'; return `<button class="li av-li" data-act="student" data-id="${a.s.id}">${avatar(a.s.name)}<span class="li-main"><b>${esc(a.s.name)}</b><span>${esc(a.next)}</span></span><span class="pct high">${on}: ${pct(a.st[on].latestPct)}</span><span class="chev">${icon('chev')}</span></button>`; }).join('') : `<div class="empty"><b>None yet</b>Students show here when they reach the high performing cut-off on 0-12 or 0-15.</div>`}</div></div>
    </div>
    ${hasQ ? `<div class="card"><div class="card-head"><div><h2>Recent quizzes</h2><p>The latest quizzes across every level.</p></div><a class="btn ghost sm" href="#/gradebook">Open gradebook</a></div>
      <div class="table-wrap"><table class="t"><thead><tr><th>Date</th><th>Level</th><th class="hide-sm">Students</th><th>Class average</th><th class="hide-sm">Below cut-off</th><th></th></tr></thead><tbody>
      ${c.quizzes.slice().sort(sortQ).reverse().slice(0, 6).map(q => { const lv = level(q.level), v = Object.values(q.scores), below = v.filter(x => lv.risk && x / q.max * 100 < lv.risk).length, a = qAvg(q); return `<tr class="click" data-go="#/gradebook/${q.level}" tabindex="0"><td class="nowrap">${fmtDate(q.date)}</td><td><span class="tag" style="margin:0">${q.level}</span></td><td class="hide-sm">${v.length} of ${c.students.length}</td><td>${a == null ? '' : `<span class="pct ${flagFor(a, lv)}">${pct(a)}</span>`}</td><td class="hide-sm">${lv.risk ? below : '<span class="subtle">n/a</span>'}</td><td class="chev">${icon('chev')}</td></tr>`; }).join('')}
      </tbody></table></div></div>` : ''}
  </div>`;
}

function needStudents(title) {
  view.innerHTML = head(title) + `<div class="card"><div class="empty"><b>Add students first</b>Your class list is empty.<br><button class="btn" data-act="addStudents">${icon('plus')}Add students</button></div></div>`;
}

function gradebook(arg) {
  if (arg === 'all' || (arg && level(arg))) gbLevel = arg;
  const c = cls(); if (!c.students.length) return needStudents('Gradebook');
  const E = everything(), all = gbLevel === 'all', lv = all ? null : level(gbLevel);
  const flagOf = a => all ? a.ov : a.st[lv.id].flag;
  const counts = { risk: 0, track: 0, high: 0, none: 0 }; E.all.forEach(a => counts[flagOf(a)]++);
  const q = gbSearch.trim().toLowerCase();
  let rows = E.all.filter(a => (stFilter === 'all' || flagOf(a) === stFilter) && (!q || a.s.name.toLowerCase().includes(q) || a.s.group.toLowerCase().includes(q)));
  const fl = k => `<button class="${stFilter === k ? 'on' : ''}" data-act="stFilter" data-f="${k}" aria-pressed="${stFilter === k}">${k === 'all' ? 'Everyone' : FLAG[k]}<span class="n">${k === 'all' ? c.students.length : counts[k]}</span></button>`;
  view.innerHTML = head('Gradebook', all ? `${plural(c.students.length, 'student')}. Latest result at each level. Pick a level to see and edit every score.` : `Every ${lv.id} quiz. Type straight into the grid to fix a score. Changes save automatically.`, `<button class="btn secondary" data-act="xlsx">${icon('download')}Export</button>`) + `
  <div class="gb-tools">
    <div class="left"><div class="seg" role="tablist" aria-label="View">
      <button role="tab" aria-selected="${all}" class="${all ? 'on' : ''}" data-act="gbLevel" data-l="all">All<span class="desktop-only">&nbsp;levels</span></button>
      ${state.levels.map(l => `<button role="tab" aria-selected="${l.id === gbLevel}" class="${l.id === gbLevel ? 'on' : ''}" data-act="gbLevel" data-l="${l.id}">${l.id}<span class="n">${quizzesFor(l.id).length}</span></button>`).join('')}
    </div></div>
    <div class="right"><label class="search">${icon('search')}<span class="sr">Find a student</span><input type="search" placeholder="Find a student" value="${esc(gbSearch)}" data-input="gbSearch"></label></div>
  </div>
  <div class="gb-tools"><div class="left"><div class="seg desktop-only" aria-label="Filter by status">${['all', 'risk', 'track', 'high', 'none'].map(fl).join('')}</div>
    <label class="sr" for="stFilterSel">Show</label><select id="stFilterSel" class="mobile-only" data-change="stFilter">${['all', 'risk', 'track', 'high', 'none'].map(k => `<option value="${k}"${stFilter === k ? ' selected' : ''}>${k === 'all' ? 'Everyone' : FLAG[k]} (${k === 'all' ? c.students.length : counts[k]})</option>`).join('')}</select></div>
  ${all ? `<div class="right mobile-only"><label class="sr" for="stSort">Sort</label><select id="stSort" data-change="stSort"><option value="list"${stSort === 'list' ? ' selected' : ''}>Class list order</option><option value="name"${stSort === 'name' ? ' selected' : ''}>Name A to Z</option><option value="need"${stSort === 'need' ? ' selected' : ''}>Needs help first</option><option value="high"${stSort === 'high' ? ' selected' : ''}>Highest first</option></select></div>` : ''}</div>
  ${all ? summaryTable(rows) : levelGrid(lv, rows.map(a => a.s))}`;
}
function summaryTable(rows) {
  const avgOf = a => { const v = Object.values(a.st).filter(x => x.n).map(x => x.latestPct); return v.length ? v.reduce((p, z) => p + z, 0) / v.length : -1; };
  const lvVal = (a, id) => a.st[id].n ? a.st[id].latestPct : -1;
  const cmp = {
    name: (a, b) => a.s.name.localeCompare(b.s.name),
    need: (a, b) => ORDER[a.ov] - ORDER[b.ov] || avgOf(a) - avgOf(b),
    high: (a, b) => avgOf(b) - avgOf(a),
    status: (a, b) => ORDER[a.ov] - ORDER[b.ov] || a.s.name.localeCompare(b.s.name),
  }[stSort] || (stSort.startsWith('l:') ? (a, b) => { const x = lvVal(a, stSort.slice(2)), y = lvVal(b, stSort.slice(2)); return x < 0 || y < 0 ? (y - x) * stDir : x - y; } : null); // no score goes last, both ways
  if (cmp) rows = rows.slice().sort((a, b) => cmp(a, b) * stDir);
  const sh = (k, label, extra = '') => `<th class="${extra}" aria-sort="${stSort === k ? (stDir > 0 ? 'ascending' : 'descending') : 'none'}"><button class="sorth${stSort === k ? ' on' : ''}" data-act="sortBy" data-k="${k}">${label}${icon(stSort === k ? 'down' : 'sort', 'i' + (stSort === k && stDir > 0 ? ' flip' : ''))}</button></th>`;
  return `<div class="card">${rows.length ? `
    <div class="table-wrap desktop-table"><table class="t"><thead><tr>${sh('name', 'Student')}${state.levels.map(l => sh('l:' + l.id, l.id, 'c')).join('')}${sh('status', 'Status')}<th class="hide-md">Next step</th><th></th></tr></thead><tbody>
      ${rows.map(a => `<tr class="click" data-act="student" data-id="${a.s.id}" tabindex="0"><td><span class="who">${avatar(a.s.name)}<span class="cell-name">${esc(a.s.name)}${a.s.group ? `<small>${esc(a.s.group)}</small>` : ''}</span></span></td>${state.levels.map(l => `<td class="c">${pctChip(a.st[l.id])}</td>`).join('')}<td>${badge(a.ov)}</td><td class="hide-md next">${esc(a.next)}</td><td class="chev">${icon('chev')}</td></tr>`).join('')}
    </tbody></table></div>
    <div class="mlist">${rows.map(a => `<button class="mrow" data-act="student" data-id="${a.s.id}"><span class="nm">${avatar(a.s.name, 'sm')}<span>${esc(a.s.name)}</span></span>${badge(a.ov)}<span class="mp">${state.levels.map(l => { const x = a.st[l.id]; return `<span class="${x.flag}"><small>${l.id}</small>${x.n ? pct(x.latestPct) : '·'}</span>`; }).join('')}</span></button>`).join('')}</div>`
  : `<div class="empty"><b>No matching students</b>Try another filter or search.</div>`}</div>`;
}
function levelGrid(lv, rows) {
  const qs = quizzesFor(lv.id);
  const info = `<div class="lvinfo"><b>${lv.id} tables</b><span>${lv.note}, ${lv.code}</span><span>${lv.risk ? `At risk below ${lv.risk}%` : 'Never flags at risk'}</span><span>High performing from ${lv.high}%</span><span class="lvlegend"><i class="risk"></i>At risk<i class="track"></i>On track<i class="high"></i>High</span></div>`;
  if (!qs.length) return info + `<div class="card gb-empty"><b>No ${lv.id} quizzes yet</b><span class="muted">Enter scores for a ${lv.id} quiz and they will show here.</span><a class="btn" href="#/enter" style="margin-top:8px">${icon('plus')}Enter ${lv.id} scores</a></div>`;
  return info + `<div class="gb" id="gb"><table class="grid" aria-label="${lv.id} quiz scores">
    <thead><tr><th class="sticky namecell" scope="col">Student</th>${qs.map((x, i) => `<th scope="col"><button class="qhead" data-act="editQuiz" data-id="${x.id}" title="Edit or delete this quiz"><small>Quiz ${i + 1}</small><b>${fmtDate(x.date)}</b><span>out of ${x.max}</span></button></th>`).join('')}<th class="sum" scope="col">Latest</th><th class="sum" scope="col">Best</th><th class="sum" scope="col">Average</th><th class="sum" scope="col">Status</th></tr></thead>
    <tbody>${rows.map(s => { const x = stat(s.id, lv); return `<tr data-sid="${s.id}"><th class="sticky namecell" scope="row"><button class="namebtn" data-act="student" data-id="${s.id}">${avatar(s.name, 'sm')}<span>${esc(s.name)}</span></button></th>${qs.map(qq => { const v = qq.scores[s.id]; return `<td class="${typeof v === 'number' ? flagFor(Math.min(1, v / qq.max), lv) : ''}"><input class="cellin" type="text" inputmode="numeric" autocomplete="off" enterkeyhint="next" aria-label="${esc(s.name)}, ${fmtDate(qq.date)}" data-q="${qq.id}" data-s="${s.id}" value="${typeof v === 'number' ? v : ''}" placeholder="Away"></td>`; }).join('')}${sumCells(x)}</tr>`; }).join('') || `<tr><td class="namecell" colspan="${qs.length + 5}">No students match.</td></tr>`}</tbody>
    <tfoot><tr><td class="sticky namecell">Class average</td>${qs.map(qq => `<td data-foot="${qq.id}">${colAvg(qq)}</td>`).join('')}<td class="sum" id="footLatest">${pct(classLatest(lv))}</td><td class="sum"></td><td class="sum"></td><td class="sum"></td></tr></tfoot>
  </table></div>
  <div class="gb-help desktop-only"><span><kbd>Enter</kbd> next student</span><span><kbd>Tab</kbd> next quiz</span><span>Paste a column straight from Excel</span><span>Select a date to edit or delete a quiz</span></div>`;
}
function sumCells(x) { return `<td class="sum" data-sum="latest">${x.n ? `<span class="pct ${x.flag}">${pct(x.latestPct)}</span>` : '<span class="subtle">·</span>'}</td><td class="sum" data-sum="best">${x.n ? pct(x.best) : ''}</td><td class="sum" data-sum="avg">${x.n ? pct(x.avg) : ''}</td><td class="sum" data-sum="flag">${badge(x.flag)}</td>`; }
function colAvg(q) { const a = qAvg(q); return a == null ? '<span class="subtle">·</span>' : `${pct(a)} <span class="subtle">(${Object.keys(q.scores).length})</span>`; }
function classLatest(lv) { const v = cls().students.map(s => stat(s.id, lv)).filter(x => x.n).map(x => x.latestPct); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; }
function cellInput(inp) {
  const q = cls().quizzes.find(x => x.id === inp.dataset.q); if (!q) return;
  const td = inp.parentElement, raw = inp.value.trim(), lv = level(q.level);
  td.className = ''; inp.title = '';
  if (raw === '') delete q.scores[inp.dataset.s];
  else {
    const v = Number(raw);
    if (!/^\d+(\.\d+)?$/.test(raw) || v > q.max) { td.className = 'bad'; inp.title = `Enter a score from 0 to ${q.max}`; return; } // the score that was there stays until this one makes sense
    else { q.scores[inp.dataset.s] = v; td.className = flagFor(Math.min(1, v / q.max), lv); }
  }
  const tr = inp.closest('tr'), x = stat(inp.dataset.s, lv);
  $$('td.sum', tr).forEach(t => t.remove()); tr.insertAdjacentHTML('beforeend', sumCells(x));
  const f = $(`td[data-foot="${q.id}"]`); if (f) f.innerHTML = colAvg(q);
  const fl = $('#footLatest'); if (fl) fl.textContent = pct(classLatest(lv));
  saveSoon(250);
}
/* leaving a cell with something that isn't a score puts back what was there */
function cellSettle(inp) {
  const q = cls().quizzes.find(x => x.id === inp.dataset.q); if (!q || !inp.parentElement.classList.contains('bad')) return;
  const typed = inp.value.trim(), kept = q.scores[inp.dataset.s];
  inp.value = kept ?? ''; cellInput(inp);
  toast(`${typed.slice(0, 12)} is not a score out of ${q.max}. ${kept == null ? 'Nothing was saved.' : `Kept ${kept}.`}`, null, 'warn');
}
function gridMove(inp, dr, dc) {
  const tr = inp.closest('tr'), rows = $$('#gb tbody tr'), r = rows.indexOf(tr), cols = $$('.cellin', tr), c = cols.indexOf(inp);
  const nr = rows[r + dr], target = nr ? $$('.cellin', nr)[c + dc] : null;
  const t2 = dr === 0 ? cols[c + dc] : target;
  if (t2) { t2.focus(); t2.select(); return true; }
  return false;
}
function gridPaste(inp, text) {
  const lines = text.replace(/\r/g, '').split('\n'); if (lines[lines.length - 1] === '') lines.pop();
  const rows = $$('#gb tbody tr'), r0 = rows.indexOf(inp.closest('tr')), c0 = $$('.cellin', inp.closest('tr')).indexOf(inp);
  const snap = snapshot(); let n = 0, skipped = 0;
  lines.forEach((line, i) => line.split('\t').forEach((cell, j) => {
    const tr = rows[r0 + i]; if (!tr) return; const target = $$('.cellin', tr)[c0 + j]; if (!target) return;
    const q = cls().quizzes.find(x => x.id === target.dataset.q), raw = cell.trim();
    if (raw === '') { delete q.scores[target.dataset.s]; return; }
    const v = Number(raw); if (!isFinite(v) || v < 0 || v > q.max) { skipped++; return; }
    q.scores[target.dataset.s] = v; n++;
  }));
  save(); gradebook();
  toast(`Pasted ${plural(n, 'score')}${skipped ? `, skipped ${skipped} that were not valid` : ''}.`, { label: 'Undo', fn: () => restoreSnap(snap) });
}

function renderDrawer() {
  const c = cls(), s = c.students.find(x => x.id === drawerSid); if (!s) { closeDrawer(); return; }
  const st = studentStats(s.id), ov = overall(st), next = nextStep(st);
  drawer.innerHTML = `<div class="drawer-head"><div class="dh-who">${avatar(s.name, 'lg')}<div><h2 id="drawerTitle">${esc(s.name)}</h2><div class="small muted" style="margin:2px 0 8px">${esc(c.name)}${s.group ? `, ${esc(s.group)}` : ''}</div>${badge(ov)}</div></div><button class="btn ghost icon" data-act="closeDrawer" aria-label="Close">${icon('x')}</button></div>
  <div class="drawer-body">
    ${next ? `<div class="callout"><b>Suggested next step</b>${esc(next)}</div>` : '<div class="callout"><b>No scores yet</b>Enter a quiz to see this student\'s results.</div>'}
    ${state.levels.map(l => { const x = st[l.id]; return `<section class="lvcard" aria-label="${l.id} tables"><div class="lvcard-top"><h3>${l.id} tables <span class="subtle small">${l.note}</span></h3>${badge(x.flag)}</div>
      ${x.n ? `<div class="lvstats"><div><b>${pct(x.latestPct)}</b><span>Latest, ${x.latest.score}/${x.latest.max}</span></div><div><b>${pct(x.best)}</b><span>Best</span></div><div><b>${pct(x.avg)}</b><span>Average of ${x.n}</span></div></div>${bars(x, l)}<div class="small subtle" style="margin-top:4px">Dashed lines: ${l.risk ? `at risk below ${l.risk}%, ` : ''}high performing from ${l.high}%.</div>` : '<p class="small muted">No scores yet.</p>'}</section>`; }).join('')}
    <section class="lvcard"><h3 style="margin-bottom:10px">Student details</h3><div style="display:grid;gap:10px"><label class="field">Name<input type="text" value="${esc(s.name)}" data-input="sName"></label><label class="field">Group<span class="hint">Optional, for example a maths group.</span><input type="text" value="${esc(s.group)}" data-input="sGroup"></label><button class="btn secondary" data-act="delStudent" data-id="${s.id}" style="justify-self:start;color:var(--risk)">${icon('trash')}Remove from class</button></div></section>
  </div>`;
}

/* a half-typed quiz is kept for each class, so a refresh, a locked phone or a flat battery doesn't lose it */
const hasWork = d => !!d && !d.id && (Object.values(d.scores).some(v => String(v).trim() !== '') || Object.keys(d.away).length > 0);
function keepDraft() {
  if (draft && draft.id) return;
  const all = getNote(DRAFT), id = state.activeId;
  if (hasWork(draft)) all[id] = draft; else delete all[id];
  for (const k of Object.keys(all)) if (!state.classes.some(c => c.id === k)) delete all[k];
  setNote(DRAFT, all);
}
function savedDraft() {
  const d = getNote(DRAFT)[state.activeId], lv = d && level(d.level); if (!lv) return null;
  const scores = {}, away = {};
  for (const s of cls().students) { const v = String(d.scores?.[s.id] ?? '').trim(); if (d.away?.[s.id]) away[s.id] = true; else if (v) scores[s.id] = v.slice(0, 8); }
  const out = { id: null, level: lv.id, date: /^\d{4}-\d{2}-\d{2}$/.test(d.date) ? d.date : today(), max: clampNum(d.max, 1, 500, lv.max), scores, away };
  return hasWork(out) ? out : null;
}
function enter(arg) {
  const c = cls(); if (!c.students.length) return needStudents('Enter scores');
  if (arg && (!draft || draft.id !== arg)) { const q = c.quizzes.find(x => x.id === arg); if (q) draft = { id: q.id, level: q.level, date: q.date, max: q.max, scores: Object.fromEntries(Object.entries(q.scores).map(([k, v]) => [k, String(v)])), away: Object.fromEntries(c.students.filter(s => typeof q.scores[s.id] !== 'number').map(s => [s.id, true])) }; }
  if (!arg && draft && draft.id) draft = null;
  if (!draft) draft = savedDraft();
  if (!draft) { const l0 = level(gbLevel) ? gbLevel : '0-5'; draft = { id: null, level: l0, date: today(), max: level(l0).max, scores: {}, away: {} }; }
  const lv = level(draft.level);
  view.innerHTML = head(draft.id ? 'Edit quiz scores' : 'Enter scores', 'Pick the quiz, then give every student a score or tap Away.') + `
  <div class="card">
    <div class="qe-head">
      <div class="levelpick" role="radiogroup" aria-label="Quiz level">${state.levels.map(l => `<button class="lvl${l.id === lv.id ? ' on' : ''}" role="radio" aria-checked="${l.id === lv.id}" data-act="qeLevel" data-l="${l.id}"><b>${l.id}</b><span>out of ${l.max}</span></button>`).join('')}</div>
      <div class="qe-row"><label class="field">Quiz date<input type="date" value="${draft.date}" data-input="qeDate"></label><label class="field">Marked out of<input type="number" inputmode="numeric" min="1" max="500" value="${draft.max}" data-input="qeMax"></label></div>
    </div>
    <div class="qe-list">${c.students.map((s, i) => { const away = !!draft.away[s.id]; return `<div class="qe-item${away ? ' away' : ''}" data-sid="${s.id}"><label for="qe${i}">${avatar(s.name, 'sm')}<span>${esc(s.name)}</span></label><input id="qe${i}" type="text" inputmode="numeric" autocomplete="off" enterkeyhint="${i === c.students.length - 1 ? 'done' : 'next'}" placeholder="${away ? 'Away' : 'Score'}" value="${away ? '' : esc(draft.scores[s.id] ?? '')}"${away ? ' disabled' : ''} data-input="qeScore" aria-label="${esc(s.name)} score"><button type="button" class="awaybtn" data-act="qeAway" aria-pressed="${away}">Away</button><span class="pct none" data-pc></span></div>`; }).join('')}</div>
  </div>
  <div class="savebar"><span id="qeInfo"></span><div style="display:flex;gap:8px">${draft.id ? '<a class="btn ghost" style="color:#fff" href="#/gradebook">Cancel</a>' : '<button class="btn ghost" style="color:#fff" data-act="qeClear" id="qeClear" hidden>Clear</button>'}<button class="btn brand" data-act="qeSave">${draft.id ? 'Save changes' : 'Save quiz'}</button></div></div>`;
  $$('.qe-item').forEach(qeRow); qeInfo();
}
function qeRow(row) {
  const inp = $('input', row), pc = $('[data-pc]', row), raw = inp.value.trim(), lv = level(draft.level);
  inp.classList.remove('bad'); pc.className = 'pct none'; pc.textContent = '';
  if (row.classList.contains('away') || raw === '') return;
  const v = Number(raw);
  if (!/^\d+(\.\d+)?$/.test(raw) || v > draft.max) { inp.classList.add('bad'); pc.className = 'pct risk'; pc.textContent = `Max ${draft.max}`; return; }
  const p = v / draft.max; pc.className = 'pct ' + flagFor(p, lv); pc.textContent = pct(p);
}
function qeCounts() { const c = cls(); let n = 0, a = 0; for (const s of c.students) { if (draft.away[s.id]) a++; else if (String(draft.scores[s.id] ?? '').trim() !== '') n++; } return { n, a, left: c.students.length - n - a }; }
function qeInfo() { const k = qeCounts(), el = $('#qeInfo'); if (el) el.textContent = `${k.n} scored, ${k.a} away${k.left ? `, ${k.left} to go` : ''}`; const cl = $('#qeClear'); if (cl) cl.hidden = !hasWork(draft); }
function qeAway(row) {
  const sid = row.dataset.sid, on = !draft.away[sid], inp = $('input', row);
  if (on) { draft.away[sid] = true; delete draft.scores[sid]; inp.value = ''; inp.disabled = true; inp.placeholder = 'Away'; }
  else { delete draft.away[sid]; inp.disabled = false; inp.placeholder = 'Score'; }
  row.classList.toggle('away', on); $('.awaybtn', row).setAttribute('aria-pressed', on);
  qeRow(row); qeInfo(); keepDraft();
  if (!on) inp.focus(); else { const all = $$('.qe-item input:not([disabled])'), nx = all.find(x => x.compareDocumentPosition(inp) & Node.DOCUMENT_POSITION_PRECEDING); if (nx && !nx.value) nx.focus({ preventScroll: true }); }
}
async function qeSave() {
  const c = cls(), scores = {}; let bad = false;
  for (const s of c.students) { if (draft.away[s.id]) continue; const raw = String(draft.scores[s.id] ?? '').trim(); if (raw === '') continue; const v = Number(raw); if (!/^\d+(\.\d+)?$/.test(raw) || v > draft.max) { bad = true; continue; } scores[s.id] = v; }
  if (bad) { toast(`Fix the scores marked in red. Each must be from 0 to ${draft.max}.`, null, 'warn'); $('.qe-item input.bad')?.focus(); return; }
  if (!Object.keys(scores).length) { toast('Enter at least one score before saving.', null, 'warn'); return; }
  const left = qeCounts().left;
  if (left && !(await confirmBox(`${plural(left, 'student has', 'students have')} no score`, 'Mark them as away and save the quiz? You can add their scores later in the gradebook.', 'Mark away and save', false))) return;
  let id = draft.id;
  if (id) { const q = c.quizzes.find(x => x.id === id); Object.assign(q, { level: draft.level, date: draft.date, max: draft.max, scores }); }
  else { id = uid(); c.quizzes.push({ id, level: draft.level, date: draft.date, max: draft.max, created: Date.now(), scores }); }
  const lvId = draft.level, was = draft.id; draft = null; if (!was) keepDraft(); save();
  const risk = c.students.filter(s => stat(s.id, level(lvId)).flag === 'risk').length;
  toast(`${was ? 'Changes saved' : `${lvId} quiz saved`}. ${risk ? `${risk} at risk on ${lvId}.` : `Nobody at risk on ${lvId}.`}`, { label: 'View in gradebook', fn: () => { gbLevel = lvId; location.hash = '#/gradebook/' + lvId; } });
  location.hash = '#/overview';
}

const lastBackup = () => { const at = getNote(BACKUP).at; return at ? `Last backup: ${new Date(at).toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric' })}.` : 'No backup made on this device yet.'; };
function reports() {
  const c = cls();
  const tile = (ic, title, body, btns) => `<div class="card tile"><span class="ic">${icon(ic)}</span><h2>${title}</h2><p>${body}</p><div class="row">${btns}</div></div>`;
  view.innerHTML = head('Reports &amp; export', `Print, download or back up ${esc(c.name)}.`) + `<div class="tiles">
    ${tile('quiz', 'Quiz sheet', 'Make a times tables quiz to print, with an answer page to mark from.', `<a class="btn" href="#/quiz">Make a quiz</a>`)}
    ${tile('print', 'Class report', 'A printable summary of flags, averages and next steps. Print it or save it as a PDF.', `<a class="btn" href="#/report">Open report</a>`)}
    ${tile('sheet', 'Excel workbook', 'A class summary plus every quiz at every level, ready for Excel.', `<button class="btn" data-act="xlsx">${icon('download')}Download .xlsx</button>`)}
    ${tile('report', 'CSV summary', 'One row per student with latest scores and status, for other school systems.', `<button class="btn secondary" data-act="csv">${icon('download')}Download .csv</button>`)}
    ${tile('sheet', 'Blank Excel tracker', 'The standalone spreadsheet version with the same flags and curriculum links.', `<a class="btn secondary" href="Year-5-Multiplication-Quiz-Tracker.xlsx" download>${icon('download')}Download</a>`)}
    ${tile('lock', 'Back up and restore', `Save every class to a file, or restore from one. ${lastBackup()}`, `<button class="btn secondary" data-act="backup">${icon('download')}Back up</button><button class="btn secondary" data-act="restore">${icon('upload')}Restore</button>`)}
    ${tile('link', 'Move to another device', 'Create a private link that loads this class on your laptop, phone or a co-teacher\'s device.', `<button class="btn secondary" data-act="shareData">Create class link</button>`)}
  </div><input type="file" id="restoreFile" accept="application/json,.json" hidden>`;
}
function report() {
  const c = cls(); if (!c.students.length) return needStudents('Class report');
  const E = everything(), rows = E.all.slice().sort((a, b) => ORDER[a.ov] - ORDER[b.ov] || a.s.name.localeCompare(b.s.name));
  view.innerHTML = `<div class="page-head no-print"><div><a class="linkbtn" href="#/reports">Reports &amp; export</a><h1 style="margin-top:4px">Class report</h1></div><div class="actions"><button class="btn" data-act="print">${icon('print')}Print or save PDF</button></div></div>
  <article class="report">
    <h1>${esc(c.name)}: times tables report</h1>
    <div class="rmeta">${c.teacher ? esc(c.teacher) + '. ' : ''}Prepared ${fmtLong(today())}. ${plural(c.students.length, 'student')}, ${plural(c.quizzes.length, 'quiz', 'quizzes')}.</div>
    <div class="rkpis"><div><b>${E.counts.risk}</b><span>At risk</span></div><div><b>${E.counts.track}</b><span>On track</span></div><div><b>${E.counts.high}</b><span>High performing</span></div><div><b>${E.avg == null ? 'None' : pct(E.avg)}</b><span>Class average</span></div></div>
    <h2>By quiz level</h2>
    <div class="table-wrap"><table class="t"><thead><tr><th>Level</th><th>Quizzes</th><th>Class average</th><th>At risk</th><th>On track</th><th>High performing</th><th>Not assessed</th></tr></thead><tbody>${state.levels.map(l => { const x = E.lv[l.id]; return `<tr><td><b>${l.id}</b> <span class="muted small">${l.note}</span></td><td>${x.quizzes}</td><td>${x.avg == null ? '' : pct(x.avg)}</td><td>${x.counts.risk}</td><td>${x.counts.track}</td><td>${x.counts.high}</td><td>${x.counts.none}</td></tr>`; }).join('')}</tbody></table></div>
    <h2>Students</h2>
    <div class="table-wrap"><table class="t"><thead><tr><th>Student</th>${state.levels.map(l => `<th>${l.id}</th>`).join('')}<th>Status</th><th>Next step</th></tr></thead><tbody>${rows.map(a => `<tr><td><b>${esc(a.s.name)}</b></td>${state.levels.map(l => `<td>${a.st[l.id].n ? pct(a.st[l.id].latestPct) : ''}</td>`).join('')}<td>${FLAG[a.ov]}</td><td class="small">${esc(a.next)}</td></tr>`).join('')}</tbody></table></div>
    <p class="small muted" style="margin-top:16px">Flags use each student's latest score. Cut-offs: ${state.levels.map(l => `${l.id} at risk below ${l.risk ? l.risk + '%' : 'n/a'}, high from ${l.high}%`).join('; ')}. Linked to the Australian Curriculum v9.0 (ACARA, CC BY 4.0).</p>
  </article>`;
}

/* ---------- quiz sheets ---------- */
const quizSize = l => Math.min(100, l.max), quizCode = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random() * 24)]).join('');
let qz = null;
function openQuiz() {
  const q = getNote(QUIZ), l = level(q.level) || level(gbLevel) || level('0-10');
  return { level: l.id, n: clampNum(q.n || quizSize(l), 5, 100, 50), div: !!q.div, code: /^[A-Z]{4}$/.test(q.code) ? q.code : quizCode() };
}
/* the same code always gives the same questions, so a reprint still matches its answer page */
function questions({ level: id, n, div, code }) {
  let seed = 7; for (const ch of `${id} ${n} ${code}`) seed = Math.imul(seed ^ ch.charCodeAt(0), 2654435761) >>> 0;
  const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const deal = (pool, k) => { const out = []; while (out.length < k) out.push(...mix(pool.slice()).slice(0, k - out.length)); return out; };
  const top = level(id).top, easy = [], rest = []; // a few 0s and 1s, not a page of them
  for (let a = 0; a <= top; a++) for (let b = 0; b <= top; b++) (a < 2 || b < 2 ? easy : rest).push([a, b]);
  const few = Math.round(n * (top <= 5 ? .2 : .1)), list = mix([...deal(easy, few), ...deal(rest, n - few)]);
  const same = (x, y) => x && y && Math.min(...x) === Math.min(...y) && Math.max(...x) === Math.max(...y);
  for (let i = 1; i < n; i++) if (same(list[i], list[i - 1])) { // the same fact never comes twice in a row
    for (let k = 1; k < n; k++) { const j = (i + k) % n, a = list[i], b = list[j]; if (same(b, list[i - 1]) || same(b, list[i + 1]) || same(a, list[j - 1]) || same(a, list[j + 1])) continue; list[i] = b; list[j] = a; break; }
  }
  return list.map(([a, b], i) => div && i % 3 === 2 && (a || b) ? (a ? { q: `${a * b} ÷ ${a}`, a: b } : { q: `0 ÷ ${b}`, a: 0 }) : { q: `${a} × ${b}`, a: a * b });
}
function sheet(list, marks) {
  const cols = qz.n > 60 ? 5 : qz.n > 30 ? 4 : qz.n > 12 ? 3 : 2, rows = Math.ceil(qz.n / cols), size = { 2: 1.7, 3: 1.35, 4: 1.02, 5: .8 }[cols];
  return `<div class="paper"><section class="sheet${marks ? ' marks' : ''}" style="--rows:${rows};--cols:${cols};--size:${size}em" aria-label="${marks ? 'Answer page' : 'Quiz page'}">
    <header><b>Times tables quiz: ${qz.level}</b><span>${marks ? 'Answers' : 'Quiz'} ${qz.code}</span></header>
    ${marks ? '<p class="who">For the teacher. Match the four letters to the quiz page.</p>' : `<p class="who"><span class="nm">Name</span><span class="dt">Date</span><span class="sc">Score<em>/ ${qz.n}</em></span></p>`}
    <ol>${list.map((x, i) => `<li><small>${i + 1}</small><span>${x.q} =</span><i>${marks ? x.a : ''}</i></li>`).join('')}</ol></section></div>`;
}
function quiz() {
  qz ||= openQuiz(); setNote(QUIZ, qz);
  const list = questions(qz), sizes = [...new Set([10, 20, 30, 40, 50, 60, 80, 100, qz.n, quizSize(level(qz.level))])].sort((a, b) => a - b);
  view.innerHTML = head('Make a quiz', 'Pick a level, then print. The second page has the answers.').replace('"page-head"', '"page-head no-print"') + `
  <div class="card no-print" style="margin-bottom:16px"><div class="qe-head">
    <div class="levelpick" role="radiogroup" aria-label="Quiz level">${state.levels.map(l => `<button class="lvl${l.id === qz.level ? ' on' : ''}" role="radio" aria-checked="${l.id === qz.level}" data-act="qzLevel" data-l="${l.id}"><b>${l.id}</b><span>${l.note}</span></button>`).join('')}</div>
    <div class="qz-row"><label class="field">Questions<select id="qzN" data-change="qzN">${sizes.map(x => `<option value="${x}"${x === qz.n ? ' selected' : ''}>${x}</option>`).join('')}</select></label>
      <button type="button" class="switch" role="switch" aria-checked="${qz.div}" data-act="qzDiv"><span class="sw-track"><i></i></span><span>Include division</span></button></div>
    <div class="qz-go"><button class="btn brand" data-act="print">${icon('print')}Print quiz</button><button class="btn secondary" data-act="qzNew">${icon('shuffle')}New questions</button>${cls().students.length ? `<button class="btn ghost" data-act="qzEnter">${icon('pen')}Enter the scores</button>` : ''}</div>
  </div></div>
  <div class="papers">${sheet(list)}${sheet(list, true)}</div>`;
}

function settings() {
  const c = cls();
  view.innerHTML = head('Settings', 'Class details, flag cut-offs and your data.') + `<div class="settings">
  <nav class="snav" aria-label="Settings sections"><a href="#s-class">Class details</a><a href="#s-classes">Classes</a><a href="#s-flags">Flag cut-offs</a><a href="#s-data">Data and privacy</a><a href="#s-about">About</a></nav>
  <div class="stack">
    <section class="card" id="s-class"><div class="card-head"><div><h2>Class details</h2><p>Shown on reports and exports.</p></div></div><div class="card-body form3">
      <label class="field">Class name<input type="text" value="${esc(c.name)}" data-input="cName"></label>
      <label class="field">Teacher<input type="text" value="${esc(c.teacher)}" placeholder="Ms Nguyen" data-input="cTeacher"></label>
      <label class="field">Year level<select data-change="cYear">${['3', '4', '5', '6'].map(y => `<option${c.year === y ? ' selected' : ''}>${y}</option>`).join('')}</select></label>
    </div></section>
    <section class="card" id="s-classes"><div class="card-head"><div><h2>Classes</h2><p>Keep several classes on this device and switch between them.</p></div><button class="btn secondary sm" data-act="newClass">${icon('plus')}New class</button></div>
      <div class="list classlist">${state.classes.map(k => `<div class="li" style="cursor:default"><span class="li-main"><b>${esc(k.name)}${k.id === c.id ? ' <span class="badge track" style="margin-left:6px">Current</span>' : ''}</b><span>${plural(k.students.length, 'student')}, ${plural(k.quizzes.length, 'quiz', 'quizzes')}</span></span><span style="display:flex;gap:6px">${k.id === c.id ? '' : `<button class="btn secondary sm" data-act="switchClass" data-id="${k.id}">Switch</button>`}<button class="btn ghost sm" data-act="delClass" data-id="${k.id}" aria-label="Delete ${esc(k.name)}">${icon('trash')}</button></span></div>`).join('')}</div></section>
    <section class="card" id="s-flags"><div class="card-head"><div><h2>Flag cut-offs</h2><p>Applies to every class. Earlier-year facts get a higher bar. 0-15 is extension, so it never flags at risk unless you set a number.</p></div><button class="btn ghost sm" data-act="resetLevels">Reset</button></div>
      <div class="table-wrap lvtable"><table class="t"><thead><tr><th>Level</th><th>Curriculum</th><th>Usually out of</th><th>At risk below (%)</th><th>High performing from (%)</th></tr></thead><tbody>${state.levels.map(l => `<tr data-l="${l.id}"><td class="cell-name">${l.id}<small>${l.note}</small></td><td class="small muted">${l.code}</td><td><input type="number" inputmode="numeric" min="1" max="500" value="${l.max}" data-input="lMax" aria-label="${l.id} usually out of"></td><td><input type="number" inputmode="numeric" min="0" max="100" value="${l.risk}" data-input="lRisk" aria-label="${l.id} at risk below"></td><td><input type="number" inputmode="numeric" min="0" max="100" value="${l.high}" data-input="lHigh" aria-label="${l.id} high performing from"></td></tr>`).join('')}</tbody></table></div>
      <div class="card-body lvrows">${state.levels.map(l => `<div class="lvrow" data-l="${l.id}"><b>${l.id} <span class="small muted">${l.note}</span></b><label>Out of<input type="number" inputmode="numeric" value="${l.max}" data-input="lMax"></label><label>At risk below %<input type="number" inputmode="numeric" value="${l.risk}" data-input="lRisk"></label><label>High from %<input type="number" inputmode="numeric" value="${l.high}" data-input="lHigh"></label></div>`).join('')}</div></section>
    <section class="card" id="s-data"><div class="card-head"><div><h2>Data and privacy</h2><p>Everything is stored in this browser on this device. Nothing is sent to a server.</p></div></div><div class="card-body stack">
      <dl class="kv"><dt>Stored</dt><dd>${memoryOnly ? 'Not saved: this browser is blocking storage. Back up before closing the tab.' : 'This browser, this device'}</dd><dt>Classes</dt><dd>${state.classes.length}</dd><dt>Last saved</dt><dd>${lastSaved ? lastSaved.toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit' }) : 'Not changed this session'}</dd><dt>Backup</dt><dd>${lastBackup()}</dd></dl>
      <div class="row" style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn secondary" data-act="backup">${icon('download')}Back up</button><button class="btn secondary" data-act="restore">${icon('upload')}Restore</button>${demoSwitch('Demo data')}<button class="btn secondary" style="color:var(--risk)" data-act="wipe">${icon('trash')}Delete all data</button></div>
      <input type="file" id="restoreFile" accept="application/json,.json" hidden>
    </div></section>
    <section class="card" id="s-about"><div class="card-head"><div><h2>About</h2></div></div><div class="card-body"><dl class="kv"><dt>Version</dt><dd>${esc(window.APP_VERSION || 'dev')}</dd><dt>Curriculum</dt><dd><a href="#/help">Australian Curriculum v9 links</a></dd><dt>Source</dt><dd><a href="${REPO_URL}" target="_blank" rel="noopener">GitHub</a></dd></dl></div></section>
  </div></div>`;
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
function help() {
  view.innerHTML = head('Help &amp; curriculum', 'How the tracker works, and how each quiz level links to the Australian Curriculum v9.') + `<div class="stack">
    <div class="steps3">
      <div class="card"><span class="num">1</span><h2>Add your students</h2><p class="muted small">Press Add students in the side menu, or under More on a phone. Paste a whole class list at once.</p></div>
      <div class="card"><span class="num">2</span><h2>Enter scores</h2><p class="muted small">Type into the gradebook like a spreadsheet, or use Enter scores for a quick list. Blank means away.</p></div>
      <div class="card"><span class="num">3</span><h2>Act on the flags</h2><p class="muted small">Overview shows who needs attention. Each student has a next step linked to the curriculum.</p></div>
    </div>
    <div class="card"><div class="card-head"><div><h2>How flags work</h2><p>Each flag uses the student's latest score at that level. Change the cut-offs in Settings.</p></div></div>
      <div class="table-wrap"><table class="t"><thead><tr><th>Level</th><th>At risk</th><th>High performing</th><th>Why</th></tr></thead><tbody>${state.levels.map(l => `<tr><td class="cell-name">${l.id}</td><td>${l.risk ? `Below ${l.risk}%` : 'Never (extension)'}</td><td>${l.high}% or more</td><td class="small muted">${l.note}</td></tr>`).join('')}</tbody></table></div>
      <div class="card-body small muted" style="padding-top:12px">Overall status: <b>At risk</b> if at risk at any level. <b>High performing</b> if not at risk anywhere and high performing on 0-12 or 0-15. Otherwise <b>On track</b>.</div></div>
    <div class="callout"><b>Why the levels are set this way</b>By the end of Year 4, V9 expects facts to 10 x 10. So in Year 5, trouble with the 0-5 or 0-10 quiz is the main warning sign. The 11, 12 and 15 times tables are not a V9 requirement: 0-12 is Year 5 practice and 0-15 is extension.</div>
    <div class="card"><div class="card-head"><div><h2>Australian Curriculum v9 links</h2><p>Plain-language summaries. See ACARA for the full wording.</p></div></div><div class="codes">${CODES.map(([id, yr, txt, lv]) => `<div class="code"><div><div class="id">${id}</div><div class="yr">${yr}</div></div><p class="small">${txt}</p><div class="tags">${lv.map(x => `<span class="tag">${x}</span>`).join('')}</div></div>`).join('')}</div></div>
    <div class="card"><div class="card-head"><div><h2>Keep your scores safe</h2><p>Names and scores are only in this browser on this device.</p></div></div><div class="card-body"><ul class="plain">
      <li><b>Back up every couple of weeks,</b> and before the holidays. Reports &amp; export, then Back up.</li>
      <li><b>On an iPhone or iPad, add the app to your Home Screen</b> and use it from there. Safari can clear a website's data when it hasn't been opened for a week or so.</li>
      <li><b>The Home Screen app starts empty.</b> Bring your class across with a backup, or with Create class link in Reports &amp; export.</li>
      <li><b>Changing device?</b> Create class link moves one class. A backup moves everything.</li></ul></div></div>
    <div class="card desktop-only"><div class="card-head"><div><h2>Gradebook shortcuts</h2></div></div><div class="card-body small"><dl class="kv"><dt><kbd>Enter</kbd> or <kbd>Down</kbd></dt><dd>Next student</dd><dt><kbd>Shift</kbd> + <kbd>Enter</kbd> or <kbd>Up</kbd></dt><dd>Previous student</dd><dt><kbd>Tab</kbd></dt><dd>Next quiz</dd><dt><kbd>Esc</kbd></dt><dd>Put back the score you were changing</dd><dt>Paste</dt><dd>Fills down (and across) from the selected cell, straight from Excel</dd></dl></div></div>
    <p class="small muted">Sources: <a href="https://v9.australiancurriculum.edu.au/" target="_blank" rel="noopener">ACARA Australian Curriculum v9.0</a> (CC BY 4.0) and the <a href="https://www.qcaa.qld.edu.au/downloads/aciqv9/mathematics/curriculum/ac9_maths_yr5_as_cd_alignment.pdf" target="_blank" rel="noopener">QCAA Year 5 alignment guide</a>.</p>
  </div>`;
}
function more() {
  view.innerHTML = head('More') + `<div class="card list morelist">
    <button class="li" data-act="addStudents"><span class="li-main"><b>Add students</b><span>Type or paste names into ${esc(cls().name)}</span></span><span></span><span class="chev">${icon('chev')}</span></button>
    <div class="li static"><span class="li-main"><b>Demo data</b><span>${demoOn() ? 'On: a made-up class to explore' : 'Off'}</span></span>${demoSwitch('')}<span></span></div>
    <div class="li static"><span class="li-main"><b>Poppy</b><span>The dog who wanders around the app</span></span>${poppySwitch()}<span></span></div>
    <a class="li" href="#/quiz"><span class="li-main"><b>Make a quiz</b><span>Print a quiz sheet with an answer page</span></span><span></span><span class="chev">${icon('chev')}</span></a>
    <a class="li" href="#/reports"><span class="li-main"><b>Reports &amp; export</b><span>Print, Excel, CSV, backup</span></span><span></span><span class="chev">${icon('chev')}</span></a>
    <a class="li" href="#/settings"><span class="li-main"><b>Settings</b><span>Class details, classes, flag cut-offs</span></span><span></span><span class="chev">${icon('chev')}</span></a>
    <a class="li" href="#/help"><span class="li-main"><b>Help &amp; curriculum</b><span>How flags work, V9 links</span></span><span></span><span class="chev">${icon('chev')}</span></a>
    <button class="li" data-act="share"><span class="li-main"><b>Share the app</b><span>Link, QR code, or move a class</span></span><span></span><span class="chev">${icon('chev')}</span></button>
  </div><p class="small subtle" style="margin-top:16px;text-align:center">Times Tables Tracker v${esc(window.APP_VERSION || 'dev')}. Data stays on this device.</p>`;
}

/* ---------- dialogs: students, quizzes, classes ---------- */
function addStudentsDialog() {
  openDialog(`<h2>Add students</h2>${cls().demo ? '<p class="small muted">This starts your own class and removes the demo.</p>' : ''}<label class="field">Names<span class="hint">One per line. You can paste a column straight from Excel or your class list.</span><textarea id="newNames" rows="8" autofocus autocapitalize="words" placeholder="Ava M&#10;Noah T&#10;Mia K"></textarea></label><label class="field">Group (optional)<input type="text" id="newGroup" placeholder="For example, Wombats"></label><div class="dlg-actions"><button class="btn secondary" data-act="closeDialog">Cancel</button><button class="btn" data-act="addStudentsGo">Add students</button></div>`);
}
function addQuizDialog() {
  const lv = level(gbLevel);
  openDialog(`<h2>Add quiz</h2><p class="muted small">Adds a new column to the gradebook. You can type scores straight in.</p><div class="qe-row"><label class="field">Level<select id="aqLevel">${state.levels.map(l => `<option value="${l.id}"${l.id === lv.id ? ' selected' : ''}>${l.id}</option>`).join('')}</select></label><label class="field">Out of<input type="number" id="aqMax" inputmode="numeric" min="1" max="500" value="${lv.max}"></label></div><label class="field">Date<input type="date" id="aqDate" value="${today()}"></label><div class="dlg-actions"><button class="btn secondary" data-act="closeDialog">Cancel</button><button class="btn" data-act="addQuizGo">Add quiz</button></div>`);
  $('#aqLevel').onchange = e => { $('#aqMax').value = level(e.target.value).max; };
}
function editQuizDialog(id) {
  const q = cls().quizzes.find(x => x.id === id); if (!q) return;
  openDialog(`<h2>${q.level} quiz, ${fmtDate(q.date)}</h2><p class="muted small">${plural(Object.keys(q.scores).length, 'score')} entered.</p><div class="qe-row"><label class="field">Date<input type="date" id="eqDate" value="${q.date}"></label><label class="field">Out of<input type="number" id="eqMax" inputmode="numeric" min="1" max="500" value="${q.max}"></label></div><div class="dlg-actions"><button class="btn secondary" style="color:var(--risk);margin-right:auto" data-act="delQuiz" data-id="${q.id}">${icon('trash')}Delete quiz</button><a class="btn secondary" href="#/enter/${q.id}" data-act="closeDialog">Edit as a list</a><button class="btn" data-act="editQuizGo" data-id="${q.id}">Save</button></div>`);
}
function newClassDialog() {
  openDialog(`<h2>New class</h2><label class="field">Class name<input type="text" id="ncName" autofocus placeholder="5B"></label><label class="field">Teacher (optional)<input type="text" id="ncTeacher"></label><div class="dlg-actions"><button class="btn secondary" data-act="closeDialog">Cancel</button><button class="btn" data-act="newClassGo">Create class</button></div>`);
}
function classMenu(anchor) {
  openMenu(anchor, `<div class="mh">Switch class</div>${state.classes.map(k => `<button role="menuitemradio" aria-checked="${k.id === state.activeId}" data-act="switchClass" data-id="${k.id}">${icon('class')}<span>${esc(k.name)}<span class="subtle small"> ${k.students.length}</span></span>${k.id === state.activeId ? `<span class="tick">${icon('check')}</span>` : ''}</button>`).join('')}<div class="sep"></div><button data-act="newClass">${icon('plus')}New class</button><button data-act="addStudents">${icon('users')}Add students</button><a href="#/settings" data-act="closeMenu">${icon('settings')}Manage classes</a>`);
}

/* ---------- sharing ---------- */
const b64u = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64u = str => { const s = atob(str.replace(/-/g, '+').replace(/_/g, '/')); const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; };
async function pack(obj) {
  const json = JSON.stringify(obj);
  if ('CompressionStream' in window) { try { const buf = await new Response(new Blob([json]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer(); return 'z' + b64u(new Uint8Array(buf)); } catch (e) { /* fall back */ } }
  return 'j' + b64u(new TextEncoder().encode(json));
}
async function unpack(str) {
  const kind = str[0], bytes = unb64u(str.slice(1));
  if (kind === 'z') { const buf = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer(); return JSON.parse(new TextDecoder().decode(buf)); }
  return JSON.parse(new TextDecoder().decode(bytes));
}
const here = () => (location.protocol.startsWith('http') ? location.origin + location.pathname : APP_URL);
async function copy(text, msg) { try { await navigator.clipboard.writeText(text); toast(msg); } catch (e) { openDialog(`<h2>Copy this link</h2><textarea readonly rows="4">${esc(text)}</textarea><div class="dlg-actions"><button class="btn" data-act="closeDialog">Done</button></div>`); } }
const scripts = {};
function loadScript(src) { return scripts[src] ||= new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = e => { delete scripts[src]; s.remove(); rej(e); }; document.head.appendChild(s); }); }
async function shareDialog() {
  const url = here();
  openDialog(`<h2>Share Times Tables Tracker</h2>
    <div class="preview"><img src="og-image.png" alt="The preview people see when you share the link"><div class="meta"><b>Times Tables Tracker</b><span class="muted">${esc(url.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</span></div></div>
    <p class="small muted">Colleagues get their own empty gradebook. Your students and scores are not shared.</p>
    <div class="sharerow"><div class="qr" id="qr" aria-label="QR code for the app link"></div><div class="btns">${navigator.share ? `<button class="btn" data-act="shareApp">${icon('share')}Share</button>` : ''}<button class="btn ${navigator.share ? 'secondary' : ''}" data-act="copyApp">${icon('link')}Copy link</button></div></div>
    <div class="dlg-actions">${cls().students.length ? '<button class="btn ghost" data-act="shareData" style="margin-right:auto">Move this class to another device</button>' : ''}<button class="btn secondary" data-act="closeDialog">Close</button></div>`);
  try { await loadScript('vendor/qrcode.js'); const q = window.qrcode(0, 'M'); q.addData(url); q.make(); const el = $('#qr'); if (el) el.innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); } catch (e) { $('#qr')?.remove(); }
}
async function shareData() {
  const c = cls(); if (!c.students.length) { toast('Add students first.', null, 'warn'); return; }
  const link = here() + '#data=' + await pack({ v: 2, levels: state.levels, cls: c });
  openDialog(`<h2>Move ${esc(c.name)} to another device</h2><p class="muted small">Open this link on your other device, or send it to a co-teacher. It loads ${plural(c.students.length, 'student')} and ${plural(c.quizzes.length, 'quiz', 'quizzes')}.</p>
    <div class="warn">The link holds student names and scores. Only send it to school staff.</div>
    <textarea readonly id="dlink" rows="3" style="font-size:.8125rem">${esc(link)}</textarea>
    <div class="dlg-actions"><button class="btn secondary" data-act="closeDialog">Close</button>${navigator.share ? '<button class="btn secondary" data-act="sendData">Share link</button>' : ''}<button class="btn" data-act="copyData">${icon('link')}Copy link</button></div>`);
}
async function incoming() {
  const m = location.hash.match(/^#data=(.+)$/); if (!m) return;
  history.replaceState(null, '', location.pathname + '#/overview');
  try {
    const d = await unpack(m[1]);
    const levels = normLevels(d.levels || state.levels);
    const k = normClass(d.cls || { name: d.className, teacher: d.teacher, students: d.students, quizzes: d.quizzes, id: d.id }, levels);
    if (!k.students.length) throw new Error('empty');
    const exists = state.classes.find(x => x.id === k.id);
    const ok = await confirmBox(exists ? `Update ${k.name}?` : `Add ${k.name} to this device?`, `${plural(k.students.length, 'student')} and ${plural(k.quizzes.length, 'quiz', 'quizzes')}. ${exists ? 'This replaces the copy of this class already on this device.' : 'Your other classes are not changed.'}`, exists ? 'Update class' : 'Add class', false);
    if (!ok) return;
    const onlyBlank = state.classes.every(x => x.demo || !x.students.length);
    if (exists) Object.assign(exists, k); else if (onlyBlank) { state.classes = [k]; if (!k.demo) state.demoOff = true; } else state.classes.push(k);
    askToKeep();
    state.activeId = k.id; save(); toast(`${k.name} loaded.`);
  } catch (e) { toast('That class link could not be read. Ask for a new one.', null, 'warn'); }
}

/* ---------- import, export, demo ---------- */
function download(name, blob) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
const fileSafe = s => s.replace(/[^\w\- ]+/g, '').trim() || 'class';
async function exportXlsx() {
  toast('Building the Excel file...');
  try { await loadScript('vendor/xlsx.full.min.js'); } catch (e) { toast('Excel export could not load. Check your connection and try again.', null, 'warn'); return; }
  const X = window.XLSX, wb = X.utils.book_new(), c = cls(), { all } = everything();
  const P = v => v == null ? '' : Math.round(v * 1000) / 1000;
  const sum = [['Student', 'Group', ...state.levels.flatMap(l => [l.id + ' latest', l.id + ' status']), 'Overall status', 'Suggested next step']];
  for (const a of all) sum.push([a.s.name, a.s.group, ...state.levels.flatMap(l => [a.st[l.id].n ? P(a.st[l.id].latestPct) : '', FLAG[a.st[l.id].flag]]), FLAG[a.ov], a.next]);
  const ws = X.utils.aoa_to_sheet(sum);
  for (let r = 1; r < sum.length; r++) for (let i = 0; i < 4; i++) { const cell = ws[X.utils.encode_cell({ r, c: 2 + i * 2 })]; if (cell && typeof cell.v === 'number') cell.z = '0%'; }
  ws['!cols'] = [{ wch: 26 }, { wch: 14 }, ...state.levels.flatMap(() => [{ wch: 11 }, { wch: 17 }]), { wch: 17 }, { wch: 62 }];
  X.utils.book_append_sheet(wb, ws, 'Class Summary');
  for (const l of state.levels) {
    const qs = quizzesFor(l.id), rows = [['Student', ...qs.map(q => `${fmtDate(q.date)} (/${q.max})`), 'Quizzes sat', 'Latest %', 'Best %', 'Average %', 'Status']];
    for (const a of all) { const x = a.st[l.id]; rows.push([a.s.name, ...qs.map(q => q.scores[a.s.id] ?? ''), x.n, x.n ? P(x.latestPct) : '', x.n ? P(x.best) : '', x.n ? P(x.avg) : '', FLAG[x.flag]]); }
    const w = X.utils.aoa_to_sheet(rows);
    for (let r = 1; r < rows.length; r++) for (let i = 0; i < 3; i++) { const cell = w[X.utils.encode_cell({ r, c: qs.length + 2 + i })]; if (cell && typeof cell.v === 'number') cell.z = '0%'; }
    w['!cols'] = [{ wch: 26 }, ...qs.map(() => ({ wch: 13 })), { wch: 11 }, { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 17 }];
    X.utils.book_append_sheet(wb, w, 'Tables ' + l.id);
  }
  const set = [['Class', c.name], ['Teacher', c.teacher], ['Year level', c.year], ['Exported', new Date().toLocaleString('en-AU')], [], ['Level', 'Usually out of', 'At risk below %', 'High performing from %', 'V9 anchor'], ...state.levels.map(l => [l.id, l.max, l.risk, l.high, l.code])];
  const w2 = X.utils.aoa_to_sheet(set); w2['!cols'] = [{ wch: 12 }, { wch: 16 }, { wch: 16 }, { wch: 22 }, { wch: 24 }];
  X.utils.book_append_sheet(wb, w2, 'Settings');
  X.writeFile(wb, `Times tables ${fileSafe(c.name)} ${today()}.xlsx`);
  toast('Excel file downloaded.');
}
function exportCsv() {
  const c = cls(), { all } = everything(), q = v => `"${String(v).replace(/"/g, '""')}"`;
  const lines = [['Student', 'Group', ...state.levels.map(l => l.id + ' latest %'), 'Overall status', 'Suggested next step'].map(q).join(',')];
  for (const a of all) lines.push([a.s.name, a.s.group, ...state.levels.map(l => a.st[l.id].n ? Math.round(a.st[l.id].latestPct * 100) : ''), FLAG[a.ov], a.next].map(q).join(','));
  download(`Times tables ${fileSafe(c.name)} ${today()}.csv`, new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv' }));
  toast('CSV downloaded.');
}
function backup() { flush(); setNote(BACKUP, { at: Date.now() }); download(`times-tables-backup-${today()}.json`, new Blob([JSON.stringify(state, null, 1)], { type: 'application/json' })); render(); toast('Backup downloaded. Keep the file somewhere safe.'); }
async function restore(file) {
  try {
    const d = normalise(JSON.parse(await file.text()));
    const n = d.classes.reduce((a, k) => a + k.students.length, 0); if (!n) throw new Error('empty');
    if (!(await confirmBox('Restore this backup?', `It has ${plural(d.classes.length, 'class', 'classes')} and ${plural(n, 'student')}. It replaces everything on this device.`, 'Restore backup', false))) return;
    const snap = snapshot(); state = d; draft = null; setNote(BACKUP, { at: Date.now() }); askToKeep(); save(); render(); toast('Backup restored.', { label: 'Undo', fn: () => restoreSnap(snap) });
  } catch (e) { toast('That file is not a Times Tables Tracker backup.', null, 'warn'); }
}
function demoClass(levels = state.levels) {
  let seed = 20261203; const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const names = ['Ava M', 'Noah T', 'Mia K', 'Jack W', 'Isla R', 'Leo S', 'Zoe P', 'Oscar L', 'Ruby H', 'Kai N', 'Ella B', 'Hugo D', 'Amelie C', 'Finn O', 'Sofia G', 'Ari J', 'Chloe V', 'Max F', 'Evie A', 'Jasper Q', 'Matilda Y', 'Luca E', 'Harper I', 'Archie Z'];
  const k = newClass('5B (demo)'); k.id = 'demo5b'; k.teacher = 'Ms Taylor'; k.demo = true;
  k.students = names.map((n, i) => ({ id: 'd' + i, name: n, group: ['Wombats', 'Quokkas', 'Emus'][i % 3] }));
  const ability = k.students.map((_, i) => i === 3 || i === 11 ? .38 + rnd() * .08 : i === 6 || i === 15 || i === 20 ? .97 + rnd() * .05 : .58 + rnd() * .34);
  const ago = d => { const t = new Date(); t.setDate(t.getDate() - d); t.setMinutes(t.getMinutes() - t.getTimezoneOffset()); return t.toISOString().slice(0, 10); };
  const hard = { '0-5': -.2, '0-10': -.04, '0-12': .08, '0-15': .24 }, dates = [ago(49), ago(35), ago(21), ago(7)];
  let t = 1;
  for (const lv of levels) dates.forEach((date, qi) => {
    if (lv.id === '0-15' && qi < 2) return;
    const scores = {};
    k.students.forEach((s, i) => { if (rnd() < .05) return; const p = Math.max(.08, Math.min(1, ability[i] - hard[lv.id] + qi * .035 + (rnd() - .5) * .1)); scores[s.id] = Math.round(p * lv.max); });
    k.quizzes.push({ id: 'q' + t, level: lv.id, date, max: lv.max, created: t++, scores });
  });
  return k;
}

function loadDemo() {
  state.demoOff = false;
  const k = demoClass(), exists = state.classes.find(x => x.id === k.id);
  if (exists) Object.assign(exists, k); else if (state.classes.every(x => !x.students.length)) state.classes = [k]; else state.classes.push(k);
  state.activeId = k.id; draft = null; closeMenu(); save(); location.hash = '#/overview'; render(); toast('Demo data is on.');
}
function removeDemo() {
  const snap = snapshot(); closeMenu();
  state.demoOff = true;
  state.classes = state.classes.filter(x => !x.demo); if (!state.classes.length) state.classes = [newClass()];
  if (!state.classes.some(x => x.id === state.activeId)) state.activeId = state.classes[0].id;
  draft = null; closeDrawer(); save(); location.hash = '#/overview'; render();
  toast('Demo data is off. Add your students to get started.', { label: 'Undo', fn: () => restoreSnap(snap) });
}

/* ---------- routing ---------- */
const TITLES = { overview: 'Overview', gradebook: 'Gradebook', enter: 'Enter scores', quiz: 'Make a quiz', reports: 'Reports & export', report: 'Class report', settings: 'Settings', help: 'Help & curriculum', more: 'More' };
function updateChrome() {
  const c = cls(), E = c.students.length ? everything() : null;
  $('#sideClass').textContent = c.name; $('#mClass').textContent = c.name;
  const rc = $('#riskCount'); if (E && E.counts.risk) { rc.hidden = false; rc.textContent = E.counts.risk; } else rc.hidden = true;
  $('#crumbs').innerHTML = `<span>${esc(c.name)}</span><span aria-hidden="true">/</span><b>${esc(TITLES[page] || '')}</b>`;
  $$('[data-act="toggleDemo"]').forEach(b => b.setAttribute('aria-checked', demoOn()));
  const who = c.teacher || 'Teacher';
  $('#me').innerHTML = `${avatar(who)}<span><b>${esc(who)}</b><small>${esc(c.name)}, Year ${esc(c.year)}</small></span>`;
}
function render() { renderPage(); if (drawerSid) renderDrawer(); }
function renderPage() {
  const h = location.hash.replace(/^#\/?/, ''); let [name, arg] = h.split('/');
  if (name === 'students') { gbLevel = 'all'; stFilter = arg && (arg === 'all' || FLAG[arg]) ? arg : 'all'; history.replaceState(null, '', '#/gradebook/all'); name = 'gradebook'; arg = 'all'; }
  page = TITLES[name] ? name : 'overview';
  const navKey = page === 'report' ? 'reports' : page;
  $$('[data-nav]').forEach(n => { const on = n.dataset.nav === navKey || (n.dataset.nav === 'more' && ['quiz', 'reports', 'settings', 'help'].includes(navKey) && n.classList.contains('tab')); n.classList.toggle('on', on); if (on) n.setAttribute('aria-current', 'page'); else n.removeAttribute('aria-current'); });
  closeMenu();
  if (page !== 'enter' && draft && draft.id) draft = null; // left without saving: start from the gradebook's scores next time
  ({ overview, gradebook, enter, quiz, reports, report, settings, help, more })[page](arg);
  if (cls().demo && page !== 'report') view.insertAdjacentHTML('afterbegin', `<div class="demo-banner no-print" role="note">${icon('help')}<div><b>Demo data is on.</b> <span class="long">These students and scores are made up, so try anything. Turn it off to start your own class.</span><span class="short">Made-up students, try anything.</span></div>${demoSwitch('Demo data')}</div>`);
  updateChrome();
  Poppy.place(view);
  document.title = `${TITLES[page]}: Times Tables Tracker`;
}
let lastHash = '';
addEventListener('hashchange', () => {
  if (location.hash.startsWith('#data=')) { incoming().then(render); return; }
  render();
  const base = location.hash.split('/')[1] || '';
  if (base !== lastHash) { scrollTo(0, 0); lastHash = base; }
});

/* ---------- events ---------- */
/* links to a spot on this page (the Settings menu, Skip to content) scroll there. The address picks the page, so they leave it alone */
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]'), id = a && a.getAttribute('href').slice(1); if (!id || /^(\/|data=)/.test(id)) return;
  const to = document.getElementById(id); if (!to) return;
  e.preventDefault(); if (!to.hasAttribute('tabindex')) to.tabIndex = -1;
  to.focus({ preventScroll: true }); to.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
});
document.addEventListener('click', async e => {
  const go = e.target.closest('tr[data-go]'); if (go && !e.target.closest('a,button')) { location.hash = go.dataset.go; return; }
  const el = e.target.closest('[data-act]'); if (!el) return;
  const act = el.dataset.act, c = cls();
  if (act === 'closeDialog') closeDialog();
  else if (act === 'closeMenu') closeMenu();
  else if (act === 'closeDrawer') closeDrawer();
  else if (act === 'gsStudent') { gsClose(); openDrawer(el.dataset.id); }
  else if (act === 'gsClose') gsClose();
  else if (act === 'mSearch') { gbLevel = 'all'; setTimeout(() => $('[data-input="gbSearch"]')?.focus(), 150); }
  else if (act === 'classMenu') { if (menu.hidden) classMenu(el); else closeMenu(); }
  else if (act === 'share') shareDialog();
  else if (act === 'print') print();
  else if (act === 'student') openDrawer(el.dataset.id);
  else if (act === 'addStudents') addStudentsDialog();
  else if (act === 'addStudentsGo') {
    const names = $('#newNames').value.split(/\r?\n|\t/).map(s => s.trim()).filter(Boolean), grp = $('#newGroup').value.trim().slice(0, 40);
    if (!names.length) { $('#newNames').focus(); toast('Type at least one name.', null, 'warn'); return; }
    if (c.demo) {
      const k = newClass('My class'); k.students = [...new Set(names.map(n => n.slice(0, 60)))].map(n => ({ id: uid(), name: n, group: grp }));
      state.classes = state.classes.filter(x => !x.demo); state.classes.push(k); state.activeId = k.id; state.demoOff = true; draft = null;
      closeDialog(); askToKeep(); save(); location.hash = '#/overview'; render(); toast(`Your class is started with ${plural(k.students.length, 'student')}. The demo has been removed.`); return;
    }
    const have = new Set(c.students.map(s => s.name.toLowerCase())); let added = 0, dup = 0;
    for (const n of names) { if (have.has(n.toLowerCase())) { dup++; continue; } if (c.students.length >= 300) break; c.students.push({ id: uid(), name: n.slice(0, 60), group: grp }); have.add(n.toLowerCase()); added++; }
    closeDialog(); askToKeep(); save(); render(); toast(`${plural(added, 'student')} added${dup ? `. ${dup} already in the class` : ''}.`);
  }
  else if (act === 'delStudent') {
    const s = c.students.find(x => x.id === el.dataset.id); if (!s) return;
    if (!(await confirmBox(`Remove ${s.name}?`, 'Their scores are removed from every quiz in this class.', 'Remove student'))) return;
    const snap = snapshot(); c.students = c.students.filter(x => x !== s); c.quizzes.forEach(q => delete q.scores[s.id]); save(); closeDrawer(); render();
    toast(`${s.name} removed.`, { label: 'Undo', fn: () => restoreSnap(snap) });
  }
  else if (act === 'gbLevel') { gbLevel = el.dataset.l; stFilter = 'all'; location.hash = '#/gradebook/' + gbLevel; }
  else if (act === 'addQuiz') addQuizDialog();
  else if (act === 'addQuizGo') {
    const lv = level($('#aqLevel').value), max = clampNum($('#aqMax').value, 1, 500, lv.max), date = $('#aqDate').value || today();
    const q = { id: uid(), level: lv.id, date, max, created: Date.now(), scores: {} }; c.quizzes.push(q); save(); closeDialog();
    gbLevel = lv.id; if (location.hash !== '#/gradebook/' + lv.id) location.hash = '#/gradebook/' + lv.id; else render();
    setTimeout(() => { const first = $(`.cellin[data-q="${q.id}"]`); if (first) { first.focus(); first.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } }, 150);
    toast(`${lv.id} quiz added. Type the scores down the new column.`);
  }
  else if (act === 'editQuiz') editQuizDialog(el.dataset.id);
  else if (act === 'editQuizGo') { const q = c.quizzes.find(x => x.id === el.dataset.id); if (q) { const top = Math.max(0, ...Object.values(q.scores)), max = clampNum($('#eqMax').value || q.max, 1, 500, q.max); if (max < top) { $('#eqMax').focus(); toast(`Someone scored ${top}, so it can't be out of ${max}.`, null, 'warn'); return; } q.date = $('#eqDate').value || q.date; q.max = max; save(); } closeDialog(); render(); toast('Quiz updated.'); }
  else if (act === 'delQuiz') {
    const q = c.quizzes.find(x => x.id === el.dataset.id); if (!q) return; closeDialog();
    if (!(await confirmBox('Delete this quiz?', `The ${q.level} quiz from ${fmtDate(q.date)} and its ${plural(Object.keys(q.scores).length, 'score')} will be deleted.`, 'Delete quiz'))) return;
    const snap = snapshot(); c.quizzes = c.quizzes.filter(x => x !== q); save(); render(); toast('Quiz deleted.', { label: 'Undo', fn: () => restoreSnap(snap) });
  }
  else if (act === 'sortBy') { const k = el.dataset.k; if (stSort === k) stDir = -stDir; else { stSort = k; stDir = 1; } render(); }
  else if (act === 'stFilter') { stFilter = el.dataset.f; render(); }
  else if (act === 'qeLevel') { const lv = level(el.dataset.l); if (draft.max === level(draft.level).max) draft.max = lv.max; draft.level = lv.id; keepDraft(); enter(draft.id); }
  else if (act === 'qeSave') qeSave();
  else if (act === 'qeClear') { if (await confirmBox('Clear these scores?', 'The scores you have typed for this quiz go. The gradebook is not changed.', 'Clear')) { const { level: l, date, max } = draft; draft = { id: null, level: l, date, max, scores: {}, away: {} }; keepDraft(); enter(); } }
  else if (act === 'qeAway') qeAway(el.closest('.qe-item'));
  else if (act === 'newClass') { closeMenu(); newClassDialog(); }
  else if (act === 'newClassGo') { const name = $('#ncName').value.trim(); if (!name) { $('#ncName').focus(); return; } const k = newClass(name.slice(0, 60)); k.teacher = $('#ncTeacher').value.trim().slice(0, 60); state.classes.push(k); state.activeId = k.id; draft = null; save(); closeDialog(); location.hash = '#/overview'; render(); toast(`${k.name} created.`); }
  else if (act === 'switchClass') { state.activeId = el.dataset.id; draft = null; closeMenu(); closeDrawer(); save(); render(); toast(`Switched to ${cls().name}.`); }
  else if (act === 'delClass') {
    const k = state.classes.find(x => x.id === el.dataset.id); if (!k) return;
    if (!(await confirmBox(`Delete ${k.name}?`, `This deletes ${plural(k.students.length, 'student')} and ${plural(k.quizzes.length, 'quiz', 'quizzes')} from this device.`, 'Delete class'))) return;
    const snap = snapshot(); if (k.demo) state.demoOff = true; state.classes = state.classes.filter(x => x !== k); if (!state.classes.length) state.classes = [newClass()]; if (state.activeId === k.id) state.activeId = state.classes[0].id; save(); render();
    toast(`${k.name} deleted.`, { label: 'Undo', fn: () => restoreSnap(snap) });
  }
  else if (act === 'toggleDemo') { if (demoOn()) removeDemo(); else loadDemo(); }
  else if (act === 'togglePoppy') { const on = Poppy.toggle(); $$('[data-act="togglePoppy"]').forEach(b => b.setAttribute('aria-checked', on)); }
  else if (act === 'removeDemo') removeDemo();
  else if (act === 'resetLevels') { state.levels = structuredClone(DEFAULT_LEVELS); save(); render(); toast('Cut-offs reset to defaults.'); }
  else if (act === 'demo') loadDemo();
  else if (act === 'wipe') { if (await confirmBox('Delete all data?', `This deletes ${plural(state.classes.length, 'class', 'classes')} from this device. Back up first if you might need them.`, 'Delete everything')) { const snap = snapshot(), half = getNote(DRAFT); state = blank(); state.demoOff = true; draft = null; try { [OLD_KEY, DRAFT, KEY + '.unread'].forEach(k => localStorage.removeItem(k)); } catch (e2) { /* storage blocked */ } save(); location.hash = '#/overview'; render(); toast('All data deleted.', { label: 'Undo', fn: () => { setNote(DRAFT, half); restoreSnap(snap); } }); } }
  else if (act === 'xlsx') exportXlsx();
  else if (act === 'csv') exportCsv();
  else if (act === 'backup') backup();
  else if (act === 'backupLater') { setNote(BACKUP, { ...getNote(BACKUP), later: Date.now() }); render(); toast('No worries. You can back up any time from Reports & export.'); }
  else if (act === 'qzLevel') { const l = level(el.dataset.l); if (qz.n === quizSize(level(qz.level))) qz.n = quizSize(l); qz.level = l.id; quiz(); }
  else if (act === 'qzNew') { qz.code = quizCode(); quiz(); toast('New questions, same settings.'); }
  else if (act === 'qzDiv') { qz.div = !qz.div; quiz(); $('[data-act="qzDiv"]').focus(); }
  else if (act === 'qzEnter') { if (!hasWork(draft || savedDraft())) draft = { id: null, level: qz.level, date: today(), max: qz.n, scores: {}, away: {} }; location.hash = '#/enter'; }
  else if (act === 'restore') $('#restoreFile')?.click();
  else if (act === 'shareApp') { try { await navigator.share({ title: 'Times Tables Tracker', text: 'A free gradebook for Year 5 times tables quizzes.', url: here() }); } catch (e) { /* cancelled */ } }
  else if (act === 'copyApp') copy(here(), 'Link copied.');
  else if (act === 'shareData') { closeDialog(); shareData(); }
  else if (act === 'copyData') copy($('#dlink').value, 'Class link copied.');
  else if (act === 'sendData') { try { await navigator.share({ title: 'Times tables class data', url: $('#dlink').value }); } catch (e) { /* cancelled */ } }
});
document.addEventListener('keydown', e => {
  const t = e.target;
  if (e.key === 'Enter' && t.matches('tr.click')) { if (t.dataset.go) location.hash = t.dataset.go; else openDrawer(t.dataset.id); return; }
  if (t.matches('.cellin')) {
    if (e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); if (!gridMove(t, e.shiftKey && e.key === 'Enter' ? -1 : 1, 0) && e.key === 'Enter') t.blur(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); gridMove(t, -1, 0); }
    else if (e.key === 'ArrowRight' && t.selectionEnd === t.value.length) { if (gridMove(t, 0, 1)) e.preventDefault(); }
    else if (e.key === 'ArrowLeft' && t.selectionStart === 0) { if (gridMove(t, 0, -1)) e.preventDefault(); }
    else if (e.key === 'Escape') { if (t.value !== t.dataset.was) { t.value = t.dataset.was; cellInput(t); } t.blur(); }
    return;
  }
  if (e.key === 'Enter' && t.matches('.qe-item input')) { e.preventDefault(); const all = $$('.qe-item input:not([disabled])'), n = all[all.indexOf(t) + 1]; if (n) { n.focus(); n.select(); } else { t.blur(); $('[data-act="qeSave"]')?.focus(); } }
  if (e.key === 'Enter' && t.id === 'ncName') { e.preventDefault(); $('[data-act="newClassGo"]').click(); }
});
document.addEventListener('focusin', e => { if (e.target.matches('.cellin')) { e.target.dataset.was = e.target.value; e.target.select(); } });
document.addEventListener('focusout', e => { const t = e.target; if (t.matches && t.matches('.cellin')) cellSettle(t); });
document.addEventListener('paste', e => {
  const t = e.target; if (!t.matches || !t.matches('.cellin')) return;
  const text = (e.clipboardData || window.clipboardData).getData('text');
  if (/[\n\t]/.test(text.trim())) { e.preventDefault(); gridPaste(t, text); }
});
let searchT;
document.addEventListener('input', e => {
  const t = e.target, k = t.dataset.input, c = cls();
  if (t.matches('.cellin')) { cellInput(t); return; }
  if (!k) return;
  if (k === 'gbSearch') { gbSearch = t.value; clearTimeout(searchT); searchT = setTimeout(() => { const pos = t.selectionStart; render(); const n = $(`[data-input="${k}"]`); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }, 160); }
  else if (k === 'qeScore') { const row = t.closest('.qe-item'); draft.scores[row.dataset.sid] = t.value; delete draft.away[row.dataset.sid]; qeRow(row); qeInfo(); keepDraft(); }
  else if (k === 'qeDate') { draft.date = t.value || today(); keepDraft(); }
  else if (k === 'qeMax') { if (t.value === '') return; draft.max = clampNum(t.value, 1, 500, level(draft.level).max); $$('.qe-item').forEach(qeRow); keepDraft(); }
  else if (k === 'cName') { if (t.value.trim()) { c.name = t.value.trim().slice(0, 60); save(); } }
  else if (k === 'cTeacher') { c.teacher = t.value.trim().slice(0, 60); save(); }
  else if (k === 'sName' || k === 'sGroup') { const s = c.students.find(x => x.id === drawerSid); if (!s) return; if (k === 'sName') { if (t.value.trim()) { s.name = t.value.trim().slice(0, 60); $('#drawerTitle').textContent = s.name; } } else s.group = t.value.trim().slice(0, 40); saveSoon(400, renderPage); }
  else if (k === 'lMax' || k === 'lRisk' || k === 'lHigh') { if (t.value === '') return; const l = level(t.closest('[data-l]').dataset.l); if (k === 'lMax') l.max = clampNum(t.value, 1, 500, l.max); if (k === 'lRisk') l.risk = clampNum(t.value, 0, 100, l.risk); if (k === 'lHigh') l.high = clampNum(t.value, 0, 100, l.high); save(); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.change === 'stSort') { stSort = t.value; stDir = 1; render(); }
  if (t.dataset.change === 'stFilter') { stFilter = t.value; render(); }
  if (t.dataset.change === 'cYear') { cls().year = t.value; save(); }
  if (t.dataset.change === 'qzN') { qz.n = Number(t.value); quiz(); $('#qzN').focus(); }
  if (t.id === 'restoreFile' && t.files[0]) { restore(t.files[0]); t.value = ''; }
});
/* phone keyboard: hide the tab bar and keep Save above the keyboard */
let typingT;
document.addEventListener('focusin', e => { if (e.target.matches('input, textarea')) { clearTimeout(typingT); document.body.classList.add('typing'); } });
document.addEventListener('focusout', () => { typingT = setTimeout(() => document.body.classList.remove('typing'), 120); });
if (window.visualViewport) { const kb = () => document.documentElement.style.setProperty('--kb', Math.max(0, innerHeight - visualViewport.height - visualViewport.offsetTop) + 'px'); visualViewport.addEventListener('resize', kb); visualViewport.addEventListener('scroll', kb); }

/* ---------- global search ---------- */
const gs = $('#gsInput'), gsBox = $('#gsResults'); let gsIdx = 0;
function gsRender() {
  const q = gs.value.trim().toLowerCase();
  if (!q) { gsBox.hidden = true; gs.setAttribute('aria-expanded', 'false'); return; }
  const E = everything(), hits = E.all.filter(a => a.s.name.toLowerCase().includes(q) || a.s.group.toLowerCase().includes(q)).slice(0, 8);
  const pages = Object.entries(TITLES).filter(([k, t]) => !['report', 'more'].includes(k) && t.toLowerCase().includes(q)).slice(0, 3);
  gsIdx = 0;
  gsBox.innerHTML = (hits.length ? `<div class="mh">Students</div>${hits.map((a, i) => `<button role="option" class="gs-item" data-act="gsStudent" data-id="${a.s.id}">${avatar(a.s.name, 'sm')}<span>${esc(a.s.name)}${a.s.group ? `<small> ${esc(a.s.group)}</small>` : ''}</span>${badge(a.ov)}</button>`).join('')}` : '')
    + (pages.length ? `<div class="mh">Pages</div>${pages.map(([k, t]) => `<a role="option" class="gs-item" href="#/${k}" data-act="gsClose">${icon('chev')}<span>${esc(t)}</span></a>`).join('')}` : '')
    || `<div class="gs-empty">No students or pages match "${esc(gs.value)}"</div>`;
  gsBox.hidden = false; gs.setAttribute('aria-expanded', 'true'); gsMark();
}
function gsMark() { $$('.gs-item', gsBox).forEach((el, i) => el.classList.toggle('on', i === gsIdx)); }
function gsClose() { gsBox.hidden = true; gs.value = ''; gs.setAttribute('aria-expanded', 'false'); }
gs.addEventListener('input', gsRender);
gs.addEventListener('keydown', e => {
  const items = $$('.gs-item', gsBox);
  if (e.key === 'ArrowDown') { e.preventDefault(); gsIdx = Math.min(items.length - 1, gsIdx + 1); gsMark(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); gsIdx = Math.max(0, gsIdx - 1); gsMark(); }
  else if (e.key === 'Enter') { e.preventDefault(); items[gsIdx]?.click(); }
  else if (e.key === 'Escape') { gsClose(); gs.blur(); }
});
gs.addEventListener('blur', () => setTimeout(() => { if (!gsBox.contains(document.activeElement)) gsBox.hidden = true; }, 150));
gs.addEventListener('focus', () => { if (gs.value.trim()) gsRender(); });
const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
$('#gsKey').textContent = isMac ? '\u2318K' : 'Ctrl K';
document.addEventListener('keydown', e => {
  if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) { e.preventDefault(); gs.focus(); gs.select(); }
  else if (e.key === '/' && !e.target.matches('input, textarea, select') && !dlg.open) { e.preventDefault(); gs.focus(); }
});

/* ---------- boot ---------- */
$('[data-act="togglePoppy"]').setAttribute('aria-checked', Poppy.on);
$('#version').textContent = 'Version ' + (window.APP_VERSION || 'dev');
if (!location.hash || location.hash === '#' || location.hash === '#/') history.replaceState(null, '', location.pathname + '#/overview');
incoming().then(() => { render(); lastHash = location.hash.split('/')[1] || ''; });
/* opens with no internet once it's been opened before (sw.js) */
if ('serviceWorker' in navigator && location.protocol === 'https:') addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
})();
