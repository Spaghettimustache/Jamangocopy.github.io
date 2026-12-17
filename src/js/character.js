/* =========================================================================
   CHARACTER — smooth athlete rig: idle, walk/run, jump, landing, hold and 20 push-up styles.
   Push-ups are solved with simple 2-bone IK so every style is data driven.
   ========================================================================= */
'use strict';

const DOWN = new THREE.Vector3(0, -1, 0);
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _q = new THREE.Quaternion();
const damp = (k, dt) => 1 - Math.exp(-k * dt);

/* Smooth, sculpted athlete. The joint layout (hips at y=1, shoulders at (+-0.6, 0.9) above the hips,
   upper arm 0.46 / forearm 0.4, thigh 0.5 / shin 0.42) is shared with the push-up IK below.          */
class Character {
  constructor(scene, colors = {}) {
    const C = Object.assign({ skin: 0xf3c4a0, shirt: 0x2f7dff, trim: 0xffffff, pants: 0x27304a, hair: 0x4b2e1e, shoes: 0xff4757, band: 0xffd23f }, colors);
    const std = (c, r = 0.7, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r, metalness: 0 }, o));
    this.mats = {
      skin: std(C.skin, 0.55), shirt: std(C.shirt, 0.75), trim: std(C.trim, 0.7), pants: std(C.pants, 0.8), hair: std(C.hair, 0.6),
      shoes: std(C.shoes, 0.45), sole: std(0xf4f4f4, 0.6), band: std(C.band, 0.5), white: std(0xffffff, 0.25), iris: std(0x3a2a1e, 0.2),
      dark: std(0x15151c, 0.3), mouth: std(0x7a2630, 0.6), cheek: std(mixHex(C.skin, 0xff7f8f, 0.45), 0.9), brow: std(0x3a2416, 0.8),
    };
    const M = this.mats;
    // parts are collected per bone and merged into one vertex-coloured mesh per bone (few draw calls);
    // 'solo' parts (torso, mouths, brows) stay separate because they animate on their own
    const pending = new Map();
    const mesh = (geo, m, x, y, z, sx = 1, sy = 1, sz = 1, parent, shadow = true, solo = false) => {
      const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = shadow;
      if (solo) parent.add(o);
      else { if (!pending.has(parent)) pending.set(parent, []); pending.get(parent).push(o); }
      return o;
    };
    const SPH = new THREE.SphereGeometry(0.5, 24, 18), SPHs = new THREE.SphereGeometry(0.5, 12, 9);
    const cap = (r, len) => new THREE.CapsuleGeometry(r, Math.max(0.01, len - 2 * r), 6, 16);

    this.root = new THREE.Group(); scene.add(this.root);
    this.body = new THREE.Group(); this.root.add(this.body); this.body.position.y = 1.0;

    // ---- torso: lathe-turned, slightly flattened front-to-back ----
    const prof = [[0, -0.04], [0.3, -0.02], [0.35, 0.1], [0.34, 0.3], [0.37, 0.5], [0.42, 0.7], [0.43, 0.82], [0.36, 0.94], [0.18, 1.0], [0, 1.01]].map(([r, y]) => new THREE.Vector2(r, y));
    const torsoGeo = new THREE.LatheGeometry(prof, 28);
    this.torso = mesh(torsoGeo, M.shirt, 0, 0, 0, 1.12, 1, 0.66, this.body, true, true);
    // side stripes, collar and chest badge
    [-1, 1].forEach(sd => mesh(cap(0.035, 0.75), M.trim, sd * 0.43, 0.5, 0, 1, 1, 1, this.body, false).rotation.z = sd * -0.08);
    const collar = mesh(new THREE.TorusGeometry(0.16, 0.035, 8, 24), M.trim, 0, 0.96, 0, 1.15, 1, 0.75, this.body, false); collar.rotation.x = Math.PI / 2;
    const badge = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.045 : 0.1, a = i / 10 * Math.PI * 2 + Math.PI / 2; badge[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    this.badge = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.03, 24), M.band, 0, 0.66, 0.27, 1, 1, 1, this.body, false); this.badge.rotation.x = Math.PI / 2 - 0.2;
    const star = this.star = mesh(new THREE.ShapeGeometry(badge), M.white, 0, 0.665, 0.29, 1, 1, 1, this.body, false); star.rotation.x = -0.2;
    // shorts + waistband
    mesh(SPH, M.pants, 0, 0.04, 0, 0.82, 0.42, 0.52, this.body);
    const belt = mesh(new THREE.TorusGeometry(0.34, 0.04, 8, 28), M.pants, 0, 0.16, 0, 1.1, 1, 0.68, this.body, false); belt.rotation.x = Math.PI / 2;
    // neck
    mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.2, 16), M.skin, 0, 1.02, 0, 1, 1, 1, this.body);

    // ---- head ----
    this.head = new THREE.Group(); this.head.position.set(0, 1.0, 0); this.body.add(this.head);
    const H = this.head;
    mesh(SPH, M.skin, 0, 0.42, 0, 0.8, 0.78, 0.76, H);                       // skull
    mesh(SPH, M.skin, 0, 0.28, 0.06, 0.62, 0.5, 0.62, H);                     // jaw / cheeks volume
    // hair: cap + swept fringe tufts + back
    const capGeo = new THREE.SphereGeometry(0.5, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.55);
    const hairCap = mesh(capGeo, M.hair, 0, 0.47, -0.02, 0.86, 0.84, 0.84, H); hairCap.rotation.x = -0.25;
    mesh(SPH, M.hair, 0, 0.42, -0.1, 0.82, 0.74, 0.66, H);
    [[-0.2, 0.72, 0.22, 0.5], [0, 0.76, 0.25, 0.2], [0.2, 0.72, 0.21, -0.2], [0.3, 0.64, 0.12, -0.6]].forEach(([x, y, z, rz]) => {
      const t = mesh(SPH, M.hair, x, y, z, 0.3, 0.16, 0.22, H); t.rotation.set(0.4, 0, rz);
    });
    // ears
    [-1, 1].forEach(sd => mesh(SPHs, M.skin, sd * 0.395, 0.4, -0.02, 0.09, 0.16, 0.12, H));
    // eyes (white, iris, pupil, highlight) inside a group so they can blink
    this.eyes = [];
    [-1, 1].forEach(sd => {
      const e = new THREE.Group(); e.position.set(sd * 0.14, 0.45, 0.345); e.rotation.y = sd * 0.28; H.add(e);
      mesh(SPH, M.white, 0, 0, 0, 0.15, 0.18, 0.08, e, false);
      mesh(SPHs, M.iris, 0, -0.008, 0.03, 0.1, 0.12, 0.035, e, false);
      mesh(SPHs, M.dark, 0, -0.008, 0.045, 0.055, 0.065, 0.02, e, false);
      mesh(SPHs, M.white, sd * -0.022, 0.025, 0.055, 0.03, 0.034, 0.012, e, false);
      this.eyes.push(e);
    });
    // brows
    this.brows = [-1, 1].map(sd => { const b = mesh(cap(0.022, 0.12), M.brow, sd * 0.135, 0.585, 0.355, 1, 1, 1, H, false, true); b.rotation.z = Math.PI / 2 + sd * 0.12; return b; });
    // nose, cheeks
    mesh(SPHs, M.skin, 0, 0.36, 0.385, 0.075, 0.07, 0.07, H, false);
    [-1, 1].forEach(sd => mesh(SPHs, M.cheek, sd * 0.22, 0.32, 0.3, 0.1, 0.06, 0.05, H, false));
    // mouths: smile arc and an "o" for effort / surprise
    this.smile = mesh(new THREE.TorusGeometry(0.075, 0.017, 6, 16, Math.PI), M.mouth, 0, 0.27, 0.345, 1, 1, 1, H, false, true); this.smile.rotation.set(-0.15, 0, Math.PI);
    this.oMouth = mesh(SPHs, M.mouth, 0, 0.25, 0.345, 0.07, 0.08, 0.04, H, false, true); this.oMouth.visible = false;

    // ---- limbs: L = +x side, R = -x side. Each limb: {up, low, a, b} ----
    const limb = (sx, y, a, b, build) => {
      const up = new THREE.Group(); up.position.set(sx, y, 0); this.body.add(up);
      const low = new THREE.Group(); low.position.set(0, -a, 0); up.add(low);
      build(up, low, Math.sign(sx));
      return { up, low, a, b: b + 0.05 };
    };
    const arm = (up, low, sd) => {
      mesh(SPH, M.shirt, -Math.sign(up.position.x) * 0.02, -0.03, 0, 0.29, 0.27, 0.27, up);                              // shoulder
      mesh(cap(0.135, 0.26), M.shirt, 0, -0.1, 0, 1, 1, 1, up);                        // sleeve
      mesh(new THREE.TorusGeometry(0.128, 0.022, 6, 18), M.trim, 0, -0.22, 0, 1, 1, 1, up, false).rotation.x = Math.PI / 2;
      mesh(cap(0.105, 0.46), M.skin, 0, -0.23, 0, 1, 1, 1, up);                        // upper arm
      mesh(SPHs, M.skin, 0, 0, 0, 0.19, 0.19, 0.19, low);                                 // elbow
      mesh(cap(0.095, 0.42), M.skin, 0, -0.2, 0, 1, 1, 1, low);                        // forearm
      mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.09, 16), M.band, 0, -0.33, 0, 1, 1, 1, low, false); // wristband
      const hand = new THREE.Group(); hand.position.set(0, -0.45, 0); low.add(hand);
      mesh(SPH, M.skin, 0, -0.03, 0, 0.2, 0.22, 0.14, hand);                           // palm + fingers
      mesh(cap(0.035, 0.12), M.skin, sd * -0.08, 0.0, 0.05, 1, 1, 1, hand, false).rotation.set(0.4, 0, sd * 0.6); // thumb
    };
    const leg = (up, low, sd) => {
      mesh(cap(0.155, 0.36), M.pants, 0, -0.14, 0, 1, 1, 1, up);                       // shorts leg
      mesh(new THREE.TorusGeometry(0.15, 0.022, 6, 18), M.trim, 0, -0.31, 0, 1, 1, 1, up, false).rotation.x = Math.PI / 2;
      mesh(cap(0.125, 0.5), M.skin, 0, -0.26, 0, 1, 1, 1, up);                         // thigh
      mesh(SPHs, M.skin, 0, 0, 0.005, 0.225, 0.225, 0.225, low);                           // knee
      mesh(cap(0.11, 0.42), M.skin, 0, -0.2, 0, 1, 1, 1, low);                         // shin
      mesh(new THREE.CylinderGeometry(0.105, 0.115, 0.14, 16), M.white, 0, -0.36, 0, 1, 1, 1, low, false); // sock
      const shoe = new THREE.Group(); shoe.position.set(0, -0.47, 0.06); low.add(shoe);
      mesh(roundedBox(0.25, 0.15, 0.44, 0.07, 2), M.shoes, 0, 0.0, 0, 1, 1, 1, shoe);
      mesh(roundedBox(0.27, 0.06, 0.47, 0.03, 1), M.sole, 0, -0.065, 0.005, 1, 1, 1, shoe);
      mesh(SPHs, M.sole, 0, 0.02, 0.17, 0.2, 0.12, 0.14, shoe, false);                 // toe cap
      mesh(cap(0.02, 0.18), M.trim, sd * 0.126, 0.01, -0.02, 1, 1, 1, shoe, false).rotation.x = Math.PI / 2 - 0.3; // side swoosh
    };
    this.armL = limb(0.6, 0.9, 0.46, 0.4, arm);
    this.armR = limb(-0.6, 0.9, 0.46, 0.4, arm);
    this.legL = limb(0.22, 0.0, 0.5, 0.42, leg);
    this.legR = limb(-0.22, 0.0, 0.5, 0.42, leg);

    // merge the collected parts: one mesh per bone, glossy material for the eyes
    const bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0 });
    const eyeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0 });
    pending.forEach((list, parent) => {
      const parts = list.map(o => { o.updateMatrix(); return { geo: o.geometry, m: o.matrix, c: o.material.color.getHex() }; });
      const merged = new THREE.Mesh(PetFactory.merge(parts), this.eyes.includes(parent) ? eyeMat : bodyMat);
      merged.castShadow = !this.eyes.includes(parent) && list.some(o => o.castShadow);
      parent.add(merged);
    });

    // soft contact shadow under the feet (cheap and always visible)
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), new THREE.MeshBasicMaterial({ map: TEX.shadow, transparent: true, depthWrite: false }));
    this.blob.rotation.x = -Math.PI / 2; this.blob.position.y = 0.03; this.root.add(this.blob);

    this.egg = null;
    this.aura = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.08, 8, 40), new THREE.MeshBasicMaterial({ color: 0x7ff6ff, transparent: true, opacity: 0.8 }));
    this.aura.rotation.x = Math.PI / 2; this.aura.visible = false; this.root.add(this.aura);

    this.bones = [this.body, this.head, this.armL.up, this.armL.low, this.armR.up, this.armR.low, this.legL.up, this.legL.low, this.legR.up, this.legR.low];
    this.prevQ = this.bones.map(b => b.quaternion.clone()); this.prevPos = this.body.position.clone();
    this.walkPhase = 0; this.repPhase = 0; this.mode = 'idle';
    this.lastClap = 0; this.repIndex = 0;
    this.land = 0; this.wasGrounded = true; this.lastVy = 0; this.lean = 0; this.lastYaw = 0; this.accLean = 0; this.lastSpeed = 0;
    this.blinkT = 2; this.look = 0; this.lookTarget = 0; this.lookT = 3; this.lastT = 0; this.blendT = 0; this.face = 'happy';
  }

  /* ----- custom gold chain with an iced-out "S" pendant (owner cosmetic) ----- */
  setChain(on) {
    on = !!on;
    if (!this.chain && !on) return;
    if (!this.chain) {
      const gold = new THREE.MeshStandardMaterial({ color: 0xffc83a, roughness: 0.2, metalness: 0.65, emissive: 0x5a3a00, emissiveIntensity: 0.6 });
      const ice = new THREE.MeshStandardMaterial({ color: 0xeaffff, roughness: 0.05, metalness: 0.2, emissive: 0x7ff6ff, emissiveIntensity: 0.55 });
      const c = this.chain = new THREE.Group();
      // the chain: a ring of little links draped around the neck, lower at the front
      const link = new THREE.TorusGeometry(0.036, 0.016, 6, 12);
      const n = 28;
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2, front = Math.cos(a);
        const x = Math.sin(a) * 0.36, z = front * 0.31 + 0.045, y = 0.97 - (front + 1) * 0.09;
        const l = new THREE.Mesh(link, gold); l.position.set(x, y, z);
        l.rotation.set(0.3, a + (i % 2) * Math.PI / 2, 0); c.add(l);
      }
      // medallion + "S" made from two arcs
      const pend = new THREE.Group(); pend.position.set(0, 0.66, 0.36); pend.rotation.x = -0.22; pend.scale.setScalar(1.45); c.add(pend);
      const bail = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.008, 6, 12), gold); bail.position.y = 0.105; pend.add(bail);
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.018, 28), gold); disc.rotation.x = Math.PI / 2; pend.add(disc);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.01, 6, 28), ice); pend.add(rim);
      const pts = [], h = 0.026, R = 0.026;
      for (let k = 0; k <= 16; k++) { const a = Math.PI * 0.15 + k / 16 * Math.PI * 1.35; pts.push(new THREE.Vector3(Math.cos(a) * R, h + Math.sin(a) * R, 0)); }
      for (let k = 1; k <= 16; k++) { const a = Math.PI * 0.5 - k / 16 * Math.PI * 1.35; pts.push(new THREE.Vector3(Math.cos(a) * R, -h + Math.sin(a) * R, 0)); }
      const S = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.011, 6), ice); S.position.z = 0.014; pend.add(S);
      // a small gold "S" tag on the back of the chain, so you can see it from the normal camera too
      const back = pend.clone(); back.position.set(0, 0.95, -0.27); back.rotation.set(0.25, Math.PI, 0); back.scale.setScalar(0.85); c.add(back);
      c.traverse(o => { if (o.isMesh) o.castShadow = false; });
      this.body.add(c);
      if (this.av) this._chainToAvatar();
    }
    this.chain.visible = on;
    if (this.badge) { this.badge.visible = !on; this.star.visible = !on; }
  }

  setSize(k) { this.sizeK = Math.max(0.2, Math.min(4, +k || 1)); this.root.scale.setScalar(this.sizeK); }

  /* ----- pose blending: every pose is solved directly, then eased from the previous frame ----- */
  _snap() { this.bones.forEach((b, i) => this.prevQ[i].copy(b.quaternion)); this.prevPos.copy(this.body.position); }
  _blend(k) {
    if (k >= 1) return;
    this.bones.forEach((b, i) => b.quaternion.slerpQuaternions(this.prevQ[i], b.quaternion.clone(), k));
    this.body.position.lerpVectors(this.prevPos, this.body.position.clone(), k);
  }
  _mode(m, t) { const dt = U.clamp(t - this.lastT, 0, 0.1); this.lastT = t; if (m !== this.mode) { this.mode = m; this.blendT = 0; } this.blendT += dt; return dt; }

  setFace(f) {
    if (f === this.face) return; this.face = f;
    this.smile.visible = f === 'happy'; this.oMouth.visible = f !== 'happy';
    this.oMouth.scale.set(f === 'wow' ? 0.09 : 0.1, f === 'wow' ? 0.11 : 0.05, 0.04);
    this.brows.forEach((b, i) => { const sd = i ? 1 : -1; b.rotation.z = Math.PI / 2 + sd * (f === 'effort' ? -0.35 : f === 'wow' ? 0.3 : 0.12); b.position.y = f === 'wow' ? 0.61 : 0.585; });
  }
  updateFace(dt) {
    this.blinkT -= dt;
    const blink = this.blinkT < 0.12 ? Math.max(0.08, Math.abs(this.blinkT - 0.06) / 0.06) : 1;
    if (this.blinkT < 0) this.blinkT = 2 + Math.random() * 3.5;
    const squint = this.face === 'effort' ? 0.55 : 1;
    this.eyes.forEach(e => e.scale.y = blink * squint);
  }

  resetLimbs() {
    [this.armL, this.armR, this.legL, this.legR].forEach(l => { l.up.quaternion.identity(); l.low.quaternion.identity(); });
    this.body.quaternion.identity(); this.body.position.set(0, 1.0, 0); this.head.rotation.set(0, 0, 0);
    this.root.scale.setScalar(this.sizeK || 1); this.torso.scale.set(1.12, 1, 0.66);
    this.aura.visible = false; this.blob.visible = true;
  }

  /* ----- locomotion: idle, walk -> run blend, jump / fall, landing squash, turn lean ----- */
  poseLocomotion(dt, speed, grounded, vy, t) {
    this._mode('loco', t);
    this._snap();
    this.resetLimbs();
    dt = Math.min(dt, 0.1);
    // turn rate -> lean into the turn
    let dy = this.root.rotation.y - this.lastYaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
    this.lastYaw = this.root.rotation.y;
    const yawRate = dt > 0 ? dy / dt : 0;
    this.lean = U.lerp(this.lean, U.clamp(-yawRate * speed * 0.012, -0.28, 0.28), damp(8, dt));
    this.accLean = U.lerp(this.accLean, U.clamp((speed - this.lastSpeed) / Math.max(dt, 1e-3) * 0.006, -0.12, 0.15), damp(6, dt));
    this.lastSpeed = speed;
    // landing
    if (grounded && !this.wasGrounded) this.land = U.clamp(-this.lastVy / 22, 0.35, 1);
    this.wasGrounded = grounded; this.lastVy = vy;
    this.land = Math.max(0, this.land - dt * 3.2);
    const L = this.land > 0 ? Math.sin(Math.min(1, this.land) * Math.PI * 0.5) : 0;
    const A = this.armL, B = this.armR, LL = this.legL, LR = this.legR, body = this.body;
    let pitch = 0, roll = 0, twist = 0, y = 1.0;

    if (!grounded) {
      // stretch on the way up, reach for the ground on the way down
      const up = U.clamp(vy / 12, -1, 1), k = up * 0.5 + 0.5;          // 1 = rising, 0 = falling
      const flail = Math.sin(t * 11) * 0.08 * (1 - k);
      A.up.rotation.set(U.lerp(-0.3, -0.9, k), 0, U.lerp(1.35, 0.55, k) + flail); B.up.rotation.set(U.lerp(-0.3, -0.9, k), 0, -U.lerp(1.35, 0.55, k) - flail);
      A.low.rotation.x = -0.5; B.low.rotation.x = -0.5;
      LL.up.rotation.x = U.lerp(-0.35, -1.05, k); LL.low.rotation.x = U.lerp(0.35, 1.5, k);
      LR.up.rotation.x = U.lerp(0.05, -0.25, k); LR.low.rotation.x = U.lerp(0.25, 0.8, k);
      pitch = U.lerp(0.05, -0.08, k) + Math.min(speed, 12) * 0.012;
      this.head.rotation.x = U.lerp(0.15, -0.1, k);
      const st = 1 + U.clamp(vy * 0.006, -0.04, 0.07), K = this.sizeK || 1; this.root.scale.set(K / Math.sqrt(st), K * st, K / Math.sqrt(st));
      this.setFace(k > 0.5 ? 'happy' : 'wow');
    } else if (speed > 0.4) {
      const runK = U.clamp((speed - 5) / 4.5, 0, 1), amp = U.clamp(speed / 4, 0.25, 1);
      this.walkPhase += dt * speed / U.lerp(2.0, 3.0, runK) * Math.PI * 2;
      const p = this.walkPhase;
      const thigh = U.lerp(0.48, 0.82, runK) * amp, kneeSw = U.lerp(0.85, 1.75, runK) * amp, kneeBase = U.lerp(0.06, 0.28, runK);
      const legPose = (lg, ph) => {
        const f = Math.sin(ph), swing = Math.max(0, Math.cos(ph));
        lg.up.rotation.x = -f * thigh - runK * 0.12;
        lg.low.rotation.x = kneeBase + Math.pow(swing, 1.4) * kneeSw + Math.max(0, f) * 0.05;
      };
      legPose(LL, p); legPose(LR, p + Math.PI);
      const armSw = U.lerp(0.42, 0.95, runK) * amp, s = Math.sin(p);
      A.up.rotation.set(s * armSw, 0, U.lerp(0.1, 0.16, runK)); B.up.rotation.set(-s * armSw, 0, -U.lerp(0.1, 0.16, runK));
      A.low.rotation.x = -U.lerp(0.25, 1.55, runK) - Math.max(0, -s) * 0.3 * amp; B.low.rotation.x = -U.lerp(0.25, 1.55, runK) - Math.max(0, s) * 0.3 * amp;
      y = 1.0 - U.lerp(0.02, 0.07, runK) + Math.abs(Math.cos(p)) * U.lerp(0.05, 0.1, runK) * amp;
      pitch = U.lerp(0.04, 0.2, runK) * amp + this.accLean;
      twist = s * U.lerp(0.06, 0.12, runK) * amp;
      roll = Math.sin(p) * 0.025 * amp;
      this.head.rotation.set(-pitch * 0.7 + Math.abs(Math.cos(p)) * 0.03, -twist * 0.8, 0);
      this.setFace('happy');
    } else {
      // idle: breathing, gentle weight shift, look around
      const br = Math.sin(t * 1.9);
      this.torso.scale.set(1.12 + br * 0.008, 1 + br * 0.012, 0.66 + br * 0.012);
      y = 1.0 + br * 0.006;
      const sway = Math.sin(t * 0.75);
      body.position.x = sway * 0.025;
      roll = sway * 0.02;
      A.up.rotation.set(0.04 + br * 0.02, 0, 0.12 + br * 0.015); B.up.rotation.set(0.04 + br * 0.02, 0, -0.12 - br * 0.015);
      A.low.rotation.x = -0.18; B.low.rotation.x = -0.18;
      this.lookT -= dt; if (this.lookT < 0) { this.lookT = 2.5 + Math.random() * 4; this.lookTarget = Math.random() < 0.35 ? 0 : U.rand(-0.55, 0.55); }
      this.look = U.lerp(this.look, this.lookTarget, damp(3, dt));
      this.head.rotation.set(-0.03 + br * 0.015, this.look, -sway * 0.03);
      this.setFace('happy');
    }
    // landing squash: crouch with knees bent, arms swing down
    if (L > 0) {
      y -= 0.24 * L;
      LL.up.rotation.x -= 0.55 * L; LR.up.rotation.x -= 0.55 * L; LL.low.rotation.x += 1.05 * L; LR.low.rotation.x += 1.05 * L;
      pitch += 0.3 * L;
      A.up.rotation.z += 0.25 * L; B.up.rotation.z -= 0.25 * L;
      const sq = 1 - 0.07 * L, K = this.sizeK || 1; this.root.scale.set(K / Math.sqrt(sq), K * sq, K / Math.sqrt(sq));
    }
    body.position.y = y;
    body.quaternion.setFromEuler(new THREE.Euler(pitch, twist, roll + this.lean, 'YXZ'));
    // keep the head level when leaning
    this.head.rotation.z -= this.lean * 0.6;
    // contact shadow shrinks while airborne (root follows the player's height)
    const h = Math.max(0, this.root.position.y);
    this.blob.position.y = 0.03 - h / (this.root.scale.y / (this.sizeK || 1)); this.blob.scale.setScalar(Math.max(0.35, 1 - h * 0.12));
    this.blob.material.opacity = Math.max(0.25, 1 - h * 0.15);
    this.updateFace(dt);
    this._blend(damp(16, dt));
  }

  poseHold(t, lift = 1) {
    const dt = this._mode('hold', t);
    this._snap();
    this.resetLimbs();
    const a = Math.PI - 0.25 * (1 - lift);
    this.armL.up.rotation.set(-a * lift, 0, 0.32); this.armR.up.rotation.set(-a * lift, 0, -0.32);
    this.armL.low.rotation.x = -0.35; this.armR.low.rotation.x = -0.35;
    this.legL.up.rotation.x = -0.12; this.legL.low.rotation.x = 0.2; this.legR.up.rotation.x = 0.1; this.legR.low.rotation.x = 0.1;
    this.body.position.y = 1.0 + Math.sin(t * 3) * 0.02 - 0.03;
    this.body.rotation.x = -0.08;
    this.head.rotation.x = -0.35;
    this.setFace('wow');
    this.updateFace(dt);
    this._blend(this.blendT < 0.5 ? damp(12, dt) : 1);
  }

  /* ----- overhead throw: k 0..1 (wind-up 0-0.45, release at 0.45, follow-through after) ----- */
  poseThrow(k, t) {
    const dt = this._mode('throw', t);
    this._snap();
    this.resetLimbs();
    const A = this.armL, B = this.armR, LL = this.legL, LR = this.legR;
    const e = x => 1 - Math.pow(1 - U.clamp(x, 0, 1), 3);
    const wind = e(k / 0.45), whip = e((k - 0.45) / 0.14), rest = e((k - 0.7) / 0.3);
    // arms: overhead -> far back -> whip forward -> relax
    const back = -Math.PI - 0.55 * wind;                       // behind the head
    const fwd = -0.55;                                          // pointing forward/down after release
    const armX = U.lerp(U.lerp(back, fwd, whip), -0.15, rest);
    const bend = U.lerp(-0.9 * wind, -0.15, whip);
    A.up.rotation.set(armX, 0, 0.22); B.up.rotation.set(armX, 0, -0.22);
    A.low.rotation.x = bend; B.low.rotation.x = bend;
    // body: lean back on the wind-up, snap forward on release
    const pitch = U.lerp(U.lerp(-0.32 * wind, 0.42, whip), 0.05, rest);
    const twist = U.lerp(0.25 * wind, -0.2, whip) * (1 - rest);
    // legs: step into the throw (left leg forward, right leg back)
    const step = U.lerp(wind * 0.6, 1, whip) * (1 - rest * 0.6);
    LL.up.rotation.x = -0.55 * step; LL.low.rotation.x = 0.35 * step;
    LR.up.rotation.x = 0.4 * step; LR.low.rotation.x = 0.25 * step + 0.2 * wind * (1 - whip);
    this.body.position.y = 1.0 - 0.1 * step - 0.06 * whip * (1 - rest);
    this.body.position.z = 0.12 * whip * (1 - rest);
    this.body.quaternion.setFromEuler(new THREE.Euler(pitch, twist, 0, 'YXZ'));
    this.head.rotation.x = -pitch * 0.6 - 0.15 * wind * (1 - whip);
    this.setFace(k < 0.5 ? 'effort' : 'wow');
    this.updateFace(dt);
    this._blend(this.blendT < 0.15 ? damp(18, dt) : damp(28, dt));
  }
  // world position between both hands (to keep a held object in them)
  handsWorld(out = new THREE.Vector3()) {
    if (this.av) return this.handsWorldAvatar(out);
    this.root.updateMatrixWorld(true);
    const a = this.armL.low.localToWorld(new THREE.Vector3(0, -0.47, 0)), b = this.armR.low.localToWorld(new THREE.Vector3(0, -0.47, 0));
    return out.copy(a).add(b).multiplyScalar(0.5);
  }

  /* ----- IK helpers ----- */
  // aim a 2-bone limb so its end reaches target (both in body space)
  aim(limb, target, bend) {
    const S = limb.up.position;
    const d = _v1.copy(target).sub(S);
    const a = limb.a, b = limb.b;
    let dist = d.length();
    dist = U.clamp(dist, 0.05, a + b - 0.001);
    d.normalize();
    const cosA = U.clamp((a * a + dist * dist - b * b) / (2 * a * dist), -1, 1);
    const along = a * cosA, h = Math.sqrt(Math.max(0, a * a - along * along));
    const bn = _v2.copy(bend).addScaledVector(d, -bend.dot(d));
    if (bn.lengthSq() < 1e-6) bn.set(0, 0, 1); bn.normalize();
    const E = _v3.copy(S).addScaledVector(d, along).addScaledVector(bn, h);
    const upDir = E.clone().sub(S).normalize();
    limb.up.quaternion.setFromUnitVectors(DOWN, upDir);
    const T = S.clone().addScaledVector(d, dist);
    const lowDir = T.sub(E).normalize();
    _q.copy(limb.up.quaternion).invert();
    lowDir.applyQuaternion(_q);
    limb.low.quaternion.setFromUnitVectors(DOWN, lowDir);
  }
  // convert a point in root space into body space
  toBody(p) { return p.clone().sub(this.body.position).applyQuaternion(this.body.quaternion.clone().invert()); }

  /* Pose description in root space (character faces +z, lying along z):
     hip: Vector3, pitch: body pitch (0 = upright, PI/2 = face down plank)
     hands/feet: root space targets, elbow/knee: bend hints (body space)            */
  applyPose(P) {
    this.ikP = P;
    this.resetLimbs();
    this.body.position.copy(P.hip);
    this.body.quaternion.setFromEuler(new THREE.Euler(P.pitch, 0, P.roll || 0, 'ZXY'));
    if (P.shiftX) this.body.position.x += P.shiftX;
    const eL = new THREE.Vector3(1, -0.4, -0.5), eR = new THREE.Vector3(-1, -0.4, -0.5), knee = new THREE.Vector3(0, 0, 1);
    this.aim(this.armL, this.toBody(P.handL), P.elbowL || eL);
    this.aim(this.armR, this.toBody(P.handR), P.elbowR || eR);
    this.aim(this.legL, this.toBody(P.footL), knee);
    this.aim(this.legR, this.toBody(P.footR), knee);
    this.head.rotation.x = P.head !== undefined ? P.head : -0.7;
  }

  // plank-line pose: body straight from a ground pivot (toe/knee) to the shoulders
  plank(s, pivotY, pivotZ, lineLen, hipFrac) {
    const rise = U.clamp((s - pivotY) / lineLen, -0.95, 0.95);
    const alpha = Math.asin(rise);
    const dirY = Math.sin(alpha), dirZ = Math.cos(alpha);
    const hip = new THREE.Vector3(0, pivotY + dirY * lineLen * hipFrac, pivotZ + dirZ * lineLen * hipFrac);
    const shoulderZ = pivotZ + dirZ * lineLen;
    return { hip, pitch: Math.PI / 2 - alpha, shoulderZ };
  }

  /* Push-up animation. phase 0..1 per rep. Returns events (e.g. claps) */
  posePushup(style, phase, t, repIndex) {
    // legendary styles = a base move + a glowing aura
    const AURA = { thunder: ['explosive', 0xffe14d], dragon: ['hindu', 0xff3b3b], titan: ['onearm', 0xff9d2e], galaxyhs: ['handstand', 0xb15cff],
      phoenix: ['superman', 0xff5a1f], voidpl: ['planche', 0x6a3cff], celclap: ['clap3', 0x7ff6ff], infinity: ['typewriter', 'rainbow'], ultimate: ['cosmic', 'rainbow'] };
    let aura = null;
    if (AURA[style]) { aura = AURA[style][1]; style = AURA[style][0]; }
    const dt = this._mode('push', t);
    this._snap();
    const d = 0.5 - 0.5 * Math.cos(phase * Math.PI * 2);     // 0 top -> 1 bottom -> 0
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const side = repIndex % 2 ? 1 : -1;
    let P, s, pl, events = [];
    const std = (sTop, sBot, handX, handY = 0.1, toeY = 0.1, toeZ = -1.15, footX = 0.22) => {
      s = U.lerp(sTop, sBot, d);
      pl = this.plank(s, toeY, toeZ, 1.9, 1.0 / 1.9 * 1.0);
      return { hip: pl.hip, pitch: pl.pitch, handL: V(handX, handY, pl.shoulderZ + 0.05), handR: V(-handX, handY, pl.shoulderZ + 0.05),
        footL: V(footX, toeY, toeZ), footR: V(-footX, toeY, toeZ) };
    };
    switch (style) {
      case 'knee': {
        s = U.lerp(0.95, 0.5, d);
        pl = this.plank(s, 0.1, -0.55, 1.4, 0.5 / 1.4);
        P = { hip: pl.hip, pitch: pl.pitch, handL: V(0.62, 0.1, pl.shoulderZ), handR: V(-0.62, 0.1, pl.shoulderZ),
          footL: V(0.22, 0.55, -1.0), footR: V(-0.22, 0.55, -1.0) };
        break;
      }
      case 'standard': P = std(1.0, 0.5, 0.62); break;
      case 'wide': P = std(0.92, 0.45, 1.05); P.elbowL = V(1, 0, 0); P.elbowR = V(-1, 0, 0); break;
      case 'diamond': P = std(1.0, 0.55, 0.14); P.elbowL = V(1, -0.2, 0); P.elbowR = V(-1, -0.2, 0); break;
      case 'fingertip': P = std(1.05, 0.6, 0.66, 0.24); break;
      case 'incline': {
        s = U.lerp(1.55, 1.05, d);
        pl = this.plank(s, 0.1, -1.15, 1.9, 1 / 1.9);
        P = { hip: pl.hip, pitch: pl.pitch, handL: V(0.62, 0.72, pl.shoulderZ), handR: V(-0.62, 0.72, pl.shoulderZ), footL: V(0.22, 0.1, -1.15), footR: V(-0.22, 0.1, -1.15) };
        break;
      }
      case 'decline': P = std(1.0, 0.55, 0.62, 0.1, 0.78, -1.05); break;
      case 'staggered': {
        P = std(1.0, 0.5, 0.62);
        P.handL.z += 0.28 * side; P.handR.z -= 0.28 * side;
        break;
      }
      case 'knuckle': P = std(1.05, 0.56, 0.6, 0.2); P.elbowL = V(1, -0.6, 0); P.elbowR = V(-1, -0.6, 0); break;
      case 'superwide': P = std(0.86, 0.42, 1.35); P.elbowL = V(1, 0.2, 0); P.elbowR = V(-1, 0.2, 0); break;
      case 'pseudo': {
        P = std(1.02, 0.62, 0.52);
        P.handL.z -= 0.38; P.handR.z -= 0.38; P.elbowL = V(0.4, 0, -1); P.elbowR = V(-0.4, 0, -1);
        break;
      }
      case 'tap': {
        // at the top, one hand taps the opposite shoulder
        P = std(1.0, 0.5, 0.62);
        const k = phase > 0.78 ? Math.sin((phase - 0.78) / 0.22 * Math.PI) : 0;
        const h = side > 0 ? P.handL : P.handR;
        h.lerp(V(-side * 0.22, 0.98, pl.shoulderZ - 0.02), k);
        P.roll = side * 0.12 * k;
        if (k > 0.97 && !this.tapped) { this.tapped = true; events.push('clap'); } else if (k < 0.5) this.tapped = false;
        break;
      }
      case 'release': {
        // chest to the floor, hands lift off into a T, then press back up
        P = std(1.0, 0.42, 0.62);
        const k = d > 0.8 ? (d - 0.8) / 0.2 : 0;
        P.handL.x += k * 0.45; P.handR.x -= k * 0.45; P.handL.y += k * 0.22; P.handR.y += k * 0.22;
        break;
      }
      case 'oneleg': case 'archerleg': {
        P = std(1.0, style === 'archerleg' ? 0.55 : 0.5, style === 'archerleg' ? 1.15 : 0.62);
        if (style === 'archerleg') { P.shiftX = side * 0.45 * d; P.elbowL = V(1, -0.3, 0); P.elbowR = V(-1, -0.3, 0); }
        const f = side > 0 ? P.footR : P.footL;
        f.y = pl.hip.y + 0.15; f.z = -1.55;
        break;
      }
      case 'backclap': {
        const down = phase < 0.5 ? 0.5 - 0.5 * Math.cos(phase * Math.PI * 2) : 0;
        const air = phase >= 0.5 ? Math.sin((phase - 0.5) / 0.5 * Math.PI) : 0;
        s = U.lerp(1.0, 0.5, down) + air * 0.5;
        pl = this.plank(s, 0.1, -1.15, 1.9, 1 / 1.9);
        P = { hip: pl.hip, pitch: pl.pitch, handL: V(0.62, 0.1, pl.shoulderZ), handR: V(-0.62, 0.1, pl.shoulderZ), footL: V(0.22, 0.1, -1.15), footR: V(-0.22, 0.1, -1.15) };
        if (phase > 0.58 && phase < 0.92) {
          P.handL = V(0.12, pl.hip.y + 0.22, pl.hip.z + 0.05); P.handR = V(-0.12, pl.hip.y + 0.22, pl.hip.z + 0.05);
          P.elbowL = V(1, 0.3, -0.3); P.elbowR = V(-1, 0.3, -0.3);
          if (!this.lastClap) { this.lastClap = 1; events.push('clap'); }
        } else this.lastClap = 0;
        break;
      }
      case 'clap': case 'clap2': case 'clap3': case 'clap4': case 'explosive': {
        const n = { clap: 1, clap2: 2, clap3: 3, clap4: 4, explosive: 0 }[style];
        // first half: lower, second half: explode up and clap in the air
        const down = phase < 0.5 ? 0.5 - 0.5 * Math.cos(phase * Math.PI * 2) : 0;
        let air = 0;
        if (phase >= 0.5) air = Math.sin((phase - 0.5) / 0.5 * Math.PI);
        const toe = n ? 0.1 : 0.1 + air * 0.45;           // explosive: the whole body leaves the floor
        s = U.lerp(1.0, 0.5, down) + air * (n ? 0.18 + n * 0.07 : 0.55);
        pl = this.plank(s, toe, -1.15, 1.9, 1 / 1.9);
        let hx = 0.62, hy = 0.1;
        if (phase > 0.55 && phase < 0.95) {
          const k = (phase - 0.55) / 0.4;
          hx = n ? 0.08 + 0.3 * Math.abs(Math.cos(k * Math.PI * n)) : 0.62;
          hy = s - 0.6;
          const clapIdx = Math.floor(k * n + 0.5);
          if (clapIdx !== this.lastClap && clapIdx > 0 && clapIdx <= n) { this.lastClap = clapIdx; events.push('clap'); }
        } else this.lastClap = 0;
        P = { hip: pl.hip, pitch: pl.pitch, handL: V(hx, hy, pl.shoulderZ), handR: V(-hx, hy, pl.shoulderZ), footL: V(0.22, toe, -1.15), footR: V(-0.22, toe, -1.15) };
        break;
      }
      case 'spiderman': {
        P = std(1.0, 0.5, 0.7);
        const f = side > 0 ? P.footL : P.footR;
        f.x = side * 0.75; f.z = U.lerp(-1.15, -0.1, d); f.y = U.lerp(0.1, 0.45, d);
        break;
      }
      case 'archer': {
        P = std(1.0, 0.55, 1.15);
        P.shiftX = side * 0.45 * d;
        P.elbowL = V(1, -0.3, 0); P.elbowR = V(-1, -0.3, 0);
        break;
      }
      case 'typewriter': {
        P = std(1.0, 0.6, 1.15);
        const k = phase < 0.25 ? 0 : phase > 0.75 ? 0 : Math.sin((phase - 0.25) / 0.5 * Math.PI * 2);
        P.shiftX = k * 0.5;
        P.elbowL = V(1, -0.3, 0); P.elbowR = V(-1, -0.3, 0);
        break;
      }
      case 'pike': {
        const sY = U.lerp(0.85, 0.42, d);
        const hip = V(0, 1.02, -0.55);
        const dy = U.clamp((sY - hip.y) / 0.9, -0.99, 0.99), dz = Math.sqrt(1 - dy * dy);
        const sz = hip.z + dz * 0.9;
        P = { hip, pitch: Math.atan2(dz, dy), handL: V(0.62, 0.1, sz + 0.05), handR: V(-0.62, 0.1, sz + 0.05), footL: V(0.22, 0.1, -0.95), footR: V(-0.22, 0.1, -0.95), head: -0.2 };
        break;
      }
      case 'hindu': {
        // downward dog (hips high) -> swoop the chest low between the hands -> upward dog (chest up, hips low) -> back.
        // Hands and feet stay planted; every key keeps hips within leg reach and shoulders within arm reach.
        const HZ = 0.62, FZ = -1.2;
        const keys = [
          { hy: 0.94, hz: -0.85, a: 2.06, hd: 0.25 },  // downward dog: torso points down toward the hands
          { hy: 0.55, hz: -0.45, a: 1.88, hd: -0.5 },  // swoop: chest skims the floor
          { hy: 0.36, hz: -0.4, a: 0.98, hd: -0.95 },  // upward dog: arms straight, chest up, looking ahead
        ];
        // timing: 0-0.4 dog->swoop, 0.4-0.65 swoop->up-dog, 0.65-1 up-dog->dog
        let A, B, k;
        if (phase < 0.4) { A = keys[0]; B = keys[1]; k = phase / 0.4; }
        else if (phase < 0.65) { A = keys[1]; B = keys[2]; k = (phase - 0.4) / 0.25; }
        else { A = keys[2]; B = keys[0]; k = (phase - 0.65) / 0.35; }
        k = k * k * (3 - 2 * k);
        const hy = U.lerp(A.hy, B.hy, k), hz = U.lerp(A.hz, B.hz, k), a = U.lerp(A.a, B.a, k);
        const sy = hy + Math.cos(a) * 0.9, sz = hz + Math.sin(a) * 0.9;
        P = { hip: V(0, hy, hz), pitch: a, handL: V(0.6, 0.1, HZ), handR: V(-0.6, 0.1, HZ), footL: V(0.24, 0.1, FZ), footR: V(-0.24, 0.1, FZ),
          elbowL: V(1, -0.2, -0.8), elbowR: V(-1, -0.2, -0.8), head: U.lerp(A.hd, B.hd, k) };
        void sy; void sz;
        break;
      }
      case 'superman': {
        const down = phase < 0.45 ? 0.5 - 0.5 * Math.cos(phase / 0.45 * Math.PI * 2 * 0.5 * 2) : 0;
        const air = phase >= 0.45 ? Math.sin((phase - 0.45) / 0.55 * Math.PI) : 0;
        s = U.lerp(1.0, 0.5, phase < 0.45 ? Math.sin(phase / 0.45 * Math.PI) : 0) + air * 0.9;
        pl = this.plank(s, 0.1 + air * 0.8, -1.15, 1.9, 1 / 1.9);
        if (air > 0.25) {
          P = { hip: pl.hip, pitch: Math.PI / 2 - 0.05, handL: V(0.35, s, pl.shoulderZ + 0.95), handR: V(-0.35, s, pl.shoulderZ + 0.95), footL: V(0.25, pl.hip.y, pl.hip.z - 1.0), footR: V(-0.25, pl.hip.y, pl.hip.z - 1.0), head: -1.2 };
          P.elbowL = V(0.3, 0, -1); P.elbowR = V(-0.3, 0, -1);
        } else {
          P = { hip: pl.hip, pitch: pl.pitch, handL: V(0.62, 0.1, pl.shoulderZ), handR: V(-0.62, 0.1, pl.shoulderZ), footL: V(0.22, 0.1 + air * 0.8, -1.15), footR: V(-0.22, 0.1 + air * 0.8, -1.15) };
        }
        void down;
        break;
      }
      case 'onearm': {
        s = U.lerp(1.0, 0.6, d);
        pl = this.plank(s, 0.1, -1.15, 1.9, 1 / 1.9);
        P = { hip: pl.hip, pitch: pl.pitch, roll: 0.12, handL: V(0.05, 0.1, pl.shoulderZ), handR: V(-0.4, pl.hip.y + 0.35, pl.hip.z + 0.1),
          footL: V(0.6, 0.1, -1.15), footR: V(-0.6, 0.1, -1.15), elbowL: V(1, -0.2, -0.4), elbowR: V(-1, 0, -1) };
        break;
      }
      case 'handstand': {
        s = U.lerp(0.95, 0.8, d);
        const hip = V(0, s + 0.9, -0.12);
        P = { hip, pitch: Math.PI - 0.12, handL: V(0.68, 0.1, 0.02), handR: V(-0.68, 0.1, 0.02),
          footL: V(0.2, hip.y + 1.0, hip.z - 0.15), footR: V(-0.2, hip.y + 1.0, hip.z - 0.15), elbowL: V(1, 0, 0.3), elbowR: V(-1, 0, 0.3), head: 0.4 };
        break;
      }
      case 'planche': case 'cosmic': {
        const cosmic = style === 'cosmic';
        s = U.lerp(0.95, 0.6, d) + (cosmic ? 0.25 + Math.sin(t * 3) * 0.05 : 0);
        const hip = V(0, s - 0.05, -0.35);
        const pitch = Math.PI / 2 - 0.03;
        const sz = hip.z + 0.9;
        P = { hip, pitch, handL: V(cosmic ? 0.02 : 0.55, cosmic ? s - 0.82 + 0.25 : 0.1, hip.z + 0.25), handR: V(cosmic ? -0.5 : -0.55, cosmic ? hip.y + 0.35 : 0.1, cosmic ? hip.z + 0.2 : hip.z + 0.25),
          footL: V(0.22, hip.y + 0.04, hip.z - 1.0), footR: V(-0.22, hip.y + 0.04, hip.z - 1.0), head: -1.0 };
        if (cosmic) { P.handL.y = 0.1 + 0.25; P.elbowR = V(-1, 0, -1); this.aura.visible = true; }
        void sz;
        break;
      }
      default: P = std(1.0, 0.5, 0.62);
    }
    this.applyPose(P);
    this.blob.visible = false;
    this.setFace(d > 0.55 ? 'effort' : 'happy');
    this.updateFace(dt);
    // ease from the standing pose into the exercise, then follow it exactly
    if (this.blendT < 0.6) this._blend(damp(10, dt));
    if (style === 'cosmic' || aura) {
      this.aura.visible = true;
      this.aura.position.set(0, 0.25, 0);
      this.aura.scale.setScalar(1 + Math.sin(t * 6) * 0.1);
      if (aura && aura !== 'rainbow') this.aura.material.color.setHex(aura).offsetHSL(0, 0, Math.sin(t * 5) * 0.08);
      else this.aura.material.color.setHSL((t * 0.3) % 1, 1, 0.6);
    } else this.aura.visible = false;
    return { events, depth: d };
  }
}
