/* =========================================================================
   OWNER / ADMIN PANEL
   Open the game with "?=owner" (also "?owner", "#owner" or "?role=owner") at the
   end of the link to turn on owner mode for that browser. A 👑 ADMIN button then
   appears in the HUD. Owner mode is stored in the save, so it stays on after a
   reload until "Leave owner mode" is pressed.
   Note: this is a single-player browser game with no accounts, so owner mode only
   changes the save of the person who opened the link.
   ========================================================================= */
'use strict';

const Admin = {
  defaults() { return { luck: 1, speed: 1, fly: false, force: -1, crops: false, xp: 1 }; },
  on() { return !!(S && S.owner); },
  cfg() { if (!S.admin) S.admin = this.defaults(); return S.admin; },

  // called once at start-up, right after the save is loaded
  checkLink() {
    let hit = false;
    try {
      const s = decodeURIComponent((location.search || '') + (location.hash || '')).toLowerCase();
      hit = /(^|[?&#=])owner(?![a-z0-9])/.test(s) && !/owner=(0|off|false|no)/.test(s);
      if (hit) history.replaceState(null, '', location.pathname);   // hide the secret from the address bar
    } catch (e) { hit = false; }
    if (hit && !S.owner) {
      S.owner = true; this.cfg(); Save.write(S);
      setTimeout(() => { UI.toast('👑 <b>Owner mode unlocked!</b> Tap the ADMIN button.', '#ffd23f'); Sound.play('level'); }, 900);
    }
    this.refreshButton();
  },
  refreshButton() { const b = $('btnAdmin'); if (b) b.style.display = this.on() ? '' : 'none'; },

  /* ---------- hooks used by the game ---------- */
  luck() { return this.on() ? this.cfg().luck : 1; },
  speed() { return this.on() ? this.cfg().speed : 1; },
  xpMult() { return this.on() ? this.cfg().xp : 1; },
  fly() { return this.on() && this.cfg().fly; },
  instantCrops() { return this.on() && this.cfg().crops; },
  roll(g, luck) {
    const r = this.on() ? this.cfg().force : -1;
    if (r < 0) return rollPet(g, luck);
    let pool = GARDENS[g].pets.filter(id => PETS[id].r === r);
    if (!pool.length) pool = PETS.map((p, i) => i).filter(i => PETS[i].r === r);
    return pool.length ? U.pick(pool) : rollPet(g, luck);
  },

  /* ---------- panel ---------- */
  render() {
    const a = this.cfg();
    const opt = (key, vals, label) => `<div class="admOpts">${vals.map(v => `<button class="btn ${a[key] === v ? 'green' : ''}" data-act="adm" data-arg="${key}:${v}">${label(v)}</button>`).join('')}</div>`;
    const row = (title, inner) => `<div class="admRow"><div class="admTitle">${title}</div>${inner}</div>`;
    const btn = (arg, text, cls = 'blue') => `<button class="btn ${cls}" data-act="adm" data-arg="${arg}">${text}</button>`;
    const rar = [-1].concat(RARITIES.map((r, i) => i));
    const pets = PETS.map((p, i) => ({ p, i })).sort((x, y) => y.p.r - x.p.r || x.i - y.i).map(({ p, i }) => {
      const R = RARITIES[p.r];
      return `<div class="pwrap" data-act="adm" data-arg="pet:${i}">${UI.petCard(i, '<div class="pstat">+ GIVE</div>')}</div>`;
    }).join('');
    return `<div class="admHead">👑 You are the <b>OWNER</b>. Changes apply to this save only.</div>
      ${row('💰 Money', `<div class="admOpts">${btn('money:1e6', '+$1M', 'green')}${btn('money:1e9', '+$1B', 'green')}${btn('money:1e12', '+$1T', 'green')}${btn('money:1e15', '+$1Qa', 'green')}${btn('money:0', 'Reset to $0', 'red')}</div>`)}
      ${row('⭐ Level', `<div class="admOpts">${btn('lvl:1', '+1 level')}${btn('lvl:10', '+10 levels')}${btn('lvl:50', '+50 levels')}</div>`)}
      ${row('📈 XP multiplier', opt('xp', [1, 5, 25, 100], v => v + 'x'))}
      ${row('🍀 Luck multiplier', opt('luck', [1, 10, 100, 1000], v => v + 'x'))}
      ${row('🎯 Force hatch rarity', `<div class="admOpts">${rar.map(i => `<button class="btn ${a.force === i ? 'green' : ''}" data-act="adm" data-arg="force:${i}">${i < 0 ? 'Off (normal)' : RARITIES[i].name}</button>`).join('')}</div>`)}
      ${row('🏃 Walk speed', opt('speed', [1, 1.5, 2, 3], v => v + 'x'))}
      ${row('🪽 Fly (hold Space / Jump)', btn('fly', a.fly ? 'ON' : 'OFF', a.fly ? 'green' : 'red'))}
      ${row('🌱 Instant crops', btn('crops', a.crops ? 'ON' : 'OFF', a.crops ? 'green' : 'red'))}
      ${row('🔓 Unlock', `<div class="admOpts">${btn('unlockAll', 'Everything', 'green')}${btn('gardens', 'All gardens')}${btn('exercises', 'All push-ups')}${btn('slots', 'Max pet slots')}${btn('perks', 'All perks')}${btn('boosts', 'All boosts 1h')}</div>`)}
      ${row('🥚 Free drops', `<div class="admOpts">${btn('drop:egg', 'Drop egg here')}${btn('drop:golden', 'Drop golden egg', 'orange')}</div>`)}
      ${row('🐾 Give pets', `<div class="admOpts">${btn('allPets', 'One of every pet', 'green')}${btn('dexAll', 'Complete the Dex')}</div>`)}
      <div class="grid">${pets}</div>
      ${row('🚪 Owner mode', btn('leave', 'Leave owner mode', 'red'))}`;
  },

  action(arg) {
    const a = this.cfg(), [k, v] = String(arg).split(':');
    switch (k) {
      case 'money': if (+v) { Game.addMoney(+v, false); Sound.play('coin'); } else S.money = 0; break;
      case 'lvl': for (let n = 0; n < +v; n++) Game.addXp(Math.max(1, xpForLevel(S.level) - S.xp)); break;
      case 'xp': case 'luck': case 'speed': a[k] = +v; UI.toast(`👑 ${k} set to ${v}x`); break;
      case 'force': a.force = +v; UI.toast(+v < 0 ? '🎯 Hatches are normal again' : `🎯 Every hatch will be <b>${RARITIES[+v].name}</b>`); break;
      case 'fly': a.fly = !a.fly; break;
      case 'crops': a.crops = !a.crops; break;
      case 'gardens': GARDENS.forEach((g, i) => { if (!S.gardens.includes(i)) { S.gardens.push(i); World.setUnlocked(i, true); } }); Game.penDirty = true; break;
      case 'exercises': S.exercises = EXERCISES.map((e, i) => i); Game.updatePushHud(); break;
      case 'slots': S.slots = Math.max(...SHOP.slots.map(s => s.slots)); Game.equipBest(true); break;
      case 'perks': SHOP.perks.forEach(p => { S.perks[p.id] = true; }); break;
      case 'boosts': SHOP.boosts.forEach(b => { S.boosts[b.id] = Math.max(Date.now(), S.boosts[b.id]) + 3600000; }); break;
      case 'unlockAll': ['gardens', 'exercises', 'slots', 'perks'].forEach(x => this.action(x)); UI.toast('🔓 Everything unlocked!', '#5fe06a'); Sound.play('unlock'); break;
      case 'pet': Game.awardPet(+v); Sound.play('buy'); break;
      case 'allPets': {
        const room = CONFIG.MAX_INVENTORY - S.pets.length;
        PETS.slice(0, Math.max(0, room)).forEach((p, i) => { S.pets.push({ u: U.uid(), p: i }); S.discovered[i] = (S.discovered[i] || 0) + 1; });
        Game.equipBest(true); Game.penDirty = true;
        UI.toast(room >= PETS.length ? '🐾 Gave you one of every pet!' : `🎒 Only ${Math.max(0, room)} fit in your inventory`, '#5fe06a'); break;
      }
      case 'dexAll': PETS.forEach((p, i) => { S.discovered[i] = S.discovered[i] || 1; }); UI.toast('📖 Dex completed!'); break;
      case 'drop': UI.close(); Game.exitPushups(); Drop.start(Game.dropGarden(), v); return;
      case 'leave': S.owner = false; this.refreshButton(); UI.close(); UI.toast('👋 Owner mode turned off'); Game.save(); return;
    }
    Game.save();
    UI.refresh();
  },
};
