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

// lvl: egg level (grows with the player's level and changes the shell)
function makeEgg(gIndex, golden, lvl = 1) {
  const G = GARDENS[gIndex], st = eggStyle(lvl);
  const rainbow = !golden && st[2] === 'rainbow';
  const base = golden ? 0xffd23f : st[1], spot = golden ? 0xffffff : rainbow ? 0xffffff : (st[2] === null ? G.accent : st[2]);
  if (!golden && lvl >= 17) golden = 'shine';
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
  if (rainbow) parts.forEach((pt, k) => { pt.c = new THREE.Color().setHSL(k / parts.length, 0.9, 0.6).getHex(); });
  const deco = new THREE.Mesh(PetFactory.merge(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: golden ? 0.3 : 0 }));
  deco.castShadow = true; g.add(deco);
  const band = new THREE.Mesh(new THREE.TorusGeometry(prof(1.62).r, 0.035, 8, 40), new THREE.MeshStandardMaterial({ color: spot, roughness: 0.4 }));
  band.rotation.x = Math.PI / 2; band.position.y = prof(1.62).y; g.add(band);
  if (golden) { const glow = FX.sprite(TEX.soft, golden === 'shine' ? spot === 0xffffff ? 0xff9ff3 : spot : 0xffd23f, true); glow.scale.setScalar(2.6); glow.position.y = 0.62; glow.material.opacity = 0.45; g.add(glow); }
  g.userData.mesh = shell;
  return g;
}

/* =========================================================================
   DIG — the 3D underground dive: a lumpy soil shaft with layered walls, rocks, roots,
   fossils and glowing gems; the egg spins down it with a lamp, dust and the camera chasing.
   ========================================================================= */
