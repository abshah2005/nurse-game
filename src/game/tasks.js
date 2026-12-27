// Patient tasks + their minigames (DOM panel over the 3D view; the world keeps running).
import { TASKS, BEDS } from './layout.js';

const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };

// ---------------------------------------------------------------- minigames
function timingGame(body, ctx, o) {
  // marker sweeps a bar; press when it's in the green zone
  const wrap = el('div', 'mg-timing');
  const bar = el('div', 'mg-bar'), zone = el('div', 'mg-zone'), mark = el('div', 'mg-mark');
  bar.append(zone, mark);
  const pips = el('div', 'mg-pips', Array.from({ length: o.hits }, () => '<i></i>').join(''));
  const btn = el('button', 'mg-big', o.button);
  wrap.append(pips, bar, btn);
  body.append(wrap);
  let x = 0, dir = 1, hits = 0, zw = o.zone, zx = 0, cool = 0;
  const place = () => { zx = 0.1 + Math.random() * (0.8 - zw); zone.style.left = zx * 100 + '%'; zone.style.width = zw * 100 + '%'; };
  place();
  const press = () => {
    if (cool > 0) return;
    cool = 0.25;
    if (x >= zx && x <= zx + zw) {
      hits++; pips.children[hits - 1].classList.add('on'); o.onHit?.(hits);
      if (hits >= o.hits) return ctx.done();
      zw = Math.max(0.08, zw * 0.88); place();
    } else { o.onMiss?.(); bar.classList.add('miss'); setTimeout(() => bar.classList.remove('miss'), 250); }
  };
  btn.addEventListener('click', press);
  return {
    update(dt) { cool -= dt; x += dir * dt * o.speed; if (x > 1) { x = 1; dir = -1; } if (x < 0) { x = 0; dir = 1; } mark.style.left = x * 100 + '%'; },
    key(code) { if (code === 'Space' || code === 'Enter') { press(); return true; } },
  };
}

function balanceGame(body, ctx, o) {
  const wrap = el('div', 'mg-balance');
  const bar = el('div', 'mg-bar'), zone = el('div', 'mg-zone'), mark = el('div', 'mg-mark');
  zone.style.left = '35%'; zone.style.width = '30%';
  bar.append(zone, mark);
  const prog = el('div', 'mg-prog', '<i></i>');
  const row = el('div', 'mg-row');
  const L = el('button', 'mg-big', '◀'), R = el('button', 'mg-big', '▶');
  row.append(L, R);
  wrap.append(prog, bar, row);
  body.append(wrap);
  let x = 0.5, v = 0, push = 0, held = 0, wob = 0;
  const hold = (b, d) => { b.addEventListener('pointerdown', (e) => { push = d; e.preventDefault(); }); for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => { if (push === d) push = 0; }); };
  hold(L, -1); hold(R, 1);
  const keys = new Set();
  return {
    update(dt) {
      wob += dt;
      const kp = (keys.has('KeyA') || keys.has('ArrowLeft') ? -1 : 0) + (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0);
      v += (Math.sin(wob * 1.7) * 0.9 + Math.sin(wob * 4.3) * 0.6 + (Math.random() - 0.5) * 2) * dt * o.wobble;
      v += (push || kp) * dt * 1.6;
      v *= Math.exp(-1.2 * dt);
      x += v * dt;
      if (x <= 0 || x >= 1) { o.onSpill?.(); x = 0.5; v = 0; held = Math.max(0, held - 1.5); bar.classList.add('miss'); setTimeout(() => bar.classList.remove('miss'), 300); }
      if (x > 0.35 && x < 0.65) held += dt;
      mark.style.left = x * 100 + '%';
      prog.firstElementChild.style.width = Math.min(100, (held / o.time) * 100) + '%';
      if (held >= o.time) ctx.done();
    },
    key(code, down) { if (down) keys.add(code); else keys.delete(code); return ['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight'].includes(code); },
  };
}

