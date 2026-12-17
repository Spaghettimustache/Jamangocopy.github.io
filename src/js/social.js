/* =========================================================================
   SOCIAL — chat (with bubbles over heads), pet trading, and the owner's
   kick / LK shout tools. Everything goes through the game server (net.js).
   ========================================================================= */
'use strict';

const Chat = {
  log: [], open: false,
  init() {
    this.box = $('chatLog'); this.input = $('chatInput'); this.wrap = $('chat');
    $('chatBtn').addEventListener('click', e => { e.stopPropagation(); Sound.init(); if (this.open) this.blur(); else this.focus(); });
    this.input.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Enter') { this.send(this.input.value); this.input.value = ''; this.blur(); }
      if (e.key === 'Escape') this.blur();
    });
    $('chatSend').addEventListener('click', e => { e.stopPropagation(); this.send(this.input.value); this.input.value = ''; this.blur(); });
    this.add(null, 'Press <b>T</b> or 💬 to chat. Be nice!', '#9fe3ff');
  },
  focus() { this.open = true; this.wrap.classList.add('typing'); Input.keys = {}; setTimeout(() => this.input.focus(), 0); },
  blur() { this.open = false; this.wrap.classList.remove('typing'); this.input.blur(); },
  send(text) {
    text = String(text || '').replace(/[<>]/g, '').trim().slice(0, 120);
    if (!text) return;
    const now = Date.now();
    if (now - (this.lastT || 0) < 1000) { UI.toast('Slow down a little 🙂'); return; }
    this.lastT = now;
    if (!Net.online) { this.add(null, 'You are offline, so nobody can see chat right now.', '#ff9d9d'); return; }
    Net.send({ t: 'chat', m: text });
    this.add(S.name, U.esc(text), '#ffe14d', Admin.on());
    this.bubble(Game.char, text);
  },
  receive(m) {
    const o = Net.others.get(m.id); if (!o) return;
    this.add(m.name, U.esc(m.m), '#7fd6ff', m.owner);
    this.bubble(o.char, m.m);
  },
  add(name, html, color, owner) {
    const d = document.createElement('div'); d.className = 'chatLine';
    d.innerHTML = name ? `<b style="color:${color}">${owner ? '👑 ' : ''}${U.esc(name)}:</b> ${html}` : `<i style="color:${color}">${html}</i>`;
    this.box.appendChild(d);
    while (this.box.children.length > 40) this.box.firstChild.remove();
    this.box.scrollTop = this.box.scrollHeight;
    this.wrap.classList.add('recent'); clearTimeout(this.fadeT);
    this.fadeT = setTimeout(() => this.wrap.classList.remove('recent'), 9000);
  },
  // speech bubble above a character for a few seconds
  bubbles: [],
  bubble(ch, text) {
    const old = this.bubbles.find(b => b.ch === ch); if (old) this.dropBubble(old);
    const sp = World.textSprite([{ t: text.length > 34 ? text.slice(0, 33) + '…' : text, size: 40, c: '#222' }],
      { w: 620, h: 110, scale: 3.6, bgTop: 'rgba(255,255,255,0.95)', bgBot: 'rgba(235,240,255,0.95)' });
    sp.material.depthTest = false; sp.renderOrder = 6;
    Game.scene.add(sp);
    this.bubbles.push({ ch, sp, t: 6 });
  },
  dropBubble(b) { Game.scene.remove(b.sp); b.sp.material.map.dispose(); b.sp.material.dispose(); this.bubbles.splice(this.bubbles.indexOf(b), 1); },
  update(dt) {
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i]; b.t -= dt;
      if (b.t <= 0 || b.ch.disposed) { this.dropBubble(b); continue; }
      const r = b.ch.root.position, push = b.ch === Game.char ? Game.mode === 'pushup' : false;
      b.sp.position.set(r.x, r.y + (push ? 3.1 : 4.4) + (b.ch === Game.char ? 0 : 0.4), r.z);
      b.sp.visible = b.ch.root.visible;
      b.sp.material.opacity = Math.min(1, b.t * 2);
    }
  },
};

