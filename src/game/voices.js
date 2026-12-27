// Voice notes & meme clips: bundled files (sounds/manifest.json) + your own uploads (saved in this browser).
export const CATS = {
  voice: [
    ['spotted', 'The moment she sees you', 'OYE! · oye ruk!'],
    ['chase', 'Every few seconds while chasing', 'oye ruk ja! · haye ye wo! · bhaag kahan rahi ho?!'],
    ['lost', 'She lost you', 'kahan gayi… · mil jao gi tum'],
    ['search', 'Searching / pretending to leave', 'hmmm… · main jaanti hoon tum yahin ho'],
    ['stuck', 'Wedged in a narrow door', 'haye meri kamar! · uff!'],
    ['slip', 'Slipped on your puddle', 'haaaye!'],
    ['asleep', 'Anesthesia kicks in', 'yawn · aaah…'],
    ['wake', 'Wakes up ENRAGED', 'ab dekhna!'],
    ['caught', 'She catches you', 'pakar liya!'],
    ['idle', 'Muttering on patrol', 'grumbling · tutting'],
  ],
  meme: [
    ['caught', 'When you get caught', 'vine boom, bruh, airhorn…'],
    ['spotted', 'When she spots you', 'record scratch, alarm…'],
    ['slip', 'When she slips', 'fart, cartoon slip…'],
    ['win', 'When you escape', 'victory sound'],
  ],
  scream: [
    ['player', 'You, when she catches you', 'your scream'],
    ['kid', 'The screaming kid in Bed 1', 'a child screaming'],
  ],
};
const GAP = { chase: 3.2, idle: 18, search: 6, lost: 4, spotted: 1, stuck: 2, slip: 1, asleep: 1, wake: 1, caught: 0 };

export function subtitleFrom(name) {
  const base = name.replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' ').replace(/\s+\d+$/, '').trim();
  return base ? base[0].toUpperCase() + base.slice(1) + (/[!?.…]$/.test(base) ? '' : '!') : '';
}

