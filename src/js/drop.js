/* =========================================================================
   FX + DROP — particles, floating numbers, and the drop/dig/hatch sequence:
     hold -> power meter -> slam -> fall through soil layers (tap gifts) -> hatch
   ========================================================================= */
'use strict';

const FX = {
  parts: [], pops: [],
  geo: null,
  init(scene) { this.scene = scene; this.geo = new THREE.BoxGeometry(1, 1, 1); this.layer = document.getElementById('pops'); },
  burst(pos, color, n = 16, speed = 6, size = 0.25, life = 1.0) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ color: Array.isArray(color) ? U.pick(color) : color, transparent: true }));
      m.position.copy(pos); m.scale.setScalar(size * (0.6 + Math.random() * 0.8));
      const v = new THREE.Vector3(U.rand(-1, 1), U.rand(0.4, 1.4), U.rand(-1, 1)).normalize().multiplyScalar(speed * U.rand(0.5, 1));
      this.scene.add(m); this.parts.push({ m, v, life, max: life, spin: U.rand(-8, 8) });
    }
  },
  pop(worldPos, text, color = '#fff', big = false) {
    const el = document.createElement('div');
    el.className = 'pop' + (big ? ' big' : ''); el.textContent = text; el.style.color = color;
    this.layer.appendChild(el);
    this.pops.push({ el, p: worldPos.clone(), life: 1.2, max: 1.2 });
  },
  update(dt, camera, w, h) {
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const P = this.parts[i];
      P.life -= dt; P.v.y -= 14 * dt;
      P.m.position.addScaledVector(P.v, dt);
      if (P.m.position.y < 0.1) { P.m.position.y = 0.1; P.v.y *= -0.4; P.v.x *= 0.7; P.v.z *= 0.7; }
      P.m.rotation.x += P.spin * dt; P.m.rotation.y += P.spin * dt;
      P.m.material.opacity = Math.min(1, P.life / P.max * 2);
      if (P.life <= 0) { this.scene.remove(P.m); P.m.material.dispose(); this.parts.splice(i, 1); }
    }
    const v = new THREE.Vector3();
    for (let i = this.pops.length - 1; i >= 0; i--) {
      const P = this.pops[i];
      P.life -= dt; P.p.y += dt * 1.6;
      v.copy(P.p).project(camera);
      if (v.z > 1) { P.el.style.display = 'none'; } else {
        P.el.style.display = '';
        P.el.style.transform = `translate(${(v.x * 0.5 + 0.5) * w}px, ${(-v.y * 0.5 + 0.5) * h}px) translate(-50%,-50%) scale(${0.8 + Math.min(1, (P.max - P.life) * 6) * 0.3})`;
        P.el.style.opacity = Math.min(1, P.life * 2);
      }
      if (P.life <= 0) { P.el.remove(); this.pops.splice(i, 1); }
    }
  },
};

function makeEgg(gIndex, golden) {
  const G = GARDENS[gIndex];
  const parts = [];
  const add = (geo, c, x, y, z, sx, sy, sz) => parts.push({ geo, c, m: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(sx, sy, sz)) });
  const base = golden ? 0xffd23f : 0xfff6e6;
  add(GEO.ico1, base, 0, 0.62, 0, 1.0, 1.25, 1.0);
  for (let k = 0; k < 7; k++) {
    const a = k / 7 * Math.PI * 2, y = 0.35 + (k % 3) * 0.25;
    const r = Math.sqrt(Math.max(0.01, 1 - Math.pow((y - 0.62) / 0.62, 2))) * 0.48;
    add(GEO.ico, golden ? 0xffffff : G.accent, Math.sin(a) * r, y, Math.cos(a) * r, 0.22, 0.22, 0.22);
  }
  const m = new THREE.Mesh(PetFactory.merge(parts), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: golden ? 0x664400 : 0x000000 }));
  m.castShadow = true;
  const g = new THREE.Group(); g.add(m); g.userData.mesh = m;
  return g;
}

