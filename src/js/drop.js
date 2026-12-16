/* =========================================================================
   FX + DROP — particles, floating numbers, and the drop/dig/hatch sequence:
     hold -> power meter -> slam -> fall through soil layers (tap gifts) -> hatch
   ========================================================================= */
'use strict';

const FX = {
  parts: [], pops: [], mats: {},
  init(scene) { this.scene = scene; this.layer = document.getElementById('pops'); },
  sprite(tex, color, additive) {
    return new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, transparent: true, depthWrite: false, toneMapped: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
  },
  // colourful burst: a mix of little stars, soft glows and rounded confetti
  burst(pos, color, n = 16, speed = 6, size = 0.25, life = 1.0) {
    if (this.parts.length > 260) n = Math.min(n, 4);
    for (let i = 0; i < n; i++) {
      const c = Array.isArray(color) ? U.pick(color) : color;
      const kind = i % 3;
      const m = this.sprite(kind === 0 ? TEX.star : TEX.soft, c, kind === 1);
      m.position.copy(pos); const sc = size * (0.9 + Math.random()) * (kind === 1 ? 1.6 : 1.3); m.scale.setScalar(sc);
      const v = new THREE.Vector3(U.rand(-1, 1), U.rand(0.4, 1.4), U.rand(-1, 1)).normalize().multiplyScalar(speed * U.rand(0.5, 1));
      this.scene.add(m); this.parts.push({ m, v, life, max: life, spin: U.rand(-6, 6), sc, grav: 14 });
    }
  },
  // soft dust puffs (footsteps, landings, stomps)
  dust(pos, n = 5, color = 0xffffff, spread = 1) {
    for (let i = 0; i < n; i++) {
      const m = this.sprite(TEX.soft, color, false); m.material.opacity = 0.6;
      m.position.copy(pos).add(new THREE.Vector3(U.rand(-0.3, 0.3) * spread, 0.15, U.rand(-0.3, 0.3) * spread));
      const a = Math.random() * Math.PI * 2, sp = U.rand(0.8, 2) * spread;
      const sc = U.rand(0.35, 0.6); m.scale.setScalar(sc);
      this.scene.add(m); this.parts.push({ m, v: new THREE.Vector3(Math.cos(a) * sp, U.rand(0.3, 1), Math.sin(a) * sp), life: 0.7, max: 0.7, spin: 0, sc, grow: 1.6, grav: 0, drag: 3 });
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
      P.life -= dt; P.v.y -= P.grav * dt;
      if (P.drag) P.v.multiplyScalar(Math.max(0, 1 - P.drag * dt));
      P.m.position.addScaledVector(P.v, dt);
      if (P.grav && P.m.position.y < 0.1) { P.m.position.y = 0.1; P.v.y *= -0.4; P.v.x *= 0.7; P.v.z *= 0.7; }
      P.m.material.rotation += P.spin * dt;
      const k = 1 - P.life / P.max;
      if (P.grow) P.m.scale.setScalar(P.sc * (1 + k * P.grow));
      P.m.material.opacity = P.grow ? 0.6 * (1 - k) : Math.min(1, P.life / P.max * 2);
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
  const base = golden ? 0xffd23f : 0xfff6e6, spot = golden ? 0xffffff : G.accent;
  const g = new THREE.Group();
  const shellMat = new THREE.MeshStandardMaterial({ color: base, roughness: golden ? 0.22 : 0.38, metalness: golden ? 0.55 : 0, emissive: golden ? 0x553300 : 0x000000 });
  const shell = new THREE.Mesh(GEO.egg, shellMat); shell.scale.set(1.2, 1, 1.2); shell.castShadow = true; g.add(shell);
  // spots and a zig-zag band follow the egg's lathe profile
  const prof = a => ({ y: 0.62 * (1 - Math.cos(a)), r: Math.sin(a) * (0.5 - 0.1 * Math.cos(a)) * 0.82 * 1.2 });
  const parts = [];
  const put = (a, phi, sx, sy, sz) => {
    const { y, r } = prof(a), beta = a - Math.PI / 2;
    const n = new THREE.Vector3(Math.sin(phi) * Math.cos(beta), Math.sin(beta), Math.cos(phi) * Math.cos(beta));
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    parts.push({ geo: PetFactory.geos().s, c: spot, m: new THREE.Matrix4().compose(new THREE.Vector3(Math.sin(phi) * r, y, Math.cos(phi) * r), q, new THREE.Vector3(sx, sy, sz)) });
  };
  [[0.9, 0, 0.26], [1.0, 1.9, 0.22], [0.85, 3.8, 0.24], [2.3, 1.0, 0.2], [2.25, 3.0, 0.22], [2.4, 5.0, 0.18], [1.1, 5.4, 0.16], [2.6, 0.2, 0.14]].forEach(([a, phi, s]) => put(a, phi, s, s * 0.85, 0.06));
  for (let k = 0; k < 18; k++) put(1.62 + (k % 2 ? 0.16 : -0.16), k / 18 * Math.PI * 2, 0.11, 0.11, 0.05);
  const deco = new THREE.Mesh(PetFactory.merge(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: golden ? 0.3 : 0 }));
  deco.castShadow = true; g.add(deco);
  const band = new THREE.Mesh(new THREE.TorusGeometry(prof(1.62).r, 0.035, 8, 40), new THREE.MeshStandardMaterial({ color: spot, roughness: 0.4 }));
  band.rotation.x = Math.PI / 2; band.position.y = prof(1.62).y; g.add(band);
  if (golden) { const glow = FX.sprite(TEX.soft, 0xffd23f, true); glow.scale.setScalar(2.6); glow.position.y = 0.62; glow.material.opacity = 0.45; g.add(glow); }
  g.userData.mesh = shell;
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
    // pick the clearest camera direction (no lamp, tree or prop between the camera and the egg)
    let best = P.yaw, bestScore = Infinity;
    [0, 0.45, -0.45, 0.9, -0.9, 1.35, -1.35].forEach((o, i) => {
      const yaw = P.yaw + o, cx = this.hatchPos.x + Math.sin(yaw) * 7.5, cz = this.hatchPos.z + Math.cos(yaw) * 7.5;
      let score = i * 0.05;
      for (const c of World.colliders) {
        const ax = c.x - this.hatchPos.x, az = c.z - this.hatchPos.z, bx = cx - this.hatchPos.x, bz = cz - this.hatchPos.z;
        const k = U.clamp((ax * bx + az * bz) / (bx * bx + bz * bz), 0, 1.15);
        const d = Math.hypot(ax - bx * k, az - bz * k);
        if (d < c.r + 1.2) score += (c.r + 1.2 - d) * (k > 0.3 ? 3 : 1);
      }
      if (score < bestScore) { bestScore = score; best = yaw; }
    });
    this.camYaw = best;
    const camPos = this.hatchPos.clone().add(new THREE.Vector3(Math.sin(best) * 7.5, 0, Math.cos(best) * 7.5));
    rays.lookAt(camPos.x, 1.4, camPos.z);
    rays.translateZ(-1.2);
    rays.visible = false;
    Game.scene.add(rays); this.rays = rays;
    Game.camFocus(this.hatchPos.clone().add(new THREE.Vector3(0, 1.2, 0)), best, 7.5);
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
      this.pet.rotation.y = this.camYaw + Math.PI * (1 - k) * 2 + Math.sin(t * 1.5) * 0.3;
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
    const Y = d => (d - topDepth) * pxPerM;                       // depth (m) -> canvas y
    const rnd = k => { const h = Math.sin(k * 12.9898) * 43758.5453; return h - Math.floor(h); };
    const col = new THREE.Color();
    const shade = (hex, l) => '#' + col.set(hex).offsetHSL(0, 0, l).getHexString();
    // sky
    const sky = x.createLinearGradient(0, 0, 0, Math.max(1, Y(0)));
    sky.addColorStop(0, '#7cc8ff'); sky.addColorStop(1, '#c9ecff');
    x.fillStyle = sky; x.fillRect(0, 0, W, Math.max(0, Y(0)) + 2);
    // soil layers as smooth bands with wavy borders and soft vertical shading
    const bounds = this.layerBounds.concat([1e9]);
    const wave = (i, xx) => i === 0 ? Math.sin(xx * 0.035) * 3 : Math.sin(xx * 0.018 + i * 2.1) * 9 + Math.sin(xx * 0.051 + i) * 4;
    for (let i = 0; i < this.layerBounds.length; i++) {
      const y0 = Y(bounds[i]), y1 = Math.min(H + 20, Y(bounds[i + 1]));
      if (y1 < -20 || y0 > H + 20) continue;
      const base = G.layers[i][1];
      const gr = x.createLinearGradient(0, Math.max(-20, y0), 0, y1);
      gr.addColorStop(0, shade(base, 0.06)); gr.addColorStop(1, shade(base, -0.07));
      x.fillStyle = gr; x.beginPath();
      x.moveTo(0, y0 + wave(i, 0));
      for (let xx = 0; xx <= W; xx += 16) x.lineTo(xx, y0 + wave(i, xx));
      x.lineTo(W, y1 + 40); x.lineTo(0, y1 + 40); x.closePath(); x.fill();
      // darker rim under each border
      if (i > 0) { x.strokeStyle = shade(base, -0.12); x.lineWidth = 5; x.beginPath(); for (let xx = 0; xx <= W; xx += 16) x[xx ? 'lineTo' : 'moveTo'](xx, y0 + wave(i, xx) + 2); x.stroke(); }
    }
    // grass lip on top of the first layer
    if (Y(0) > -20) {
      x.fillStyle = '#5fbf4a'; x.beginPath(); x.moveTo(0, Y(0) - 6);
      for (let xx = 0; xx <= W; xx += 12) x.lineTo(xx, Y(0) - 8 - Math.abs(Math.sin(xx * 0.3)) * 7);
      x.lineTo(W, Y(0) + 10); x.lineTo(0, Y(0) + 10); x.closePath(); x.fill();
    }
    // pebbles, roots and sparkly gems, placed deterministically so they scroll smoothly
    const step = 0.25, j0 = Math.floor(topDepth / step) - 1, j1 = Math.ceil((topDepth + H / pxPerM) / step) + 1;
    for (let j = Math.max(1, j0); j <= j1; j++) {
      const d = j * step, li = this.layerAt(d), base = G.layers[li][1];
      for (let k = 0; k < 2; k++) {
        const r1 = rnd(j * 7 + k), r2 = rnd(j * 13 + k * 3), r3 = rnd(j * 29 + k * 5);
        const px = r1 * W, py = Y(d + r2 * step), sz = 4 + r3 * 11;
        if (Math.abs(px - W / 2) < block * 1.3) continue;
        if (r3 > 0.93 && li >= 2) { // gem
          x.fillStyle = ['#7ff6ff', '#ff7af6', '#fff17a'][j % 3]; x.beginPath(); x.moveTo(px, py - sz); x.lineTo(px + sz * 0.6, py); x.lineTo(px, py + sz); x.lineTo(px - sz * 0.6, py); x.fill();
          continue;
        }
        if (r3 < 0.12 && li === 0) { // root
          x.strokeStyle = shade(base, -0.2); x.lineWidth = 3; x.lineCap = 'round'; x.beginPath(); x.moveTo(px, py);
          x.quadraticCurveTo(px + 18, py + 14, px + 6, py + 34); x.stroke(); continue;
        }
        x.fillStyle = shade(base, r2 > 0.5 ? 0.12 : -0.14);
        x.beginPath(); x.ellipse(px, py, sz, sz * 0.7, r1 * 3, 0, Math.PI * 2); x.fill();
        x.fillStyle = 'rgba(255,255,255,0.18)'; x.beginPath(); x.ellipse(px - sz * 0.3, py - sz * 0.25, sz * 0.35, sz * 0.22, 0, 0, Math.PI * 2); x.fill();
      }
    }
    // dug tunnel: rounded, darker inside with a soft edge
    const tTop = Math.max(-20, Y(0)), tw = block * 1.15;
    if (eggY > tTop) {
      const tg = x.createLinearGradient(W / 2 - tw, 0, W / 2 + tw, 0);
      tg.addColorStop(0, 'rgba(0,0,0,0.12)'); tg.addColorStop(0.5, 'rgba(0,0,0,0.42)'); tg.addColorStop(1, 'rgba(0,0,0,0.12)');
      x.fillStyle = tg; x.beginPath();
      x.moveTo(W / 2 - tw, tTop); x.lineTo(W / 2 + tw, tTop); x.lineTo(W / 2 + tw, eggY); x.arc(W / 2, eggY, tw, 0, Math.PI); x.closePath(); x.fill();
    }
    // egg
    const wob = Math.sin(this.t * 20) * 0.15;
    x.save(); x.translate(W / 2, eggY); x.rotate(wob);
    const ew = block * 1.6, eh = block * 2;
    const gold = this.source === 'golden';
    const eggPath = () => { x.beginPath(); x.moveTo(0, -eh / 2); x.bezierCurveTo(ew * 0.62, -eh / 2, ew * 0.56, eh / 2, 0, eh / 2); x.bezierCurveTo(-ew * 0.56, eh / 2, -ew * 0.62, -eh / 2, 0, -eh / 2); x.closePath(); };
    const eg = x.createRadialGradient(-ew * 0.18, -eh * 0.2, ew * 0.08, 0, 0, eh * 0.62);
    eg.addColorStop(0, gold ? '#fff3b0' : '#ffffff'); eg.addColorStop(0.6, gold ? '#ffd23f' : '#fff3dc'); eg.addColorStop(1, gold ? '#d99a10' : '#e3d2b4');
    x.shadowColor = 'rgba(0,0,0,0.35)'; x.shadowBlur = 14; x.shadowOffsetY = 6;
    eggPath(); x.fillStyle = eg; x.fill();
    x.shadowColor = 'transparent';
    x.lineWidth = 3; x.strokeStyle = 'rgba(80,50,20,0.35)'; x.stroke();
    x.save(); eggPath(); x.clip();
    const acc = gold ? '#ffffff' : '#' + new THREE.Color(G.accent).getHexString();
    x.fillStyle = acc;
    [[-0.22, -0.22, 0.12], [0.2, -0.05, 0.1], [-0.08, 0.3, 0.11], [0.24, -0.34, 0.07], [0.12, 0.33, 0.07]].forEach(([a, b, r]) => { x.beginPath(); x.ellipse(a * ew, b * eh, ew * r, ew * r * 0.85, 0, 0, Math.PI * 2); x.fill(); });
    x.strokeStyle = acc; x.lineWidth = ew * 0.07; x.lineJoin = 'round'; x.beginPath();
    for (let i = 0; i <= 10; i++) x[i ? 'lineTo' : 'moveTo'](-ew / 2 + i * ew / 10, eh * 0.1 + (i % 2 ? -1 : 1) * eh * 0.04); x.stroke();
    x.restore();
    x.fillStyle = 'rgba(255,255,255,0.7)'; x.beginPath(); x.ellipse(-ew * 0.2, -eh * 0.24, ew * 0.08, eh * 0.12, -0.4, 0, Math.PI * 2); x.fill();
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