/* ---------------- trading ---------------- */
const Trade = {
  state: null, offer: [], pending: [],
  // a pet number on the wire (id + 1000 * variant) for one of my pet instances
  num(inst) { return inst.p + 1000 * (inst.v || 0); },
  request(id) {
    if (!Net.online) { UI.toast('You need to be online to trade.'); return; }
    Net.send({ t: 'treq', to: id }); this.waiting = id;
    const o = Net.others.get(id); UI.toast(`🤝 Trade request sent to <b>${U.esc(o ? o.name : 'player')}</b>`, '#3d9bff');
    UI.refresh();
  },
  onRequest(m) {
    if (this.state) { Net.send({ t: 'tdeny', from: m.from }); return; }
    this.pending = this.pending.filter(p => p.from !== m.from); this.pending.push({ from: m.from, name: m.name, t: Date.now() });
    UI.toast(`🤝 <b>${U.esc(m.name)}</b> wants to trade! Open 🤝 TRADE to answer.`, '#ffd23f');
    Sound.play('click');
    if (UI.open === 'trade') UI.refresh();
  },
  answer(from, yes) {
    this.pending = this.pending.filter(p => p.from !== from);
    Net.send({ t: yes ? 'tacc' : 'tdeny', from });
    UI.refresh();
  },
  onState(m) {
    const first = !this.state;
    this.state = m; this.waiting = null;
    // drop pets from my offer that I no longer own
    if (first) { this.offer = []; this.pending = []; }
    if (first || UI.open !== 'trade') UI.show('trade'); else UI.refresh();
  },
  toggle(u) {
    if (!this.state) return;
    const i = this.offer.indexOf(u);
    if (i >= 0) this.offer.splice(i, 1);
    else { if (this.offer.length >= 8) { UI.toast('You can offer up to 8 pets.'); return; } if (S.equipped.includes(u) && S.equipped.length <= 1) { /* fine */ } this.offer.push(u); }
    this.sendOffer();
  },
  sendOffer() {
    this.offer = this.offer.filter(u => S.pets.find(x => x.u === u));
    Net.send({ t: 'toffer', pets: this.offer.map(u => this.num(S.pets.find(x => x.u === u))) });
  },
  ready() { if (this.state) Net.send({ t: 'tready', on: !this.state.myReady }); },
  cancel() { if (this.state) Net.send({ t: 'tcancel' }); this.state = null; this.offer = []; UI.close(); },
  onEnd(m) { this.state = null; this.offer = []; this.waiting = null; UI.toast(`🤝 Trade ended: ${U.esc(m.why || '')}`, '#ff9d9d'); if (UI.open === 'trade') UI.refresh(); },
  onDone(m) {
    // give away the pets I offered (match by number), receive theirs
    const gave = [], got = [];
    (m.give || []).forEach(n => {
      const id = n % 1000, v = Math.floor(n / 1000);
      let i = S.pets.findIndex(x => this.offer.includes(x.u) && x.p === id && (x.v || 0) === v);
      if (i < 0) i = S.pets.findIndex(x => x.p === id && (x.v || 0) === v);
      if (i >= 0) { const q = S.pets[i]; S.pets.splice(i, 1); S.equipped = S.equipped.filter(u => u !== q.u); gave.push(q); }
    });
    (m.get || []).forEach(n => { const id = n % 1000, v = Math.floor(n / 1000); if (PETS[id] && VARIANTS[v]) { Game.awardPet(id, v, true); got.push({ p: id, v }); } });
    this.state = null; this.offer = [];
    Game.refreshPets(); Game.save();
    Sound.play('hatch', 3);
    UI.toast(`🤝 Trade with <b>${U.esc(m.name || 'player')}</b> done! You got ${got.length} pet${got.length === 1 ? '' : 's'}.`, '#5fe06a');
    if (UI.open === 'trade') UI.refresh();
  },
  render() {
    const st = this.state;
    if (!Net.online) return '<div class="empty">You are offline. Trading needs a server connection.</div>';
    if (!st) {
      const others = [...Net.others.values()];
      let h = '';
      if (this.pending.length) h += '<h3 class="secT">Requests</h3>' + this.pending.map(p => `<div class="row"><div class="rowIcon">🤝</div><div class="rowInfo"><b>${U.esc(p.name)}</b><span>wants to trade with you</span></div>
        <button class="btn green" data-act="tAcc" data-arg="${p.from}">Accept</button><button class="btn red" data-act="tDeny" data-arg="${p.from}">No</button></div>`).join('');
      h += '<h3 class="secT">Players on this server</h3>';
      h += others.length ? others.map(o => `<div class="row"><div class="rowIcon">🙂</div><div class="rowInfo"><b>${U.esc(o.name)}</b><span>💪 ${U.num(o.str || 0)}</span></div>
        <button class="btn green" data-act="tReq" data-arg="${o.id}" ${this.waiting === o.id ? 'disabled' : ''}>${this.waiting === o.id ? 'Sent…' : 'Trade'}</button></div>`).join('')
        : '<div class="empty">Nobody else is on your server right now.</div>';
      return '<p class="note">Swap pets with other players. Both players have to press <b>Ready</b>, and changing an offer un-readies both sides.</p>' + h;
    }
    const card = (n, extra = '') => { const id = n % 1000, v = Math.floor(n / 1000); return PETS[id] ? this.cardHtml(id, v, extra) : ''; };
    const mine = S.pets.slice().sort((a, b) => PETS[b.p].r - PETS[a.p].r || (b.v || 0) - (a.v || 0));
    return `<div class="tradeTop">
        <div class="tside"><h3 class="secT">Your offer ${st.myReady ? '✅' : ''}</h3><div class="grid tgrid">${(st.mine || []).map(n => card(n)).join('') || '<div class="empty small">Tap your pets below</div>'}</div></div>
        <div class="tside"><h3 class="secT">${U.esc(st.name)} offers ${st.theirReady ? '✅' : ''}</h3><div class="grid tgrid">${(st.theirs || []).map(n => card(n)).join('') || '<div class="empty small">Nothing yet</div>'}</div></div>
      </div>
      <div class="bar"><button class="btn ${st.myReady ? 'orange' : 'green'}" data-act="tReady">${st.myReady ? 'Not ready' : '✅ Ready'}</button><button class="btn red" data-act="tCancel">Cancel trade</button></div>
      <h3 class="secT">Your pets (tap to add / remove)</h3>
      <div class="grid">${mine.map(x => `<div class="pwrap" data-act="tPick" data-arg="${x.u}">${this.cardHtml(x.p, x.v || 0, this.offer.includes(x.u) ? '<div class="eqTag">✔</div>' : '', this.offer.includes(x.u) ? 'sel' : '')}</div>`).join('')}</div>`;
  },
  cardHtml(id, v, extra = '', cls = '') { return UI.petCard(id, extra, cls, v); },
};

