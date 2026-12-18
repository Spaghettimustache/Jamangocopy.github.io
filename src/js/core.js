/* =========================================================================
   CORE — helpers, sound, saving, leaderboard service
   ========================================================================= */
'use strict';

const U = {
  clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
  lerp: (a, b, t) => a + (b - a) * t,
  rand: (a, b) => a + Math.random() * (b - a),
  pick: arr => arr[(Math.random() * arr.length) | 0],
  ease: t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,
  money(n) {
    n = Math.floor(n);
    if (n < 1000) return '$' + n;
    const s = ['K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
    let i = -1;
    while (n >= 1000 && i < s.length - 1) { n /= 1000; i++; }
    return '$' + (n >= 100 ? n.toFixed(0) : n >= 10 ? n.toFixed(1) : n.toFixed(2)).replace(/\.0+$/, '') + s[i];
  },
  num(n) { return U.money(n).slice(1); },
  odds(n) { return '1 in ' + (n >= 1e6 ? U.num(n) : Math.round(n).toLocaleString()); },
  hex(c) { return '#' + c.toString(16).padStart(6, '0'); },
  uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); },
  time(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); },
  angleLerp(a, b, t) { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + d * t; },
  esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); },
};

/* ---------------- Sound: everything synthesised with WebAudio ---------------- */
const Sound = {
  ctx: null, master: null, musicGain: null, enabled: true, music: true, musicTimer: null,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.gain.value = 0.5; this.master.connect(this.ctx.destination);
    this.musicGain = this.ctx.createGain(); this.musicGain.gain.value = this.music ? 0.12 : 0; this.musicGain.connect(this.ctx.destination);
    this.startMusic();
  },
  tone(freq, dur = 0.12, type = 'square', vol = 0.25, slide = 0, delay = 0) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  },
  noise(dur = 0.2, vol = 0.3, freq = 800, delay = 0) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime + delay;
    const buf = this.ctx.createBuffer(1, Math.ceil(this.ctx.sampleRate * dur), this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const s = this.ctx.createBufferSource(); s.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
    const g = this.ctx.createGain(); g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t);
  },
  play(name, arg) {
    switch (name) {
      case 'click': this.tone(660, 0.06, 'triangle', 0.18); break;
      case 'rep': this.tone(300 + Math.random() * 40, 0.09, 'triangle', 0.25, 220); break;
      case 'coin': this.tone(988, 0.07, 'square', 0.12); this.tone(1319, 0.14, 'square', 0.12, 0, 0.06); break;
      case 'jump': this.tone(260, 0.16, 'triangle', 0.18, 300); break;
      case 'step': this.noise(0.05, 0.05, 500); break;
      case 'error': this.tone(160, 0.18, 'sawtooth', 0.15, -60); break;
      case 'level': [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.22, 'square', 0.14, 0, i * 0.08)); break;
      case 'unlock': [392, 523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.22, 0, i * 0.07)); this.noise(0.5, 0.1, 3000, 0.3); break;
      case 'meter': this.tone(880, 0.05, 'sine', 0.06); break;
      case 'perfect': [784, 1175, 1568].forEach((f, i) => this.tone(f, 0.18, 'square', 0.14, 0, i * 0.05)); break;
      case 'thud': this.noise(0.4, 0.5, 300); this.tone(90, 0.35, 'sine', 0.5, -50); break;
      case 'dig': this.noise(0.08, 0.08, 900); break;
      case 'gift': [1047, 1319, 1568, 2093].forEach((f, i) => this.tone(f, 0.12, 'triangle', 0.16, 0, i * 0.04)); break;
      case 'crack': this.noise(0.12, 0.3, 2500); this.tone(1200, 0.05, 'square', 0.08, -600); break;
      case 'hatch': {
        const r = arg || 0;
        const base = [523, 587, 659, 698, 784, 880, 988, 1047, 1175, 1319, 1397, 1568, 1760, 2093][Math.min(13, r)];
        const seq = r >= 7 ? [0, 4, 7, 12, 16, 19, 24, 28, 31, 36] : r >= 4 ? [0, 4, 7, 12, 16, 19, 24] : r >= 2 ? [0, 4, 7, 12] : [0, 7, 12];
        seq.forEach((st, i) => this.tone(base * Math.pow(2, st / 12), 0.3, r >= 5 ? 'sawtooth' : 'square', 0.13, 0, i * 0.07));
        this.noise(0.6, 0.15, 4000);
        break;
      }
      case 'buy': this.tone(523, 0.08, 'square', 0.15); this.tone(784, 0.15, 'square', 0.15, 0, 0.07); break;
      case 'harvest': this.tone(700, 0.08, 'triangle', 0.2, 300); this.tone(1050, 0.1, 'triangle', 0.15, 0, 0.06); break;
      case 'sell': this.tone(1200, 0.06, 'square', 0.1); this.tone(900, 0.1, 'square', 0.1, 0, 0.05); break;
      case 'whoosh': this.noise(0.5, 0.2, 1200); break;
    }
  },
  // A gentle generated loop. Pentatonic melody over two chords.
  startMusic() {
    if (!this.ctx || this.musicTimer) return;
    const notes = [0, 2, 4, 7, 9, 12, 14, 16];
    const chords = [[48, 55, 64], [45, 52, 60], [41, 48, 57], [43, 50, 59]];
    let step = 0;
    const midi = m => 440 * Math.pow(2, (m - 69) / 12);
    const play = (f, t, d, type, v) => {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0005, t + d);
      o.connect(g); g.connect(this.musicGain); o.start(t); o.stop(t + d + 0.05);
    };
    const tick = () => {
      if (!this.ctx) return;
      const t = this.ctx.currentTime + 0.05;
      const chord = chords[Math.floor(step / 8) % 4];
      if (step % 8 === 0) chord.forEach(m => play(midi(m), t, 2.2, 'triangle', 0.18));
      if (step % 2 === 0 || Math.random() < 0.3) play(midi(72 + U.pick(notes)), t, 0.35, 'sine', 0.22);
      if (step % 4 === 0) play(midi(chord[0] - 12), t, 0.5, 'sine', 0.3);
      step++;
    };
    this.musicTimer = setInterval(tick, 280);
  },
  setMusic(on) { this.music = on; if (this.musicGain) this.musicGain.gain.value = on ? 0.12 : 0; },
};