const Dig = {
  build(gi, depthTarget, golden) {
    // very deep throws (100,000+ m) are squeezed into a short shaft: the first 30 m look normal, then the
    // bedrock section stands for everything below and changes colour with every 100,000 m level
    const vis = Drop.visDepth.bind(Drop, depthTarget);
    const G = GARDENS[gi], M = 1.6, R = 2.8, maxD = vis(depthTarget) + 5;
    let deepMat = null;
    const scene = new THREE.Scene(), own = [];
    const bg = new THREE.Color(G.layers[0][1]).multiplyScalar(0.25);
    scene.background = bg.clone(); scene.fog = new THREE.Fog(bg.clone(), 5, 24);
    scene.add(new THREE.HemisphereLight(0xfff2dd, 0x2a1a10, 1.1));
    const lamp = new THREE.PointLight(golden ? 0xffd970 : 0xffe6c0, 9, 14, 1.4); scene.add(lamp);
    const rnd = seeded(gi * 97 + Math.floor(depthTarget * 10));
    const bounds = Drop.layerBounds;
    bounds.forEach((b, i) => {
      const d0 = b, d1 = Math.min(i + 1 < bounds.length ? bounds[i + 1] : 1e9, maxD);
      if (d1 <= d0) return;
      const h = (d1 - d0) * M;
      const geo = new THREE.CylinderGeometry(R, R, h, 32, Math.max(2, Math.round(h / 1.2)), true);
      const p = geo.attributes.position;
      for (let v = 0; v < p.count; v++) {           // lumpy, natural-looking walls
        const x = p.getX(v), z = p.getZ(v), y = p.getY(v) - d0 * M - h / 2, a = Math.atan2(z, x);
        const n = 1 + Math.sin(y * 1.3 + a * 5) * 0.06 + Math.sin(y * 0.55 - a * 3) * 0.08 + Math.sin(a * 9 + y * 2.1) * 0.03;
        p.setX(v, x * n); p.setZ(v, z * n);
      }
      geo.computeVertexNormals();
      const tex = TEX.soil.clone(); tex.repeat.set(6, Math.max(1, h / 2.5)); tex.needsUpdate = true;
      const mat = new THREE.MeshStandardMaterial({ color: G.layers[i][1], map: tex, roughness: 1, side: THREE.BackSide });
      const wall = new THREE.Mesh(geo, mat); wall.position.y = -d0 * M - h / 2; scene.add(wall);
      if (i === bounds.length - 1) deepMat = mat;
      own.push(geo, mat, tex);
      if (i > 0) {   // glowing seam where a new layer starts
        const sg = new THREE.TorusGeometry(R * 0.96, 0.14, 8, 48), sm = new THREE.MeshBasicMaterial({ color: new THREE.Color(G.layers[i][1]).lerp(new THREE.Color(0xffffff), 0.45), toneMapped: false });
        const seam = new THREE.Mesh(sg, sm); seam.rotation.x = Math.PI / 2; seam.position.y = -d0 * M; scene.add(seam); own.push(sg, sm);
      }
    });
    // wall decorations (instanced)
    Batch.begin(); Batch.setRegion('dig', false, false);
    const gemCols = [G.accent, 0x7ff6ff, 0xff7af6, 0xfff17a];
    for (let d = 0.6; d < maxD; d += 0.38) {
      const li = Drop.layerAt(d), base = new THREE.Color(G.layers[li][1]);
      const a = rnd() * Math.PI * 2, y = -d * M + (rnd() - 0.5) * 0.6, r = rnd();
      const at = k => [Math.cos(a) * R * k, Math.sin(a) * R * k];
      if (li === 0 && r < 0.3) {                                   // roots hanging out of the wall
        const [x, z] = at(0.97);
        Batch.addRot('capsule', x, y, z, 0.09, 0.45 + rnd() * 0.3, 0.09, rnd() - 0.5, 0, (rnd() - 0.5) * 1.2, 0x6b4a2b, 'bark');
      } else if (li >= 1 && r < 0.16) {                            // glowing gems
        const [x, z] = at(0.94), sz = 0.25 + rnd() * 0.25;
        Batch.addRot('octa', x, y, z, sz, sz * 1.7, sz, rnd(), a, rnd(), gemCols[Math.floor(rnd() * 4)], 'glow');
      } else if (li === 3 && r < 0.32) {                           // fossils
        const [x, z] = at(0.95);
        Batch.addRot('capsule', x, y, z, 0.12, 0.35, 0.12, 0, a, Math.PI / 2, 0xf3ead6, 'std');
        Batch.add('sphereLo', x + Math.sin(a) * 0.45, y, z - Math.cos(a) * 0.45, 0.28, 0.28, 0.28, 0, 0xf3ead6);
        Batch.add('sphereLo', x - Math.sin(a) * 0.45, y, z + Math.cos(a) * 0.45, 0.28, 0.28, 0.28, 0, 0xf3ead6);
      } else {                                                     // rocks of the layer's colour
        const [x, z] = at(0.98), sz = 0.35 + rnd() * 0.7;
        Batch.addRot('rock', x, y, z, sz, sz * 0.75, sz, rnd() * 3, rnd() * 3, 0, base.clone().offsetHSL(0, -0.05, (rnd() - 0.5) * 0.2).getHex(), 'stone');
      }
    }
    Batch.end(scene);
    // floating dust motes all the way down (they rush past as the egg falls)
    const n = Math.min(900, Math.round(maxD * 14)), pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * R * 0.85; pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = -rnd() * maxD * M; pos[i * 3 + 2] = Math.sin(a) * r; }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pm = new THREE.PointsMaterial({ map: TEX.soft, color: 0xffe9c8, size: 0.14, transparent: true, depthWrite: false, opacity: 0.8 });
    scene.add(new THREE.Points(pg, pm)); own.push(pg, pm);
    // the egg, with a soft glow under it
    const egg = makeEgg(gi, golden, Game.eggLevel()); egg.scale.setScalar(0.9); scene.add(egg);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.soft, color: golden ? 0xffd23f : G.accent, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    glow.scale.setScalar(2.2); scene.add(glow); own.push(glow.material);
    const cam = new THREE.PerspectiveCamera(72, 1, 0.1, 40);
    const layerBg = bounds.map((b, i) => new THREE.Color(G.layers[i][1]).multiplyScalar(0.22));
    const deepCol = new THREE.Color(), deepBg = new THREE.Color();
    // a ring of light that rushes past whenever a new level starts
    const ringG = new THREE.TorusGeometry(R * 0.95, 0.22, 8, 48), ringM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false });
    const ring = new THREE.Mesh(ringG, ringM); ring.rotation.x = Math.PI / 2; scene.add(ring); own.push(ringG, ringM);
    let lastLv = 0, ringT = 9;
    return {
      scene, cam, egg, t: 0, landed: false,
      update(dt, depth, k) {
        this.t += dt;
        const y = -vis(depth) * M - 0.6, t = this.t;
        egg.position.set(Math.sin(t * 2.3) * 0.15, y, Math.cos(t * 1.7) * 0.15);
        egg.rotation.set(Math.sin(t * 3) * 0.25 * (1 - k), egg.rotation.y + dt * (2 + 10 * (1 - k)), Math.cos(t * 2.4) * 0.2 * (1 - k));
        glow.position.set(egg.position.x, y + 0.5, egg.position.z);
        glow.material.opacity = 0.22 + Math.sin(t * 6) * 0.08;
        lamp.position.set(1.4, y + 2.2, 1.2);
        // camera chases the egg from above, swaying gently, looking down the shaft
        const sway = 1 - k * 0.7;
        cam.position.set(Math.sin(t * 0.6) * 0.7 * sway, y + 4.2 - k * 1.2, 1.25 + Math.cos(t * 0.5) * 0.4 * sway);
        cam.lookAt(egg.position.x * 0.5, y - 2.2 + k * 1.6, egg.position.z * 0.5);
        const li = Drop.layerAt(vis(depth)), lv = deepLevel(depth);
        if (lv > 0 && deepMat) {
          const info = deepInfo(lv);
          deepCol.set(info.color); deepBg.copy(deepCol).multiplyScalar(0.25);
          deepMat.color.lerp(deepCol, Math.min(1, dt * 6)); deepMat.emissive && deepMat.emissive.copy(deepCol).multiplyScalar(0.18);
          scene.background.lerp(deepBg, Math.min(1, dt * 4));
          if (lv !== lastLv) { lastLv = lv; ringT = 0; ringM.color.copy(deepCol).lerp(new THREE.Color(0xffffff), 0.4); }
        } else scene.background.lerp(layerBg[li], Math.min(1, dt * 3));
        scene.fog.color.copy(scene.background);
        ringT += dt; ringM.opacity = Math.max(0, 1 - ringT * 1.6); ring.position.y = y - 1.5 + ringT * 9; ring.scale.setScalar(1 + ringT * 0.3);
        if (k >= 1 && !this.landed) { this.landed = true; Sound.play('thud'); }
      },
      render(renderer) {
        this.cam.aspect = Game.camera.aspect; this.cam.updateProjectionMatrix();
        renderer.render(scene, this.cam);
      },
      dispose() {
        scene.traverse(o => { if (o.isInstancedMesh) o.dispose(); });
        own.forEach(x => x.dispose && x.dispose());
      },
    };
  },
};