function pillGame(body, ctx, o) {
  const PILLS = [['#ff5a5a', '●'], ['#5ad1ff', '⬬'], ['#ffe14d', '●'], ['#7bdc6b', '⬬'], ['#ffffff', '●'], ['#c58bff', '⬬'], ['#ff9a2e', '●'], ['#ff7fb6', '⬬']];
  const wrap = el('div', 'mg-pills');
  const want = [];
  while (want.length < 3) { const k = Math.floor(Math.random() * PILLS.length); if (!want.includes(k)) want.push(k); }
  const pill = (k) => `<span class="pill" style="color:${PILLS[k][0]}">${PILLS[k][1]}</span>`;
  const rx = el('div', 'mg-rx', '<b>Prescription:</b> ' + want.map(pill).join(' → '));
  const grid = el('div', 'mg-grid');
  const order = PILLS.map((_, i) => i).sort(() => Math.random() - 0.5);
  let step = 0;
  for (const k of order) {
    const b = el('button', 'mg-pillbtn', pill(k));
    b.addEventListener('click', () => {
      if (k === want[step]) { b.classList.add('ok'); step++; if (step >= want.length) ctx.done(); }
      else { step = 0; grid.querySelectorAll('.ok').forEach((q) => q.classList.remove('ok')); o.onWrong?.(); b.classList.add('bad'); setTimeout(() => b.classList.remove('bad'), 300); }
    });
    grid.append(b);
  }
  wrap.append(rx, grid);
  body.append(wrap);
  return { update() {}, key() {} };
}

function connectGame(body, ctx, o) {
  const wrap = el('div', 'mg-connect');
  const box = el('div', 'mg-box');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 100 60');
  box.append(svg);
  const timer = el('div', 'mg-prog', '<i></i>');
  wrap.append(timer, box);
  body.append(wrap);
  let nodes = [], step = 0, t = 0;
  const T = o.time;
  const build = () => {
    box.querySelectorAll('button').forEach((b) => b.remove());
    svg.innerHTML = '';
    nodes = [];
    for (let i = 0; i < o.n; i++) {
      let x, y, ok;
      do { x = 8 + Math.random() * 84; y = 8 + Math.random() * 44; ok = nodes.every((q) => Math.hypot(q.x - x, (q.y - y) * 1.6) > 18); } while (!ok);
      const b = el('button', 'mg-node', String(i + 1));
      b.style.left = x + '%'; b.style.top = (y / 60) * 100 + '%';
      b.addEventListener('click', () => {
        if (i === step) {
          b.classList.add('ok');
          if (step > 0) { const a = nodes[step - 1]; const l = document.createElementNS('http://www.w3.org/2000/svg', 'line'); l.setAttribute('x1', a.x); l.setAttribute('y1', a.y); l.setAttribute('x2', x); l.setAttribute('y2', y); svg.append(l); }
          step++;
          if (step >= o.n) ctx.done();
        } else { o.onWrong?.(); reset(); }
      });
      box.append(b);
      nodes.push({ x, y, b });
    }
  };
  const reset = () => { step = 0; t = 0; build(); };
  build();
  return {
    update(dt) { t += dt; timer.firstElementChild.style.width = Math.max(0, 100 - (t / T) * 100) + '%'; if (t > T) { o.onWrong?.(); reset(); } },
    key() {},
  };
}

