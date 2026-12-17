/* =========================================================================
   UI — HUD, toasts, modal menus (Pets, Dex, Gardens, Shop, Upgrades,
   Leaderboard, Settings). Every button here is wired to a real action.
   ========================================================================= */
'use strict';

const $ = id => document.getElementById(id);

const UI = {
  open: null, tab: null, selectedPet: null,

  init() {
    const bind = (id, fn) => $(id).addEventListener('click', e => { e.stopPropagation(); Sound.init(); Sound.play('click'); fn(); });
    bind('btnPets', () => this.show('pets'));
    bind('btnDex', () => this.show('dex'));
    bind('btnGardens', () => this.show('gardens'));
    bind('btnShop', () => this.show('shop'));
    bind('btnBoard', () => this.show('leaderboard'));
    bind('btnSettings', () => this.show('settings'));
    bind('btnAdmin', () => this.show('admin'));
    bind('btnLk', () => { if (Admin.on()) this.show('lk'); });
    bind('btnTrade', () => this.show('trade'));
    bind('btnEmote', () => this.show('emotes'));
    bind('modalClose', () => this.close());
    $('modalWrap').addEventListener('pointerdown', e => { if (e.target === $('modalWrap')) this.close(); });
    $('dropBtn').addEventListener('click', e => { e.stopPropagation(); Sound.init(); Game.tryDrop(); });
    $('actBtn').addEventListener('click', e => { e.stopPropagation(); Sound.init(); Game.interact(); });
    $('actBtn').addEventListener('pointerdown', e => { e.stopPropagation(); Input.actHeld = true; });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => $('actBtn').addEventListener(ev, () => { Input.actHeld = false; }));
    $('exitBtn').addEventListener('click', e => { e.stopPropagation(); Game.exitPushups(); });
    const push = $('pushBtn');
    push.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); Sound.init(); Game.pushInput(true); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => push.addEventListener(ev, () => Game.pushInput(false)));
    $('exSwitch').addEventListener('click', e => { e.stopPropagation(); this.show('upgrades'); });
    this.hudCache = {};
  },

  /* ---------- HUD ---------- */
  updateHud() {
    const set = (id, v) => { if (this.hudCache[id] !== v) { this.hudCache[id] = v; $(id).textContent = v; } };
    set('lvlNum', U.num(Game.strength()));
    set('rbNum', S.rebirths ? `🔁 REBIRTH ${S.rebirths}` : '');
    const need = xpForLevel(S.level);
    set('xpText', `+3 💪 in ${U.num(Math.max(0, need - S.xp))} XP`);
    const w = Math.min(100, S.xp / need * 100) + '%';
    if (this.hudCache.xpw !== w) { this.hudCache.xpw = w; $('xpFill').style.width = w; }
    set('powerText', `🥚 Egg Lv ${Game.eggLevel()}  •  🍀 ${(l => l >= 100 ? U.num(Math.round(l)) : l.toFixed(2))(Game.luckMultiplier())}x`);
    set('moneyText', U.money(S.money));
    set('incomeText', '+' + U.money(Game.income() * (S.boosts.money > Date.now() ? 2 : 1)) + '/s');
    const g = Game.dropGarden();
    set('dropSub', `EGG LV ${Game.eggLevel()}`); void g;
    // boost timers
    let html = '';
    const now = Date.now();
    SHOP.boosts.forEach(b => { const left = (S.boosts[b.id] - now) / 1000; if (left > 0) html += `<div class="boost">${b.icon} ${U.time(left)}</div>`; });
    if (S.luckGift) html += `<div class="boost">🍀 ${U.num(S.luckGift.m)}x • ${S.luckGift.left} throw${S.luckGift.left > 1 ? 's' : ''}</div>`;
    if (S.nextThrow) html += `<div class="boost">🎯 ${S.nextThrow.v > 0 ? VARIANTS[S.nextThrow.v].icon : ''}${S.nextThrow.r >= 0 ? RARITIES[S.nextThrow.r].name : 'Gift'} next</div>`;
    if (this.hudCache.boosts !== html) { this.hudCache.boosts = html; $('boosts').innerHTML = html; }
    set('petCount', `${S.equipped.length}/${S.slots}`);
  },

  toast(msg, color) {
    if (Game.cinematic) { (this.queued = this.queued || []).push([msg, color]); return; }
    const t = document.createElement('div');
    t.className = 'toast'; t.innerHTML = msg; if (color) t.style.borderColor = color;
    $('toasts').appendChild(t);
    setTimeout(() => t.classList.add('out'), 2600);
    setTimeout(() => t.remove(), 3100);
    while ($('toasts').children.length > 4) $('toasts').firstChild.remove();
  },

  levelUp(level, reward) {
    const el = $('levelUp');
    el.innerHTML = `<div class="luTitle">STRONGER!</div><div class="luSub">+3 💪 Strength (${U.num(strengthForLevel(level))}) • +${U.money(reward)}</div>`;
    el.classList.remove('go'); void el.offsetWidth; el.classList.add('go');
  },

  hint(text) {
    const h = $('hint');
    if (!text) { h.classList.remove('show'); return; }
    if (h.dataset.t !== text) { h.dataset.t = text; h.innerHTML = text; }
    h.classList.add('show');
  },

  /* ---------- Modal ---------- */
  show(name, tab) {
    if (Drop.active) return;
    this.open = name; this.tab = tab || this.defaultTab(name);
    $('modalWrap').classList.add('show');
    this.render();
  },
  close() { this.open = null; $('modalWrap').classList.remove('show'); this.selectedPet = null; },
  defaultTab(name) { return { shop: 'clothes', leaderboard: 'level' }[name] || null; },
  refresh() { if (this.open) this.render(); },

  render() {
    if (!this.open) return;
    const titles = { pets: '🐾 Pets', dex: '📖 Pet Dex', gardens: '🗺️ Gardens', shop: '🛒 Shop', upgrades: '🤸 Push-up Styles', pad: '⬆ Upgrade Pad', slots: '🐾 Pet Slots', leaderboard: '🏆 Leaderboards', settings: '⚙️ Settings', admin: '👑 Owner Panel', emotes: '💃 Emotes', trade: '🤝 Trading', lk: '⚡ LK Menu' };
    $('modalTitle').textContent = titles[this.open];
    const tabs = {
      shop: [['clothes', '👕 Clothes'], ['emotes', '💃 Emotes'], ['boosts', '⚡ Boosts'], ['perks', '⭐ Perks']],
      leaderboard: [['level', '💪 Strength'], ['money', 'Money'], ['pets', 'Pets'], ['xp', 'XP']],
    }[this.open];
    const tabEl = $('modalTabs');
    tabEl.innerHTML = tabs ? tabs.map(([id, l]) => `<button class="tab ${this.tab === id ? 'on' : ''}" data-tab="${id}">${l}</button>`).join('') : '';
    tabEl.style.display = tabs ? '' : 'none';
    tabEl.querySelectorAll('.tab').forEach(b => b.onclick = () => { Sound.play('click'); this.tab = b.dataset.tab; this.render(); });
    const body = $('modalBody');
    const scroll = body.scrollTop;
    body.innerHTML = this.open === 'admin' ? Admin.render() : this.open === 'trade' ? Trade.render() : this.open === 'lk' ? Owner.render() : this['render_' + this.open]();
    body.scrollTop = scroll;
    body.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', e => {
      e.stopPropagation();
      if (b.disabled) return;
      Sound.play('click');
      this.action(b.dataset.act, b.dataset.arg);
    }));
    if (this.open === 'settings') this.bindSettings();
  },

  petCard(pet, extra = '', cls = '', v = 0) {
    const p = PETS[pet], R = RARITIES[p.r];
    return `<div class="pcard r${p.r} ${v ? 'v' + v : ''} ${cls}" style="--rc:${R.color === 'rainbow' ? '#fff' : R.color}">
      <img src="${PetFactory.thumb(pet, v)}" alt="">${v ? `<div class="vTag">${VARIANTS[v].icon}</div>` : ''}
      <div class="pname">${U.esc(v ? VARIANTS[v].n + ' ' + p.n : p.n)}</div>
      <div class="prar">${R.name}</div>${extra}</div>`;
  },

  /* ---------- Pets ---------- */
  render_pets() {
    const pets = S.pets.slice().sort((a, b) => PETS[b.p].r - PETS[a.p].r || petIncome(b) - petIncome(a));
    const eq = new Set(S.equipped);
    let sel = '';
    if (this.selectedPet && S.pets.find(x => x.u === this.selectedPet)) {
      const inst = S.pets.find(x => x.u === this.selectedPet), p = PETS[inst.p], R = RARITIES[p.r];
      const on = eq.has(inst.u);
      sel = `<div class="petDetail" style="--rc:${R.color === 'rainbow' ? '#fff' : R.color}">
        <img src="${PetFactory.thumb(inst.p, inst.v || 0)}" alt="">
        <div class="pdInfo"><div class="pdName">${inst.v ? VARIANTS[inst.v].icon + ' ' : ''}${U.esc(petName(inst))}</div><div class="pdRar r${p.r}">${R.name} • ${GARDENS[p.g].name}</div>
        <div class="pdStats">💰 ${U.money(petIncome(inst))}/s &nbsp; 🍀 ${luckText(petLuck(inst))} luck &nbsp; ${({ Playful: '🎾', Sleepy: '😴', Proud: '👑', Shy: '🙈', Hyper: '⚡' })[PetFactory.build(inst.p).personality]} ${PetFactory.build(inst.p).personality}</div>
        <div class="pdBtns">
          <button class="btn ${on ? 'red' : 'green'}" data-act="${on ? 'unequip' : 'equip'}" data-arg="${inst.u}">${on ? 'Unequip' : 'Equip'}</button>
          <button class="btn orange" data-act="sell" data-arg="${inst.u}" ${on ? 'disabled' : ''}>Sell ${U.money(petSell(inst))}</button>
        </div></div></div>`;
    }
    const cards = pets.map(inst => {
      return `<div class="pwrap" data-act="select" data-arg="${inst.u}">${this.petCard(inst.p, `<div class="pstat">${U.money(petIncome(inst))}/s</div>${eq.has(inst.u) ? '<div class="eqTag">✔</div>' : ''}`, (eq.has(inst.u) ? 'eq ' : '') + (this.selectedPet === inst.u ? 'sel' : ''), inst.v || 0)}</div>`;
    }).join('');
    return `<div class="bar">
        <div class="pill">Equipped <b>${S.equipped.length}/${S.slots}</b></div>
        <div class="pill">Inventory <b>${S.pets.length}/${CONFIG.MAX_INVENTORY}</b></div>
        <div class="pill">💰 ${U.money(Game.income())}/s • 🍀 ${(l => l >= 100 ? U.num(Math.round(l)) : l.toFixed(2))(Game.luckMultiplier())}x</div>
      </div>
      <div class="bar">
        <button class="btn green" data-act="equipBest">⭐ Equip Best</button>
        <button class="btn" data-act="unequipAll">Unequip All</button>
        <button class="btn orange" data-act="sellCommons">Sell Unequipped Commons</button>
      </div>
      ${sel}
      ${pets.length ? `<div class="grid">${cards}</div>` : '<div class="empty">No pets yet! Press <b>DROP!</b> in a garden or buy an egg in the Shop to hatch your first pet.</div>'}`;
  },

  /* ---------- Dex ---------- */
  render_dex() {
    const found = Object.keys(S.discovered).length;
    let html = `<div class="bar"><div class="pill">Discovered <b>${found}/${PETS.length}</b></div><div class="pill">Hatched <b>${S.hatches}</b></div><div class="pill">Deepest drop <b>${S.bestDepth.toFixed(2)} m</b></div></div>
      <div class="progress"><div style="width:${found / PETS.length * 100}%"></div></div>`;
    GARDENS.forEach((G, gi) => {
      html += `<h3 class="secTitle" style="--gc:${U.hex(G.accent)}">${G.name} ${S.gardens.includes(gi) ? '' : '🔒'}</h3><div class="grid">`;
      G.pets.forEach(id => {
        const p = PETS[id], R = RARITIES[p.r], has = S.discovered[id];
        html += `<div class="pcard r${p.r} ${has ? '' : 'unk'}" style="--rc:${R.color === 'rainbow' ? '#fff' : R.color}">
          <img src="${PetFactory.thumb(id)}" alt=""><div class="pname">${has ? U.esc(p.n) : '???'}</div>
          <div class="prar">${R.name}</div><div class="pstat">${U.odds(p.odds)}</div>${has ? `<div class="pstat small">x${has} • ${U.money(p.income)}/s • ${PetFactory.build(id).personality}</div>` : ''}</div>`;
      });
      html += '</div>';
    });
    return html;
  },

  /* ---------- Gardens ---------- */
  render_gardens() {
    return GARDENS.map((G, i) => {
      const unlocked = S.gardens.includes(i), next = !unlocked && S.gardens.includes(i - 1);
      const best = PETS[G.pets[G.pets.length - 1]];
      let btn;
      if (unlocked) btn = `<button class="btn blue" data-act="teleport" data-arg="${i}">Teleport</button>`;
      else if (next) btn = `<button class="btn green" data-act="unlock" data-arg="${i}" ${S.money >= G.price ? '' : 'disabled'}>Unlock ${U.money(G.price)}</button>`;
      else btn = `<button class="btn" disabled>🔒 ${U.money(G.price)}</button>`;
      const thumbs = G.pets.map(id => `<img class="mini ${S.discovered[id] ? '' : 'unk'}" src="${PetFactory.thumb(id)}" title="${S.discovered[id] ? U.esc(PETS[id].n) : '???'}">`).join('');
      return `<div class="gcard ${unlocked ? 'unl' : ''}" style="--gc:${U.hex(G.accent)};--gg:${U.hex(G.ground)}">
        <div class="gSwatch"></div>
        <div class="gInfo"><div class="gName">${i + 1}. ${G.name}</div>
        <div class="gStats">💪 ${G.xpMult}x XP pad • ⬆ ${PADS[Game.padTier(i)].n} (${Game.padTier(i) + 1}/${PADS.length}) • 🥚 Free drops</div>
        <div class="gStats">Pets earn up to ${U.money(best.income)}/s</div>
        <div class="minis">${thumbs}</div></div>
        <div class="gBtn">${btn}</div></div>`;
    }).join('');
  },

  /* ---------- Shop ---------- */
  render_shop() {
    const best = Math.max(...S.gardens);
    if (this.tab === 'clothes') {
      if (!Avatar.ready) { Avatar.whenReady(() => { if (this.open === 'shop') this.refresh(); }); return '<div class="empty">Loading clothes…</div>'; }
      const names = { shirt: '👕 Shirts', pants: '👖 Pants', shoes: '👟 Shoes', hair: '💇 Hair', head: '🎩 Hats', face: '🕶️ Face', neck: '🧣 Neck', back: '🎒 Back' };
      return '<p class="note">Buy clothes and tap one you own to wear it. Everyone on your server sees your outfit!</p>' + CLOTH_SLOTS.map(sl => {
        const items = CLOTHES.map((c, i) => [c, i]).filter(([c]) => c[2] === sl);
        return `<h3 class="secT">${names[sl]}</h3><div class="grid">${items.map(([c, i]) => {
          const own = S.clothes.includes(i), on = S.outfit[sl] === i;
          const btn = on ? (DEFAULT_OUTFIT[sl] === -1 || sl === 'hair' ? `<button class="btn red" data-act="unwear" data-arg="${sl}">Take off</button>` : '<button class="btn" disabled>Wearing</button>')
            : own ? `<button class="btn green" data-act="wear" data-arg="${i}">Wear</button>`
            : `<button class="btn green" data-act="buyCloth" data-arg="${i}" ${S.money >= c[3] ? '' : 'disabled'}>${U.money(c[3])}</button>`;
          return `<div class="pcard ccard ${on ? 'eq' : ''}" style="--rc:${c[4]}"><img src="${Avatar.thumb(i)}" alt=""><div class="pname">${c[1]}</div>${btn}</div>`;
        }).join('')}</div>`;
      }).join('');
    }
    if (this.tab === 'emotes') {
      return '<p class="note">Emotes play while you stand still. Press <b>H</b> (or the 💃 button) to open them fast. Others see them too!</p>' + EMOTES.map(([clip, n, price], i) => {
        const own = S.emotes.includes(i);
        return `<div class="row"><div class="rowIcon">${i ? '🕺' : '👋'}</div><div class="rowInfo"><b>${n}</b><span>${own ? 'Owned' : 'Animation'}</span></div>
          ${own ? `<button class="btn green" data-act="emote" data-arg="${i}">▶ Play</button>` : `<button class="btn green" data-act="buyEmote" data-arg="${i}" ${S.money >= price ? '' : 'disabled'}>${U.money(price)}</button>`}</div>`;
      }).join('');
    }
    if (this.tab === 'boosts') {
      return SHOP.boosts.map(b => {
        const price = boostPrice(b, best), left = (S.boosts[b.id] - Date.now()) / 1000;
        return `<div class="row"><div class="rowIcon">${b.icon}</div><div class="rowInfo"><b>${b.name}</b><span>${b.desc}${left > 0 ? ` • active ${U.time(left)}` : ''}</span></div>
          <button class="btn green" data-act="boost" data-arg="${b.id}" ${S.money >= price ? '' : 'disabled'}>${U.money(price)}</button></div>`;
      }).join('');
    }
    if (this.tab === 'perks') {
      return SHOP.perks.map(p => {
        const own = S.perks[p.id];
        return `<div class="row"><div class="rowIcon">${p.icon}</div><div class="rowInfo"><b>${p.name}</b><span>${p.desc}</span></div>
          ${own ? '<button class="btn" disabled>Owned ✔</button>' : `<button class="btn green" data-act="perk" data-arg="${p.id}" ${S.money >= p.price ? '' : 'disabled'}>${U.money(p.price)}</button>`}</div>`;
      }).join('');
    }
    return '';
  },

  render_emotes() { const t = this.tab; this.tab = 'emotes'; const h = this.render_shop(); this.tab = t; return h; },

  /* ---------- Pet slots (opened from the PET SLOTS sign by the plots) ---------- */
  render_slots() {
    const next = SHOP.slots.find(s => s.slots > S.slots);
    return `<p class="note">You can equip <b>${S.slots}</b> pets. Equipped pets follow you, earn money every second and boost your luck.</p>` +
      SHOP.slots.map(s => {
        const own = S.slots >= s.slots, isNext = next && next.slots === s.slots;
        return `<div class="row"><div class="rowIcon">🐾</div><div class="rowInfo"><b>${s.slots} Pet Slots</b><span>Equip up to ${s.slots} pets</span></div>
        ${own ? '<button class="btn" disabled>Owned ✔</button>' : `<button class="btn green" data-act="slot" data-arg="${s.slots}" ${isNext && S.money >= s.price ? '' : 'disabled'}>${U.money(s.price)}</button>`}</div>`;
      }).join('');
  },

  /* ---------- Push-up styles (free, unlock with strength) ---------- */
  render_upgrades() {
    return `<p class="note">Styles are just for looks: your <b>pad</b> decides XP and cash per rep. New styles unlock as you get stronger. Current: <b>${EXERCISES[S.exercise].n}</b></p>` +
      EXERCISES.map((ex, i) => {
        const own = S.exercises.includes(i), cur = S.exercise === i;
        const btn = cur ? '<button class="btn" disabled>Using ✔</button>' : own ? `<button class="btn blue" data-act="useEx" data-arg="${i}">Use</button>` : `<button class="btn" disabled>🔒 ${U.num(strengthForLevel(ex.level))} 💪</button>`;
        return `<div class="row ${cur ? 'cur' : ''}"><div class="rowIcon num">${i + 1}</div>
          <div class="rowInfo"><b>${ex.n}</b><span>${own ? 'Unlocked' : 'Unlocks at ' + U.num(strengthForLevel(ex.level)) + ' strength'}</span></div>${btn}</div>`;
      }).join('');
  },

  /* ---------- Pad upgrade (opened by holding E on the pad button) ---------- */
  render_pad() {
    const gi = this.padGarden || 0, G = GARDENS[gi], tier = Game.padTier(gi), cur = PADS[tier], nxt = PADS[tier + 1];
    const sw = P => `<div class="padSw" style="--a:${U.hex(P.top)};--b:${U.hex(P.base)}"></div>`;
    const rbm = rebirthMult(S.rebirths || 0), stat = P => `+${U.num(Math.round(P.xp * G.xpMult * rbm))} XP • +${U.money(P.cash * G.xpMult * rbm)} per rep`;
    let html = `<p class="note">${G.name} push-up pad • Tier <b>${tier + 1}/${PADS.length}</b></p>
      <div class="padRow"><div class="padCard">${sw(cur)}<b>${cur.n}</b><span>${stat(cur)}</span><i>Now</i></div>`;
    if (nxt) {
      const price = padPrice(tier + 1, gi);
      html += `<div class="padArrow">➜</div><div class="padCard next">${sw(nxt)}<b>${nxt.n}</b><span>${stat(nxt)}</span><i>Next</i></div></div>
        <div class="padBuy"><button class="btn green big" data-act="padBuy" data-arg="${gi}" ${S.money >= price ? '' : 'disabled'}>Buy ${U.money(price)}</button>
        ${S.money < price ? `<div class="note">You need ${U.money(price - S.money)} more</div>` : ''}</div>`;
    } else html += `</div><div class="padBuy"><button class="btn" disabled>⭐ This pad is maxed</button></div>`;
    const rb = Game.canRebirth();
    html += `<div class="rebirth"><div><b>🔁 Rebirth ${rb.n + 1}</b> <span>(you have ${rb.n} • push-ups give <b>${rebirthMult(rb.n)}x</b> now, <b>${rebirthMult(rb.n + 1)}x</b> after)</span></div>
      <div class="note">Needs a <b>${PADS[rb.need].n}</b> (tier ${rb.need + 1}) in any garden and ${U.money(rb.price)}. Resets money and pads; keeps pets, gardens, strength and styles.</div>
      ${rb.n >= REBIRTH_MAX ? '<button class="btn" disabled>Max rebirths</button>' : `<button class="btn gold" data-act="rebirth" ${rb.ok ? '' : 'disabled'}>${rb.best >= rb.need ? (S.money >= rb.price ? 'REBIRTH!' : `Need ${U.money(rb.price - S.money)} more`) : `Best pad: tier ${rb.best + 1}/${rb.need + 1}`}</button>`}</div>`;
    html += `<div class="padTiers">${PADS.map((P, i) => `<div class="padDot ${i <= tier ? 'on' : ''}" title="${P.n}" style="--a:${U.hex(P.top)}"></div>`).join('')}</div>`;
    return html;
  },

  /* ---------- Leaderboard ---------- */
  render_leaderboard() {
    const cat = this.tab;
    const me = Game.myScore();
    Leaderboard.fetch(cat, me).then(rows => {
      if (this.open !== 'leaderboard' || this.tab !== cat) return;
      const rank = rows.findIndex(r => r.id === me.id) + 1;
      const fmt = r => cat === 'money' ? U.money(r.money) : cat === 'xp' ? U.num(r.xp) + ' XP' : cat === 'pets' ? r.pets + ' pets' : U.num(strengthForLevel(r.level)) + ' 💪';
      const tier = rank === 1 ? '👑 Champion' : rank <= 3 ? '🥇 Elite' : rank <= 8 ? '🥈 Pro' : '🥉 Rookie';
      const list = rows.slice(0, 15).map((r, i) => `<div class="lrow ${r.id === me.id ? 'me' : ''}"><span class="lrank">${['🥇', '🥈', '🥉'][i] || '#' + (i + 1)}</span><span class="lname">${U.esc(r.name)}</span><span class="lval">${fmt(r)}</span></div>`).join('');
      const el = $('lbList');
      if (el) el.innerHTML = `<div class="bar"><div class="pill">Your rank <b>#${rank}</b> of ${rows.length}</div><div class="pill">${tier}</div></div>${list}` +
        (rank > 15 ? `<div class="lrow me"><span class="lrank">#${rank}</span><span class="lname">${U.esc(me.name)}</span><span class="lval">${fmt(me)}</span></div>` : '');
    });
    const labels = { level: 'Strongest players', money: 'Most money earned', pets: 'Most pets discovered', xp: 'Most XP earned' };
    return `<p class="note">${labels[cat]}. ${Net.online ? '🌐 Online leaderboard (all servers).' : 'Offline: local leaderboard with rival players. It goes online when the game server is reachable.'}</p><div id="lbList">Loading…</div>`;
  },

  /* ---------- Settings ---------- */
  render_settings() {
    const st = S.settings;
    return `<div class="set"><label>Player name</label><input id="setName" maxlength="16" value="${U.esc(S.name)}"></div>
      <div class="set"><label>Sound effects</label><button class="tog ${st.sound ? 'on' : ''}" id="setSound">${st.sound ? 'ON' : 'OFF'}</button></div>
      <div class="set"><label>Music</label><button class="tog ${st.music ? 'on' : ''}" id="setMusic">${st.music ? 'ON' : 'OFF'}</button></div>
      <div class="set"><label>Shadows</label><button class="tog ${st.shadows ? 'on' : ''}" id="setShadows">${st.shadows ? 'ON' : 'OFF'}</button></div>
      <div class="set"><label>Graphics quality</label><select id="setQuality">${['low', 'medium', 'high'].map(q => `<option ${st.quality === q ? 'selected' : ''}>${q}</option>`).join('')}</select></div>
      <div class="set"><label>Camera sensitivity</label><input type="range" id="setSens" min="0.3" max="2.5" step="0.1" value="${st.sens}"></div>
      <div class="set"><label>Invert camera Y</label><button class="tog ${st.invertY ? 'on' : ''}" id="setInvert">${st.invertY ? 'ON' : 'OFF'}</button></div>
      ${S.chainOwned ? `<div class="set"><label>⛓️ Custom S chain</label><button class="tog ${S.chainOn ? 'on' : ''}" id="setChain">${S.chainOn ? 'ON' : 'OFF'}</button></div>` : ''}
      <div class="set"><label>Server</label><span class="note" style="margin:0">${Net.statusText()}</span>${Net.online ? '<button class="btn blue" id="setHop">🔀 Switch server</button>' : ''}</div>
      <div class="set"><label>Progress</label><button class="btn blue" id="setSave">💾 Save now</button></div>
      <div class="set"><label>Backup (move progress to another device)</label><button class="btn" id="setExport">📋 Show / copy save code</button></div>
      <div class="set" id="backupBox" style="display:none;flex-direction:column;align-items:stretch">
        <textarea id="backupText" class="scrollable" rows="4" spellcheck="false" placeholder="Paste a save code here to load it"></textarea>
        <div class="bar" style="margin:8px 0 0"><button class="btn blue" id="backupCopy">Copy</button><button class="btn green" id="backupLoad">Load this code</button></div>
      </div>
      <div class="set"><label>Danger zone</label><button class="btn red" id="setReset">Reset all progress</button></div>
      <p class="note">Controls — PC: WASD/arrows move, Space jump, mouse drag to look, wheel to zoom, E interact, Q drop.<br>
      Touch: left joystick moves, drag on the right to look, pinch to zoom, buttons for jump and actions.</p>
      <p class="note">Progress saves automatically every few seconds.</p>`;
  },
  bindSettings() {
    const st = S.settings;
    const tog = (id, key, fn) => $(id).onclick = () => { st[key] = !st[key]; Sound.play('click'); fn && fn(st[key]); Game.save(); this.render(); };
    $('setName').onchange = e => { S.name = (e.target.value || 'Player').replace(/[<>]/g, '').slice(0, 16); Game.save(); Net.sendInfo(); Net.refreshPlots(); this.toast('Name saved!'); };
    tog('setSound', 'sound', v => { Sound.enabled = v; });
    tog('setMusic', 'music', v => Sound.setMusic(v));
    tog('setShadows', 'shadows', () => World.setQuality(st.quality, st.shadows));
    tog('setInvert', 'invertY');
    if ($('setChain')) $('setChain').onclick = () => { S.chainOn = !S.chainOn; Game.char.setChain(S.chainOn); Net.sendInfo(); Sound.play('click'); Game.save(); if (S.chainOn) { this.close(); Game.showOff(); } else this.render(); };
    $('setQuality').onchange = e => { st.quality = e.target.value; World.setQuality(st.quality, st.shadows); Game.resize(); Game.save(); };
    $('setSens').oninput = e => { st.sens = +e.target.value; };
    $('setSens').onchange = () => Game.save();
    if ($('setHop')) $('setHop').onclick = () => { Net.hop(); this.close(); };
    $('setSave').onclick = () => { Game.save(); Sound.play('coin'); this.toast('💾 Progress saved!'); };
    $('setExport').onclick = () => {
      Game.save();
      $('backupBox').style.display = 'flex';
      $('backupText').value = btoa(unescape(encodeURIComponent(JSON.stringify(S))));
      $('backupText').select();
    };
    $('backupCopy').onclick = () => {
      const t = $('backupText'); t.select();
      const ok = () => { Sound.play('coin'); this.toast('📋 Save code copied!'); };
      if (navigator.clipboard) navigator.clipboard.writeText(t.value).then(ok, () => this.toast('Select the code and copy it manually.'));
      else this.toast('Select the code and copy it manually.');
    };
    $('backupLoad').onclick = () => {
      const code = $('backupText').value.trim();
      try {
        const data = JSON.parse(decodeURIComponent(escape(atob(code))));
        if (typeof data.money !== 'number' || !Array.isArray(data.pets)) throw new Error('bad');
        localStorage.setItem(CONFIG.SAVE_KEY, JSON.stringify(data));
        S = null; location.reload();
      } catch (e) { Sound.play('error'); this.toast('❌ That save code is not valid'); }
    };
    $('setReset').onclick = () => {
      const b = $('setReset');
      if (b.dataset.confirm) { Game.resetAll(); return; }
      b.dataset.confirm = '1'; b.textContent = 'Tap again to confirm reset';
      setTimeout(() => { if (b.isConnected) { delete b.dataset.confirm; b.textContent = 'Reset all progress'; } }, 3000);
    };
  },

  /* ---------- Actions ---------- */
  action(act, arg) {
    switch (act) {
      case 'select': this.selectedPet = this.selectedPet === arg ? null : arg; break;
      case 'equip': Game.equip(arg); break;
      case 'unequip': Game.unequip(arg); break;
      case 'sell': Game.sellPet(arg); this.selectedPet = null; break;
      case 'equipBest': Game.equipBest(); break;
      case 'unequipAll': S.equipped = []; Game.refreshPets(); break;
      case 'sellCommons': Game.sellCommons(); break;
      case 'teleport': this.close(); Game.teleport(+arg); return;
      case 'unlock': Game.unlockGarden(+arg); break;
      case 'boost': {
        const b = SHOP.boosts.find(x => x.id === arg);
        if (!Game.spend(boostPrice(b, Math.max(...S.gardens)))) return;
        S.boosts[arg] = Math.max(Date.now(), S.boosts[arg]) + b.secs * 1000;
        Sound.play('buy'); this.toast(`${b.icon} ${b.name} activated!`, '#5fe06a'); break;
      }
      case 'perk': {
        const p = SHOP.perks.find(x => x.id === arg);
        if (S.perks[arg] || !Game.spend(p.price)) return;
        S.perks[arg] = true; Sound.play('buy'); this.toast(`${p.icon} ${p.name} unlocked!`, '#5fe06a'); break;
      }
      case 'slot': {
        const s = SHOP.slots.find(x => x.slots === +arg);
        if (S.slots >= s.slots || !Game.spend(s.price)) return;
        S.slots = s.slots; Sound.play('buy'); this.toast(`🐾 You can now equip ${s.slots} pets!`, '#5fe06a'); Game.equipBest(true); break;
      }
      case 'useEx': S.exercise = +arg; Game.updatePushHud(); Net.sendInfo(); break;
      case 'padBuy': Game.buyPad(+arg); break;
      case 'rebirth': Game.rebirth(); return;
      case 'adm': if (Admin.on()) Admin.action(arg); return;
      case 'buyCloth': {
        const c = CLOTHES[+arg]; if (!c || S.clothes.includes(+arg) || !Game.spend(c[3])) return;
        S.clothes.push(+arg); S.outfit[c[2]] = +arg; Game.char.setOutfit(S.outfit); Net.sendInfo();
        Sound.play('buy'); this.toast(`👕 You bought the ${c[1]}!`, '#5fe06a'); break;
      }
      case 'wear': { const c = CLOTHES[+arg]; if (!c || !S.clothes.includes(+arg)) return; S.outfit[c[2]] = +arg; Game.char.setOutfit(S.outfit); Net.sendInfo(); break; }
      case 'unwear': if (CLOTH_SLOTS.includes(arg)) { S.outfit[arg] = -1; Game.char.setOutfit(S.outfit); Net.sendInfo(); } break;
      case 'buyEmote': {
        const e = EMOTES[+arg]; if (!e || S.emotes.includes(+arg) || !Game.spend(e[2])) return;
        S.emotes.push(+arg); Sound.play('buy'); this.toast(`💃 You unlocked the ${e[1]} emote!`, '#5fe06a'); break;
      }
      case 'emote': this.close(); Game.emote(+arg); return;
      case 'tReq': Trade.request(+arg); return;
      case 'tAcc': Trade.answer(+arg, true); return;
      case 'tDeny': Trade.answer(+arg, false); return;
      case 'tPick': Trade.toggle(arg); return;
      case 'tReady': Trade.ready(); return;
      case 'tCancel': Trade.cancel(); return;
      case 'kick': Owner.kick(+arg); return;
      case 'lkShout': Owner.shout(arg); return;
      case 'lkShoutCustom': Owner.shout(($('lkText') || {}).value); return;
    }
    Game.save();
    this.render();
  },
};