const Drop = {
  active: false, phase: '', t: 0,
  init() {
    this.el = {
      meter: document.getElementById('meter'), marker: document.getElementById('meterMarker'), zone: document.getElementById('meterZone'),
      meterText: document.getElementById('meterText'), meterInfo: document.getElementById('meterInfo'),
      fall: document.getElementById('fall'), canvas: document.getElementById('fallCanvas'), depth: document.getElementById('fallDepth'),
      layer: document.getElementById('fallLayer'), luck: document.getElementById('fallLuck'), gifts: document.getElementById('fallGifts'),
      reveal: document.getElementById('reveal'), flash: document.getElementById('flash'),
    };
    const tapMeter = e => { e.preventDefault(); this.stopMeter(); };
    document.getElementById('meterTap').addEventListener('pointerdown', tapMeter);
    this.el.meter.addEventListener('pointerdown', e => { if (e.target === this.el.meter) tapMeter(e); });
    document.getElementById('meterCancel').addEventListener('click', e => { e.stopPropagation(); this.cancel(); });
    this.el.reveal.addEventListener('pointerdown', () => { if (this.phase === 'reveal' && this.t > 0.6) this.finish(); });
  },

  // source: 'drop' (meter + dig), 'egg' or 'golden' (bought in shop)
  start(gIndex, source = 'drop') {
    if (this.active) return;
    this.active = true; this.g = gIndex; this.source = source; this.t = 0;
    this.gifts = 1; this.giftsTaken = 0; this.giftsLeft = 2 + (S.perks.gifts ? 1 : 0);
    Game.setCinematic(true);
    Game.char.root.position.copy(Game.player.pos);
    Game.char.root.rotation.y = Game.player.yaw;
    this.egg = makeEgg(gIndex, source === 'golden');
    Game.scene.add(this.egg);
    if (source === 'drop') {
      this.phase = 'meter';
      this.meterPos = 0; this.meterDir = 1;
      this.zoneStart = U.rand(0.55, 0.82); this.zoneW = 0.09;
      this.el.zone.style.left = (this.zoneStart * 100) + '%'; this.el.zone.style.width = (this.zoneW * 100) + '%';
      this.el.meter.classList.add('show');
      this.el.meterText.textContent = 'TAP TO DROP!';
      this.el.meterInfo.textContent = `${GARDENS[gIndex].name} • Power ${Game.power()}`;
      this.meterSpeed = 1.15 + Math.random() * 0.25;
    } else {
      this.phase = 'hatch'; this.t = 0;
      this.luck = Game.luckMultiplier() * (source === 'golden' ? 3 : 1);
      this.placeEggForHatch();
    }
  },

  cancel() {
    if (this.phase !== 'meter') return;
    this.el.meter.classList.remove('show');
    // refund the drop cost
    if (GARDENS[this.g].dropCost) Game.addMoney(GARDENS[this.g].dropCost, false);
    this.cleanup();
  },

  stopMeter() {
    if (this.phase !== 'meter') return;
    const p = this.meterPos, z0 = this.zoneStart, z1 = this.zoneStart + this.zoneW, mid = (z0 + z1) / 2;
    let q, label, color;
    if (p >= z0 && p <= z1) { q = 1.5; label = 'PERFECT!'; color = '#ffd23f'; Sound.play('perfect'); }
    else if (Math.abs(p - mid) < 0.2) { q = 1.0; label = 'GOOD'; color = '#5fe06a'; Sound.play('click'); }
    else { q = 0.55 + p * 0.3; label = 'WEAK'; color = '#ff6b6b'; Sound.play('error'); }
    this.quality = q;
    this.el.meterText.textContent = label; this.el.meterText.style.color = color;
    this.phase = 'slam'; this.t = 0;
    const power = Game.power();
    this.depthTarget = Math.max(0.6, power / 5 * q * U.rand(0.85, 1.15));
    setTimeout(() => { this.el.meter.classList.remove('show'); this.el.meterText.style.color = ''; }, 450);
  },

  placeEggForHatch() {
    const P = Game.player;
    const fwd = new THREE.Vector3(Math.sin(P.yaw), 0, Math.cos(P.yaw));
    this.hatchPos = P.pos.clone().addScaledVector(fwd, 3.2);
    this.egg.position.copy(this.hatchPos); this.egg.position.y = 0.3;
    this.egg.rotation.set(0, P.yaw, 0);
    this.egg.scale.setScalar(1.2);
    // rays behind the egg
    const rays = new THREE.Group();
    for (let k = 0; k < 10; k++) {
      const r = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 7), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
      r.position.y = 3.5; const holder = new THREE.Group(); holder.rotation.z = k / 10 * Math.PI * 2; holder.add(r); rays.add(holder);
    }
    rays.position.copy(this.hatchPos); rays.position.y = 1.4;
    const camPos = this.hatchPos.clone().addScaledVector(fwd, 7.5);
    rays.lookAt(camPos.x, 1.4, camPos.z);
    rays.translateZ(-1.2);
    rays.visible = false;
    Game.scene.add(rays); this.rays = rays;
    Game.camFocus(this.hatchPos.clone().add(new THREE.Vector3(0, 1.2, 0)), P.yaw, 7.5);
  },

  update(dt, t) {
    if (!this.active) return;
    this.t += dt;
    const C = Game.char, P = Game.player;
    if (this.phase === 'meter') {
      this.meterPos += this.meterDir * dt * this.meterSpeed;
      if (this.meterPos > 1) { this.meterPos = 1; this.meterDir = -1; Sound.play('meter'); }
      if (this.meterPos < 0) { this.meterPos = 0; this.meterDir = 1; Sound.play('meter'); }
      this.el.marker.style.left = (this.meterPos * 100) + '%';
      C.poseHold(t, 1);
      this.egg.position.set(P.pos.x, 3.4 + Math.sin(t * 4) * 0.05, P.pos.z);
      this.egg.rotation.y = P.yaw;
    } else if (this.phase === 'slam') {
      const k = Math.min(1, this.t / 0.45);
      C.poseHold(t, 1 - k);
      const fwd = new THREE.Vector3(Math.sin(P.yaw), 0, Math.cos(P.yaw));
      const target = P.pos.clone().addScaledVector(fwd, 2.2);
      this.egg.position.lerpVectors(new THREE.Vector3(P.pos.x, 3.4, P.pos.z), target, k);
      this.egg.position.y = 3.4 * (1 - k * k) + 0.2;
      this.egg.rotation.x = k * 4;
      if (k >= 1 && !this.slammed) {
        this.slammed = true;
        Sound.play('thud'); Game.shake(0.6);
        FX.burst(target.clone().setY(0.4), [0x8a5a2b, 0x6b4423, 0xa0703a], 26, 8, 0.3);
      }
      if (this.t > 0.85) this.beginFall();
    } else if (this.phase === 'fall') {
      this.updateFall(dt);
    } else if (this.phase === 'hatch') {
      // shake the egg more and more, cracking, then burst
      const k = this.t;
      const amp = Math.min(0.5, k * 0.25);
      this.egg.rotation.z = Math.sin(k * (12 + k * 10)) * amp;
      this.egg.position.y = 0.3 + Math.abs(Math.sin(k * 7)) * 0.15 * Math.min(1, k);
      if (Math.floor(k * 3) !== this.lastCrack) { this.lastCrack = Math.floor(k * 3); Sound.play('crack'); FX.burst(this.egg.position.clone().setY(1.2), [0xffffff, GARDENS[this.g].accent], 4, 3, 0.12, 0.6); }
      if (k > 1.9) this.burst();
    } else if (this.phase === 'reveal') {
      const k = Math.min(1, this.t / 0.5);
      const s = (1 - Math.pow(1 - k, 3)) * 1.7 + Math.sin(this.t * 8) * 0.02 * k;
      this.pet.scale.setScalar(s * (PETS[this.petId].r >= 4 ? 1.15 : 1));
      this.pet.rotation.y = Game.player.yaw + Math.PI * (1 - k) * 2 + Math.sin(t * 1.5) * 0.3;
      Game.char.root.rotation.y = Game.player.yaw;
      PetFactory.animate(this.pet, t, false);
      this.rays.visible = true;
      this.rays.rotation.z += dt * 0.6;
      this.rays.children.forEach(h => { h.children[0].material.opacity = 0.35 * k; });
      C.poseLocomotion(dt, 0, true, 0, t);
    }
  },

  /* ----- falling through the soil ----- */
  layerBounds: [0, 3, 8, 16, 30],
  layerAt(d) { let i = 0; while (i < this.layerBounds.length - 1 && d >= this.layerBounds[i + 1]) i++; return i; },
  beginFall() {
    this.phase = 'fall'; this.t = 0; this.depth = 0;
    this.fallDur = U.clamp(2.8 + this.depthTarget * 0.13, 3.2, 9);
    this.el.fall.classList.add('show');
    this.el.gifts.innerHTML = '';
    this.giftTimes = [];
    for (let i = 0; i < this.giftsLeft; i++) this.giftTimes.push(U.rand(0.12, 0.8) * this.fallDur);
    this.giftTimes.sort((a, b) => a - b);
    this.resizeFall();
    this.egg.visible = false;
    Sound.play('whoosh');
  },
  resizeFall() {
    const c = this.el.canvas, r = c.getBoundingClientRect();
    c.width = Math.max(200, r.width * Math.min(2, window.devicePixelRatio || 1)); c.height = Math.max(200, r.height * Math.min(2, window.devicePixelRatio || 1));
  },
  currentLuck() { return (1 + this.depth * 0.6) * this.gifts * Game.luckMultiplier(); },
  spawnGift() {
    const b = document.createElement('button');
    b.className = 'gift'; b.innerHTML = '🎁<span>2X LUCK</span>';
    b.style.left = U.rand(8, 70) + '%'; b.style.top = U.rand(35, 70) + '%';
    const take = e => {
      e.preventDefault(); e.stopPropagation();
      if (b.classList.contains('taken')) return;
      b.classList.add('taken'); this.gifts *= 2; this.giftsTaken++;
      Sound.play('gift');
      const fl = document.createElement('div'); fl.className = 'giftFlash'; fl.textContent = '2X LUCK!'; this.el.fall.appendChild(fl); setTimeout(() => fl.remove(), 900);
      setTimeout(() => b.remove(), 300);
    };
    b.addEventListener('pointerdown', take);
    this.el.gifts.appendChild(b);
    setTimeout(() => { if (!b.classList.contains('taken')) { b.classList.add('missed'); setTimeout(() => b.remove(), 300); } }, 1700);
  },
  updateFall(dt) {
    const k = Math.min(1, this.t / this.fallDur);
    const prev = this.depth;
    this.depth = this.depthTarget * (1 - Math.pow(1 - k, 2.2));
    if (Math.floor(this.depth * 2) !== Math.floor(prev * 2)) Sound.play('dig');
    while (this.giftTimes.length && this.t >= this.giftTimes[0]) { this.giftTimes.shift(); this.spawnGift(); }
    const G = GARDENS[this.g], li = this.layerAt(this.depth);
    this.el.depth.textContent = this.depth.toFixed(2) + ' m';
    this.el.layer.textContent = G.layers[li][0];
    this.el.layer.style.background = G.layers[li][1];
    this.el.luck.textContent = '+' + this.currentLuck().toFixed(1) + 'x LUCK +';
    this.drawFall();
    if (k >= 1 && this.t > this.fallDur + 0.5) {
      this.el.fall.classList.remove('show');
      this.el.gifts.innerHTML = '';
      this.luck = this.currentLuck();
      S.bestDepth = Math.max(S.bestDepth, this.depthTarget);
      this.egg.visible = true;
      this.phase = 'hatch'; this.t = 0;
      this.placeEggForHatch();
    }
  },
  drawFall() {
    const c = this.el.canvas, x = c.getContext('2d'), W = c.width, H = c.height;
    const G = GARDENS[this.g];
    const pxPerM = H / 5, block = Math.max(24, Math.round(W / 14));
    const eggY = H * 0.42;
    const topDepth = this.depth - eggY / pxPerM;
    const rowStart = Math.floor(topDepth * pxPerM / block) - 1;
    const rows = Math.ceil(H / block) + 2;
    const col = new THREE.Color();
    for (let r = rowStart; r < rowStart + rows; r++) {
      const y = r * block - topDepth * pxPerM;
      const d = r * block / pxPerM;
      for (let cI = 0; cI < Math.ceil(W / block); cI++) {
        if (d < 0) { x.fillStyle = '#9fd8ff'; x.fillRect(cI * block, y, block + 1, block + 1); continue; }
        const li = this.layerAt(d);
        const h = Math.sin(r * 12.9898 + cI * 78.233) * 43758.5453; const n = h - Math.floor(h);
        col.set(G.layers[li][1]).offsetHSL(0, 0, (n - 0.5) * 0.12);
        x.fillStyle = '#' + col.getHexString(); x.fillRect(cI * block, y, block + 1, block + 1);
        if (n > 0.93) { x.fillStyle = 'rgba(255,255,255,0.25)'; x.fillRect(cI * block + block * 0.3, y + block * 0.3, block * 0.3, block * 0.3); }
      }
    }
    // dug tunnel
    x.fillStyle = 'rgba(0,0,0,0.35)';
    x.fillRect(W / 2 - block * 1.1, Math.max(0, -topDepth * pxPerM), block * 2.2, eggY - Math.max(0, -topDepth * pxPerM));
    // egg
    const wob = Math.sin(this.t * 20) * 0.15;
    x.save(); x.translate(W / 2, eggY); x.rotate(wob);
    const ew = block * 1.6, eh = block * 2;
    x.fillStyle = this.source === 'golden' ? '#ffd23f' : '#fff6e6';
    x.beginPath(); x.ellipse(0, 0, ew / 2, eh / 2, 0, 0, Math.PI * 2); x.fill();
    x.lineWidth = 6; x.strokeStyle = 'rgba(0,0,0,0.5)'; x.stroke();
    x.fillStyle = '#' + new THREE.Color(G.accent).getHexString();
    [[-0.2, -0.2], [0.18, 0.05], [-0.05, 0.28], [0.22, -0.3]].forEach(([a, b]) => { x.beginPath(); x.arc(a * ew, b * eh, ew * 0.1, 0, Math.PI * 2); x.fill(); });
    x.restore();
    // speed lines
    x.strokeStyle = 'rgba(255,255,255,0.45)'; x.lineWidth = 4;
    for (let i = 0; i < 6; i++) { const lx = W / 2 + (i - 2.5) * block * 0.4, ly = eggY - eh * 0.7 - ((this.t * 900 + i * 97) % (H * 0.4)); x.beginPath(); x.moveTo(lx, ly); x.lineTo(lx, ly - block); x.stroke(); }
    // side depth gauge
    const gx = W - block * 0.9; x.fillStyle = 'rgba(0,0,0,0.45)'; x.fillRect(gx - 8, 20, 24, H - 40);
    const maxD = Math.max(this.depthTarget, 5);
    this.layerBounds.forEach((b, i) => { const y0 = 20 + (H - 40) * Math.min(1, b / maxD); const y1 = i + 1 < this.layerBounds.length ? 20 + (H - 40) * Math.min(1, this.layerBounds[i + 1] / maxD) : H - 20; x.fillStyle = G.layers[i][1]; x.fillRect(gx - 4, y0, 16, Math.max(0, y1 - y0)); });
    x.fillStyle = '#fff'; x.fillRect(gx - 14, 20 + (H - 40) * Math.min(1, this.depth / maxD) - 3, 36, 6);
  },

  burst() {
    this.phase = 'reveal'; this.t = 0;
    const id = this.petId = rollPet(this.g, this.luck);
    const pet = PETS[id], R = RARITIES[pet.r];
    Sound.play('hatch', pet.r);
    Game.shake(0.4);
    this.el.flash.classList.remove('go'); void this.el.flash.offsetWidth; this.el.flash.classList.add('go');
    const col = R.color === 'rainbow' ? [0xff3b3b, 0xffd23f, 0x5fe06a, 0x3d9bff, 0xb15cff] : [new THREE.Color(R.color).getHex(), 0xffffff];
    FX.burst(this.egg.position.clone().setY(1), [0xfff6e6, GARDENS[this.g].accent], 22, 7, 0.3);
    FX.burst(this.egg.position.clone().setY(1.5), col, 30, 9, 0.18, 1.4);
    Game.scene.remove(this.egg);
    this.pet = PetFactory.create(id);
    this.pet.position.copy(this.hatchPos); this.pet.position.y = 0.4;
    this.pet.scale.setScalar(0.01);
    Game.scene.add(this.pet);
    this.rays.children.forEach(h => h.children[0].material.color.set(R.color === 'rainbow' ? 0xffffff : R.color));
    const isNew = !S.discovered[id];
    const income = pet.income;
    const r = this.el.reveal;
    r.querySelector('#revRarity').textContent = (pet.r === 6 ? '✦ ' : '') + R.name.toUpperCase() + (pet.r === 6 ? ' ✦' : '');
    r.querySelector('#revRarity').className = 'revRarity r' + pet.r;
    r.querySelector('#revRarity').style.color = R.color === 'rainbow' ? '' : R.color;
    r.querySelector('#revOdds').textContent = U.odds(pet.odds) + (this.luck > 1.01 ? `  •  ${this.luck.toFixed(1)}x luck` : '');
    r.querySelector('#revName').textContent = pet.name || pet.n;
    r.querySelector('#revStats').textContent = `${U.money(income)}/s  •  +${Math.round(pet.luck * 100)}% luck` + (this.source === 'drop' ? `  •  ${this.depthTarget.toFixed(2)} m deep` : '');
    r.querySelector('#revNew').style.display = isNew ? '' : 'none';
    r.classList.add('show');
    Game.awardPet(id);
  },

  finish() {
    this.el.reveal.classList.remove('show');
    Sound.play('click');
    this.cleanup();
  },

  cleanup() {
    if (this.egg) Game.scene.remove(this.egg);
    if (this.pet) { Game.scene.remove(this.pet); this.pet = null; }
    if (this.rays) { Game.scene.remove(this.rays); this.rays = null; }
    this.slammed = false; this.lastCrack = -1;
    this.active = false; this.phase = '';
    Game.setCinematic(false);
    Game.char.resetLimbs();
  },
};