const Drop = {
  active: false, phase: '', t: 0,
  init() {
    this.el = {
      meter: document.getElementById('meter'), marker: document.getElementById('meterMarker'), zone: document.getElementById('meterZone'),
      meterText: document.getElementById('meterText'), meterInfo: document.getElementById('meterInfo'),
      fall: document.getElementById('fall'), depth: document.getElementById('fallDepth'),
      layer: document.getElementById('fallLayer'), luck: document.getElementById('fallLuck'), gifts: document.getElementById('fallGifts'),
      reveal: document.getElementById('reveal'), flash: document.getElementById('flash'),
    };
    const tapMeter = e => { e.preventDefault(); this.stopMeter(); };
    document.getElementById('meterTap').addEventListener('pointerdown', tapMeter);
    this.el.meter.addEventListener('pointerdown', e => { if (e.target === this.el.meter) tapMeter(e); });
    document.getElementById('meterCancel').addEventListener('click', e => { e.stopPropagation(); this.cancel(); });
    this.el.reveal.addEventListener('pointerdown', () => { if (this.canFinish()) this.finish(); });
  },

  // source: 'drop' (meter + dig), 'egg' or 'golden' (bought in shop)
  start(gIndex, source = 'drop') {
    if (this.active) return;
    this.active = true; this.g = gIndex; this.source = source; this.t = 0;
    // luck gifts are not guaranteed: 25% none, 50% one, 25% two
    const r = Math.random();
    this.gifts = 1; this.giftsTaken = 0; this.giftsLeft = r < 0.25 ? 0 : r < 0.75 ? 1 : 2;
    Game.setCinematic(true);
    Game.char.root.position.copy(Game.player.pos);
    Game.char.root.rotation.y = Game.player.yaw;
    this.egg = makeEgg(gIndex, source === 'golden', Game.eggLevel());
    Game.scene.add(this.egg);
    if (source === 'drop') {
      this.phase = 'meter';
      this.meterPos = 0; this.meterDir = 1;
      this.zoneStart = U.rand(0.55, 0.82); this.zoneW = 0.09;
      this.el.zone.style.left = (this.zoneStart * 100) + '%'; this.el.zone.style.width = (this.zoneW * 100) + '%';
      this.el.meter.classList.add('show');
      this.el.meterText.textContent = 'TAP TO DROP!';
      this.el.meterInfo.textContent = `💪 ${U.num(Game.strength())} Strength • 🥚 Egg Lv ${Game.eggLevel()}`;
      this.meterSpeed = 1.15 + Math.random() * 0.25;
    } else {
      this.phase = 'hatch'; this.t = 0;
      this.luck = softLuck(Game.baseLuck() * (source === 'golden' ? 3 : 1)) * Game.boostLuck();
      this.placeEggForHatch();
    }
  },

  cancel() {
    if (this.phase !== 'meter') return;
    this.el.meter.classList.remove('show');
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
    this.phase = 'throw'; this.t = 0; this.impacted = false; this.released = false; this.throwYaw = 0;
    // landing spot in front of the player, pulled closer if a lamp, tree or prop is in the way
    const P = Game.player, fwd = new THREE.Vector3(Math.sin(P.yaw), 0, Math.cos(P.yaw));
    let dist = 5.2 + (q - 1) * 1.6;
    for (; dist > 3.2; dist -= 0.4) {
      const x = P.pos.x + fwd.x * dist, z = P.pos.z + fwd.z * dist;
      if (!World.colliders.some(c => Math.hypot(c.x - x, c.z - z) < c.r + 1.1)) break;
    }
    this.land = P.pos.clone().addScaledVector(fwd, dist); this.land.y = 0;
    this.camT = new THREE.Vector3();
    Sound.play('whoosh');
    // stronger players throw deeper (about the same depth curve as before: +2 every level)
    const power = 8 + Game.strength() * 2 / 3;
    this.depthTarget = Math.max(0.6, power / 5 * q * U.rand(0.85, 1.15));
    setTimeout(() => { this.el.meter.classList.remove('show'); this.el.meterText.style.color = ''; }, 450);
  },

  // camera direction (around center, at distance dist) with the fewest props in the way
  clearYaw(center, baseYaw, offsets, dist) {
    let best = baseYaw + offsets[0], bestScore = Infinity;
    offsets.forEach((o, i) => {
      const yaw = baseYaw + o, cx = center.x + Math.sin(yaw) * dist, cz = center.z + Math.cos(yaw) * dist;
      let score = i * 0.05;
      for (const c of World.colliders) {
        const ax = c.x - center.x, az = c.z - center.z, bx = cx - center.x, bz = cz - center.z;
        const k = U.clamp((ax * bx + az * bz) / (bx * bx + bz * bz), 0, 1.15);
        const d = Math.hypot(ax - bx * k, az - bz * k);
        if (d < c.r + 1.2) score += (c.r + 1.2 - d) * (k > 0.3 ? 3 : 1);
      }
      if (score < bestScore) { bestScore = score; best = yaw; }
    });
    return best;
  },

  makeCrater() {
    const G = GARDENS[this.g], g = new THREE.Group();
    const hole = new THREE.Mesh(new THREE.CircleGeometry(1.05, 32), new THREE.MeshBasicMaterial({ color: 0x1a120b }));
    hole.rotation.x = -Math.PI / 2; hole.position.y = 0.04; g.add(hole);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.3, 10, 32), new THREE.MeshStandardMaterial({ color: G.layers[0][1], map: TEX.soil, roughness: 1 }));
    rim.rotation.x = Math.PI / 2; rim.scale.z = 0.55; rim.position.y = 0.06; rim.castShadow = true; g.add(rim);
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + 0.3, c = new THREE.Mesh(GEO.rock, MAT.solid(G.layers[0][1])); c.position.set(Math.cos(a) * 1.7, 0.12, Math.sin(a) * 1.7); c.scale.setScalar(0.25 + (i % 3) * 0.1); g.add(c); }
    g.position.copy(this.land); g.scale.setScalar(0.01);
    Game.scene.add(g); this.crater = g;
  },

  placeEggForHatch() {
    const P = Game.player;
    const fwd = new THREE.Vector3(Math.sin(P.yaw), 0, Math.cos(P.yaw));
    this.hatchPos = this.land && this.source === 'drop' ? this.land.clone() : P.pos.clone().addScaledVector(fwd, 3.2);
    this.popUp = this.source === 'drop';
    if (this.popUp) { Sound.play('dig'); FX.burst(this.hatchPos.clone().setY(0.4), [0x8a5a2b, 0x6b4423, GARDENS[this.g].accent, 0xffffff], 22, 7, 0.25); FX.dust(this.hatchPos, 8, 0xe8dcc4, 1.6); }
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
    const best = this.clearYaw(this.hatchPos, P.yaw, [0, 0.45, -0.45, 0.9, -0.9, 1.35, -1.35], 7.5);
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
      this.egg.position.set(P.pos.x, (C.av ? 3.05 : 3.4) + Math.sin(t * 4) * 0.05, P.pos.z);
      this.egg.rotation.y = P.yaw;
    } else if (this.phase === 'throw') {
      const tt = this.t, REL = 0.36, LAND = 1.18, G = GARDENS[this.g];
      C.poseThrow(Math.min(1, tt / 0.8), t);
      const camYaw = this.throwYaw || (this.throwYaw = this.clearYaw(P.pos.clone().lerp(this.land, 0.5), P.yaw + Math.PI, [0.85, -0.85, 1.25, -1.25, 0.5, -0.5], 9));
      if (tt < REL) {                                   // wind-up: egg stays in the hands
        C.handsWorld(this.egg.position); this.egg.position.y -= 0.5;
        this.egg.rotation.set(0, P.yaw, 0);
        this.relPos = this.egg.position.clone();
        this.camT.copy(P.pos).setY(2.2);
        Game.camFocus(this.camT, camYaw, 8.5);
      } else if (tt < LAND) {                           // flight: high arc with spin and a sparkle trail
        if (!this.released) { this.released = true; Sound.tone(520, 0.12, 'triangle', 0.12); }
        const k = (tt - REL) / (LAND - REL);
        this.egg.position.lerpVectors(this.relPos, this.land, k);
        this.egg.position.y = this.relPos.y * (1 - k) + 4.2 * 4 * k * (1 - k);
        this.egg.rotation.set(k * 9, P.yaw, Math.sin(k * 6) * 0.3);
        if (Math.random() < dt * 40) FX.burst(this.egg.position.clone().setY(this.egg.position.y + 0.5), [G.accent, 0xffffff, 0xfff17a], 1, 0.6, 0.16, 0.55);
        this.camT.lerpVectors(P.pos.clone().setY(2), this.egg.position, 0.55);
        Game.camFocus(this.camT, camYaw, 10.5);
      } else {                                          // impact, crater, then the egg drills down
        if (!this.impacted) {
          this.impacted = true;
          Sound.play('thud'); Game.shake(0.75);
          FX.burst(this.land.clone().setY(0.4), [0x8a5a2b, 0x6b4423, 0xa0703a, G.accent], 30, 9, 0.3);
          FX.dust(this.land, 12, 0xe8dcc4, 2.2);
          this.makeCrater();
        }
        const k = Math.min(1, (tt - LAND) / 0.55);
        this.crater.scale.setScalar(Math.min(1, (tt - LAND) / 0.15));
        this.egg.position.set(this.land.x, -1.5 * k * k + Math.sin(k * 30) * 0.04 * (1 - k), this.land.z);
        this.egg.rotation.set(0, this.egg.rotation.y + dt * (8 + k * 30), Math.sin(tt * 40) * 0.08 * (1 - k));
        if (Math.random() < dt * 25) FX.dust(this.land, 1, 0xd2b48c, 1.2);
        this.camT.copy(this.land).setY(0.6);
        Game.camFocus(this.camT, camYaw, U.lerp(7, 4.2, k));
        if (tt > LAND + 0.8) this.beginFall();
      }
    } else if (this.phase === 'fall') {
      this.updateFall(dt);
    } else if (this.phase === 'hatch') {
      // shake the egg more and more, cracking, then burst
      const k = this.t;
      const amp = Math.min(0.5, k * 0.25);
      this.egg.rotation.z = Math.sin(k * (12 + k * 10)) * amp;
      this.egg.position.y = 0.3 + Math.abs(Math.sin(k * 7)) * 0.15 * Math.min(1, k);
      if (this.popUp && k < 0.45) { const p = k / 0.45; this.egg.position.y = -1.2 + 2.6 * Math.sin(p * Math.PI * 0.5) - (p > 0.7 ? (p - 0.7) * 3.7 : 0); this.egg.rotation.y += dt * 12 * (1 - p); }
      if (Math.floor(k * 3) !== this.lastCrack) { this.lastCrack = Math.floor(k * 3); Sound.play('crack'); FX.burst(this.egg.position.clone().setY(1.2), [0xffffff, GARDENS[this.g].accent], 4, 3, 0.12, 0.6); }
      if (k > 1.9) this.startReel();
    } else if (this.phase === 'reel') {
      this.egg.rotation.z = Math.sin(this.t * 30) * 0.12;
      this.updateReel(dt);
    } else if (this.phase === 'reveal') {
      const hd = this.hypeDelay || 0;
      if (hd && !this.revShown && this.t >= hd) { this.revShown = true; this.el.reveal.classList.add('show'); }
      const k = U.clamp((this.t - hd) / 0.5, 0.002, 1);
      const s = (1 - Math.pow(1 - k, 3)) * 1.7 + Math.sin(this.t * 8) * 0.02 * k;
      this.pet.scale.setScalar(s * (PETS[this.petId].r >= 7 ? 1.3 : PETS[this.petId].r >= 4 ? 1.15 : 1));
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
  visDepth(target, d) { return target <= 60 || d <= 30 ? d : 30 + 30 * (d - 30) / (target - 30); },
  layerAt(d) { let i = 0; while (i < this.layerBounds.length - 1 && d >= this.layerBounds[i + 1]) i++; return i; },
  beginFall() {
    this.phase = 'fall'; this.t = 0; this.depth = 0;
    this.fallDur = U.clamp(2.8 + this.depthTarget * 0.13, 3.2, 9) + Math.min(6, deepLevel(this.depthTarget) * 0.9);   // time to see the levels
    this.el.fall.classList.add('show');
    this.el.gifts.innerHTML = '';
    this.giftTimes = [];
    for (let i = 0; i < this.giftsLeft; i++) this.giftTimes.push(U.rand(0.12, 0.8) * this.fallDur);
    const tip = document.getElementById('fallTip');
    if (tip) tip.textContent = ['No luck gifts in this dig… maybe next time!', '🎁 1 luck gift is hiding in this dig: tap it for 2x luck!', '🎁 2 luck gifts are hiding in this dig: tap them for 2x luck each!'][this.giftsLeft];
    this.giftTimes.sort((a, b) => a - b);
    this.egg.visible = false;
    this.dig = Dig.build(this.g, this.depthTarget, this.source === 'golden');
    this.lastLayer = 0; this.lastDeep = 0;
    this.el.layer.style.color = '';
    Sound.play('whoosh');
  },
  // throws give luck: every metre of depth adds 3x, softened past 1,000x; every 100,000 m level adds +1x on top
  currentLuck() { return softLuck((1 + this.depth * 3) * this.gifts * Game.baseLuck()) * deepLuck(this.depth) * Game.boostLuck(); },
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
    if (S.perks.gifts) b.classList.add('big');
    setTimeout(() => { if (!b.classList.contains('taken')) { b.classList.add('missed'); setTimeout(() => b.remove(), 300); } }, S.perks.gifts ? 3400 : 1700);
  },
  updateFall(dt) {
    const k = Math.min(1, this.t / this.fallDur);
    const prev = this.depth;
    this.depth = this.depthTarget * (1 - Math.pow(1 - k, 2.2));
    if (Math.floor(this.depth * 2) !== Math.floor(prev * 2)) Sound.play('dig');
    while (this.giftTimes.length && this.t >= this.giftTimes[0]) { this.giftTimes.shift(); this.spawnGift(); }
    const G = GARDENS[this.g], li = this.layerAt(this.depth), dl = deepInfo(deepLevel(this.depth));
    this.el.depth.textContent = fmtM(this.depth);
    this.el.layer.textContent = dl ? `LEVEL ${dl.n} • ${dl.name}  (x${dl.n + 1} luck)` : G.layers[li][0];
    this.el.layer.style.background = dl ? dl.color : G.layers[li][1];
    if (dl && dl.n !== this.lastDeep) {
      this.lastDeep = dl.n;
      this.el.layer.classList.remove('bump'); void this.el.layer.offsetWidth; this.el.layer.classList.add('bump');
      const fl = document.createElement('div'); fl.className = 'giftFlash levelFlash'; fl.style.setProperty('--lc', dl.color);
      fl.innerHTML = `LEVEL ${dl.n}<small>${U.esc(dl.name)}</small>`; this.el.fall.appendChild(fl); setTimeout(() => fl.remove(), 1100);
      Sound.tone(440 + Math.min(12, dl.n) * 60, 0.2, 'triangle', 0.14); Sound.play('gift');
    }
    this.el.luck.textContent = '+' + U.num(Math.round(this.currentLuck())) + 'x LUCK +';
    if (!dl && li !== this.lastLayer) { this.lastLayer = li; this.el.layer.classList.remove('bump'); void this.el.layer.offsetWidth; this.el.layer.classList.add('bump'); Sound.tone(300 + li * 120, 0.15, 'triangle', 0.1); }
    this.dig.update(dt, this.depth, k);
    if (k >= 1 && this.t > this.fallDur + 0.5) {
      this.el.fall.classList.remove('show');
      this.dig.dispose(); this.dig = null;
      this.el.flash.classList.remove('go'); void this.el.flash.offsetWidth; this.el.flash.classList.add('go');
      this.el.gifts.innerHTML = '';
      this.luck = this.currentLuck();
      S.bestDepth = Math.max(S.bestDepth, this.depthTarget);
      this.egg.visible = true;
      this.phase = 'hatch'; this.t = 0;
      this.placeEggForHatch();
    }
  },


  /* ----- RNG reel: pitch-black pets shuffle past, slow down and land on what you hatched ----- */
  startReel() {
    this.phase = 'reel'; this.t = 0;
    const roll = this.rolled = Admin.roll(this.g, this.luck);
    const pool = GARDENS[this.g].pets, N = 46, WIN = 40;
    // mostly common-ish pets with the odd rare one flashing past for suspense
    const pickFake = () => {
      const x = Math.random();
      const want = x < 0.45 ? 0 : x < 0.7 ? 1 : x < 0.84 ? 2 : x < 0.93 ? 3 : x < 0.97 ? 4 : 5 + Math.floor(Math.random() * 5);
      let best = pool[0]; for (const id of pool) if (PETS[id].r <= want) best = PETS[id].r > PETS[best].r ? id : best;
      const same = pool.filter(id => PETS[id].r === PETS[best].r);
      return U.pick(same.length ? same : pool);
    };
    const ids = []; for (let i = 0; i < N; i++) ids.push(i === WIN ? roll.id : pickFake());
    // a "near miss": something rarer right next to the winner
    const rarer = pool.filter(id => PETS[id].r > PETS[roll.id].r);
    if (rarer.length && Math.random() < 0.7) ids[WIN + (Math.random() < 0.5 ? 1 : -1)] = U.pick(rarer);
    const strip = $('reelStrip');
    strip.innerHTML = ids.map((id, i) => `<div class="reelCell${i === WIN ? ' win dark' : ''}"><img src="${PetFactory.thumb(id, i === WIN ? roll.v : 0)}" alt=""></div>`).join('');
    strip.style.transform = 'translateX(0)';
    $('reelResult').className = 'reelResult'; $('reelResult').innerHTML = '';
    $('reelTitle').textContent = '🥚 HATCHING…';
    $('hatchReel').classList.add('show');
    const cell = strip.firstChild.getBoundingClientRect().width || 120, win = $('reelStrip').parentNode.getBoundingClientRect().width || 700;
    this.reel = { cell, endX: WIN * cell + cell / 2 - win / 2 + (Math.random() - 0.5) * cell * 0.6, dur: 4.2, lastIdx: -1, done: false, hold: 0 };
  },
  updateReel(dt) {
    const R = this.reel; if (!R) return;
    if (!R.done) {
      const k = Math.min(1, this.t / R.dur), e = 1 - Math.pow(1 - k, 4);        // fast, then crawling to a stop
      const x = R.endX * e;
      $('reelStrip').style.transform = `translateX(${-x}px)`;
      const idx = Math.floor((x + R.cell * 0.5) / R.cell);
      if (idx !== R.lastIdx) { R.lastIdx = idx; Sound.tone(900 + (idx % 2) * 120, 0.03, 'square', 0.05); }
      if (k >= 1) {
        R.done = true; R.at = this.t;
        const id = this.rolled.id, v = this.rolled.v, pet = PETS[id], Rr = RARITIES[pet.r];
        const winEl = $('reelStrip').querySelector('.win'); if (winEl) winEl.classList.remove('dark');
        const col = Rr.color === 'rainbow' ? '#ff7af6' : Rr.color;
        const odds = pet.odds * (v ? 1 / VARIANTS[v].chance : 1);
        $('reelTitle').textContent = pet.r >= 5 || v ? '✨ WOW! ✨' : '🥚 YOU GOT…';
        $('reelResult').innerHTML = `<div class="rn">${U.esc(petName({ p: id, v }))}</div><div class="rr" style="color:${col}">${v ? VARIANTS[v].icon + ' ' : ''}${Rr.name}</div><div class="ro">${U.odds(odds)}</div>`;
        $('reelResult').className = 'reelResult show' + (Rr.color === 'rainbow' ? ' rainbow' : '');
        Sound.play(pet.r >= 4 || v ? 'perfect' : 'coin');
      }
    } else if (this.t - R.at > 1.7) {
      $('hatchReel').classList.remove('show');
      this.reel = null;
      this.burst();
    }
  },

  canFinish() { return this.phase === 'reveal' && this.t > 0.6 + (this.hypeDelay || 0); },
  burst() {
    this.phase = 'reveal'; this.t = 0; this.revShown = false;
    const roll = this.rolled || Admin.roll(this.g, this.luck); this.rolled = null;
    const id = this.petId = roll.id, v = this.petV = roll.v;
    Net.sendHatch(id, v);
    const pet = PETS[id], R = RARITIES[pet.r];
    Sound.play('hatch', pet.r);
    Game.shake(0.4);
    this.el.flash.classList.remove('go'); void this.el.flash.offsetWidth; this.el.flash.classList.add('go');
    const col = R.color === 'rainbow' ? [0xff3b3b, 0xffd23f, 0x5fe06a, 0x3d9bff, 0xb15cff] : [new THREE.Color(R.color).getHex(), 0xffffff];
    FX.burst(this.egg.position.clone().setY(1), [0xfff6e6, GARDENS[this.g].accent], 22, 7, 0.3);
    FX.burst(this.egg.position.clone().setY(1.5), col, 30, 9, 0.18, 1.4);
    Game.scene.remove(this.egg);
    this.pet = PetFactory.create(id, 1, v);
    this.pet.position.copy(this.hatchPos); this.pet.position.y = 0.4;
    this.pet.scale.setScalar(0.01);
    Game.scene.add(this.pet);
    this.rays.children.forEach(h => h.children[0].material.color.set(R.color === 'rainbow' ? 0xffffff : R.color));
    const isNew = !S.discovered[id];
    const inst = { p: id, v }, income = petIncome(inst);
    const r = this.el.reveal;
    r.querySelector('#revRarity').textContent = (v ? VARIANTS[v].icon + ' ' + VARIANTS[v].n.toUpperCase() + ' ' : '') + (pet.r >= 6 ? '✦ ' : '') + R.name.toUpperCase() + (pet.r >= 6 ? ' ✦' : '');
    r.querySelector('#revRarity').className = 'revRarity r' + pet.r + (v ? ' long' : '');
    r.querySelector('#revRarity').style.color = R.color === 'rainbow' ? '' : R.color;
    r.querySelector('#revOdds').textContent = U.odds(pet.odds) + (v ? `  •  ${VARIANTS[v].n} x${VARIANTS[v].mult}` : '') + (this.luck > 1.01 ? `  •  ${U.num(Math.round(this.luck))}x luck` : '');
    r.querySelector('#revName').textContent = petName(inst);
    r.querySelector('#revStats').textContent = `${U.money(income)}/s  •  ${luckText(petLuck(inst))} luck` + (this.source === 'drop' ? `  •  ${fmtM(this.depthTarget)} deep` + (deepLevel(this.depthTarget) ? ` (Level ${deepLevel(this.depthTarget)})` : '') : '');
    r.querySelector('#revNew').style.display = isNew ? '' : 'none';
    // a good pull gets the big show: sky beam, shockwaves, camera orbit, banner
    const tier = Hype.tier(id, v);
    this.hypeDelay = tier ? 0.6 + tier * 0.55 : 0;
    if (tier) Hype.start(tier, this.hatchPos, id, v, this.camYaw); else r.classList.add('show');
    Game.awardPet(id, v);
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
    if (this.crater) { Game.scene.remove(this.crater); this.crater = null; }
    if (this.dig) { this.dig.dispose(); this.dig = null; }
    this.land = null; this.el.fall.classList.remove('show');
    this.reel = null; this.rolled = null; $('hatchReel').classList.remove('show');
    this.hypeDelay = 0; Hype.stopLocal();
    this.slammed = false; this.lastCrack = -1;
    this.active = false; this.phase = '';
    Game.setCinematic(false);
    Game.char.resetLimbs();
  },
};


