/* =========================================================================
   NET — multiplayer client. Talks to tools/server.mjs over a WebSocket.
   Servers hold up to 6 players: one per plot. Each player spawns on their plot,
   their name floats above it, and everyone sees each other walk, jump, do
   push-ups and show off their pets. If the server can't be reached the game
   keeps working offline and retries in the background.
   ========================================================================= */
'use strict';

const Net = {
  ws: null, online: false, slot: 0, id: null, room: null, others: new Map(),
  httpBase: '', tries: 0, sendT: 0, lastInfo: '',

  url() {
    let u = '';
    try { u = new URLSearchParams(location.search).get('server') || ''; } catch (e) { u = ''; }
    return (u || CONFIG.SERVER_URL || '').replace(/\/$/, '');
  },

  init() {
    this.httpBase = this.url();
    this.chip = $('netChip');
    this.setChip();
    if (!this.httpBase || typeof WebSocket === 'undefined') return;
    this.connect();
    window.addEventListener('online', () => { if (!this.ws) this.connect(); });
  },

  connect(room) {
    if (this.ws) return;
    let ws;
    try { ws = new WebSocket(this.httpBase.replace(/^http/, 'ws') + '/ws'); } catch (e) { this.retry(); return; }
    this.ws = ws; this.connecting = true; this.setChip();
    // free servers can take up to a minute to wake up: give the first try longer
    const timeout = setTimeout(() => { if (this.connecting) ws.close(); }, this.tries ? 15000 : 70000);
    ws.onopen = () => { this.send({ t: 'hello', ...this.info(), room: room || null }); };
    ws.onmessage = e => { if (!S) return; let m; try { m = JSON.parse(e.data); } catch (err) { return; } this.onMessage(m); };
    ws.onclose = () => {
      clearTimeout(timeout);
      if (this.kicked) { this.ws = null; this.online = false; this.clearOthers(); this.setChip(); return; }
      if (!S) return;                               // the page is reloading (reset / loaded a save)
      const was = this.online;
      this.ws = null; this.online = false; this.connecting = false;
      this.clearOthers(); this.refreshPlots(); this.setChip();
      if (Trade.state) { Trade.state = null; Trade.offer = []; if (UI.open === 'trade') UI.refresh(); }
      if (was && !this.hopping) UI.toast('⚠️ Lost connection to the server. Reconnecting…', '#ff6b6b');
      if (this.hopping) { this.hopping = false; this.connect(); } else this.retry();
    };
    ws.onerror = () => { /* onclose follows */ };
  },
  retry() {
    this.tries++;
    clearTimeout(this.retryT);
    this.retryT = setTimeout(() => this.connect(), Math.min(60000, 3000 * Math.pow(1.6, Math.min(this.tries, 8))));
  },
  // leave this server and join another one that has space
  hop() { if (!this.ws) return; this.hopping = true; this.ws.close(); },
  send(m) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); },

  info() {
    if (!S) return {};
    const pets = S.equipped.slice(0, 3).map(u => { const p = S.pets.find(x => x.u === u); return p ? p.p + 1000 * (p.v || 0) : -1; }).filter(x => x >= 0);
    return { name: S.name, str: Game.strength(), pets, ex: S.exercise, chain: !!S.chainOn, owner: Admin.on(), lk: Admin.lkOn(), fit: Avatar.pack(S.outfit), sz: Game.sizeK || 1 };
  },
  sendInfo() {
    const i = this.info(), key = JSON.stringify(i);
    if (key === this.lastInfo) return; this.lastInfo = key;
    this.send({ t: 'info', ...i });
  },
  // pet numbers on the wire are id + 1000 * variant
  sendHatch(pet, v = 0) { if (PETS[pet].r >= 3 || v) this.send({ t: 'hatch', pet: pet + 1000 * v }); },

  onMessage(m) {
    switch (m.t) {
      case 'welcome': {
        this.online = true; this.connecting = false; this.tries = 0;
        this.id = m.id; this.room = m.room; this.slot = m.slot; this.lastInfo = '';
        m.players.forEach(p => this.addOther(p));
        this.refreshPlots(); this.setChip();
        // move to your own plot if you haven't walked away from the spawn yet
        const P = Game.player.pos;
        if (Game.mode === 'walk' && !Drop.active && Game.spawnPos && P.distanceTo(Game.spawnPos) < 3) Game.spawnAtPlot();
        UI.toast(`🌐 Joined server <b>#${m.room}</b> • ${m.players.length + 1}/${CONFIG.MAX_PLAYERS} players • you have plot ${m.slot + 1}`, '#3d9bff');
        Game.updateBoard();
        if (UI.open === 'leaderboard') UI.refresh();
        break;
      }
      case 'join': this.addOther(m.p); this.refreshPlots(); this.setChip(); UI.toast(`👋 <b>${U.esc(m.p.name)}</b> joined the server`); break;
      case 'leave': { const o = this.others.get(m.id); if (o) { UI.toast(`👋 ${U.esc(o.name)} left`); this.removeOther(o); } this.refreshPlots(); this.setChip(); if (UI.open === 'admin') UI.refresh(); break; }
      case 'info': { const o = this.others.get(m.id); if (o) { Object.assign(o, { name: m.name, str: m.str, ex: m.ex }); o.char.setChain(m.chain); o.char.setOutfit(Avatar.unpack(m.fit)); o.char.setSize(m.sz || 1); this.drawTag(o); this.setPets(o, m.pets || []); this.refreshPlots(); if (UI.open === 'admin') UI.refresh(); } break; }
      case 'hatch': {
        const o = this.others.get(m.id), id = m.pet % 1000, v = Math.floor(m.pet / 1000), p = PETS[id]; if (!o || !p || !VARIANTS[v]) break;
        const R = RARITIES[p.r], col = R.color === 'rainbow' ? '#ff7af6' : R.color;
        if (!Hype.remote(o, id, v)) UI.toast(`🥚 <b>${U.esc(o.name)}</b> hatched a ${v ? VARIANTS[v].icon + ' ' : ''}<b style="color:${col}">${R.name}</b> ${U.esc(petName({ p: id, v }))}!`, col);
        Chat.add(null, `🥚 ${U.esc(o.name)} hatched a ${v ? VARIANTS[v].n + ' ' : ''}${R.name} ${U.esc(PETS[id].n)}!`, col);
        break;
      }
      case 'gift': Admin.receive(m.g, String(m.from || 'Owner')); break;
      case 'chat': Chat.receive(m); break;
      case 'shout': Owner.showShout(String(m.from || 'Owner'), String(m.m || 'LK')); break;
      case 'kicked': Owner.kicked(String(m.by || 'The owner')); break;
      case 'treq': Trade.onRequest(m); break;
      case 'tstate': Trade.onState(m); break;
      case 'tdone': Trade.onDone(m); break;
      case 'tend': Trade.onEnd(m); break;
      case 'snap': {
        const now = performance.now();
        m.p.forEach(a => {
          const o = this.others.get(a[0]); if (!o) return;
          o.buf.push({ t: now, x: a[1], y: a[2], z: a[3], yaw: a[4], sp: a[5], fl: a[6], ex: a[7], ph: a[8] });
          if (o.buf.length > 12) o.buf.shift();
        });
        break;
      }
    }
  },

  /* ---------- other players ---------- */
  addOther(p) {
    if (this.others.has(p.id)) return;
    const char = new Character(Game.scene, { shirt: PLOT_COLORS[p.slot % PLOT_COLORS.length], shoes: 0xffffff, band: PLOT_COLORS[(p.slot + 3) % PLOT_COLORS.length] });
    char.root.position.set(p.x || 0, 0, p.z || 0);
    const tag = World.textSprite([{ t: p.name }], { w: 420, h: 120, scale: 3.2, bgTop: 'rgba(20,24,40,0.7)', bgBot: 'rgba(20,24,40,0.7)' });
    tag.material.depthTest = false; tag.renderOrder = 5;
    Game.scene.add(tag);
    const o = { id: p.id, slot: p.slot, name: p.name, bot: !!p.bot, str: p.str, ex: p.ex || 0, char, tag, buf: [], pets: [], petIds: [], yaw: 0 };
    this.others.set(p.id, o);
    char.setChain(p.chain);
    char.useAvatar(Avatar.unpack(p.fit));
    char.setSize(p.sz || 1);
    this.drawTag(o); this.setPets(o, p.pets || []);
    if (UI.open === 'admin') UI.refresh();
  },
  drawTag(o) { World.drawSprite(o.tag, [{ t: (o.bot ? '🤖 ' : '') + o.name, size: 50 }, { t: o.bot ? 'BOT' : `💪 ${U.num(o.str || 0)}`, size: 36, c: o.bot ? '#7fd6ff' : '#ffe14d' }]); },
  setPets(o, ids) {
    ids = ids.filter(n => PETS[n % 1000] && VARIANTS[Math.floor(n / 1000)]).slice(0, 3);
    if (ids.join() === o.petIds.join()) return;
    o.pets.forEach(g => Game.scene.remove(g));
    o.petIds = ids;
    o.pets = ids.map(n => { const g = PetFactory.create(n % 1000, 0.75, Math.floor(n / 1000)); Game.scene.add(g); return g; });
  },
  removeOther(o) {
    o.char.disposed = true;
    Game.scene.remove(o.char.root); Game.scene.remove(o.tag);
    o.pets.forEach(g => Game.scene.remove(g));
    o.tag.material.map.dispose(); o.tag.material.dispose();
    this.others.delete(o.id);
  },
  clearOthers() { [...this.others.values()].forEach(o => this.removeOther(o)); },

  // plot names: yours plus everyone on the server
  refreshPlots() {
    const names = Array(CONFIG.MAX_PLAYERS).fill(null);
    this.others.forEach(o => { if (o.slot < names.length) names[o.slot] = o.name; });
    names.forEach((n, k) => World.setPlotName(k, k === this.slot ? S.name : n, k === this.slot));
  },

  statusText() { return this.online ? `🟢 Server #${this.room} • ${this.others.size + 1}/${CONFIG.MAX_PLAYERS} players` : this.connecting ? '🟡 Connecting to server…' : this.httpBase ? '⚪ Offline (retrying)' : '⚪ Offline'; },
  setChip() {
    if (!this.chip) return;
    const txt = this.online ? `🟢 ${this.others.size + 1}/${CONFIG.MAX_PLAYERS}` : this.connecting ? '🟡 …' : '⚪ Offline';
    this.chip.textContent = txt; this.chip.className = this.online ? 'on' : 'off';
    this.chip.title = this.statusText();
  },

  update(dt, t) {
    // send my state 10 times a second
    this.sendT -= dt;
    if (this.online && this.sendT <= 0) {
      this.sendT = 0.1;
      const P = Game.player, np = Game.netPose || { m: 0 }, r = Game.char.root;
      const m = Drop.active ? 2 : np.m;
      const pos = m === 1 ? r.position : P.pos, yaw = m === 1 ? r.rotation.y : P.yaw;
      this.send({ t: 's', s: [+pos.x.toFixed(2), +pos.y.toFixed(2), +pos.z.toFixed(2), +yaw.toFixed(3), +P.speed.toFixed(2), (P.grounded ? 1 : 0) | (m << 1), m === 3 ? np.ex : S.exercise, +(np.ph || 0).toFixed(3)] });
      if ((this.infoT = (this.infoT || 0) - 0.1) <= 0) { this.infoT = 2; this.sendInfo(); }
    }
    if (!this.others.size) return;
    // draw everyone 120 ms in the past, smoothly between the two snapshots around that time
    const rt = performance.now() - 120, cam = Game.camera.position;
    this.others.forEach(o => {
      const b = o.buf; if (!b.length) return;
      let a = b[0], c = b[b.length - 1];
      for (let i = 0; i < b.length - 1; i++) if (b[i].t <= rt && b[i + 1].t >= rt) { a = b[i]; c = b[i + 1]; break; }
      const k = c.t > a.t ? U.clamp((rt - a.t) / (c.t - a.t), 0, 1) : 1;
      const x = U.lerp(a.x, c.x, k), y = U.lerp(a.y, c.y, k), z = U.lerp(a.z, c.z, k);
      const yaw = U.angleLerp(a.yaw, c.yaw, k), mode = c.fl >> 1;
      const far = Math.hypot(x - cam.x, z - cam.z) > 110;
      o.char.root.visible = !far; o.tag.visible = !far;
      const ch = o.char;
      ch.root.position.set(x, y, z); ch.root.rotation.y = yaw;
      if (!far) {
        if (mode === 1) ch.posePushup(EXERCISES[c.ex] ? EXERCISES[c.ex].pose : 'standard', c.ph, t, 0);
        if (mode === 3 && EMOTES[c.ex]) ch.playEmote(EMOTES[c.ex][0]); else if (ch.av && ch.av.emote) ch.stopEmote();
        if (mode !== 1) ch.poseLocomotion(dt, U.lerp(a.sp, c.sp, k), !!(c.fl & 1), (c.y - a.y) / Math.max(0.05, (c.t - a.t) / 1000), t);
      }
      o.tag.position.set(x, y + (mode === 1 ? 2.4 : 3.6) * (ch.sizeK || 1), z);
      // their pets trot behind them
      o.pets.forEach((g, i) => {
        const side = (i - (o.pets.length - 1) / 2) * 1.6;
        const tx = x - Math.sin(yaw) * 2.2 + Math.cos(yaw) * side, tz = z - Math.cos(yaw) * 2.2 - Math.sin(yaw) * side;
        const dx = tx - g.position.x, dz = tz - g.position.z, d = Math.hypot(dx, dz);
        if (d > 25) g.position.set(tx, 0, tz);
        else if (d > 0.3) { const s = Math.min(1, dt * 4); g.position.x += dx * s; g.position.z += dz * s; g.rotation.y = U.angleLerp(g.rotation.y, Math.atan2(dx, dz), Math.min(1, dt * 8)); }
        g.visible = !far;
        if (!far) PetFactory.animate(g, t, d > 0.5);
      });
    });
  },
};