/* ---------------- owner tools: kick + LK shout ---------------- */
const Owner = {
  kick(id) {
    if (!Admin.lkOn()) return;
    if (!Net.online) { UI.toast('You need to be online to kick players.'); return; }
    Net.sendInfo(); Net.send({ t: 'kick', to: id });
  },
  // make a player small or big (yourself, or anyone on your server)
  size(id, k) {
    if (!Admin.lkOn()) return;
    if (id === 'me' || id === Net.id) { Game.setSize(k); return; }
    if (!Net.online || !Net.others.has(id)) { UI.toast('That player left the server.'); return; }
    Net.sendInfo(); Net.send({ t: 'gift', to: id, g: { k: 'size', n: k } });
    const o = Net.others.get(id); UI.toast(`📏 Made <b>${U.esc(o.name)}</b> ${(SIZES.find(x => x[1] === k) || ['?'])[0]}`, '#b38bff');
  },
  // spawn / remove the 3 bots (Claude, pilot jr, luke jr) in your server, in the garden you're standing in
  bots(on) {
    if (!Admin.lkOn()) return;
    if (!Net.online) { UI.toast('You need to be online to spawn bots.', '#ff6b6b'); return; }
    if (!on) { Net.send({ t: 'bots', on: false }); UI.toast('🤖 Bots removed'); return; }
    const P = Game.player.pos;
    let g = World.gardens[0], bd = Infinity;
    World.gardens.forEach(x => { const d = Math.hypot(x.cx - P.x, x.cz - P.z); if (d < bd) { bd = d; g = x; } });
    const r = v => +v.toFixed(2);
    const map = { plots: g.plots.map(p => [r(p.pos.x), r(p.pos.z)]), station: [r(g.station.pos.x), r(g.station.pos.z), +g.station.yaw.toFixed(3)],
      drop: [r(g.drop.pos.x), r(g.drop.pos.z)], c: [r(g.cx), r(g.cz)] };
    Net.sendInfo(); Net.send({ t: 'bots', on: true, map });
    const free = CONFIG.MAX_PLAYERS - 1 - [...Net.others.values()].filter(o => !o.bot).length;
    UI.toast(free >= 3 ? '🤖 Spawned <b>Claude</b>, <b>pilot jr</b> and <b>luke jr</b>!' : free > 0 ? `🤖 Server is almost full: spawned ${free} bot${free > 1 ? 's' : ''}` : '⚠️ Server is full, no room for bots', '#3d9bff');
  },
  shout(text) {
    if (!Admin.lkOn()) return;
    text = String(text || 'LK').replace(/[<>]/g, '').trim().slice(0, 40) || 'LK';
    if (Net.online) { Net.sendInfo(); Net.send({ t: 'shout', m: text }); }
    else this.showShout(S.name, text);
  },
  showShout(from, text) {
    const el = $('shout');
    el.innerHTML = `<div class="shoutText">${U.esc(text)}</div><div class="shoutFrom">⚡ ${U.esc(from)}</div>`;
    el.classList.remove('go'); void el.offsetWidth; el.classList.add('go');
    Sound.play('unlock');
    FX.confetti && FX.confetti(Game.player.pos.clone().setY(3), 40);
  },
  kicked(by) {
    Net.kicked = true;
    try { Game.save(); } catch (e) { /* ignore */ }
    const el = $('kicked'); el.innerHTML = `<div class="loadBox"><h2>👢 You were kicked</h2><p>${U.esc(by || 'The owner')} kicked you from the server.</p><p class="small">This tab will close. If it doesn't, you can close it now.</p><button class="btn green" onclick="location.reload()">Rejoin</button></div>`;
    el.classList.add('show');
    Sound.play('error');
    // scripts may only close tabs they opened, so try a few tricks, then the message above stays
    setTimeout(() => { try { window.open('', '_self'); window.close(); } catch (e) { /* blocked */ } try { location.replace('about:blank'); } catch (e) { /* blocked */ } }, 1200);
  },
  render() {
    const others = [...Net.others.values()];
    const sizes = id => `<div class="admOpts">${SIZES.map(([n, k]) => `<button class="btn ${k === 1 ? 'green' : k < 1 ? 'blue' : 'orange'}" data-act="lkSize" data-arg="${id}:${k}">${n}</button>`).join('')}</div>`;
    const who = (icon, name, sub, id, kickable) => `<div class="row lkRow"><div class="rowIcon">${icon}</div><div class="rowInfo"><b>${name}</b><span>${sub}</span></div>
      <button class="btn red" data-act="kick" data-arg="${id === 'me' ? Net.id : id}" ${kickable ? '' : 'disabled'}>👢 Kick</button>${sizes(id)}</div>`;
    return `<p class="note">${Admin.on() ? 'Owner link: you have this menu and the 👑 Admin panel.' : 'LK link: only you can see this menu.'} <b>Shout</b> puts a giant message on every player's screen on every server. Press <b>Q</b> to hide the button.</p>
      <div class="row"><div class="rowIcon">📣</div><div class="rowInfo"><b>LK Shout</b><span>Shows a big “LK” for everyone</span></div><button class="btn green" data-act="lkShout" data-arg="LK">📣 SHOUT LK</button></div>
      <div class="row"><div class="rowIcon">✏️</div><div class="rowInfo"><b>Custom shout</b><input id="lkText" maxlength="40" placeholder="Type a message"></div><button class="btn" data-act="lkShoutCustom">📣 Shout</button></div>
      <div class="row"><div class="rowIcon">🤖</div><div class="rowInfo"><b>Bots</b><span>Claude, pilot jr and luke jr join your server (they walk, do push-ups, emote and chat)</span></div><button class="btn green" data-act="lkBots" data-arg="1">🤖 Spawn bots</button><button class="btn red" data-act="lkBots" data-arg="0">Remove</button></div>
      <h3 class="secT">Players: kick (closes their tab) or make them small / big</h3>
      ${who('🙋', U.esc(S.name) + ' (you)', 'kick yourself or change your size', 'me', Net.online)}
      ${others.map(o => who(o.bot ? '🤖' : '🙂', U.esc(o.name), o.bot ? 'bot • kick removes it' : '💪 ' + U.num(o.str || 0), o.id, true)).join('') || '<div class="empty small">Nobody else is on your server.</div>'}`;
  },
};

