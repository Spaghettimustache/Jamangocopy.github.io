/* =========================================================================
   MAIN — game state, player movement, camera, interactions, economy, loop.
   ========================================================================= */
'use strict';

let S = null; // the save state (see Save.defaults)

const Input = {
  keys: {}, move: { x: 0, y: 0 }, jump: false, touch: false,
  joy: null, look: null, pinch: null,
  init(canvas) {
    window.addEventListener('keydown', e => {
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
      Sound.init();
      const k = e.key.toLowerCase();
      if (!this.keys[k]) this.onPress(k, e);
      this.keys[k] = true;
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    });
    window.addEventListener('keyup', e => { const k = e.key.toLowerCase(); this.keys[k] = false; if (k === ' ' || k === 'enter') Game.pushInput(false, true); });
    window.addEventListener('blur', () => { this.keys = {}; Game.pushInput(false, true); });

    const el = canvas;
    el.addEventListener('pointerdown', e => {
      Sound.init();
      if (UI.open) return;
      el.setPointerCapture && el.setPointerCapture(e.pointerId);
      if (e.pointerType === 'touch') {
        this.touch = true; document.body.classList.add('touch');
        if (Drop.phase === 'meter') { Drop.stopMeter(); return; }
        if (e.clientX < window.innerWidth * 0.42 && !this.joy && Game.mode === 'walk') {
          this.joy = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
          const b = $('joyBase'); b.style.left = e.clientX + 'px'; b.style.top = e.clientY + 'px'; b.classList.add('show');
          $('joyKnob').style.transform = 'translate(-50%,-50%)';
          return;
        }
      } else if (Drop.phase === 'meter') { Drop.stopMeter(); return; }
      if (this.look && this.look.id !== e.pointerId && e.pointerType === 'touch') {
        this.pinch = { a: this.look, b: { id: e.pointerId, x: e.clientX, y: e.clientY }, d0: Math.hypot(e.clientX - this.look.x, e.clientY - this.look.y), dist0: Game.cam.dist };
        return;
      }
      this.look = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    el.addEventListener('pointermove', e => {
      if (this.joy && e.pointerId === this.joy.id) {
        let dx = e.clientX - this.joy.x, dy = e.clientY - this.joy.y;
        const r = 55, l = Math.hypot(dx, dy);
        if (l > r) { dx *= r / l; dy *= r / l; }
        this.joy.dx = dx / r; this.joy.dy = dy / r;
        $('joyKnob').style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
        return;
      }
      if (this.pinch) {
        const p = this.pinch;
        if (e.pointerId === p.a.id) { p.a.x = e.clientX; p.a.y = e.clientY; }
        if (e.pointerId === p.b.id) { p.b.x = e.clientX; p.b.y = e.clientY; }
        const d = Math.hypot(p.a.x - p.b.x, p.a.y - p.b.y);
        Game.cam.dist = U.clamp(p.dist0 * p.d0 / Math.max(20, d), 5, 26);
        return;
      }
      if (this.look && e.pointerId === this.look.id) {
        const sens = S.settings.sens * 0.006;
        Game.cam.yaw -= (e.clientX - this.look.x) * sens;
        Game.cam.pitch = U.clamp(Game.cam.pitch + (e.clientY - this.look.y) * sens * (S.settings.invertY ? -1 : 1), 0.05, 1.35);
        this.look.x = e.clientX; this.look.y = e.clientY;
      }
    });
    const end = e => {
      if (this.joy && e.pointerId === this.joy.id) { this.joy = null; $('joyBase').classList.remove('show'); }
      if (this.pinch && (e.pointerId === this.pinch.a.id || e.pointerId === this.pinch.b.id)) { this.pinch = null; this.look = null; }
      if (this.look && e.pointerId === this.look.id) this.look = null;
    };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    el.addEventListener('wheel', e => { Game.cam.dist = U.clamp(Game.cam.dist + Math.sign(e.deltaY) * 1.2, 5, 26); e.preventDefault(); }, { passive: false });
    el.addEventListener('contextmenu', e => e.preventDefault());
    const jb = $('jumpBtn');
    jb.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.jump = true; this.jumpHeld = true; });
    jb.addEventListener('pointerup', () => { this.jump = false; this.jumpHeld = false; });
    ['pointerleave', 'pointercancel'].forEach(ev => jb.addEventListener(ev, () => { this.jumpHeld = false; }));
    if ('ontouchstart' in window || navigator.maxTouchPoints > 0) { this.touch = true; document.body.classList.add('touch'); }
    // stop iOS rubber-banding / double-tap zoom
    document.addEventListener('touchmove', e => { if (!e.target.closest('.scrollable')) e.preventDefault(); }, { passive: false });
    document.addEventListener('dblclick', e => e.preventDefault());
    document.addEventListener('gesturestart', e => e.preventDefault());
  },
  onPress(k, e) {
    if (k === 'escape') { if (UI.open) UI.close(); else if (Game.mode === 'pushup') Game.exitPushups(); return; }
    // owner mode: Q hides / shows the ADMIN button (drop with the DROP button instead)
    if (k === 'q' && Admin.lkOn() && Drop.phase !== 'meter') { Admin.toggleHidden(); return; }
    if (EmotePanel.open && !UI.open && EmotePanel.key(k)) { e.preventDefault(); return; }
    if (UI.open) return;
    if (Drop.phase === 'meter' && (k === ' ' || k === 'enter' || k === 'e' || k === 'q')) { Drop.stopMeter(); return; }
    if (Drop.phase === 'reveal' && (k === ' ' || k === 'enter' || k === 'e')) { if (Drop.canFinish()) Drop.finish(); return; }
    if (Game.mode === 'pushup' && (k === ' ' || k === 'enter')) { Game.pushInput(true, true); return; }
    if (k === 'e') Game.interact();
    if (k === 'q') Game.tryDrop();
    if (k === 't' || k === '/') { e.preventDefault(); Chat.focus(); return; }
    if ((k === 'g' || k === 'h') && !Drop.active) { EmotePanel.toggle(); return; }
    if (k === 'y' && !Drop.active) { UI.show('trade'); return; }
    const keysMenu = { p: 'pets', m: 'gardens', b: 'shop', u: 'upgrades', l: 'leaderboard', x: 'dex' };
    if (keysMenu[k] && !Drop.active) UI.show(keysMenu[k]);
  },
  read() {
    let x = 0, y = 0;
    const K = this.keys;
    if (K.w || K.arrowup) y += 1; if (K.s || K.arrowdown) y -= 1;
    if (!EmotePanel.open) { if (K.d || K.arrowright) x += 1; if (K.a || K.arrowleft) x -= 1; }
    if (this.joy) { x += this.joy.dx; y -= this.joy.dy; }
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    this.move.x = x; this.move.y = y;
    return this.move;
  },
};