/* ---------------- Save system (localStorage) ---------------- */
const Save = {
  defaults() {
    return {
      v: 1, name: 'Player' + Math.floor(1000 + Math.random() * 9000),
      money: 0, totalMoney: 0, xp: 0, totalXp: 0, level: 1,
      exercises: [0], exercise: 0,
      gardens: [0], lastGarden: 0,
      pets: [], equipped: [], discovered: {}, slots: CONFIG.START_SLOTS,
      perks: {}, boosts: { xp: 0, money: 0 },
      pads: {}, rebirths: 0, reps: 0, hatches: 0, drops: 0, bestDepth: 0,
      settings: { sound: true, music: true, shadows: true, quality: (window.matchMedia && matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600) ? 'medium' : 'high', sens: 1, invertY: false },
      createdAt: Date.now(), lastSave: Date.now(), tutorial: 0,
      pos: null, ownerUsed: false,
      chainOwned: false, chainOn: false,        // custom S chain (from the owner panel)
      outfit: { shirt: 0, pants: 5, shoes: 9, hair: 11, head: -1, face: -1, neck: -1, back: -1 },
      clothes: [0, 5, 9, 11], emotes: [0],      // owned clothing item indices / emote indices (see avatar.js)
      nextThrow: null, luckGift: null,           // gifts from the owner: forced next hatch, luck for the next throws
    };
  },
  load() {
    let data = null;
    try { data = JSON.parse(localStorage.getItem(CONFIG.SAVE_KEY)); } catch (e) { data = null; }
    const d = this.defaults();
    if (!data || typeof data !== 'object') return d;
    // merge so new fields added in future versions get default values
    for (const k in d) if (!(k in data)) data[k] = d[k];
    data.settings = Object.assign(d.settings, data.settings || {});
    data.boosts = Object.assign(d.boosts, data.boosts || {});
    return data;
  },
  write(state) {
    state.lastSave = Date.now();
    try { localStorage.setItem(CONFIG.SAVE_KEY, JSON.stringify(state)); return true; } catch (e) { return false; }
  },
  wipe() { try { localStorage.removeItem(CONFIG.SAVE_KEY); } catch (e) { /* ignore */ } },
};

/* ---------------- Leaderboards ----------------
   LeaderboardService talks to a "provider". LocalProvider works offline with
   simulated rivals. RemoteProvider is used when CONFIG.LEADERBOARD_API_URL is set:
     POST {url}/scores        body {id,name,level,money,pets,xp}
     GET  {url}/scores?cat=level|money|pets|xp   -> [{id,name,level,money,pets,xp}, ...]
   See README for a tiny example server.                                       */
const LocalProvider = {
  key: 'gardenPushupSim_board_v1',
  bots() {
    let seed = null;
    try { seed = JSON.parse(localStorage.getItem(this.key)); } catch (e) { seed = null; }
    if (!seed) {
      seed = { start: Date.now(), bots: BOT_NAMES.map((n, i) => ({ id: 'bot' + i, name: n, skill: 0.4 + Math.random() * 1.6, base: 1 + Math.floor(Math.random() * 18) })) };
      try { localStorage.setItem(this.key, JSON.stringify(seed)); } catch (e) { /* ignore */ }
    }
    // rivals keep progressing slowly over real time so the board feels alive
    const hours = (Date.now() - seed.start) / 3600000;
    return seed.bots.map(b => {
      const level = Math.min(95, Math.floor(b.base + b.skill * (6 * Math.sqrt(hours * 6) + hours * 2)));
      let xp = 0; for (let l = 1; l < level; l++) xp += xpForLevel(l);
      return { id: b.id, name: b.name, level, xp: Math.floor(xp * (1 + b.skill * 0.2)),
        money: Math.floor(Math.pow(level, 3.4) * 4 * b.skill), pets: Math.min(50, Math.floor(level * 0.55 * b.skill + 2)) };
    });
  },
  async submit() { /* the player row is added live in fetch() */ },
  async fetch(cat, me) {
    const rows = this.bots();
    rows.push(me);
    return rows.sort((a, b) => b[cat] - a[cat]);
  },
};
const RemoteProvider = {
  async submit(me) {
    await fetch(Leaderboard.base() + '/scores', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(me),
    });
  },
  async fetch(cat, me) {
    const r = await fetch(Leaderboard.base() + '/scores?cat=' + encodeURIComponent(cat));
    const rows = (await r.json()).filter(x => x.id !== me.id && x.name !== me.name);
    rows.push(me);
    return rows.sort((a, b) => b[cat] - a[cat]);
  },
};
const Leaderboard = {
  // the game server also hosts the online leaderboard; offline we use the local one with rivals
  base() { return (CONFIG.LEADERBOARD_API_URL || (typeof Net !== 'undefined' && Net.online ? Net.httpBase : '')).replace(/\/$/, ''); },
  provider() { return this.base() ? RemoteProvider : LocalProvider; },
  async submit(me) { try { await this.provider().submit(me); } catch (e) { /* offline: ignore */ } },
  async fetch(cat, me) {
    try { return await this.provider().fetch(cat, me); }
    catch (e) { return LocalProvider.fetch(cat, me); }
  },
};