// ---------------------------------------------------------------- manager
export function createTasks({ noise, toast, onAllDone }) {
  const ui = { panel: document.getElementById('task'), title: document.getElementById('taskTitle'), body: document.getElementById('taskBody'), msg: document.getElementById('taskMsg'), close: document.getElementById('taskClose') };
  const list = TASKS.map((t) => ({ ...t, bed: BEDS.find((b) => b.patient === t.patient), done: false }));
  const T = { list, active: null, game: null, kidTimer: 35 };
  const bedNoise = (task, r, why) => noise(task.bed.x, task.bed.z, r, why);
  const say = (m) => { ui.msg.textContent = m; };
  T.reset = () => { for (const t of list) t.done = false; T.close(); T.kidTimer = 35; };
  T.doneCount = () => list.filter((t) => t.done).length;
  T.inReach = (p) => {
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    for (const t of list) {
      if (t.done) continue;
      const dx = t.bed.x - p.x, dz = t.bed.z - p.z, d = Math.hypot(dx, dz);
      if (d < 2.1 && (d < 0.9 || (dx * fx + dz * fz) / d > 0.2)) return t;
    }
    return null;
  };
  T.open = (task) => {
    const difficulty = T.diff || 1;
    T.active = task;
    ui.panel.hidden = false;
    ui.title.textContent = task.title;
    ui.body.innerHTML = '';
    say('');
    const ctx = { done: () => finish(task) };
    if (task.id === 'kid') {
      say('Press SHH! (or Space) when the marker is in the green. Every miss = a SCREAM.');
      T.game = timingGame(ui.body, ctx, { hits: 4, zone: 0.24 / difficulty, speed: 1.1 * difficulty, button: '🤫 SHH!', onMiss: () => { bedNoise(task, 16, 'scream'); toast('😭 AAAAAAAAH!'); }, onHit: (h) => say(['…sniff', 'okay…', 'mmh…', ''][h - 1] || '') });
    } else if (task.id === 'grandpa') {
      say('Pick his pills in the order on the prescription. Wrong pill: he spits it out. Loudly.');
      T.game = pillGame(ui.body, ctx, { onWrong: () => { bedNoise(task, 4.5, 'spit'); say('*PTOO!* "That\u2019s not mine, nurse!"'); } });
    } else if (task.id === 'bob') {
      say('Keep the bedpan level (◀ ▶ or A/D). Don\u2019t spill. Please don\u2019t spill.');
      T.game = balanceGame(ui.body, ctx, { time: 4, wobble: 1.0 * difficulty, onSpill: () => { bedNoise(task, 7, 'spill'); say('*SPLASH* …oh no. Again.'); } });
    } else if (task.id === 'ivlady') {
      const chat = ['"…and my grandson, the doctor, he says—"', '"Did I tell you about my hip?"', '"In MY day nurses wore hats, dear."', '"Ooh, is that the head nurse? She\u2019s lovely."'];
      say(chat[Math.floor(Math.random() * chat.length)] + ' Connect the IV line 1 → 4 before the timer runs out.');
      T.game = connectGame(ui.body, ctx, { n: 4, time: 8 / difficulty, onWrong: () => { bedNoise(task, 3.5, 'chatter'); say('"OW! Careful, dear!" Try again: 1 → 4.'); } });
    } else if (task.id === 'frank') {
      say('Charge… CLEAR! Hit the green 3 times. Every shock is LOUD.');
      T.game = timingGame(ui.body, ctx, { hits: 3, zone: 0.2 / difficulty, speed: 1.3 * difficulty, button: '⚡ CLEAR!', onMiss: () => { bedNoise(task, 15, 'shock'); toast('⚡ BZZZT! (missed)'); }, onHit: () => { bedNoise(task, 15, 'shock'); toast('⚡ BZZT!'); } });
    }
  };
  function finish(task) {
    task.done = true;
    T.onDone?.(task);
    toast('✔ ' + task.title.replace(/^(\w)/, (m) => m) + ': done!');
    T.close();
    if (list.every((t) => t.done)) onAllDone?.();
  }
  T.close = () => { T.active = null; T.game = null; ui.panel.hidden = true; ui.body.innerHTML = ''; };
  ui.close.addEventListener('click', () => T.close());
  T.update = (dt) => {
    T.game?.update(dt);
    // the kid screams every now and then until you calm them
    const kid = list.find((t) => t.id === 'kid');
    if (!kid.done && T.active !== kid) {
      T.kidTimer -= dt;
      if (T.kidTimer <= 0) { T.kidTimer = 38 + Math.random() * 20; bedNoise(kid, 16, 'scream'); toast('😭 The kid in Bed 1 is SCREAMING!'); }
    }
  };
  T.key = (code, down) => (T.game ? T.game.key(code, down) : false);
  return T;
}