const Game = {
  mode: 'walk', cinematic: false,
  player: { pos: new THREE.Vector3(0, 0, 12), vy: 0, yaw: 0, grounded: true, speed: 0, vel: new THREE.Vector3() },
  cam: { yaw: Math.PI, pitch: 0.42, dist: 13, target: new THREE.Vector3(), shake: 0, focus: null },
  followers: [], pens: {}, penDirty: true,
  push: { phase: 0, active: false, queued: 0, holding: false, keyHold: false, garden: 0, reps: 0 },
  saveTimer: 0, boardTimer: 0, incomeAcc: 0, time: 0,

  init() {
    S = Save.load();
    Admin.checkLink();
    Sound.enabled = S.settings.sound; Sound.music = S.settings.music;
    const canvas = $('game');
    World.init(canvas);
    this.scene = World.scene; this.camera = World.camera;
    World.setQuality(S.settings.quality, S.settings.shadows);
    this.char = new Character(this.scene);
    this.char.setChain(S.chainOwned && S.chainOn);
    this.char.useAvatar(S.outfit);
    FX.init(this.scene);
    Drop.init(); UI.init(); Chat.init(); EmotePanel.init(); Input.init(canvas);
    S.gardens.forEach(i => World.setUnlocked(i, true));
    GARDENS.forEach((G, i) => World.setPad(i, S.pads[i] || 0));
    this.unlockStyles(true);
    World.setPlotName(0, S.name, true);
    this.spawnAtPlot();
    Net.init();
    // tutorial arrow
    this.arrow = new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.6, 4), new THREE.MeshBasicMaterial({ color: 0xffd23f }));
    this.arrow.rotation.x = Math.PI; this.scene.add(this.arrow);
    this.refreshPets();
    this.offlineEarnings();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 200));
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.save(); });
    window.addEventListener('pagehide', () => this.save());
    this.updatePushHud();
    this.updateBoard();
    this.last = performance.now();
    $('loading').classList.add('hide');
    setTimeout(() => $('loading').remove(), 600);
    requestAnimationFrame(t => this.loop(t));
  },

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    World.resize(w, h); this.w = w; this.h = h;
  },

  /* ---------- economy ---------- */
  income() { return S.equipped.reduce((a, u) => { const p = S.pets.find(x => x.u === u); return a + (p ? petIncome(p) : 0); }, 0) * (S.perks.treats ? 1.25 : 1); },
  // pets + egg level (softened together with depth, see softLuck)
  baseLuck() {
    const bonus = S.equipped.reduce((a, u) => { const p = S.pets.find(x => x.u === u); return a + (p ? petLuck(p) : 0); }, 0);
    return (1 + bonus) * eggLuck(this.eggLevel());
  },
  // owner panel luck and luck gifts: always full strength
  boostLuck() { return Admin.luck() * (S.luckGift ? S.luckGift.m : 1); },
  luckMultiplier() { return softLuck(this.baseLuck()) * this.boostLuck(); },
  strength() { return strengthForLevel(S.level); },
  eggLevel() { return eggLevel(S.level); },
  padTier(gi) { return S.pads[gi] || 0; },
  // push-up styles are free: each one unlocks at its level
  unlockStyles(silent) {
    EXERCISES.forEach((e, i) => {
      if (e.level <= S.level && !S.exercises.includes(i)) {
        S.exercises.push(i);
        if (!silent) setTimeout(() => UI.toast(`🔓 New push-up style: <b>${e.n}</b> (tap <b>Change style</b> at a pad)`, '#3d9bff'), 900);
      }
    });
  },
  buyPad(gi) {
    const tier = this.padTier(gi);
    if (tier >= PADS.length - 1) return;
    if (!this.spend(padPrice(tier + 1, gi))) return;
    S.pads[gi] = tier + 1;
    World.setPad(gi, tier + 1);
    const st = World.gardens[gi].station;
    Sound.play('unlock'); this.shake(0.2);
    FX.burst(st.pos.clone().setY(0.8), [PADS[tier + 1].top, PADS[tier + 1].base, 0xffffff, 0xffd23f], 40, 8, 0.25, 1.4);
    UI.toast(`💪 <b>${PADS[tier + 1].n}</b> installed! +${U.num(Math.round(PADS[tier + 1].xp * GARDENS[gi].xpMult))} XP per rep`, '#5fe06a');
    this.updatePushHud(); this.save();
  },
  // rebirth: reset money and pads for a permanent push-up XP/cash multiplier
  canRebirth() {
    const n = S.rebirths || 0, best = Math.max(0, ...GARDENS.map((g, i) => this.padTier(i)));
    return { n, best, need: rebirthNeed(n), price: rebirthPrice(n), ok: n < REBIRTH_MAX && best >= rebirthNeed(n) && S.money >= rebirthPrice(n) };
  },
  rebirth() {
    const r = this.canRebirth(); if (!r.ok) { Sound.play('error'); return; }
    if (this.mode === 'pushup') this.exitPushups();
    S.rebirths = r.n + 1; S.money = 0; S.pads = {};
    GARDENS.forEach((G, i) => World.setPad(i, 0));
    UI.close(); this.updatePushHud(); this.save(); Net.sendInfo();
    Sound.play('level'); this.shake(0.5);
    FX.burst(this.player.pos.clone().setY(1.5), [0xffd23f, 0xff7af6, 0x7ff6ff, 0xffffff], 60, 10, 0.25, 1.6);
    UI.toast(`🔁 <b>REBIRTH ${S.rebirths}!</b> Push-ups now give <b>${rebirthMult(S.rebirths)}x</b> XP and cash forever.`, '#ffd23f');
  },
  addMoney(n, track = true) { S.money += n; if (track) S.totalMoney += n; },
  spend(n) {
    if (S.money < n) { Sound.play('error'); UI.toast(`❌ You need ${U.money(n - S.money)} more!`, '#ff6b6b'); return false; }
    S.money -= n; return true;
  },
  addXp(n) {
    S.xp += n; S.totalXp += n;
    let leveled = false, reward = 0, cnt = 0;
    const startLevel = S.level, gm = Math.pow(GARDENS[Math.max(...S.gardens)].mult, 0.7);
    // big reps can give many levels at once: add them all, then celebrate once
    while (S.xp >= xpForLevel(S.level) && cnt < 100000) {
      S.xp -= xpForLevel(S.level); S.level++; leveled = true; cnt++;
      reward += Math.round(20 * S.level * gm);
    }
    if (leveled) {
      this.addMoney(reward);
      UI.levelUp(S.level, reward);
      const oldEgg = eggLevel(startLevel), newEgg = eggLevel(S.level);
      if (newEgg > oldEgg) setTimeout(() => UI.toast(`🥚 Your egg leveled up to <b>Lv ${newEgg}</b>! (${eggStyle(newEgg)[0]} egg, ${eggLuck(newEgg).toFixed(2)}x luck)`, '#ffd23f'), 1500);
      this.unlockStyles(false);
    }
    if (leveled) Net.sendInfo();
    if (leveled) { Sound.play('level'); FX.burst(this.player.pos.clone().setY(2), [0xffd23f, 0x5fe06a, 0x3d9bff, 0xff7af6], 30, 8, 0.2); }
  },
  offlineEarnings() {
    const secs = Math.min(CONFIG.OFFLINE_MAX_HOURS * 3600, (Date.now() - (S.lastSave || Date.now())) / 1000);
    const earned = Math.floor(this.income() * secs * CONFIG.OFFLINE_EARN_RATE);
    if (secs > 60 && earned > 0) {
      this.addMoney(earned);
      setTimeout(() => UI.toast(`💤 Your pets earned <b>${U.money(earned)}</b> while you were away!`, '#ffd23f'), 1200);
    }
  },
  myScore() { return { id: 'me', name: S.name, owner: !!S.ownerUsed, level: S.level, money: Math.floor(S.totalMoney), pets: Object.keys(S.discovered).length, xp: Math.floor(S.totalXp) }; },
  updateBoard() {
    const me = this.myScore();
    Leaderboard.submit(me);
    Leaderboard.fetch('level', me).then(rows => World.drawBoard(rows, me.id));
  },

  save() {
    if (!S) return;
    Save.write(S);
  },
  resetAll() {
    Save.wipe(); try { localStorage.removeItem(LocalProvider.key); } catch (e) { /* ignore */ }
    window.removeEventListener('pagehide', this.save);
    S = null; location.reload();
  },

  /* ---------- pets ---------- */
  awardPet(id, v = 0, traded = false) {
    if (!traded) S.hatches++;
    const isNew = !S.discovered[id];
    S.discovered[id] = (S.discovered[id] || 0) + 1;
    const p = PETS[id], R = RARITIES[p.r];
    const me = { p: id, v }, nm = petName(me), inc = petIncome(me);
    if (S.pets.length >= CONFIG.MAX_INVENTORY) {
      this.addMoney(petSell(me));
      UI.toast(`🎒 Inventory full — ${nm} sold for ${U.money(petSell(me))}`, '#ff6b6b');
    } else {
      const inst = { u: U.uid(), p: id };
      if (v) inst.v = v;
      S.pets.push(inst);
      if (S.equipped.length < S.slots) { S.equipped.push(inst.u); }
      else {
        // auto-swap if clearly better than the weakest equipped pet
        let worst = null, wv = Infinity;
        S.equipped.forEach(u => { const q = S.pets.find(x => x.u === u); if (q && petIncome(q) < wv) { wv = petIncome(q); worst = u; } });
        if (worst && inc > wv) { S.equipped[S.equipped.indexOf(worst)] = inst.u; UI.toast(`⭐ Auto-equipped ${nm}!`, '#5fe06a'); }
      }
    }
    if (p.r >= 4 || v) UI.toast(`🌟 You hatched a ${v ? VARIANTS[v].icon + ' ' : ''}<b style="color:${R.color === 'rainbow' ? '#ff7af6' : R.color}">${R.name}</b> ${nm}!`, R.color === 'rainbow' ? '#ff7af6' : R.color);
    if (isNew) setTimeout(() => UI.toast(`📖 New Dex entry: ${p.n} (${Object.keys(S.discovered).length}/${PETS.length})`), 400);
    this.refreshPets(); this.penDirty = true; this.save();
  },
  equip(u) {
    if (S.equipped.includes(u)) return;
    if (S.equipped.length >= S.slots) { Sound.play('error'); UI.toast(`All ${S.slots} slots are full. Unequip a pet or buy more slots at the PET SLOTS sign by the plots.`, '#ff6b6b'); return; }
    S.equipped.push(u); this.refreshPets();
  },
  unequip(u) { S.equipped = S.equipped.filter(x => x !== u); this.refreshPets(); },
  equipBest(silent) {
    const sorted = S.pets.slice().sort((a, b) => petIncome(b) - petIncome(a) || petLuck(b) - petLuck(a));
    S.equipped = sorted.slice(0, S.slots).map(x => x.u);
    this.refreshPets();
    if (!silent) UI.toast('⭐ Equipped your best pets!');
  },
  sellPet(u) {
    if (S.equipped.includes(u)) return;
    const i = S.pets.findIndex(x => x.u === u); if (i < 0) return;
    const q = S.pets[i];
    S.pets.splice(i, 1); this.addMoney(petSell(q)); Sound.play('sell');
    UI.toast(`Sold ${petName(q)} for ${U.money(petSell(q))}`); this.penDirty = true;
  },
  sellCommons() {
    let n = 0, cash = 0;
    S.pets = S.pets.filter(x => {
      if (PETS[x.p].r === 0 && !x.v && !S.equipped.includes(x.u)) { n++; cash += petSell(x); return false; }
      return true;
    });
    if (!n) { UI.toast('No unequipped Common pets to sell.'); return; }
    this.addMoney(cash); Sound.play('sell'); UI.toast(`Sold ${n} Common pets for ${U.money(cash)}`); this.penDirty = true;
  },
  refreshPets() {
    S.equipped = S.equipped.filter(u => S.pets.find(x => x.u === u)).slice(0, S.slots);
    // rebuild followers, keeping existing ones with the same uid
    const keep = {};
    this.followers.forEach(f => { if (S.equipped.includes(f.u)) keep[f.u] = f; else this.scene.remove(f.g); });
    this.followers = S.equipped.map((u, i) => {
      if (keep[u]) return keep[u];
      const inst = S.pets.find(x => x.u === u);
      const g = PetFactory.create(inst.p, 1, inst.v || 0);
      g.position.copy(this.player.pos).add(new THREE.Vector3(U.rand(-2, 2), 0, U.rand(-2, 2)));
      this.scene.add(g);
      return { u, g, id: inst.p, moving: false };
    });
    UI.refresh();
  },
  updateFollowers(dt, t) {
    const P = this.player, n = this.followers.length;
    this.followers.forEach((f, i) => {
      // arc formation behind the player
      const a = P.yaw + Math.PI + (i - (n - 1) / 2) * 0.55;
      const r = 3 + Math.floor(i / 5) * 1.6;
      let tx = P.pos.x + Math.sin(a) * r, tz = P.pos.z + Math.cos(a) * r;
      if (this.mode === 'pushup') { const st = World.gardens[this.push.garden].station.pos; const aa = i / n * Math.PI * 2 + t * 0.3; tx = st.x + Math.sin(aa) * 4.6; tz = st.z + Math.cos(aa) * 4.6; }
      const dx = tx - f.g.position.x, dz = tz - f.g.position.z, d = Math.hypot(dx, dz);
      f.moving = d > 0.4;
      if (d > 40) { f.g.position.set(tx, 0, tz); }
      else if (f.moving) {
        const sp = Math.min(d * 4, 22) * dt;
        f.g.position.x += dx / d * sp; f.g.position.z += dz / d * sp;
        f.g.rotation.y = U.angleLerp(f.g.rotation.y, Math.atan2(dx, dz), Math.min(1, dt * 10));
      } else f.g.rotation.y = U.angleLerp(f.g.rotation.y, P.yaw, Math.min(1, dt * 3));
      f.g.position.y = this.mode === 'pushup' ? 0.3 : 0;
      PetFactory.animate(f.g, t, f.moving);
    });
  },
  updatePens(dt, t) {
    // only the gardens near the player show their pen pets (keeps it fast)
    World.gardens.forEach((g, gi) => {
      const near = S.gardens.includes(gi) && Math.hypot(this.player.pos.x - g.pen.pos.x, this.player.pos.z - g.pen.pos.z) < 55;
      let pen = this.pens[gi];
      if (!near || this.penDirty) { if (pen) { pen.forEach(p => this.scene.remove(p.g)); delete this.pens[gi]; pen = null; } }
      if (near && !pen) {
        const ids = []; const seen = new Set();
        S.pets.slice().sort((a, b) => PETS[b.p].r - PETS[a.p].r || (b.v || 0) - (a.v || 0)).forEach(x => { const k = x.p + '_' + (x.v || 0); if (PETS[x.p].g === gi && !seen.has(k) && ids.length < 6) { seen.add(k); ids.push(x); } });
        pen = this.pens[gi] = ids.map(x => {
          const g = PetFactory.create(x.p, 1, x.v || 0); g.position.set(g.position.x, 0.34, 0);
          const a = Math.random() * 6.28, r = Math.random() * 4;
          g.position.set(World.gardens[gi].pen.pos.x + Math.sin(a) * r, 0.34, World.gardens[gi].pen.pos.z + Math.cos(a) * r);
          this.scene.add(g);
          return { g, tx: g.position.x, tz: g.position.z, wait: Math.random() * 3, moving: false };
        });
      }
      if (pen) pen.forEach(p => {
        p.wait -= dt;
        if (p.wait <= 0) { const a = Math.random() * 6.28, r = Math.random() * 4.5; p.tx = g.pen.pos.x + Math.sin(a) * r; p.tz = g.pen.pos.z + Math.cos(a) * r; p.wait = 2 + Math.random() * 4; }
        const dx = p.tx - p.g.position.x, dz = p.tz - p.g.position.z, d = Math.hypot(dx, dz);
        p.moving = d > 0.2;
        if (p.moving) { p.g.position.x += dx / d * 2 * dt; p.g.position.z += dz / d * 2 * dt; p.g.rotation.y = U.angleLerp(p.g.rotation.y, Math.atan2(dx, dz), dt * 6); }
        PetFactory.animate(p.g, t, p.moving);
      });
    });
    this.penDirty = false;
  },

  /* ---------- gardens ---------- */
  gardenAt(x, z) {
    for (const g of World.gardens) if (Math.hypot(x - g.cx, z - g.cz) < CONFIG.GARDEN_RADIUS + 1) return g.i;
    return -1;
  },
  dropGarden() {
    const g = this.gardenAt(this.player.pos.x, this.player.pos.z);
    return g >= 0 && S.gardens.includes(g) ? g : (S.gardens.includes(S.lastGarden) ? S.lastGarden : 0);
  },
  unlockGarden(i) {
    if (S.gardens.includes(i)) return;
    if (!S.gardens.includes(i - 1)) { UI.toast('Unlock the previous garden first!', '#ff6b6b'); Sound.play('error'); return; }
    if (!this.spend(GARDENS[i].price)) return;
    S.gardens.push(i); World.setUnlocked(i, true);
    Sound.play('unlock');
    const g = World.gardens[i];
    FX.burst(new THREE.Vector3(g.cx, 3, g.cz), [GARDENS[i].accent, 0xffffff, 0xffd23f], 60, 14, 0.4, 1.8);
    UI.toast(`🎉 <b>${GARDENS[i].name}</b> unlocked! New pets, ${GARDENS[i].xpMult}x XP station!`, U.hex(GARDENS[i].accent));
    this.penDirty = true; this.save();
  },
  teleport(i) {
    if (!S.gardens.includes(i)) return;
    this.exitPushups();
    S.lastGarden = i;
    this.spawnAtPlot();
    Sound.play('whoosh');
    FX.burst(this.player.pos.clone().setY(1), [GARDENS[i].accent, 0xffffff], 24, 6, 0.2);
    this.followers.forEach(f => f.g.position.copy(this.player.pos));
  },

  /* ---------- your plot: every player spawns on their own plot ---------- */
  spawnAtPlot() {
    const gi = S.gardens.includes(S.lastGarden) ? S.lastGarden : 0, g = World.gardens[gi];
    const pl = g.plots[Net.slot || 0];
    this.player.pos.set(pl.pos.x, 0, pl.pos.z); this.player.vy = 0; this.player.vel.set(0, 0, 0);
    // look toward the middle of the garden, turning the camera a little if a tree or prop would block the view
    const toMid = Math.atan2(g.cx - pl.pos.x, g.cz - pl.pos.z);
    this.cam.yaw = Drop.clearYaw(pl.pos, toMid + Math.PI, [0, 0.5, -0.5, 1, -1, 1.5, -1.5], 11);
    this.player.yaw = this.cam.yaw + Math.PI;
    this.cam.target.copy(pl.pos).setY(2.2);
    this.spawnPos = this.player.pos.clone();
  },

  /* ---------- interactions ---------- */
  findInteract() {
    const P = this.player.pos;
    let best = null, bd = Infinity;
    const consider = (pos, r, label, fn, disabled, hold) => { const d = Math.hypot(P.x - pos.x, P.z - pos.z); if (d < r && d < bd) { bd = d; best = { label, fn, disabled, hold }; } };
    World.gardens.forEach((g, gi) => {
      const unlocked = S.gardens.includes(gi);
      if (!unlocked && g.lock) {
        const canTry = S.gardens.includes(gi - 1);
        consider(g.lock.gate, 6, canTry ? `🔓 Unlock ${GARDENS[gi].name} ${U.money(GARDENS[gi].price)}` : `🔒 Unlock ${GARDENS[gi - 1].name} first`, () => this.unlockGarden(gi), !canTry);
        return;
      }
      consider(g.station.pos, 3.6, '💪 Do Push-ups', () => this.enterPushups(gi));
      consider(g.drop.pos, 4, `🥚 Drop Egg Lv ${this.eggLevel()} (FREE)`, () => this.tryDrop());
      const tier = this.padTier(gi), max = tier >= PADS.length - 1;
      consider(g.padBtn.pos, 1.7, max ? '⭐ Pad is maxed' : `⬆ Hold to upgrade pad`, () => { UI.padGarden = gi; UI.show('pad'); }, false, true);
      consider(g.slotBtn.pos, 1.7, SHOP.slots.find(x => x.slots > S.slots) ? '🐾 Hold to buy pet slots' : '⭐ Pet slots maxed', () => UI.show('slots'), false, true);
      consider(g.pen.pos, 8, '🐾 Open Pets', () => UI.show('pets'));
    });
    World.stalls.forEach(s => consider(s.pos, 3.5, { shop: '🛒 Open Shop', upgrades: '💪 Push-up Styles', gardens: '🗺️ Garden Map', dex: '📖 Pet Dex', leaderboard: '🏆 Leaderboards' }[s.action], () => UI.show(s.action)));
    return best;
  },
  interact() {
    if (Drop.active || UI.open || this.mode !== 'walk') return;
    const it = this.findInteract();
    if (it && it.hold) return;                      // pad buttons need a hold (see updateHold)
    if (it && !it.disabled) { Sound.play('click'); it.fn(); }
    else if (it) Sound.play('error');
  },
  tryDrop() {
    if (Drop.active || UI.open) return;
    if (this.mode === 'pushup') this.exitPushups();
    const gi = this.dropGarden();
    S.drops++; S.lastGarden = gi;
    Sound.play('click');
    Drop.start(gi, 'drop');
  },

  /* ---------- push-ups ---------- */
  enterPushups(gi) {
    const g = World.gardens[gi];
    this.mode = 'pushup'; this.push.garden = gi; this.push.phase = 0; this.push.active = false; this.push.queued = 0; this.push.reps = 0;
    S.lastGarden = gi;
    this.player.pos.copy(g.station.pos); this.player.yaw = g.station.yaw; this.player.vy = 0;
    this.cam.yaw = g.station.yaw + Math.PI / 2 + 0.5; this.cam.pitch = 0.35; this.cam.dist = 8;
    document.body.classList.add('pushing');
    g.station.label.visible = false;
    this.updatePushHud();
    Sound.play('click');
  },
  exitPushups() {
    if (this.mode !== 'pushup') return;
    const g = World.gardens[this.push.garden];
    this.mode = 'walk';
    document.body.classList.remove('pushing');
    g.station.bench.visible = false;
    g.station.label.visible = true;
    this.char.resetLimbs();
    // step off the mat
    this.player.pos.copy(World.gl(g, -9, 9.5));
    this.player.yaw = Math.atan2(-g.fx, -g.fz);
    this.cam.dist = 13; this.cam.pitch = 0.42;
  },
  pushInput(down, key) {
    if (this.mode !== 'pushup') return;
    if (key) this.push.keyHold = down; else this.push.holding = down;
    if (down) { this.push.queued = Math.min(2, this.push.queued + 1); $('pushBtn').classList.add('press'); }
    else $('pushBtn').classList.remove('press');
  },
  updatePushHud() {
    const gi = this.mode === 'pushup' ? this.push.garden : this.dropGarden(), G = GARDENS[gi], pad = PADS[this.padTier(gi)];
    $('exName').textContent = `${pad.n} • ${EXERCISES[S.exercise].n}`;
    $('exInfo').textContent = `+${U.num(Math.round(pad.xp * G.xpMult))} XP  •  +${U.money(pad.cash * G.xpMult)} per rep`;
    $('autoTag').style.display = S.perks.autorep ? '' : 'none';
  },
  updatePushups(dt, t) {
    const ps = this.push, ex = EXERCISES[S.exercise], g = World.gardens[ps.garden];
    const st = g.station;
    // bench prop for incline / decline
    const pose = ex.pose;
    st.bench.visible = pose === 'incline' || pose === 'decline';
    if (pose === 'incline') { st.bench.position.set(0, 0.65, 0.95); st.bench.scale.set(1.8, 0.7, 0.7); }
    if (pose === 'decline') { st.bench.position.set(0, 0.65, -1.05); st.bench.scale.set(1.2, 0.7, 0.6); }
    const wants = ps.holding || ps.keyHold || S.perks.autorep;
    if (!ps.active && (ps.queued > 0 || wants)) { ps.active = true; if (ps.queued > 0) ps.queued--; }
    if (ps.active) {
      ps.phase += dt * ex.speed;
      if (ps.phase >= 1) {
        ps.phase = 0; ps.active = false; ps.reps++; this.char.repIndex++;
        S.reps++;
        const G = GARDENS[ps.garden], pad = PADS[this.padTier(ps.garden)];
        const rb = rebirthMult(S.rebirths || 0);
        const xp = Math.round(pad.xp * G.xpMult * rb * (S.boosts.xp > Date.now() ? 2 : 1));
        const cash = Math.round(pad.cash * G.xpMult * rb * (S.boosts.money > Date.now() ? 2 : 1));
        this.addMoney(cash);
        this.addXp(xp * Admin.xpMult());
        Sound.play('rep');
        FX.pop(st.pos.clone().setY(2.6), `+${U.num(xp)} XP`, '#7ff6ff');
        if (ps.reps % 2 === 0) FX.pop(st.pos.clone().add(new THREE.Vector3(0.8, 2, 0)), '+' + U.money(cash), '#5fe06a');
        $('repCount').textContent = ps.reps;
      }
    }
    this.char.root.position.set(st.pos.x, 0.3, st.pos.z);
    this.char.root.rotation.y = st.yaw;
    const res = this.char.posePushup(pose, ps.phase, t, this.char.repIndex);
    this.netPose = { m: 1, ex: S.exercise, ph: ps.phase };
    if (res.events.includes('clap')) Sound.tone(1400, 0.05, 'square', 0.15);
    if (pose === 'cosmic' && Math.random() < dt * 8) FX.burst(st.pos.clone().setY(1), [0x7ff6ff, 0xff7af6, 0xfff17a], 1, 2, 0.12, 0.8);
  },

  /* ---------- movement ---------- */
  setCinematic(on) {
    this.cinematic = on; document.body.classList.toggle('cine', on);
    if (!on) { this.cam.focus = null; const q = UI.queued || []; UI.queued = []; q.forEach(([m, c], i) => setTimeout(() => UI.toast(m, c), i * 350)); }
  },
  camFocus(target, yaw, dist) { this.cam.focus = { target, yaw, dist }; },
  // player size (owner / LK menus). Only lasts for this visit.
  setSize(k) {
    k = +k || 1; this.char.setSize(k); this.sizeK = k; Net.sendInfo();
    UI.toast(k === 1 ? '↺ Back to normal size' : k < 1 ? '🔽 You shrank!' : '🔼 You grew!', '#b38bff');
  },
  emote(i) {
    if (this.mode !== 'walk' || Drop.active || !EMOTES[i]) return;
    if (!this.char.playEmote(EMOTES[i][0])) UI.toast('Your avatar is still loading…');
  },
  // swing the camera to your front for a moment (used when you put the S chain on)
  showOff(secs = 3.5) {
    if (this.mode !== 'walk' || Drop.active) return;
    this.camFocus(this.player.pos.clone().setY(1.75), this.player.yaw, 3.6);
    clearTimeout(this.showT); this.showT = setTimeout(() => { if (this.cam.focus && !Drop.active) this.cam.focus = null; }, secs * 1000);
  },
  shake(a) { this.cam.shake = Math.max(this.cam.shake, a); },

  collide(p) {
    const R = 0.55;
    for (const c of World.colliders) {
      const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), m = c.r + R;
      if (d < m && d > 1e-4) { p.x = c.x + dx / d * m; p.z = c.z + dz / d * m; }
    }
    for (const r of World.rings) {
      const dx = p.x - r.x, dz = p.z - r.z, d = Math.hypot(dx, dz);
      if (r.inside) { if (d > r.r - R) { p.x = r.x + dx / d * (r.r - R); p.z = r.z + dz / d * (r.r - R); } continue; }
      if (Math.abs(d - r.r) < R + 0.2) {
        if (r.gapAng !== undefined) {
          let da = Math.atan2(dx, dz) - r.gapAng; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
          if (Math.abs(da) < r.gapHalf) continue;
        }
        const target = d < r.r ? r.r - R - 0.2 : r.r + R + 0.2;
        p.x = r.x + dx / d * target; p.z = r.z + dz / d * target;
      }
    }
    // locked gardens are blocked by their dome
    World.gardens.forEach((g, gi) => {
      if (S.gardens.includes(gi)) return;
      const dx = p.x - g.cx, dz = p.z - g.cz, d = Math.hypot(dx, dz), m = CONFIG.GARDEN_RADIUS + 1.2;
      if (d < m) { p.x = g.cx + dx / d * m; p.z = g.cz + dz / d * m; }
    });
  },

  updateWalk(dt, t) {
    const P = this.player, mv = Input.read();
    const fx = -Math.sin(this.cam.yaw), fz = -Math.cos(this.cam.yaw), rx = Math.cos(this.cam.yaw), rz = -Math.sin(this.cam.yaw);
    const maxSpeed = 11 * (S.perks.speed ? 1.35 : 1) * Admin.speed() * (Input.keys.shift ? 0.45 : 1); // full stick / keys = run, Shift or a light push = walk
    const wx = (fx * mv.y + rx * mv.x) * maxSpeed, wz = (fz * mv.y + rz * mv.x) * maxSpeed;
    const acc = P.grounded ? 12 : 4;
    P.vel.x = U.lerp(P.vel.x, wx, Math.min(1, dt * acc)); P.vel.z = U.lerp(P.vel.z, wz, Math.min(1, dt * acc));
    P.pos.x += P.vel.x * dt; P.pos.z += P.vel.z * dt;
    const sp = Math.hypot(P.vel.x, P.vel.z); P.speed = sp;
    if (Math.hypot(wx, wz) > 0.5) P.yaw = U.angleLerp(P.yaw, Math.atan2(wx, wz), 1 - Math.exp(-dt * 11));
    if (Admin.fly() && (Input.keys[' '] || Input.jump || Input.jumpHeld)) { P.vy = Math.max(P.vy, P.pos.y < 60 ? 9 : 0); P.grounded = false; Input.jump = false; }
    else if ((Input.keys[' '] || Input.jump) && P.grounded) { P.vy = 12 * (S.perks.jump ? 1.25 : 1); P.grounded = false; Sound.play('jump'); Input.jump = false; }
    P.vy -= 32 * dt; P.pos.y += P.vy * dt;
    if (P.pos.y <= 0) { if (!P.grounded && P.vy < -8) FX.dust(P.pos, 8, 0xffffff, 1.3); P.pos.y = 0; P.vy = 0; P.grounded = true; }
    if (!(Admin.fly() && P.pos.y > 5)) this.collide(P.pos);
    if (P.grounded && sp > 2) { this.stepT = (this.stepT || 0) + dt * sp; if (this.stepT > 3.2) { this.stepT = 0; Sound.play('step'); if (sp > 8) FX.dust(P.pos, 2, 0xffffff, 0.6); } }
    const gi = this.gardenAt(P.pos.x, P.pos.z);
    if (gi >= 0 && S.gardens.includes(gi)) S.lastGarden = gi;
    this.char.root.position.copy(P.pos);
    this.char.root.rotation.y = P.yaw;
    this.char.poseLocomotion(dt, sp, P.grounded, P.vy, t);
    const em = this.char.av && this.char.av.emote;
    this.netPose = em ? { m: 3, ex: EMOTES.findIndex(e => e[0] === em) } : { m: 0 };
  },

  updateCamera(dt) {
    const C = this.cam, cam = this.camera;
    let target, yaw = C.yaw, dist = C.dist, pitch = C.pitch;
    if (C.focus) { target = C.focus.target; yaw = C.focus.yaw; dist = C.focus.dist; pitch = 0.28; C.yaw = U.angleLerp(C.yaw, yaw, Math.min(1, dt * 3)); yaw = C.yaw; }
    else if (this.mode === 'pushup') target = World.gardens[this.push.garden].station.pos.clone().setY(1.2);
    else { const k = this.char.sizeK || 1; target = this.player.pos.clone().add(new THREE.Vector3(0, 2.2 * k, 0)); dist *= Math.max(0.6, Math.min(2.2, k)); }
    if (Drop.active && Drop.phase === 'meter') { dist = 9; pitch = 0.25; target = this.player.pos.clone().setY(2.4); }
    C.target.lerp(target, Math.min(1, dt * 10));
    const desired = new THREE.Vector3(
      C.target.x + Math.sin(yaw) * Math.cos(pitch) * dist,
      C.target.y + Math.sin(pitch) * dist,
      C.target.z + Math.cos(yaw) * Math.cos(pitch) * dist);
    desired.y = Math.max(0.8, desired.y);
    cam.position.lerp(desired, Math.min(1, dt * 12));
    if (C.shake > 0) { cam.position.x += U.rand(-1, 1) * C.shake * 0.5; cam.position.y += U.rand(-1, 1) * C.shake * 0.5; C.shake = Math.max(0, C.shake - dt * 1.5); }
    cam.lookAt(C.target);
  },

  /* ---------- pad buttons ---------- */
  updatePadButtons(dt) {
    this.padT = (this.padT || 0) - dt; if (this.padT > 0) return; this.padT = 0.4;
    World.gardens.forEach((g, gi) => {
      if (!S.gardens.includes(gi)) return;
      const tier = this.padTier(gi), max = tier >= PADS.length - 1;
      World.setPadButton(gi, tier, max ? 'max' : S.money >= padPrice(tier + 1, gi) ? 'buy' : 'poor');
      const ns = SHOP.slots.find(x => x.slots > S.slots);
      World.setSlotButton(gi, !ns ? 'max' : S.money >= ns.price ? 'buy' : 'poor');
    });
  },
  // hold E (or the action button) on a pad button to open its buy menu
  updateHold(dt, it, act) {
    const held = Input.keys.e || Input.actHeld;
    const P = this.player.pos;
    World.gardens.forEach(g => [g.padBtn, g.slotBtn].forEach(b => { if (b) { const on = Math.hypot(P.x - b.pos.x, P.z - b.pos.z) < 1.2 && P.y < 0.5; b.top.position.y = U.lerp(b.top.position.y, on ? 0.22 : 0.33, Math.min(1, dt * 12)); } }));
    if (!it || !it.hold || !held) { if (!held) this.holdLock = false; this.holdT = 0; act.style.setProperty('--p', '0%'); return; }
    if (this.holdLock) return;
    const now = performance.now();                  // real time, so slow devices don't need a longer hold
    if (!this.holdT) this.holdStart = now;
    this.holdT = Math.max(0.001, (now - this.holdStart) / 1000);
    act.style.setProperty('--p', Math.min(100, this.holdT / 0.6 * 100) + '%');
    if (this.holdT >= 0.6) { this.holdT = 0; this.holdLock = true; Sound.play('click'); act.style.setProperty('--p', '0%'); it.fn(); }
  },

  /* ---------- tutorial / objective arrow ---------- */
  objective() {
    const g0 = World.gardens[0];
    if (S.reps < 5) return { text: '💪 Walk to the <b>push-up mat</b> and press <b>Do Push-ups</b>, then tap <b>PUSH!</b>', pos: this.mode === 'pushup' ? null : World.gardens[S.lastGarden || 0].station.pos };
    if (S.reps >= 5 && S.reps < 40 && !S.pads[0] && S.money >= padPrice(1, 0)) return { text: '⬆ Stand on the <b>green button</b> next to the pad and <b>hold E</b> to upgrade your pad!', pos: World.gardens[S.lastGarden || 0].padBtn.pos };
    if (S.hatches < 1) return { text: '🥚 Press <b>DROP!</b> and tap in the gold <b>PERFECT</b> zone to hatch a pet!', pos: null };
    if (S.gardens.length < 2) {
      const ready = S.money >= GARDENS[1].price;
      return { text: ready ? '🔓 You can afford <b>Candy Cane Grove</b>! Unlock it in the Gardens menu or at its gate.' : `💪 Do push-ups and hatch pets to save <b>${U.money(GARDENS[1].price)}</b> for the next garden`, pos: ready ? World.gardens[1].lock.gate : null };
    }
    void g0;
    return null;
  },

  /* ---------- main loop ---------- */
  loop(now) {
    if (!S) return; // progress was reset, page is reloading
    requestAnimationFrame(t => this.loop(t));
    World.adapt(now - this.last);
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
    const t = (this.time += dt);

    if (Drop.active) Drop.update(dt, t);
    else if (this.mode === 'pushup') this.updatePushups(dt, t);
    else this.updateWalk(dt, t);

    // passive income from equipped pets
    const inc = this.income() * (S.boosts.money > Date.now() ? 2 : 1);
    this.incomeAcc += inc * dt;
    if (this.incomeAcc >= 1) { const w = Math.floor(this.incomeAcc); this.incomeAcc -= w; this.addMoney(w); }

    this.updateFollowers(dt, t);
    this.updatePens(dt, t);
    this.updatePadButtons(dt);
    Net.update(dt, t);
    World.update(dt, t, this.player.pos);
    this.updateCamera(dt);
    FX.update(dt, this.camera, this.w, this.h);

    // interaction prompt
    const act = $('actBtn');
    const it = !Drop.active && !UI.open && this.mode === 'walk' ? this.findInteract() : null;
    this.updateHold(dt, it, act);
    if (it) { act.classList.add('show'); act.classList.toggle('disabled', !!it.disabled); if (act.dataset.l !== it.label) { act.dataset.l = it.label; act.innerHTML = it.label + (Input.touch ? '' : ' <kbd>E</kbd>'); } }
    else act.classList.remove('show');

    // objective
    const obj = !Drop.active ? this.objective() : null;
    UI.hint(obj && this.mode === 'walk' ? obj.text : (this.mode === 'pushup' && S.reps < 5 ? '👆 Tap or hold <b>PUSH!</b> (or Space) to do push-ups and earn XP' : null));
    if (obj && obj.pos && this.mode === 'walk') { this.arrow.visible = true; this.arrow.position.set(obj.pos.x, 5 + Math.sin(t * 4) * 0.5, obj.pos.z); this.arrow.rotation.y = t * 2; }
    else this.arrow.visible = false;

    UI.updateHud();
    this.saveTimer += dt; if (this.saveTimer > CONFIG.AUTOSAVE_SECONDS) { this.saveTimer = 0; this.save(); if (UI.open === 'shop' || UI.open === 'gardens' || UI.open === 'pad') UI.refresh(); }
    this.boardTimer += dt; if (this.boardTimer > 15) { this.boardTimer = 0; this.updateBoard(); }

    // copy the (hidden) procedural rig's pose onto the avatars
    this.char.syncAvatar(dt);
    Chat.update(dt);
    Hype.update(dt);
    if (EmotePanel.open) {
      if (Drop.active || this.mode !== 'walk') EmotePanel.toggle(false);
      else { const em = (this.char.av && this.char.av.emote) || ''; if (em !== EmotePanel.last) { EmotePanel.last = em; EmotePanel.render(); } }
    }
    Net.others.forEach(o => { if (o.char.root.visible) o.char.syncAvatar(dt); });
    if (Drop.dig) Drop.dig.render(World.renderer); // underground dive
    else World.renderer.render(this.scene, this.camera);
  },
};

window.addEventListener('load', () => {
  try { Game.init(); }
  catch (e) {
    console.error(e);
    const l = $('loading'); if (l) l.innerHTML = '<div class="loadBox"><h2>Oops!</h2><p>Your browser could not start 3D graphics (WebGL). Try a different browser or update your device.</p><pre>' + U.esc(e.message) + '</pre></div>';
  }
});