/* =========================================================================
   HYPE — the big show for good pulls (yours and other players').
   tier 1: Mythical / Secret / Gold   tier 2: Godly / Cosmic / Diamond   tier 3: Celestial / Divine
   ========================================================================= */
const Hype = {
  local: null, beams: [],
  tier(id, v) { const r = PETS[id].r; return r >= 9 ? 3 : (r >= 7 || v === 2) ? 2 : (r >= 5 || v === 1) ? 1 : 0; },
  color(id) { const c = RARITIES[PETS[id].r].color; return c === 'rainbow' ? '#ff7af6' : c; },
  // a light pillar from the sky + shockwave rings on the ground
  makeBeam(pos, color, size = 1) {
    const g = new THREE.Group(); g.position.copy(pos); g.position.y = 0;
    const add = (geo, col, op) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false })); g.add(m); return m; };
    const outer = add(new THREE.CylinderGeometry(1.5 * size, 2.2 * size, 90, 32, 1, true), color, 0.0);
    const core = add(new THREE.CylinderGeometry(0.45 * size, 0.7 * size, 90, 20, 1, true), 0xffffff, 0.0);
    outer.position.y = core.position.y = 45;
    const rings = [0, 1, 2].map(() => { const r = add(new THREE.RingGeometry(0.9, 1.25, 56), color, 0); r.rotation.x = -Math.PI / 2; r.position.y = 0.15; return r; });
    const disc = add(new THREE.CircleGeometry(3 * size, 40), color, 0); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.12;
    Game.scene.add(g);
    return { g, outer, core, rings, disc, color: new THREE.Color(color), t: 0, size };
  },
  dropBeam(b) { Game.scene.remove(b.g); b.g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); },
  animBeam(b, dt, life) {
    b.t += dt;
    const t = b.t, inK = U.clamp(t / 0.35, 0, 1), outK = life ? U.clamp((life - t) / 0.8, 0, 1) : 1, a = inK * outK;
    // bright when it slams down, then it calms so you can see the pet inside
    const calm = 1 - 0.72 * U.clamp((t - 0.5) / 0.8, 0, 1);
    b.outer.material.opacity = 0.3 * a * calm * (0.85 + Math.sin(t * 9) * 0.15); b.core.material.opacity = 0.7 * a * calm;
    b.outer.scale.set(1 + Math.sin(t * 5) * 0.06, 1, 1 + Math.sin(t * 5) * 0.06); b.outer.rotation.y += dt * 1.5;
    b.disc.material.opacity = 0.3 * a * (0.5 + calm * 0.5); b.disc.scale.setScalar(0.6 + inK * 0.4 + Math.sin(t * 4) * 0.05);
    b.rings.forEach((r, i) => { const k = ((t * 0.8 + i / 3) % 1); r.scale.setScalar((1 + k * 10) * b.size); r.material.opacity = (1 - k) * 0.7 * a; });
    if (b.rainbow) { const c = new THREE.Color().setHSL((t * 0.4) % 1, 1, 0.6); b.outer.material.color.copy(c); b.rings.forEach(r => r.material.color.copy(c)); b.disc.material.color.copy(c); }
  },

  /* ----- my own pull ----- */
  start(tier, pos, id, v, camYaw) {
    this.stopLocal();
    const col = this.color(id), pet = PETS[id], R = RARITIES[pet.r];
    const b = this.makeBeam(pos, new THREE.Color(col).getHex(), 0.8 + tier * 0.25); b.rainbow = R.color === 'rainbow' || pet.r >= 10;
    b.g.visible = false;
    this.local = { tier, pos: pos.clone(), id, v, b, t: 0, landed: false, camYaw, nextBurst: 0, col };
    const el = $('pullFX');
    const words = ['', 'AMAZING PULL!', 'INSANE PULL!!', 'IMPOSSIBLE PULL!!!'];
    const odds = pet.odds * (v ? 1 / VARIANTS[v].chance : 1);
    el.className = 't' + tier; el.style.setProperty('--pc', col);
    el.innerHTML = `<div class="pfRays"></div><div class="pfEdge"></div>
      <div class="pfBanner">${pet.r >= 13 ? '♾️ INFINITE PULL!!!!' : pet.r >= 12 ? 'Ω OMEGA PULL!!!!' : pet.r >= 11 ? 'UNREAL PULL!!!!' : words[tier]}</div>
      <div class="pfOdds">${v ? VARIANTS[v].icon + ' ' : ''}${U.odds(odds)}</div>`;
    void el.offsetWidth; el.classList.add('show');
    Sound.play('whoosh');
    // a little drum roll while the beam comes down
    for (let i = 0; i < 6 + tier * 3; i++) setTimeout(() => Sound.tone(110 + i * 9, 0.06, 'square', 0.08), i * 55);
  },
  stopLocal() {
    if (!this.local) return;
    this.dropBeam(this.local.b); this.local = null;
    const el = $('pullFX'); if (el) el.className = '';
  },
  updateLocal(dt) {
    const L = this.local; if (!L) return;
    if (Drop.phase !== 'reveal') { if (Drop.phase !== 'reel') this.stopLocal(); return; }
    L.t += dt;
    const hd = Drop.hypeDelay, land = hd * 0.55;
    // slow orbit and push-in around the hatch spot
    const yaw = L.camYaw + Math.sin(L.t * 0.45) * (0.35 + L.tier * 0.15);
    Game.camFocus(L.pos.clone().add(new THREE.Vector3(0, 2.3 + (L.t < land ? (land - L.t) * 3 : 0), 0)), yaw, U.lerp(12, 8.8, U.clamp(L.t / hd, 0, 1)));
    if (L.t >= land && !L.landed) {
      L.landed = true; L.b.g.visible = true;
      Game.shake(0.35 + L.tier * 0.3);
      Sound.play('unlock'); if (L.tier >= 2) setTimeout(() => Sound.play('level'), 180); if (L.tier >= 3) setTimeout(() => Sound.play('perfect'), 420);
      const c = new THREE.Color(L.col).getHex();
      FX.burst(L.pos.clone().setY(1), [c, 0xffffff, 0xfff17a], 40 + L.tier * 20, 12, 0.3, 1.6);
      $('flash').classList.remove('go'); void $('flash').offsetWidth; $('flash').classList.add('go');
    }
    if (L.landed) {
      this.animBeam(L.b, dt, 0);
      L.nextBurst -= dt;
      if (L.nextBurst <= 0) {
        L.nextBurst = 0.45 - L.tier * 0.08;
        const c = new THREE.Color(L.col).getHex(), a = Math.random() * Math.PI * 2, r = 2 + Math.random() * 3;
        FX.burst(L.pos.clone().add(new THREE.Vector3(Math.cos(a) * r, 3 + Math.random() * 4, Math.sin(a) * r)), [c, 0xffffff, 0xfff17a], 14 + L.tier * 6, 6, 0.2, 1.1);
      }
    }
  },

  /* ----- someone else's pull: a card at the top + a beam over their head ----- */
  remote(o, id, v) {
    const tier = this.tier(id, v); if (!tier) return false;
    const pet = PETS[id], R = RARITIES[pet.r], col = this.color(id), odds = pet.odds * (v ? 1 / VARIANTS[v].chance : 1);
    const card = document.createElement('div'); card.className = 'hsCard t' + tier; card.style.setProperty('--pc', col);
    card.innerHTML = `<img src="${PetFactory.thumb(id, v)}" alt=""><div class="hsInfo"><div class="hsWho">🥚 <b>${U.esc(o.name)}</b> just hatched</div>
      <div class="hsPet">${v ? VARIANTS[v].icon + ' ' : ''}${U.esc(petName({ p: id, v }))}</div>
      <div class="hsRar">${R.name.toUpperCase()} • ${U.odds(odds)}</div></div>`;
    const box = $('hatchShow'); box.appendChild(card);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => card.classList.add('out'), 5200 + tier * 800);
    setTimeout(() => card.remove(), 5800 + tier * 800);
    Sound.play(tier >= 2 ? 'unlock' : 'perfect');
    const b = this.makeBeam(o.char.root.position, new THREE.Color(col).getHex(), 0.5 + tier * 0.2);
    b.rainbow = R.color === 'rainbow' || pet.r >= 10; b.follow = o.char.root; b.life = 3 + tier * 1.5;
    this.beams.push(b);
    FX.burst(o.char.root.position.clone().setY(2.5), [new THREE.Color(col).getHex(), 0xffffff], 30 + tier * 10, 9, 0.28, 1.4);
    return true;
  },
  update(dt) {
    this.updateLocal(dt);
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      if (b.follow) b.g.position.set(b.follow.position.x, b.follow.position.y, b.follow.position.z);
      this.animBeam(b, dt, b.life);
      if (b.t >= b.life) { this.dropBeam(b); this.beams.splice(i, 1); }
    }
  },
};
