/* Poppy: Arlo's model, 30% bigger. She potters about beside the page heading, where there is nothing to cover.
   window.Poppy.place(view) is called after every page render; toggle() is the on/off switch. */
(() => {
'use strict';
const KEY = 'ttt.poppy';
/* Arlo is 66 x 54 on a computer and 54 x 44 on a phone. Poppy is 1.3 times that. */
const SIZE = { big: [86, 70], small: [70, 57] };
/* row in poppy.webp and frames a second; every row has 12 frames. She is flipped to face right, so row 1 is the spin
   with the name on her collar reversed: flipped, it reads POPPY again. */
const ROW = { walk: [0, 11], wag: [2, 9], sniff: [3, 7], down: [4, 20], sit: [5, 4], flop: [6, 18], lie: [7, 3], five: [8, 6], roll: [9, 9], spin: [10, 12] };
const FEET = 201 / 216;

const mk = cls => { const e = document.createElement('div'); e.className = cls; return e; };
const run = mk('poppy-run no-print'), dog = mk('poppy');
run.setAttribute('aria-hidden', 'true'); dog.title = 'Poppy'; run.append(dog);

let on = true; try { on = localStorage.getItem(KEY) !== 'off'; } catch (e) { /* storage blocked: she is just on each time */ }
let host = null, W = 86, H = 70, room = 0, raf = 0, last = 0, seen = true, nextTrick = 60000;
const P = { x: -1, dir: 1, to: null, pose: 'wag', t: 0, rest: 1.5, play: 0, seq: [], walked: 0 };
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function draw() {
  const [r, fps] = ROW[P.pose], row = P.pose === 'spin' && P.dir > 0 ? 1 : r, n = Math.floor(P.t * fps);
  const f = P.play ? (P.play < 0 ? 11 - Math.min(11, n) : Math.min(11, n)) : n % 12;
  dog.style.backgroundPosition = `${-f * W}px ${-row * H}px`;
  dog.style.transform = `translateX(${P.x.toFixed(1)}px) scaleX(${P.dir > 0 ? -1 : 1})`;
}
const set = (pose, play = 0) => { if (P.pose !== pose || P.play !== play) { P.pose = pose; P.play = play; P.t = 0; } };
/* a rest is a list of [pose, seconds, play once: 1 forwards, -1 backwards] */
const once = (pose, back) => [pose, 12 / ROW[pose][1], back ? -1 : 1];
function next() { const q = P.seq.shift(); if (!q) return false; P.pose = ''; set(q[0], q[2] || 0); P.rest = q[1]; return true; }
function rest() {
  const r = Math.random(), T = Math.max(3, Math.min(10, P.walked)), trick = !calm() && performance.now() > nextTrick && Math.random() < .15;
  P.to = null; P.walked = 0; if (trick) nextTrick = performance.now() + 300000;
  P.seq = r < .22 ? [once('down'), ['sit', T * 3], ...(trick ? [once('five'), ['sit', 3]] : []), once('down', 1)]
    : r < .3 ? [once('flop'), ['lie', T * 8], once('flop', 1)]
      : [[Math.random() < .5 ? 'sniff' : 'wag', T * .5], ...(trick ? [once('spin')] : []), ['wag', T * .4]];
  next();
}
function wander() {
  let to = Math.random() * room;
  for (let i = 0; i < 6 && Math.abs(to - P.x) < room * .35; i++) to = Math.random() * room;
  P.to = to;
}
function tick(now) {
  raf = 0; const dt = last ? Math.min(.3, (now - last) / 1000) : .016; last = now; P.t += dt;
  if (P.to != null) {
    const gap = P.to - P.x;
    if (Math.abs(gap) < 1) rest();
    else { P.dir = Math.sign(gap); set('walk'); P.x += P.dir * Math.min(Math.abs(gap), W * .94 * dt); P.walked += dt; }
  } else if ((P.rest -= dt) <= 0 && !next()) wander();
  draw(); go();
}
function go() { if (!raf && on && seen && run.isConnected && !document.hidden) raf = requestAnimationFrame(tick); }

/* the space taken by the words themselves, not the box they sit in */
const wordsEnd = els => { const g = document.createRange(); return Math.max(...els.map(e => { g.selectNodeContents(e); return g.getBoundingClientRect().right; })); };
function place(view) {
  if (view) host = view;
  const h = on && host && host.querySelector('.page-head');
  if (!h) { run.remove(); return; }
  const phone = matchMedia('(max-width:900px)').matches, box = h.getBoundingClientRect(), acts = h.querySelector('.actions');
  [W, H] = phone ? SIZE.small : SIZE.big;
  const left = Math.ceil(wordsEnd([...h.querySelectorAll('h1,p')]) - box.left) + 24, right = acts && acts.offsetWidth ? Math.ceil(box.right - acts.getBoundingClientRect().left) + 20 : 0;
  const beside = !phone && box.width - left - right >= W * 2;
  run.className = `poppy-run no-print ${beside ? 'beside' : 'strip'}`;
  run.style.cssText = beside ? `left:${left}px;right:${right}px;height:${H}px` : `height:${Math.round(H * .9)}px`;
  dog.style.cssText = `width:${W}px;height:${H}px;bottom:${-Math.round(H * (1 - FEET))}px;background-size:${W * 12}px ${H * 11}px`;
  if (beside) { if (run.parentNode !== h) h.append(run); } else if (h.nextSibling !== run) h.after(run);
  room = Math.max(0, run.clientWidth - W);
  P.x = P.x < 0 ? room * .6 : Math.min(P.x, room); if (P.to != null) P.to = Math.min(P.to, room);
  draw(); last = 0; go();
}
function toggle() {
  on = !on; try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) { /* not saved */ }
  if (on) { P.to = null; P.seq = []; P.pose = ''; set('wag'); P.rest = 2; }
  place(); return on;
}

/* a pat gets a woof and a trick */
dog.addEventListener('click', () => {
  run.querySelector('.poppy-woof')?.remove();
  const w = mk('poppy-woof'); w.textContent = 'Woof!'; w.style.left = `${Math.max(0, Math.min(run.clientWidth - 56, P.x + W / 2 - 28))}px`; run.append(w); setTimeout(() => w.remove(), 1200);
  const sitting = P.pose === 'sit', k = sitting || calm() ? 'five' : Math.random() < .5 ? 'roll' : 'spin'; P.to = null;
  P.seq = k === 'five' ? [...(sitting ? [] : [once('down')]), once('five'), ['sit', 5], once('down', 1)] : [once(k), ['wag', 1.5]]; next(); last = 0; go();
});
new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; last = 0; go(); }).observe(run);
document.addEventListener('visibilitychange', () => { last = 0; go(); });
let rz = 0; addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => place()); });
document.fonts?.ready.then(() => place());

window.Poppy = { place, toggle, get on() { return on; } };
})();
