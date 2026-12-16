/* =========================================================================
   CHARACTER — blocky player rig with walk / jump / hold / 20 push-up styles.
   Push-ups are solved with simple 2-bone IK so every style is data driven.
   ========================================================================= */
'use strict';

const DOWN = new THREE.Vector3(0, -1, 0);
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _q = new THREE.Quaternion();

class Character {
  constructor(scene, colors = {}) {
    const C = Object.assign({ skin: 0xffd0a6, shirt: 0xffffff, pants: 0x3d5afe, hair: 0x5a3a8a, shoes: 0x2b2b35 }, colors);
    const mat = c => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
    const box = (w, h, d, m, x, y, z, parent) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; b.receiveShadow = true; parent.add(b); return b; };
    this.mats = { skin: mat(C.skin), shirt: mat(C.shirt), pants: mat(C.pants), hair: mat(C.hair), shoes: mat(C.shoes), dark: mat(0x1d1d25), white: mat(0xffffff), mouth: mat(0x8a2b2b) };
    const M = this.mats;
    this.root = new THREE.Group(); scene.add(this.root);
    this.body = new THREE.Group(); this.root.add(this.body); this.body.position.y = 1.0;
    // torso (pivot at hips)
    box(0.9, 1.0, 0.5, M.shirt, 0, 0.5, 0, this.body);
    box(0.92, 0.2, 0.52, M.pants, 0, 0.08, 0, this.body);
    box(0.5, 0.35, 0.05, mat(0xffd23f), 0, 0.62, 0.26, this.body); // shirt logo
    // head
    this.head = new THREE.Group(); this.head.position.set(0, 1.0, 0); this.body.add(this.head);
    box(0.76, 0.76, 0.76, M.skin, 0, 0.42, 0, this.head);
    box(0.8, 0.22, 0.8, M.hair, 0, 0.84, 0, this.head);
    box(0.8, 0.4, 0.2, M.hair, 0, 0.6, -0.32, this.head);
    box(0.12, 0.14, 0.04, M.dark, -0.17, 0.48, 0.39, this.head);
    box(0.12, 0.14, 0.04, M.dark, 0.17, 0.48, 0.39, this.head);
    box(0.28, 0.07, 0.04, M.mouth, 0, 0.27, 0.39, this.head);
    // limbs: L = +x side, R = -x side
    const limb = (sx, y, upperLen, lowerLen, w, mUp, mLow, end) => {
      const up = new THREE.Group(); up.position.set(sx, y, 0); this.body.add(up);
      box(w, upperLen, w, mUp, 0, -upperLen / 2, 0, up);
      const low = new THREE.Group(); low.position.set(0, -upperLen, 0); up.add(low);
      box(w * 0.95, lowerLen, w * 0.95, mLow, 0, -lowerLen / 2, 0, low);
      const e = end(low, lowerLen);
      return { up, low, a: upperLen, b: lowerLen + 0.05, end: e };
    };
    this.armL = limb(0.6, 0.9, 0.46, 0.4, 0.26, M.shirt, M.skin, (p, l) => box(0.28, 0.2, 0.28, M.skin, 0, -l - 0.06, 0, p));
    this.armR = limb(-0.6, 0.9, 0.46, 0.4, 0.26, M.shirt, M.skin, (p, l) => box(0.28, 0.2, 0.28, M.skin, 0, -l - 0.06, 0, p));
    this.legL = limb(0.22, 0.0, 0.5, 0.42, 0.34, M.pants, M.pants, (p, l) => box(0.36, 0.14, 0.5, M.shoes, 0, -l - 0.04, 0.07, p));
    this.legR = limb(-0.22, 0.0, 0.5, 0.42, 0.34, M.pants, M.pants, (p, l) => box(0.36, 0.14, 0.5, M.shoes, 0, -l - 0.04, 0.07, p));
    // held egg (for drops)
    this.egg = null;
    // aura for special exercises
    this.aura = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.08, 6, 30), new THREE.MeshBasicMaterial({ color: 0x7ff6ff, transparent: true, opacity: 0.8 }));
    this.aura.rotation.x = Math.PI / 2; this.aura.visible = false; this.root.add(this.aura);
    this.walkPhase = 0; this.repPhase = 0; this.mode = 'idle';
    this.lastClap = 0; this.repIndex = 0;
  }

  resetLimbs() {
    [this.armL, this.armR, this.legL, this.legR].forEach(l => { l.up.quaternion.identity(); l.low.quaternion.identity(); });
    this.body.quaternion.identity(); this.body.position.set(0, 1.0, 0); this.head.rotation.set(0, 0, 0);
    this.aura.visible = false;
  }

  /* ----- simple FK poses ----- */
  poseLocomotion(dt, speed, grounded, vy, t) {
    this.resetLimbs();
    if (!grounded) {
      const up = vy > 0 ? 1 : 0.6;
      this.armL.up.rotation.set(0, 0, 2.4 * up); this.armR.up.rotation.set(0, 0, -2.4 * up);
      this.legL.up.rotation.x = -0.6; this.legL.low.rotation.x = 0.9; this.legR.up.rotation.x = 0.2; this.legR.low.rotation.x = 0.4;
      return;
    }
    if (speed > 0.5) {
      this.walkPhase += dt * (4 + speed * 0.9);
      const s = Math.sin(this.walkPhase), amp = Math.min(1, speed / 8) * 0.9;
      this.legL.up.rotation.x = -s * amp; this.legR.up.rotation.x = s * amp;
      this.legL.low.rotation.x = Math.max(0, s) * amp * 1.2; this.legR.low.rotation.x = Math.max(0, -s) * amp * 1.2;
      this.armL.up.rotation.x = s * amp * 0.9; this.armR.up.rotation.x = -s * amp * 0.9;
      this.armL.low.rotation.x = -0.4; this.armR.low.rotation.x = -0.4;
      this.armL.up.rotation.z = 0.08; this.armR.up.rotation.z = -0.08;
      this.body.position.y = 1.0 + Math.abs(Math.cos(this.walkPhase)) * 0.08;
      this.body.rotation.x = 0.06 * amp;
    } else {
      const b = Math.sin(t * 2.2);
      this.body.position.y = 1.0 + b * 0.015;
      this.armL.up.rotation.z = 0.1 + b * 0.03; this.armR.up.rotation.z = -0.1 - b * 0.03;
      this.head.rotation.x = b * 0.03;
    }
  }

  poseHold(t, lift = 1) {
    this.resetLimbs();
    const a = Math.PI - 0.25 * (1 - lift);
    this.armL.up.rotation.set(-a * lift, 0, 0.35); this.armR.up.rotation.set(-a * lift, 0, -0.35);
    this.armL.low.rotation.x = -0.3; this.armR.low.rotation.x = -0.3;
    this.body.position.y = 1.0 + Math.sin(t * 3) * 0.02;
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
      case 'clap': case 'clap2': case 'clap3': {
        const n = style === 'clap' ? 1 : style === 'clap2' ? 2 : 3;
        // first half: lower, second half: explode up and clap in the air
        const down = phase < 0.5 ? 0.5 - 0.5 * Math.cos(phase * Math.PI * 2) : 0;
        let air = 0;
        if (phase >= 0.5) air = Math.sin((phase - 0.5) / 0.5 * Math.PI);
        s = U.lerp(1.0, 0.5, down) + air * (0.18 + n * 0.07);
        pl = this.plank(s, 0.1, -1.15, 1.9, 1 / 1.9);
        let hx = 0.62, hy = 0.1;
        if (phase > 0.55 && phase < 0.95) {
          const k = (phase - 0.55) / 0.4;
          hx = 0.08 + 0.3 * Math.abs(Math.cos(k * Math.PI * n));
          hy = s - 0.6;
          const clapIdx = Math.floor(k * n + 0.5);
          if (clapIdx !== this.lastClap && clapIdx > 0 && clapIdx <= n) { this.lastClap = clapIdx; events.push('clap'); }
        } else this.lastClap = 0;
        P = { hip: pl.hip, pitch: pl.pitch, handL: V(hx, hy, pl.shoulderZ), handR: V(-hx, hy, pl.shoulderZ), footL: V(0.22, 0.1, -1.15), footR: V(-0.22, 0.1, -1.15) };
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
        // pike -> swoop low -> upward dog -> back
        const keys = [
          { hy: 1.0, hz: -0.6, sy: 0.75, hd: -0.2 },   // pike
          { hy: 0.55, hz: -0.1, sy: 0.4, hd: -0.9 },   // swoop
          { hy: 0.38, hz: 0.05, sy: 1.0, hd: -1.5 },   // up-dog
          { hy: 1.0, hz: -0.6, sy: 0.75, hd: -0.2 },
        ];
        const f = phase * 3, i0 = Math.min(2, Math.floor(f)), k = U.ease(f - i0);
        const A = keys[i0], B = keys[i0 + 1];
        const hy = U.lerp(A.hy, B.hy, k), hz = U.lerp(A.hz, B.hz, k), sy = U.lerp(A.sy, B.sy, k);
        const dy = U.clamp((sy - hy) / 0.9, -0.99, 0.99), dz = Math.sqrt(1 - dy * dy);
        const sz = hz + dz * 0.9;
        P = { hip: V(0, hy, hz), pitch: Math.atan2(dz, dy), handL: V(0.62, 0.1, sz + 0.05), handR: V(-0.62, 0.1, sz + 0.05), footL: V(0.22, 0.1, -1.1), footR: V(-0.22, 0.1, -1.1), head: U.lerp(A.hd, B.hd, k) };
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
    if (style === 'cosmic') {
      this.aura.visible = true;
      this.aura.position.set(0, 0.25, 0);
      this.aura.scale.setScalar(1 + Math.sin(t * 6) * 0.1);
      this.aura.material.color.setHSL((t * 0.3) % 1, 1, 0.6);
    }
    return { events, depth: d };
  }
}