function idb() {
  return new Promise((res) => {
    try {
      const r = indexedDB.open('codebrown', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('clips', { keyPath: 'id', autoIncrement: true });
      r.onsuccess = () => res(r.result);
      r.onerror = () => res(null);
    } catch { res(null); }
  });
}
const tx = (db, mode, fn) => new Promise((res) => { try { const t = db.transaction('clips', mode); const st = t.objectStore('clips'); const out = fn(st); t.oncomplete = () => res(out?.result ?? out); t.onerror = () => res(null); } catch { res(null); } });

export function createVoices(audio, { onSubtitle } = {}) {
  const V = { clips: [], db: null };
  const last = {}, lastName = {};
  let voiceBusyUntil = 0;

  V.load = async () => {
    // bundled clips
    try {
      const m = await (await fetch('sounds/manifest.json', { cache: 'no-cache' })).json();
      for (const group of Object.keys(m)) for (const cat of Object.keys(m[group])) for (const entry of m[group][cat]) {
        const file = typeof entry === 'string' ? entry : entry.file; // entry: "name.mp3" or { file, text }
        V.clips.push({ group, cat, name: file, text: entry.text, url: `sounds/${group}/${cat}/${encodeURIComponent(file)}`, builtIn: true });
      }
    } catch { /* no bundled clips yet */ }
    // your uploads
    V.db = await idb();
    if (V.db) {
      const rows = await tx(V.db, 'readonly', (st) => st.getAll());
      for (const r of rows || []) V.clips.push({ ...r, builtIn: false });
    }
  };
  async function buffer(c) {
    if (c.buf) return c.buf;
    if (!audio.ctx) return null;
    try {
      const ab = c.blob ? await c.blob.arrayBuffer() : await (await fetch(c.url)).arrayBuffer();
      c.buf = await audio.ctx.decodeAudioData(ab);
    } catch { c.bad = true; }
    return c.buf;
  }
  V.warm = () => { for (const c of V.clips) buffer(c); };
  V.list = (group, cat) => V.clips.filter((c) => c.group === group && c.cat === cat && !c.bad);
  V.count = (group, cat) => V.list(group, cat).length;

  // play a random clip of a category. Returns true if a clip played (else the caller uses a synth fallback).
  V.play = (group, cat, opts = {}) => {
    if (!audio.ready) return false;
    const t = audio.ctx.currentTime;
    const key = group + ':' + cat;
    if (group === 'voice') {
      if (t < voiceBusyUntil && !opts.force) return 'busy';
      if (last[key] && t - last[key] < (GAP[cat] ?? 2) && !opts.force) return 'busy';
    }
    let pool = V.list(group, cat).filter((c) => c.buf);
    if (pool.length > 1) pool = pool.filter((c) => c.name !== lastName[key]);
    if (!pool.length) { V.list(group, cat).forEach(buffer); return false; }
    const c = pool[Math.floor(Math.random() * pool.length)];
    lastName[key] = c.name; last[key] = t;
    const src = audio.ctx.createBufferSource(); src.buffer = c.buf;
    const dest = group === 'voice' ? audio.nurseVoice : opts.pos ? audio.positional(opts.pos, 'sfx') : group === 'scream' ? audio.sfxBus : audio.voiceBus;
    src.connect(dest);
    src.start();
    if (group === 'voice') { voiceBusyUntil = t + c.buf.duration + 0.25; onSubtitle?.(c.text ?? subtitleFrom(c.name), c.buf.duration); }
    return true;
  };

  V.add = async (group, cat, files) => {
    for (const f of files) {
      const rec = { group, cat, name: f.name, blob: f };
      if (V.db) { const id = await tx(V.db, 'readwrite', (st) => st.add(rec)); rec.id = id; }
      const c = { ...rec, builtIn: false };
      V.clips.push(c);
      buffer(c);
    }
  };
  V.remove = async (c) => {
    V.clips.splice(V.clips.indexOf(c), 1);
    if (V.db && c.id != null) await tx(V.db, 'readwrite', (st) => st.delete(c.id));
  };
  V.preview = async (c) => { audio.unlock(); const b = await buffer(c); if (!b) return; const s = audio.ctx.createBufferSource(); s.buffer = b; s.connect(audio.voiceBus); s.start(); };

  // ---------------------------------------------------------------- manager UI
  V.renderUI = (root) => {
    const esc = (t) => String(t).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
    const sec = (group, title, note) => `<h3>${title}</h3><p class="vnote">${note}</p>` + CATS[group].map(([cat, when, ex]) => {
      const list = V.clips.filter((c) => c.group === group && c.cat === cat);
      return `<div class="vrow"><div class="vhead"><b>${esc(cat)}</b><span>${esc(when)}</span><em>e.g. ${esc(ex)}</em></div>
        <div class="vclips">${list.map((c) => `<span class="vclip${c.bad ? ' bad' : ''}" data-i="${V.clips.indexOf(c)}"><button data-act="play" aria-label="Play">▶</button>${esc(c.name)}${c.builtIn ? ' <i>built-in</i>' : '<button data-act="del" aria-label="Delete">✕</button>'}</span>`).join('') || '<span class="vempty">none yet (uses a built-in sound)</span>'}</div>
        <label class="btn vadd">+ Add audio<input type="file" accept="audio/*" multiple data-group="${group}" data-cat="${cat}" hidden></label></div>`;
    }).join('');
    root.innerHTML = sec('voice', 'Head Nurse voice lines', 'Record yourself (phone voice memo is perfect) and add the files here. The file name becomes the subtitle: <code>oye-ruk-ja.m4a</code> → “Oye ruk ja!”. Saved in this browser only.')
      + sec('scream', 'Screams', 'Played instead of the built-in synth screams.')
      + sec('meme', 'Meme stingers', 'Optional sound effects layered on top of key moments.');
  };
  V.bindUI = (root) => {
    root.addEventListener('change', async (e) => {
      const inp = e.target.closest('input[type=file]');
      if (!inp || !inp.files.length) return;
      await V.add(inp.dataset.group, inp.dataset.cat, [...inp.files]);
      V.renderUI(root);
    });
    root.addEventListener('click', async (e) => {
      const b = e.target.closest('button[data-act]');
      if (!b) return;
      const c = V.clips[+b.closest('.vclip').dataset.i];
      if (!c) return;
      if (b.dataset.act === 'play') V.preview(c);
      else { await V.remove(c); V.renderUI(root); }
    });
  };
  return V;
}