/* ---------------- emote panel (G): all emotes free, 8 per page, ◀ ▶ or A / D to switch ---------------- */
const EmotePanel = {
  open: false, page: 0, PER: 8,
  pages() { return Math.ceil(EMOTES.length / this.PER); },
  init() {
    this.el = $('emotePanel');
    this.el.addEventListener('pointerdown', e => e.stopPropagation());
    this.el.addEventListener('click', e => {
      e.stopPropagation();
      const b = e.target.closest('[data-em]'); if (!b) return;
      Sound.init(); Sound.play('click');
      const v = b.dataset.em;
      if (v === 'prev') this.turn(-1); else if (v === 'next') this.turn(1); else if (v === 'close') this.toggle(false); else this.play(+v);
    });
  },
  toggle(on = !this.open) {
    if (on && (Drop.active || Game.mode !== 'walk')) { UI.toast('Emotes work while you walk around (not during push-ups or drops).'); return; }
    this.open = on; this.el.classList.toggle('show', on);
    if (on) { if (UI.open) UI.close(); this.render(); }
  },
  turn(d) { this.page = (this.page + d + this.pages()) % this.pages(); this.render(); },
  play(i) { if (!EMOTES[i]) return; Game.emote(i); this.render(); },
  key(k) {
    if (k === 'a' || k === 'arrowleft') { this.turn(-1); return true; }
    if (k === 'd' || k === 'arrowright') { this.turn(1); return true; }
    if (/^[1-8]$/.test(k)) { this.play(this.page * this.PER + (+k - 1)); return true; }
    if (k === 'escape' || k === 'g') { this.toggle(false); return true; }
    return false;
  },
  render() {
    const cur = Game.char.av && Game.char.av.emote, start = this.page * this.PER;
    const list = EMOTES.slice(start, start + this.PER);
    this.el.innerHTML = `<div class="emHead"><button class="emArrow" data-em="prev">◀</button><b>💃 EMOTES</b><span>Page ${this.page + 1} / ${this.pages()} • A / D</span><button class="emArrow" data-em="next">▶</button><button class="emX" data-em="close">✕</button></div>
      <div class="emGrid">${list.map(([clip, n, icon], j) => `<button class="emBtn ${cur === clip ? 'on' : ''}" data-em="${start + j}"><i>${j + 1}</i><b>${icon}</b><span>${n}</span></button>`).join('')}</div>
      <div class="emDots">${Array.from({ length: this.pages() }, (_, p) => `<s class="${p === this.page ? 'on' : ''}"></s>`).join('')}</div>`;
  },
};
