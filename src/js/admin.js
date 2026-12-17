/* =========================================================================
   OWNER / ADMIN PANEL
   Open the game with "?=owner" (also "?owner", "#owner" or "?role=owner") at the
   end of the link to turn on owner mode. A 👑 ADMIN button appears in the HUD.
   - Owner mode only lasts for this visit: refresh or reopen the page and the panel
     is gone (open the owner link again to get it back). Everything you got stays.
   - Press Q to hide / show the ADMIN button (in owner mode Q does not drop; use
     the DROP button instead).
   - "Give to" sends money, pets, luck and the next throw to any player on the
     servers. Gifts go through the multiplayer server.
   ========================================================================= */
'use strict';

const Admin = {
  active: false,          // runtime only — never saved
  lkActive: false,        // the LK link (?=lk) gives only the LK menu; the owner link gives both
  hidden: false,
  target: 'me',           // 'me' or another player's id
  giftV: 0,               // variant used for pet gifts and the next-throw gift
  _cfg: null,
  defaults() { return { luck: 1, speed: 1, fly: false, force: -1, forceV: -1, xp: 1 }; },
  on() { return !!(S && this.active); },
  lkOn() { return !!(S && (this.active || this.lkActive)); },
  cfg() { return this._cfg || (this._cfg = this.defaults()); },

  // called once at start-up, right after the save is loaded
  checkLink() {
    // older saves stored owner mode; it is session-only now
    if (S.owner !== undefined || S.admin !== undefined) { delete S.owner; delete S.admin; Save.write(S); }
    let hit = false, lk = false;
    try {
      const s0 = decodeURIComponent((location.search || '') + (location.hash || '')).toLowerCase();
      lk = /(^|[?&#=])lk(?![a-z0-9])/.test(s0) && !/lk=(0|off|false|no)/.test(s0);
      if (lk) {
        const q = new URLSearchParams(location.search); [...q.keys()].forEach(k => { if (k === 'lk' || (k === '' && q.get(k) === 'lk') || q.get(k) === 'lk') q.delete(k); });
        const rest = q.toString().replace(/(^|&)=($|&)/, '');
        history.replaceState(null, '', location.pathname + (rest ? '?' + rest : '') + (location.hash && !/lk/i.test(location.hash) ? location.hash : ''));
      }
      const s = decodeURIComponent((location.search || '') + (location.hash || '')).toLowerCase();
      hit = /(^|[?&#=])owner(?![a-z0-9])/.test(s) && !/owner=(0|off|false|no)/.test(s);
      if (hit) {
        // hide the secret from the address bar (keep any other query, e.g. ?server=)
        const q = new URLSearchParams(location.search); [...q.keys()].forEach(k => { if (/owner|role/.test(k) || /owner/.test(q.get(k))) q.delete(k); });
        const rest = q.toString().replace(/(^|&)=($|&)/, '');
        history.replaceState(null, '', location.pathname + (rest ? '?' + rest : ''));
      }
    } catch (e) { hit = false; }
    if (lk && !hit) {
      this.lkActive = true;
      setTimeout(() => { UI.toast('⚡ <b>LK mode on</b> for this visit. Tap ⚡ LK • press <b>Q</b> to hide it.', '#b38bff'); Sound.play('level'); }, 900);
    }
    if (hit) {
      this.active = true; S.ownerUsed = true;
      setTimeout(() => { UI.toast('👑 <b>Owner mode on</b> for this visit. Tap ADMIN • press <b>Q</b> to hide it.', '#ffd23f'); Sound.play('level'); }, 900);
    }
    this.refreshButton();
  },
  refreshButton() {
    const a = $('btnAdmin'), l = $('btnLk');
    if (a) a.style.display = this.on() && !this.hidden ? '' : 'none';
    if (l) l.style.display = this.lkOn() && !this.hidden ? '' : 'none';
  },
  toggleHidden() {
    if (!this.lkOn()) return false;
    this.hidden = !this.hidden; this.refreshButton();
    if (this.hidden && (UI.open === 'admin' || UI.open === 'lk')) UI.close();
    UI.toast(this.hidden ? '🙈 Buttons hidden (press Q to show)' : '👀 Buttons shown');
    return true;
  },

  /* ---------- hooks used by the game ---------- */
  luck() { return this.on() ? this.cfg().luck : 1; },
  speed() { return this.on() ? this.cfg().speed : 1; },
  xpMult() { return this.on() ? this.cfg().xp : 1; },
  fly() { return this.on() && this.cfg().fly; },
  pickOfRarity(g, r) {
    let pool = GARDENS[g].pets.filter(id => PETS[id].r === r);
    if (!pool.length) pool = PETS.map((p, i) => i).filter(i => PETS[i].r === r);
    return pool.length ? U.pick(pool) : -1;
  },
  // returns {id, v} for a hatch. A gifted "next throw" wins, then the owner's forced rarity.
  roll(g, luck) {
    const nt = S.nextThrow;
    let id = -1, v = -1;
    if (nt) {
      if (nt.r >= 0) id = this.pickOfRarity(g, nt.r);
      if (nt.v >= 0) v = nt.v;
      S.nextThrow = null;
    } else if (this.on()) {
      const a = this.cfg();
      if (a.force >= 0) id = this.pickOfRarity(g, a.force);
      if (a.forceV >= 0) v = a.forceV;
    }
    if (id < 0) id = rollPet(g, luck);
    if (v < 0) v = rollVariant(luck);
    if (S.luckGift && --S.luckGift.left <= 0) S.luckGift = null;
    return { id, v };
  },

  /* ---------- gifts ---------- */
  targetName() { if (this.target === 'me') return 'yourself'; const o = Net.others.get(this.target); return o ? o.name : null; },
  give(g) {
    if (this.target === 'me') { this.receive(g, null); return; }
    const o = Net.others.get(this.target);
    if (!o || !Net.online) { UI.toast('⚠️ That player left the server', '#ff6b6b'); this.target = 'me'; return; }
    Net.send({ t: 'gift', to: o.id, g });
    UI.toast(`🎁 Sent to <b>${U.esc(o.name)}</b>: ${this.describe(g)}`, '#ffd23f');
  },
  describe(g) {
    switch (g.k) {
      case 'money': return U.money(g.n);
      case 'size': return `${(SIZES.find(x => x[1] === +g.n) || ['a new size'])[0]} size`;
      case 'pet': return `${g.v ? VARIANTS[g.v].icon + ' ' : ''}${U.esc(petName({ p: g.id, v: g.v }))}`;
      case 'luck': return `🍀 ${U.num(g.m)}x luck for the next ${g.n} throw${g.n > 1 ? 's' : ''}`;
      case 'next': return `🎯 next throw = ${g.v ? VARIANTS[g.v].n + ' ' : ''}${g.r >= 0 ? RARITIES[g.r].name : 'any'} pet`;
      case 'chain': return '⛓️ the custom S chain';
      case 'str': return `💪 +${g.n * 3} strength`;
    }
    return 'a gift';
  },
  // apply a gift (from the owner panel, maybe sent by the owner on another device)
  receive(g, from) {
    if (!g || typeof g !== 'object' || !S) return;
    const num = (x, max) => Math.max(0, Math.min(max, +x || 0));
    switch (g.k) {
      case 'money': Game.addMoney(num(g.n, 1e18), false); Sound.play('coin'); break;
      case 'pet': if (PETS[g.id | 0]) Game.awardPet(g.id | 0, VARIANTS[g.v | 0] ? g.v | 0 : 0); break;
      case 'luck': S.luckGift = { m: Math.max(1, num(g.m, 1e6)), left: Math.max(1, num(g.n, 100) | 0) }; Sound.play('unlock'); break;
      case 'next': S.nextThrow = { r: RARITIES[g.r] ? g.r | 0 : -1, v: VARIANTS[g.v] ? g.v | 0 : -1 }; Sound.play('unlock'); break;
      case 'chain': S.chainOwned = true; S.chainOn = true; Game.char.setChain(true); Net.sendInfo(); Sound.play('level'); UI.close(); setTimeout(() => Game.showOff(), 300); break;
      case 'size': Game.setSize(g.n); break;
      case 'str': for (let n = 0; n < num(g.n, 100); n++) Game.addXp(Math.max(1, xpForLevel(S.level) - S.xp)); break;
      default: return;
    }
    UI.toast(`👑 ${from ? `<b>${U.esc(from)}</b> (owner) gave you` : 'You got'} ${this.describe(g)}!`, '#ffd23f');
    Game.save(); UI.refresh();
  },

  /* ---------- panel ---------- */
  render() {
    const a = this.cfg();
    if (this.target !== 'me' && !Net.others.has(this.target)) this.target = 'me';
    const opt = (key, vals, label) => `<div class="admOpts">${vals.map(v => `<button class="btn ${a[key] === v ? 'green' : ''}" data-act="adm" data-arg="${key}:${v}">${label(v)}</button>`).join('')}</div>`;
    const row = (title, inner) => `<div class="admRow"><div class="admTitle">${title}</div>${inner}</div>`;
    const btn = (arg, text, cls = 'blue') => `<button class="btn ${cls}" data-act="adm" data-arg="${arg}">${text}</button>`;
    const sel = (on, arg, text) => `<button class="btn ${on ? 'green' : ''}" data-act="adm" data-arg="${arg}">${text}</button>`;
    const rar = RARITIES.map((r, i) => i);
    const players = [['me', '🙋 Me']].concat([...Net.others.values()].map(o => [o.id, '👤 ' + U.esc(o.name)]));
    const who = this.target === 'me' ? 'you' : `<b>${U.esc(this.targetName())}</b>`;
    const pets = PETS.map((p, i) => ({ p, i })).sort((x, y) => y.p.r - x.p.r || x.i - y.i).map(({ i }) =>
      `<div class="pwrap" data-act="adm" data-arg="pet:${i}">${UI.petCard(i, (this.giftV ? `<div class="vTag">${VARIANTS[this.giftV].icon}</div>` : '') + '<div class="pstat">+ GIVE</div>', this.giftV ? 'v' + this.giftV : '')}</div>`).join('');
    const mine = S.nextThrow ? `<div class="admNote">Your next throw: ${this.describe({ k: 'next', ...S.nextThrow })}</div>` : '';
    return `<div class="admHead">👑 You are the <b>OWNER</b> (this visit only — refresh and the panel is gone, your stuff stays). Press <b>Q</b> to hide the button.</div>
      <div class="admBox">
      ${row('🎁 Give to', `<div class="admOpts">${players.map(([id, n]) => sel(this.target === id, 'target:' + id, n)).join('')}</div>${Net.online ? '' : '<div class="admNote">Not connected to a server, so you can only give to yourself.</div>'}`)}
      ${row('💰 Money', `<div class="admOpts">${btn('gift:money:1e6', '+$1M', 'green')}${btn('gift:money:1e9', '+$1B', 'green')}${btn('gift:money:1e12', '+$1T', 'green')}${btn('gift:money:1e15', '+$1Qa', 'green')}${this.target === 'me' ? btn('money:0', 'Reset to $0', 'red') : ''}</div>`)}
      ${row('🤖 Bots: Claude, pilot jr, luke jr', `<div class="admOpts">${btn('bots:1', '🤖 Spawn bots', 'green')}${btn('bots:0', 'Remove bots', 'red')}</div>`)}
      ${row(`📏 Size of ${who} (until they refresh)`, `<div class="admOpts">${SIZES.map(([n, k]) => btn('gift:size:' + k, n, k === 1 ? 'green' : k < 1 ? 'blue' : 'orange')).join('')}</div>`)}
      ${row('💪 Strength', `<div class="admOpts">${btn('gift:str:1', '+3 💪')}${btn('gift:str:10', '+30 💪')}${btn('gift:str:50', '+150 💪')}</div>`)}
      ${row('🍀 Luck for the next throws', `<div class="admOpts">${btn('gift:luck:10:3', '10x • 3 throws')}${btn('gift:luck:100:3', '100x • 3 throws')}${btn('gift:luck:1000:1', '1,000x • 1 throw')}${btn('gift:luck:100000:1', '100,000x • 1 throw', 'orange')}</div>`)}
      ${row('✨ Variant for gifts below', `<div class="admOpts">${VARIANTS.map((V, i) => sel(this.giftV === i, 'giftV:' + i, i ? V.icon + ' ' + V.n : 'Normal')).join('')}</div>`)}
      ${row(`🎯 Next throw for ${who}`, `<div class="admOpts">${sel(false, 'gift:next:-1', 'Any rarity')}${rar.map(i => `<button class="btn" data-act="adm" data-arg="gift:next:${i}" style="--bc:${RARITIES[i].color === 'rainbow' ? '#ff7af6' : RARITIES[i].color}">${RARITIES[i].name}</button>`).join('')}</div>${this.target === 'me' ? mine : ''}`)}
      ${row('⛓️ Custom S chain', `<div class="admOpts">${this.target === 'me' ? btn('chain', S.chainOn ? 'Wearing it ✔ (tap to take off)' : 'Put it on', S.chainOn ? 'green' : 'orange') : btn('gift:chain', 'Give the S chain', 'orange')}</div>`)}
      ${row(`🐾 Give a pet to ${who}`, `<div class="admOpts">${this.target === 'me' ? btn('allPets', 'One of every pet', 'green') + btn('dexAll', 'Complete the Dex') : ''}</div>`)}
      <div class="grid">${pets}</div>
      </div>
      <h3 class="secTitle">🛠️ My cheats (only for you)</h3>
      ${row('📈 XP multiplier', opt('xp', [1, 5, 25, 100], v => v + 'x'))}
      ${row('🍀 Luck multiplier', opt('luck', [1, 10, 100, 1000], v => v + 'x'))}
      ${row('🎯 Force every hatch', `<div class="admOpts">${sel(a.force < 0, 'force:-1', 'Off (normal)')}${rar.map(i => sel(a.force === i, 'force:' + i, RARITIES[i].name)).join('')}</div>
        <div class="admOpts">${sel(a.forceV < 0, 'forceV:-1', 'Variant: random')}${VARIANTS.map((V, i) => sel(a.forceV === i, 'forceV:' + i, i ? V.icon + ' ' + V.n : 'Normal')).join('')}</div>`)}
      ${row('🏃 Walk speed', opt('speed', [1, 1.5, 2, 3], v => v + 'x'))}
      ${row('🪽 Fly (hold Space / Jump)', btn('fly', a.fly ? 'ON' : 'OFF', a.fly ? 'green' : 'red'))}
      ${row('🔓 Unlock', `<div class="admOpts">${btn('unlockAll', 'Everything', 'green')}${btn('gardens', 'All gardens')}${btn('pads', 'Max all pads')}${btn('exercises', 'All styles')}${btn('slots', 'Max pet slots')}${btn('perks', 'All perks')}${btn('boosts', 'All boosts 1h')}</div>`)}
      ${row('🥚 Free drops', `<div class="admOpts">${btn('drop:egg', 'Drop egg here')}${btn('drop:golden', 'Drop golden egg', 'orange')}</div>`)}
      ${row('🚪 Owner mode', `<div class="admOpts">${btn('hide', 'Hide button (Q)')}${btn('leave', 'Leave owner mode', 'red')}</div>`)}`;
  },

  action(arg) {
    const a = this.cfg(), parts = String(arg).split(':'), [k, v] = parts;
    switch (k) {
      case 'target': this.target = v === 'me' ? 'me' : +v; break;
      case 'giftV': this.giftV = +v; break;
      case 'bots': Owner.bots(v === '1'); return;
      case 'gift': {
        const kind = v, x = +parts[2], y = +parts[3];
        if (kind === 'money') this.give({ k: 'money', n: x });
        else if (kind === 'str') this.give({ k: 'str', n: x });
        else if (kind === 'luck') this.give({ k: 'luck', m: x, n: y });
        else if (kind === 'next') this.give({ k: 'next', r: x, v: this.giftV });
        else if (kind === 'chain') this.give({ k: 'chain' });
        else if (kind === 'size') this.give({ k: 'size', n: x });
        UI.refresh(); return;
      }
      case 'pet': this.give({ k: 'pet', id: +v, v: this.giftV }); Sound.play('buy'); UI.refresh(); return;
      case 'chain': S.chainOwned = true; S.chainOn = !S.chainOn; Game.char.setChain(S.chainOn); Net.sendInfo();
        if (S.chainOn) { UI.close(); Game.showOff(); UI.toast('⛓️ S chain on! It stays on — turn it off in Settings or here.', '#ffd23f'); Game.save(); return; }
        break;
      case 'money': S.money = 0; break;
      case 'xp': case 'luck': case 'speed': a[k] = +v; UI.toast(`👑 ${k} set to ${v}x`); break;
      case 'force': a.force = +v; UI.toast(+v < 0 ? '🎯 Hatches are normal again' : `🎯 Every hatch will be <b>${RARITIES[+v].name}</b>`); break;
      case 'forceV': a.forceV = +v; break;
      case 'fly': a.fly = !a.fly; break;
      case 'gardens': GARDENS.forEach((g, i) => { if (!S.gardens.includes(i)) { S.gardens.push(i); World.setUnlocked(i, true); } }); Game.penDirty = true; break;
      case 'pads': GARDENS.forEach((G, i) => { S.pads[i] = PADS.length - 1; World.setPad(i, PADS.length - 1); }); Game.updatePushHud(); break;
      case 'exercises': S.exercises = EXERCISES.map((e, i) => i); Game.updatePushHud(); break;
      case 'slots': S.slots = Math.max(...SHOP.slots.map(s => s.slots)); Game.equipBest(true); break;
      case 'perks': SHOP.perks.forEach(p => { S.perks[p.id] = true; }); break;
      case 'boosts': SHOP.boosts.forEach(b => { S.boosts[b.id] = Math.max(Date.now(), S.boosts[b.id] || 0) + 3600000; }); break;
      case 'unlockAll': ['gardens', 'pads', 'exercises', 'slots', 'perks'].forEach(x => this.action(x)); UI.toast('🔓 Everything unlocked!', '#5fe06a'); Sound.play('unlock'); break;
      case 'allPets': {
        const room = CONFIG.MAX_INVENTORY - S.pets.length;
        PETS.slice(0, Math.max(0, room)).forEach((p, i) => { S.pets.push({ u: U.uid(), p: i }); S.discovered[i] = (S.discovered[i] || 0) + 1; });
        Game.equipBest(true); Game.penDirty = true;
        UI.toast(room >= PETS.length ? '🐾 Gave you one of every pet!' : `🎒 Only ${Math.max(0, room)} fit in your inventory`, '#5fe06a'); break;
      }
      case 'dexAll': PETS.forEach((p, i) => { S.discovered[i] = S.discovered[i] || 1; }); UI.toast('📖 Dex completed!'); break;
      case 'drop': UI.close(); Game.exitPushups(); Drop.start(Game.dropGarden(), v); return;
      case 'hide': this.toggleHidden(); return;
      case 'leave': this.active = false; this.lkActive = false; this._cfg = null; this.hidden = false; this.refreshButton(); UI.close(); UI.toast('👋 Owner mode turned off'); Net.sendInfo(); return;
    }
    Game.save();
    UI.refresh();
  },
};
