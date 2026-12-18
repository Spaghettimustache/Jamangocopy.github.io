/* =========================================================================
   PETS — smooth procedural pets. Each pet is a small rig:
     body (merged, vertex coloured) + blinking glossy eyes + animated legs, wings, tail and ears.
   Every body type moves differently (trot, hop, squish, waddle, scurry, swim, stomp, float)
   and every pet has a personality that picks its idle actions.
   ========================================================================= */
'use strict';

const PERSONALITIES = ['Playful', 'Sleepy', 'Proud', 'Shy', 'Hyper'];
const mixHex = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k).getHex();

const PetFactory = {
  cache: {}, thumbs: {}, thumbRenderer: null, G: null, _caps: {},

  geos() {
    if (this.G) return this.G;
    const star = new THREE.Shape();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.22 : 0.5, a = i / 10 * Math.PI * 2 + Math.PI / 2; star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    const starGeo = new THREE.ExtrudeGeometry(star, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 2, curveSegments: 4 });
    starGeo.translate(0, 0, -0.07);
    this.G = {
      s: new THREE.SphereGeometry(0.5, 18, 13), sl: new THREE.SphereGeometry(0.5, 10, 8),
      hemi: new THREE.SphereGeometry(0.5, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      cone: new THREE.ConeGeometry(0.5, 1, 14), tor: new THREE.TorusGeometry(0.5, 0.09, 8, 28),
      arc: new THREE.TorusGeometry(0.5, 0.16, 6, 14, Math.PI), oct: new THREE.OctahedronGeometry(0.5, 0),
      box: GEO.box, star: starGeo,
      rb: roundedBox(1, 1, 1, 0.3, 3),   // Roblox-style smooth block used for bodies, heads and limbs
    };
    return this.G;
  },
  // limb as a soft square post (blocky but smooth)
  post(r, L) { const k = 'p' + r + '_' + L; return this._caps[k] || (this._caps[k] = roundedBox(r * 2, Math.max(r * 2, L), r * 2, r * 0.7, 2)); },
  cap(r, L) { const k = r + '_' + L; return this._caps[k] || (this._caps[k] = new THREE.CapsuleGeometry(r, Math.max(0.01, L - 2 * r), 4, 10)); },

  // Merge parts (geometry + matrix + colour, or a per-vertex colour function) into one geometry
  merge(parts) {
    let total = 0;
    const geos = parts.map(p => {
      const g = (p.geo.index ? p.geo.toNonIndexed() : p.geo.clone());
      g.applyMatrix4(p.m);
      total += g.attributes.position.count;
      return { g, c: p.c, vc: p.vc };
    });
    const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3);
    let o = 0; const c = new THREE.Color();
    geos.forEach(({ g, c: hex, vc }) => {
      const P = g.attributes.position.array, N = g.attributes.normal.array, n = g.attributes.position.count;
      pos.set(P, o * 3); nor.set(N, o * 3);
      c.setHex(hex);
      for (let i = 0; i < n; i++) {
        if (vc) c.setHex(vc(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]));
        col[(o + i) * 3] = c.r; col[(o + i) * 3 + 1] = c.g; col[(o + i) * 3 + 2] = c.b;
      }
      o += n; g.dispose();
    });
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    out.computeBoundingSphere(); out.computeBoundingBox();
    return out;
  },

  /* ---------- model description ---------- */
  build(id) {
    if (this.cache[id]) return this.cache[id];
    const p = PETS[id], f = new Set(p.f), G = this.geos();
    const C = p.c, A = p.a, W = 0xffffff, K = 0x1b1b24, PINK = 0xffa3b8, GOLD = 0xffd23f;
    const light = mixHex(C, W, 0.5), dark = mixHex(C, 0x000000, 0.3);
    const bucket = (x = 0, y = 0, z = 0, side = 0) => ({ pivot: [x, y, z], side, parts: [] });
    const B = { main: bucket(), glow: bucket(), gem: bucket(), legs: [], wings: [], ears: [], tail: null, eyes: null, arms: [] };
    const _m = (x, y, z, sx, sy, sz, rx, ry, rz) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
    const add = (b, geo, c, x, y, z, sx, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0, vc) =>
      b.parts.push({ geo, c, vc, m: _m(x - b.pivot[0], y - b.pivot[1], z - b.pivot[2], sx, sy, sz, rx, ry, rz) });
    // Blocky-but-smooth: anything big enough to read as a body part becomes a rounded block;
    // eyes and tiny details stay round so faces keep their glossy look.
    const BLOCK = 0.86, R = (b) => b !== B.eyes;
    const S = (b, c, x, y, z, sx, sy, sz, rx, ry, rz) => {
      if (R(b) && Math.max(sx, sy, sz) >= 0.2 && Math.min(sx, sy, sz) >= 0.035) add(b, G.rb, c, x, y, z, sx * BLOCK, sy * BLOCK, sz * BLOCK, rx, ry, rz);
      else add(b, G.s, c, x, y, z, sx, sy, sz, rx, ry, rz);
    };
    // limb as a capsule between two points
    const limb = (b, c, x0, y0, z0, x1, y1, z1, r) => {
      const d = new THREE.Vector3(x1 - x0, y1 - y0, z1 - z0), L = d.length();
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
      const m = new THREE.Matrix4().compose(new THREE.Vector3((x0 + x1) / 2 - b.pivot[0], (y0 + y1) / 2 - b.pivot[1], (z0 + z1) / 2 - b.pivot[2]), q, new THREE.Vector3(1, 1, 1));
      b.parts.push({ geo: r >= 0.05 ? this.post(r * 0.95, L + r * 1.6) : this.cap(r, L + r * 2), c, m });
    };

    // per type: body, head (hy, hz, hs), eye placement, back line, tail pivot
    let hy, hz, hs, eye = { x: 0.15, y: 0, z: 0, s: 0.17 }, back, tailP, body, mouth = true, cheeks = true, eyesGlow = false;
    const big = f.has('big') ? 1.3 : 1;
    switch (p.t) {
      case 'quad': {
        const h = f.has('tall') ? 1.3 : 1, lo = f.has('low') ? 0.68 : 1;
        const legTop = 0.42 * h * lo, by = legTop + 0.12;
        body = { y: by, rx: 0.32, ry: 0.27 * lo, rz: 0.47, z: 0 };
        S(B.main, C, 0, by, 0, 0.64, 0.54 * lo, 0.94);
        S(B.main, light, 0, by - 0.07 * lo, 0.03, 0.5, 0.42 * lo, 0.74);                 // belly
        S(B.main, C, 0, by + 0.14, 0.3, 0.38, 0.44 * h, 0.38);                             // neck
        [[0.19, 0.27], [-0.19, 0.27], [0.19, -0.27], [-0.19, -0.27]].forEach(([x, z]) => {
          const L = bucket(x, legTop, z); limb(L, C, x, legTop, z, x, 0.12, z, 0.1);
          S(L, light, x, 0.06, z + 0.04, 0.22, 0.13, 0.27); B.legs.push(L);
        });
        hs = 0.64; hy = by + 0.32 * h + 0.06; hz = 0.42;
        S(B.main, C, 0, hy, hz, hs * 1.05, hs * 0.95, hs * 0.92);
        S(B.main, light, 0, hy - 0.11, hz + 0.24, 0.36, 0.25, 0.28);                     // muzzle
        if (!f.has('nose_red') && !f.has('beak')) S(B.main, K, 0, hy - 0.05, hz + 0.375, 0.11, 0.075, 0.07);
        eye = { x: 0.15, y: hy + 0.07, z: hz + 0.25, s: 0.16 };
        mouth = { y: hy - 0.15, z: hz + 0.36, s: 0.07 };
        back = { y: by + 0.25 * lo, z0: 0.18, z1: -0.32 };
        tailP = [0, by + 0.08, -0.44];
        break;
      }
      case 'hopper': {
        body = { y: 0.42, rx: 0.43, ry: 0.39, rz: 0.4, z: 0 };
        S(B.main, C, 0, 0.42, 0, 0.86, 0.78, 0.8);
        S(B.main, light, 0, 0.33, 0.2, 0.54, 0.46, 0.36);
        [-1, 1].forEach(s => {
          const L = bucket(s * 0.26, 0.2, -0.1);
          S(L, C, s * 0.3, 0.2, -0.1, 0.3, 0.32, 0.38);
          S(L, light, s * 0.29, 0.06, 0.05, 0.22, 0.12, 0.42); B.legs.push(L);
          S(B.main, light, s * 0.15, 0.08, 0.28, 0.16, 0.12, 0.18);                       // front paws
        });
        hs = 0.8; hy = 0.5; hz = 0.0;
        eye = { x: 0.17, y: 0.58, z: 0.33, s: 0.17 };
        mouth = { y: 0.44, z: 0.385, s: 0.07 };
        back = { y: 0.8, z0: 0.1, z1: -0.22 };
        tailP = [0, 0.3, -0.38];
        break;
      }
      case 'blob': {
        body = { y: 0.41, rx: 0.5, ry: 0.41, rz: 0.5, z: 0 };
        S(B.main, C, 0, 0.41, 0, 1.0, 0.82, 1.0);
        S(B.main, C, 0, 0.15, 0, 1.12, 0.3, 1.12);
        S(B.main, light, -0.2, 0.68, 0.22, 0.24, 0.13, 0.18, 0, 0, 0.4);                 // gloss highlight
        hs = 0.82; hy = 0.46; hz = 0.06;
        eye = { x: 0.19, y: 0.52, z: 0.42, s: 0.18 };
        mouth = { y: 0.38, z: 0.48, s: 0.08 };
        back = { y: 0.8, z0: 0.15, z1: -0.25 };
        tailP = [0, 0.3, -0.45];
        break;
      }
      case 'bird': {
        body = { y: 0.56, rx: 0.4, ry: 0.45, rz: 0.39, z: 0 };
        S(B.main, C, 0, 0.56, 0, 0.8, 0.9, 0.78);
        S(B.main, f.has('belly') ? W : light, 0, 0.5, 0.18, 0.56, 0.64, 0.42);
        [-1, 1].forEach(s => {
          const L = bucket(s * 0.15, 0.18, 0.02); limb(L, 0xffa52e, s * 0.15, 0.18, 0.02, s * 0.15, 0.05, 0.04, 0.035);
          S(L, 0xffa52e, s * 0.15, 0.03, 0.08, 0.17, 0.06, 0.24); B.legs.push(L);
          const big = f.has('wings') || f.has('wings_bat');
          const Wg = bucket(s * 0.37, 0.68, -0.02, s);
          S(Wg, f.has('wings_bat') ? A : (big ? mixHex(C, A, 0.3) : dark), s * (big ? 0.42 : 0.4), big ? 0.6 : 0.55, -0.04, big ? 0.6 : 0.14, big ? 0.1 : 0.48, big ? 0.42 : 0.36, 0, 0, s * (big ? -0.35 : 0.15));
          B.wings.push(Wg);
        });
        hs = 0.62; hy = 0.8; hz = 0.06;
        eye = { x: 0.15, y: 0.82, z: 0.34, s: 0.16 };
        mouth = false;
        back = { y: 1.0, z0: 0.05, z1: -0.25 };
        tailP = [0, 0.45, -0.34];
        if (!f.has('tail_long')) { B.tail = bucket(...tailP); S(B.tail, dark, 0, 0.5, -0.5, 0.32, 0.08, 0.36, 0.5); }
        if (!f.has('beak')) f.add('beak');
        break;
      }
      case 'bug': {
        body = { y: 0.42, rx: 0.39, ry: 0.3, rz: 0.44, z: -0.18 };
        S(B.main, C, 0, 0.42, -0.18, 0.78, 0.6, 0.88);
        S(B.main, C, 0, 0.44, 0.22, 0.5, 0.46, 0.46);
        hs = 0.52; hy = 0.53; hz = 0.42;
        S(B.main, C, 0, hy, hz, 0.54, 0.5, 0.5);
        const legC = mixHex(C, K, 0.65);
        [-1, 1].forEach(s => [0.26, 0.08, -0.12].forEach((z, i) => {
          const L = bucket(s * 0.2, 0.36, z, s); limb(L, legC, s * 0.2, 0.36, z, s * 0.48, 0.2, z + (i - 1) * 0.1, 0.035);
          limb(L, legC, s * 0.48, 0.2, z + (i - 1) * 0.1, s * 0.56, 0.03, z + (i - 1) * 0.15, 0.03); B.legs.push(L);
        }));
        eye = { x: 0.12, y: hy + 0.05, z: hz + 0.21, s: 0.14 };
        mouth = { y: hy - 0.1, z: hz + 0.24, s: 0.05 };
        back = { y: 0.72, z0: 0.0, z1: -0.4 };
        tailP = [0, 0.4, -0.6];
        if (f.has('wings')) [-1, 1].forEach(s => {
          const Wg = bucket(s * 0.12, 0.7, 0.05, s);
          S(Wg, 0xe6f6ff, s * 0.38, 0.86, -0.05, 0.56, 0.04, 0.32, 0, s * 0.4, s * -0.45);
          S(Wg, 0xd5ecff, s * 0.3, 0.78, -0.25, 0.38, 0.04, 0.22, 0, s * -0.3, s * -0.3);
          B.wings.push(Wg);
        });
        cheeks = false;
        break;
      }
      case 'fish': {
        if (f.has('tall')) { // seahorse
          body = { y: 0.75, rx: 0.25, ry: 0.47, rz: 0.25, z: 0 };
          S(B.main, C, 0, 0.75, 0, 0.5, 0.95, 0.52);
          S(B.main, light, 0, 0.72, 0.13, 0.32, 0.75, 0.3);
          hs = 0.46; hy = 1.22; hz = 0.1;
          S(B.main, C, 0, hy, hz, 0.46, 0.42, 0.56);
          limb(B.main, C, 0, hy - 0.05, hz + 0.2, 0, hy - 0.08, hz + 0.42, 0.07);
          eye = { x: 0.17, y: hy + 0.05, z: hz + 0.16, s: 0.13 };
          mouth = false;
          back = { y: 1.1, z0: -0.05, z1: -0.25 };
          tailP = [0, 0.32, -0.05];
          B.tail = bucket(...tailP); add(B.tail, G.tor, C, 0, 0.24, -0.12, 0.5, 0.5, 1.6, 0, Math.PI / 2, 0);
        } else {
          body = { y: 0.62, rx: 0.36 * big, ry: 0.38 * big, rz: 0.54 * big, z: 0 };
          S(B.main, C, 0, 0.62, 0, 0.72 * big, 0.76 * big, 1.08 * big);
          S(B.main, light, 0, 0.5, 0.06, 0.52 * big, 0.42 * big, 0.82 * big);
          add(B.main, G.cone, A, 0, 0.62 + 0.4 * big, -0.08, 0.08, 0.36 * big, 0.42 * big, -0.5, 0, 0);   // dorsal fin
          hs = 0.6 * big; hy = 0.68; hz = 0.24 * big;
          eye = { x: 0.24 * big, y: 0.72, z: 0.36 * big, s: 0.17 * big };
          mouth = { y: 0.56, z: 0.53 * big, s: 0.06 };
          back = { y: 0.62 + 0.36 * big, z0: 0.15, z1: -0.3 };
          tailP = [0, 0.62, -0.5 * big];
          B.tail = bucket(...tailP);
          [-1, 1].forEach(s => S(B.tail, A, 0, 0.62 + s * 0.17 * big, -0.5 * big - 0.2 * big, 0.07, 0.42 * big, 0.3 * big, s * 0.55));
          [-1, 1].forEach(s => { const Wg = bucket(s * 0.33 * big, 0.5, 0.1, s); S(Wg, A, s * 0.42 * big, 0.48, 0.02, 0.05, f.has('fins') ? 0.26 : 0.18, f.has('fins') ? 0.4 : 0.3, 0.5, 0, 0); B.wings.push(Wg); });
        }
        cheeks = false;
        break;
      }
      case 'golem': {
        body = { y: 0.8, rx: 0.48, ry: 0.4, rz: 0.31, z: 0 };
        add(B.main, G.box, C, 0, 0.8, 0, 0.96, 0.8, 0.62);
        add(B.main, G.box, dark, 0, 0.42, 0, 0.8, 0.24, 0.52);
        hs = 0.56; hy = 1.38; hz = 0.04;
        add(B.main, G.box, C, 0, hy, hz, 0.58, 0.52, 0.52);
        [-1, 1].forEach(s => {
          const L = bucket(s * 0.24, 0.42, 0); add(L, G.box, dark, s * 0.24, 0.2, 0, 0.32, 0.42, 0.36); B.legs.push(L);
          const Ar = bucket(s * 0.62, 1.08, 0, s); add(Ar, G.box, C, s * 0.64, 0.76, 0, 0.3, 0.72, 0.32); S(Ar, dark, s * 0.64, 0.36, 0.02, 0.36, 0.3, 0.36); B.arms.push(Ar);
          S(B.main, dark, s * 0.55, 1.12, 0, 0.36, 0.3, 0.38);                               // shoulder
        });
        eye = { x: 0.13, y: hy + 0.04, z: hz + 0.27, s: 0.12 };
        eyesGlow = true; mouth = false; cheeks = false;
        back = { y: 1.2, z0: 0.0, z1: -0.25 };
        tailP = [0, 0.7, -0.3];
        break;
      }
      case 'fruit': {
        body = { y: 0.62, rx: 0.45, ry: 0.5, rz: 0.4, z: 0 };
        const rb = (x, y) => new THREE.Color().setHSL(((y - 0.1) / 1.1 + 0.98) % 1, 0.85, 0.58).getHex();
        add(B.main, G.rb, 0, 0, 0.62, 0, 0.8, 0.9, 0.7, 0, 0, 0.12, rb);
        hs = 0.85; hy = 0.62; hz = 0.02;
        eye = { x: 0.17, y: 0.7, z: 0.35, s: 0.17 };
        mouth = { y: 0.55, z: 0.39, s: 0.07 };
        back = { y: 1.1, z0: 0, z1: 0 };
        tailP = [0, 0.5, -0.4];
        break;
      }
    }
    const top = hy + hs * 0.46;

    /* ----- features ----- */
    if (f.has('eyes_top')) { // frog style: eyes sit on bumps on top of the head
      [-1, 1].forEach(s => S(B.main, C, s * 0.2, top + 0.0, hz + 0.08, 0.3, 0.28, 0.28));
      eye = { x: 0.2, y: top + 0.04, z: hz + 0.2, s: 0.16 };
    }
    if (f.has('ears_long')) [-1, 1].forEach(s => {
      const E = bucket(s * 0.14, top - 0.04, hz - 0.04, s);
      add(E, this.cap(0.085, 0.6), C, s * 0.17, top + 0.24, hz - 0.06, 1, 1, 1, -0.1, 0, s * -0.15);
      S(E, PINK, s * 0.17, top + 0.24, hz - 0.0, 0.09, 0.42, 0.05, -0.1, 0, s * -0.15);
      B.ears.push(E);
    });
    if (f.has('ears_cat')) [-1, 1].forEach(s => {
      const E = bucket(s * hs * 0.3, top - 0.08, hz, s);
      add(E, G.cone, C, s * hs * 0.32, top + 0.07, hz - 0.02, 0.24, 0.3, 0.14, -0.1, 0, s * -0.28);
      add(E, G.cone, PINK, s * hs * 0.32, top + 0.05, hz + 0.02, 0.13, 0.2, 0.06, -0.1, 0, s * -0.28);
      B.ears.push(E);
    });
    if (f.has('ears_round')) [-1, 1].forEach(s => {
      const E = bucket(s * hs * 0.36, top - 0.06, hz - 0.02, s);
      S(E, C, s * hs * 0.4, top + 0.03, hz - 0.02, 0.26, 0.26, 0.1);
      S(E, PINK, s * hs * 0.4, top + 0.03, hz + 0.025, 0.15, 0.15, 0.04);
      B.ears.push(E);
    });
    if (f.has('leaf')) { limb(B.main, 0x6b4423, 0, top - 0.02, hz, 0.02, top + 0.16, hz, 0.025); S(B.main, 0x5fe06a, 0.13, top + 0.17, hz, 0.3, 0.06, 0.16, 0, 0, 0.35); }
    if (f.has('horn')) add(B.gem, G.cone, p.t === 'quad' ? GOLD : A, 0, top + 0.17, hz + hs * 0.24, 0.12, 0.46, 0.12, 0.4, 0, 0);
    if (f.has('horns')) [-1, 1].forEach(s => { add(B.main, G.cone, A, s * hs * 0.3, top + 0.1, hz - 0.04, 0.12, 0.34, 0.12, -0.35, 0, s * -0.45); });
    if (f.has('antlers')) [-1, 1].forEach(s => {
      const c = 0x9a6a3b, x0 = s * 0.17, y0 = top - 0.02;
      limb(B.main, c, x0, y0, hz, s * 0.32, y0 + 0.34, hz - 0.05, 0.035);
      limb(B.main, c, s * 0.25, y0 + 0.18, hz - 0.02, s * 0.12, y0 + 0.34, hz + 0.02, 0.03);
      limb(B.main, c, s * 0.32, y0 + 0.34, hz - 0.05, s * 0.44, y0 + 0.44, hz - 0.08, 0.03);
    });
    if (f.has('antennae')) [-1, 1].forEach(s => {
      const E = bucket(s * 0.1, top - 0.03, hz, s);
      limb(E, K, s * 0.1, top - 0.03, hz, s * 0.2, top + 0.3, hz + 0.08, 0.022);
      S(E, A, s * 0.2, top + 0.32, hz + 0.08, 0.12, 0.12, 0.12); B.ears.push(E);
    });
    if (f.has('nose_red')) S(B.main, 0xff3b3b, 0, hy - 0.06, hz + 0.38, 0.16, 0.15, 0.15);
    if (f.has('beak')) { add(B.main, G.cone, 0xffa52e, 0, eye.y - 0.11, eye.z + 0.06, 0.16, 0.22, 0.12, Math.PI / 2, 0, 0); }
    if (f.has('crest')) [0, 1, 2].forEach(k => S(B.main, A, 0, top + 0.06 + k * 0.03, hz - 0.02 - k * 0.12, 0.08, 0.3, 0.16, -0.45 - k * 0.2, 0, 0));
    if (f.has('mane')) for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; S(B.main, A, Math.cos(a) * hs * 0.5, hy + Math.sin(a) * hs * 0.48, hz - 0.12, 0.3, 0.3, 0.26); }
    if (f.has('cap')) {
      add(B.main, G.hemi, A, 0, top - 0.12, hz - 0.02, hs * 1.55, hs * 0.85, hs * 1.55);
      [[0, 0.16, 0.25], [0.28, 0.1, 0.05], [-0.25, 0.1, 0.1], [0.05, 0.22, -0.18], [-0.15, 0.13, -0.3]].forEach(([x, y, z]) => S(B.main, W, x * hs * 1.5, top - 0.12 + y * hs * 1.5 + 0.04, hz - 0.02 + z * hs * 1.5, 0.13, 0.06, 0.13));
    }
    if (f.has('headdress')) for (let k = 0; k < 5; k++) { const a = (k - 2) * 0.38; S(B.main, k % 2 ? GOLD : A, Math.sin(a) * 0.3, top + Math.cos(a) * 0.22, hz - 0.18, 0.16, 0.42, 0.06, 0, 0, -a); }
    if (f.has('crown')) { add(B.gem, G.tor, GOLD, 0, top + 0.06, hz, 0.42, 0.42, 0.42, Math.PI / 2, 0, 0); for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; add(B.gem, G.cone, GOLD, Math.sin(a) * 0.2, top + 0.15, hz + Math.cos(a) * 0.2, 0.09, 0.16, 0.09); S(B.gem, 0xff5b8a, Math.sin(a) * 0.2, top + 0.25, hz + Math.cos(a) * 0.2, 0.06, 0.06, 0.06); } }
    if (f.has('crown_fire')) for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; add(B.glow, G.cone, k % 2 ? 0xffd23f : 0xff5a1f, Math.sin(a) * 0.18, top + 0.18, hz + Math.cos(a) * 0.18, 0.14, k % 2 ? 0.3 : 0.42, 0.14); }
    if (f.has('halo')) add(B.glow, G.tor, 0xfff17a, 0, top + 0.32, hz, 0.46, 0.46, 0.46, Math.PI / 2, 0, 0);
    if (f.has('tusks')) [-1, 1].forEach(s => limb(B.main, W, s * 0.13, hy - 0.16, hz + 0.3, s * 0.18, hy - 0.02, hz + 0.44, 0.035));
    if ((f.has('wings') || f.has('wings_bat')) && p.t !== 'bird' && p.t !== 'bug') [-1, 1].forEach(s => {
      const bat = f.has('wings_bat'), wc = bat ? A : (p.r >= 4 ? mixHex(A, W, 0.3) : A);
      const Wg = bucket(s * 0.2, back.y - 0.06, (back.z0 + back.z1) / 2 + 0.05, s);
      const by = back.y - 0.02, bz = (back.z0 + back.z1) / 2;
      S(Wg, wc, s * 0.45, by + 0.14, bz, 0.62, 0.06, 0.36, 0, s * 0.15, s * -0.35);
      S(Wg, mixHex(wc, W, 0.25), s * 0.38, by + 0.05, bz - 0.12, 0.48, 0.05, 0.28, 0, s * -0.25, s * -0.25);
      S(Wg, mixHex(wc, W, 0.45), s * 0.3, by, bz + 0.08, 0.36, 0.05, 0.2, 0, s * 0.45, s * -0.2);
      B.wings.push(Wg);
    });
    // tails
    const tailBucket = () => B.tail || (B.tail = bucket(...tailP));
    if (f.has('tail')) { const T = tailBucket(); limb(T, C, tailP[0], tailP[1], tailP[2], 0, tailP[1] + 0.28, tailP[2] - 0.3, 0.075); S(T, light, 0, tailP[1] + 0.3, tailP[2] - 0.33, 0.16, 0.16, 0.16); }
    if (f.has('tail_thin')) { const T = tailBucket(); limb(T, mixHex(C, A, 0.5), tailP[0], tailP[1], tailP[2], 0, tailP[1] - 0.05, tailP[2] - 0.5, 0.03); S(T, A, 0, tailP[1] - 0.05, tailP[2] - 0.55, 0.14, 0.14, 0.18); }
    if (f.has('tail_fluffy')) { const T = tailBucket(); S(T, C, 0, tailP[1] + 0.12, tailP[2] - 0.22, 0.34, 0.34, 0.58, -0.6, 0, 0); S(T, W, 0, tailP[1] + 0.3, tailP[2] - 0.44, 0.24, 0.24, 0.26); }
    if (f.has('tail_long')) { const T = tailBucket(); [0, 1, 2, 3].forEach(k => S(T, k === 3 ? A : mixHex(C, A, k / 3), 0, tailP[1] + k * 0.05, tailP[2] - 0.1 - k * 0.2, 0.22 - k * 0.02, 0.1, 0.32, -0.25)); }
    if (p.t === 'hopper' && !B.tail) { const T = tailBucket(); S(T, W, 0, tailP[1], tailP[2] - 0.04, 0.22, 0.22, 0.2); }
    if (f.has('spikes')) [0, 1, 2, 3].forEach(k => { const z = U.lerp(back.z0, back.z1, k / 3); add(B.main, G.cone, A, 0, back.y + 0.06 - k * 0.02, z, 0.15, 0.24 - k * 0.02, 0.15, -0.3, 0, 0); });
    if (f.has('stripes')) [-0.14, 0.12].forEach(dz => S(B.main, A, 0, body.y, body.z + dz, body.rx * 2.04, body.ry * 2.04, 0.1));
    if (f.has('shell')) { add(B.main, G.tor, A, 0, 0.82, -0.18, 0.46, 0.46, 0.9, 0, Math.PI / 2, 0); S(B.main, mixHex(A, W, 0.3), 0, 0.82, -0.18, 0.5, 0.5, 0.34); S(B.main, A, 0, 0.82, -0.18, 0.2, 0.2, 0.38); }
    if (f.has('shell_bug')) [-1, 1].forEach(s => S(B.main, A, s * 0.19, 0.52, -0.2, 0.4, 0.42, 0.88, 0, 0, s * -0.12));
    if (f.has('shell_turtle')) {
      add(B.main, G.hemi, A, 0, body.y - 0.05, -0.04, 0.98, 0.62, 1.12);
      [[0, 0.26, 0], [0.22, 0.18, 0.18], [-0.22, 0.18, 0.18], [0.22, 0.18, -0.22], [-0.22, 0.18, -0.22]].forEach(([x, y, z]) => S(B.main, mixHex(A, W, 0.3), x, body.y - 0.05 + y, z - 0.04, 0.24, 0.08, 0.24));
    }
    if (f.has('hump')) S(B.main, C, 0, body.y + 0.25, -0.08, 0.46, 0.42, 0.5);
    if (f.has('claws')) [-1, 1].forEach(s => {
      const Ar = bucket(s * 0.3, 0.42, 0.3, s);
      limb(Ar, C, s * 0.3, 0.42, 0.3, s * 0.52, 0.42, 0.52, 0.06);
      S(Ar, A, s * 0.56, 0.45, 0.62, 0.26, 0.22, 0.3); add(Ar, G.cone, A, s * 0.6, 0.53, 0.78, 0.1, 0.22, 0.1, 1.2, 0, 0);
      B.arms.push(Ar);
    });
    if (f.has('tentacles')) for (let k = 0; k < 6; k++) {
      const a = k / 6 * Math.PI * 2 + 0.5, x = Math.sin(a) * 0.36, z = Math.cos(a) * 0.36;
      const L = bucket(x, 0.2, z); limb(L, A, x, 0.2, z, x * 1.25, 0.08, z * 1.25, 0.075); S(L, A, x * 1.35, 0.05, z * 1.35, 0.13, 0.11, 0.13); B.legs.push(L);
    }
    if (f.has('crystals')) [[-0.18, 0.05, 0.36], [0.16, -0.12, 0.3], [0, -0.3, 0.44]].forEach(([x, z, h]) => add(B.gem, G.oct, mixHex(A, 0xffffff, 0.2), x, back.y + h * 0.45, (back.z0 + back.z1) / 2 + z, 0.22, h * 1.35, 0.22, 0, 0.6, x));
    if (f.has('star')) add(B.glow, G.star, 0xfff17a, 0, top + 0.3, hz, 0.36, 0.36, 0.36);
    if (f.has('stars')) [[-0.45, 0.25, 0], [0.45, 0.1, -0.2], [0, 0.45, -0.35]].forEach(([x, y, z]) => add(B.glow, G.star, 0xfff17a, x, back.y + y, z, 0.2, 0.2, 0.2, 0, 0.3, x));
    if (f.has('drip')) [[-0.36, 0.25], [0.38, 0.08], [0.1, -0.4], [-0.15, 0.42]].forEach(([x, z]) => S(B.main, A, x, 0.1, z, 0.2, 0.28, 0.2));
    if (f.has('cracks')) [[0.2, 0.92, 0.6], [-0.22, 0.7, -0.5], [0.08, 0.55, 1.2], [-0.1, 1.38, 0.4]].forEach(([x, y, r]) => add(B.glow, G.box, A, x, y, (y > 1.2 ? hz + 0.265 : 0.315), 0.28, 0.04, 0.02, 0, 0, r));
    if (f.has('aurora')) [0x7affd6, 0x7ab8ff, 0xff7af6].forEach((c, k) => S(B.glow, c, (k - 1) * 0.26, top + 0.42 + (k % 2) * 0.08, hz - 0.1, 0.16, 0.5, 0.05, 0, 0, (k - 1) * 0.4));

    /* ----- face ----- */
    const E = B.eyes = bucket(0, eye.y, eye.z);
    [-1, 1].forEach(s => {
      const es = eye.s, x = s * eye.x, ry = s * 0.32;
      if (eyesGlow) { S(B.glow, mixHex(A, W, 0.4), x, eye.y, eye.z, es * 1.1, es * 0.8, es * 0.4); return; }
      S(E, W, x, eye.y, eye.z, es, es * 1.15, es * 0.6, 0, ry, 0);
      S(E, 0x2a1d3d, x + s * 0.004, eye.y - es * 0.08, eye.z + es * 0.22, es * 0.68, es * 0.82, es * 0.3, 0, ry, 0);
      S(E, W, x - s * es * 0.12, eye.y + es * 0.2, eye.z + es * 0.32, es * 0.28, es * 0.3, es * 0.12, 0, ry, 0);
      S(E, W, x + s * es * 0.12, eye.y - es * 0.22, eye.z + es * 0.33, es * 0.13, es * 0.13, es * 0.06, 0, ry, 0);
    });
    if (mouth) add(B.main, G.arc, 0x5a1a2a, 0, mouth.y, mouth.z, mouth.s, mouth.s, mouth.s * 0.7, 0, 0, Math.PI);
    if (cheeks && !eyesGlow) [-1, 1].forEach(s => S(B.main, PINK, s * (eye.x + 0.08), eye.y - 0.11, eye.z - 0.04, 0.1, 0.06, 0.05, 0, s * 0.5, 0));

    // merge buckets
    const mk = b => b && b.parts.length ? { pivot: b.pivot, side: b.side, geo: this.merge(b.parts) } : null;
    const out = {
      main: mk(B.main), glow: mk(B.glow), gem: mk(B.gem), eyes: mk(B.eyes), tail: mk(B.tail),
      legs: B.legs.map(mk), wings: B.wings.map(mk), ears: B.ears.map(mk), arms: B.arms.map(mk),
      floaty: p.t === 'fish' || p.t === 'fruit' || f.has('float') || ((f.has('wings') || f.has('wings_bat')) && p.t !== 'golem'),
      personality: PERSONALITIES[(id * 7 + 3) % 5],
    };
    this.cache[id] = out;
    return out;
  },

  _mat: {},
  material(id, v = 0) {
    const p = PETS[id];
    const rough = { blob: 0.22, fish: 0.32, golem: 0.85, fruit: 0.35, bug: 0.4 }[p.t] ?? 0.58;
    // Gold / Diamond variants: tinted, shiny and softly self-lit
    if (v === 1) return new THREE.MeshStandardMaterial({ color: 0xffc933, roughness: 0.25, metalness: 0.6, emissive: 0x6a4500, emissiveIntensity: 0.7 });
    if (v === 2) return new THREE.MeshStandardMaterial({ color: 0xc9f6ff, roughness: 0.06, metalness: 0.2, emissive: 0x1d6f8f, emissiveIntensity: 0.6 });
    if (p.r >= 5) return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: 0.05, emissive: 0x000000 });
    const k = 'b' + id;
    return this._mat[k] || (this._mat[k] = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: 0 }));
  },
  shared(kind) {
    if (this._mat[kind]) return this._mat[kind];
    let m;
    if (kind === 'eyes') m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0 });
    else if (kind === 'glow') m = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    else if (kind === 'gem') m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.35, emissive: 0x222222 });
    else if (kind === 'shadow') m = new THREE.MeshBasicMaterial({ map: TEX.shadow, transparent: true, depthWrite: false });
    return (this._mat[kind] = m);
  },

  // returns a Group (positioned/rotated by the game) containing the animated rig and rarity effects
  create(id, scale = 1, v = 0) {
    const p = PETS[id], spec = this.build(id);
    const g = new THREE.Group();
    const rig = new THREE.Group(); g.add(rig);
    const mat = this.material(id, v);
    const mesh = (part, m, parent, shadow = true) => {
      if (!part) return null;
      const piv = new THREE.Group(); piv.position.set(...part.pivot); parent.add(piv);
      const o = new THREE.Mesh(part.geo, m); o.castShadow = shadow; piv.add(o);
      piv.userData.side = part.side || 0;
      return piv;
    };
    const main = mesh(spec.main, mat, rig);
    mesh(spec.glow, this.shared('glow'), rig, false);
    mesh(spec.gem, this.shared('gem'), rig);
    const eyes = mesh(spec.eyes, this.shared('eyes'), rig, false);
    const legs = spec.legs.map(l => mesh(l, mat, rig));
    const wings = spec.wings.map(l => mesh(l, mat, rig));
    const ears = spec.ears.map(l => mesh(l, mat, rig));
    const arms = spec.arms.map(l => mesh(l, mat, rig));
    const tail = mesh(spec.tail, mat, rig);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), this.shared('shadow'));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.02; g.add(shadow);
    g.userData = { id, v, rig, main, mat, eyes, legs, wings, ears, arms, tail, shadow, floaty: spec.floaty, personality: spec.personality,
      mesh: main.children[0], lastT: null, blinkT: 1 + Math.random() * 3, act: null, actT: 0, nextAct: 2 + Math.random() * 4, ph: Math.random() * 6 };
    const sz = (p.r >= 11 ? 1.42 : p.r >= 7 ? 1.3 : p.r >= 4 ? 1.15 : 1) * (p.t === 'golem' ? 0.9 : 1) * scale;
    g.scale.setScalar(sz);
    if (p.r >= 4 || v) {
      // sparkle stars orbit legendary+ (and gold/diamond) pets; mythic+ also get a soft glow
      const col = v === 1 ? 0xffd34d : v === 2 ? 0x9ff0ff : RARITIES[p.r].color === 'rainbow' ? 0xffffff : new THREE.Color(RARITIES[p.r].color).getHex();
      const spk = new THREE.Group();
      const n = p.r >= 11 ? 12 : p.r >= 7 ? 9 : p.r >= 5 ? 6 : 4;
      for (let k = 0; k < n; k++) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.star, color: col, transparent: true, depthWrite: false, toneMapped: false }));
        s.scale.setScalar(0.22 + (k % 2) * 0.08); const a = k / n * Math.PI * 2;
        s.position.set(Math.sin(a) * 0.85, 0.5 + (k % 3) * 0.3, Math.cos(a) * 0.85); spk.add(s);
      }
      if (p.r >= 5 || v === 2) {
        const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.soft, color: col, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
        glow.scale.setScalar(p.r >= 11 ? 3.6 : p.r >= 7 ? 3 : 2.2); glow.position.y = 0.6; spk.add(glow); g.userData.glow = glow;
      }
      g.add(spk); g.userData.sparkles = spk;
    }
    return g;
  },

  /* ---------- animation: movement style per body type + personality idle actions ---------- */
  animate(g, t, moving) {
    const u = g.userData, p = PETS[u.id];
    const dt = u.lastT === null ? 0 : U.clamp(t - u.lastT, 0, 0.1); u.lastT = t;
    const pers = u.personality, sf = pers === 'Hyper' ? 1.35 : pers === 'Sleepy' ? 0.75 : 1;
    const rig = u.rig;
    rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); rig.scale.set(1, 1, 1);
    u.legs.forEach(l => l.rotation.set(0, 0, 0)); u.arms.forEach(l => l.rotation.set(0, 0, 0));
    let lift = 0;
    const wingFlap = (amp, speed, base = 0) => u.wings.forEach(w => { w.rotation.set(0, 0, w.userData.side * (base + Math.sin(t * speed) * amp)); });
    if (u.floaty) {
      lift = 0.42 + Math.sin(t * 2.2 * sf + u.id) * 0.12;
      rig.rotation.z = Math.sin(t * 1.6 + u.id) * 0.07;
      if (moving) rig.rotation.x = 0.22;
      if (p.t === 'fish') { rig.rotation.y = Math.sin(t * (moving ? 9 : 4)) * 0.12; u.wings.forEach(w => w.rotation.set(Math.sin(t * 8 + w.userData.side) * 0.5, 0, 0)); }
      else wingFlap(0.55, moving ? 20 : 13, 0.1);
      u.legs.forEach((l, i) => l.rotation.x = Math.sin(t * 3 + i) * 0.25 + (moving ? 0.4 : 0));
    }
    if (moving) {
      u.ph += dt * sf;
      const ph = u.ph;
      switch (p.t) {
        case 'quad': {
          const s = Math.sin(ph * 14);
          if (!u.floaty) { u.legs.forEach((l, i) => l.rotation.x = (i === 0 || i === 3 ? s : -s) * 0.75); lift = Math.abs(s) * 0.07; rig.rotation.x = Math.sin(ph * 28) * 0.03; }
          break;
        }
        case 'hopper': {
          const k = (ph * 2.4) % 1, hop = Math.sin(k * Math.PI);
          lift = hop * 0.5;
          const sq = k < 0.12 || k > 0.92 ? 0.85 : 1.08;
          rig.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
          rig.rotation.x = (k - 0.5) * -0.4;
          u.legs.forEach(l => l.rotation.x = hop > 0.3 ? 0.7 : 0);
          break;
        }
        case 'blob': {
          if (u.floaty) break;
          const s = Math.sin(ph * 9);
          rig.scale.set(1 - s * 0.1, 1 + s * 0.17, 1 - s * 0.1); lift = Math.max(0, s) * 0.12;
          u.legs.forEach((l, i) => l.rotation.x = Math.sin(t * 8 + i) * 0.4);
          break;
        }
        case 'bird': {
          if (u.floaty) break;
          const s = Math.sin(ph * 13);
          rig.rotation.z = s * 0.15; lift = Math.abs(s) * 0.05;
          u.legs.forEach((l, i) => l.rotation.x = (i ? s : -s) * 0.6);
          wingFlap(0.25, 26, 0.25);
          break;
        }
        case 'bug': {
          const s = ph * 24;
          u.legs.forEach((l, i) => l.rotation.set(Math.sin(s + (i % 2) * Math.PI + (i > 2 ? Math.PI : 0)) * 0.5, 0, 0));
          if (!u.floaty) lift = Math.abs(Math.sin(s)) * 0.03;
          break;
        }
        case 'golem': {
          const s = Math.sin(ph * 7);
          u.legs.forEach((l, i) => l.rotation.x = (i ? s : -s) * 0.55);
          u.arms.forEach((a, i) => a.rotation.x = (i ? -s : s) * 0.5);
          rig.rotation.z = s * 0.09; lift = Math.abs(Math.cos(ph * 7)) * 0.06;
          break;
        }
      }
      u.act = null;
    } else {
      // idle breathing + personality actions
      const br = Math.sin(t * 2.4 * sf + u.id);
      rig.scale.set(1 - br * 0.012, 1 + br * 0.028, 1 - br * 0.012);
      if (!u.floaty && p.t === 'bird') wingFlap(0.04, 3, 0.02);
      u.nextAct -= dt;
      if (!u.act && u.nextAct <= 0) {
        const pool = { Playful: ['hop', 'spin', 'wiggle', 'look'], Sleepy: ['doze', 'doze', 'look'], Proud: ['puff', 'look', 'hop'], Shy: ['duck', 'look', 'duck'], Hyper: ['hop', 'spin', 'wiggle', 'hop'] }[pers];
        u.act = U.pick(pool); u.actT = 0; u.actDur = u.act === 'doze' ? 3.5 : u.act === 'spin' ? 1.0 : 1.3; u.actSide = Math.random() < 0.5 ? -1 : 1;
      }
      if (u.act) {
        u.actT += dt; const k = Math.min(1, u.actT / u.actDur), e = Math.sin(k * Math.PI);
        switch (u.act) {
          case 'hop': { const h = Math.max(0, Math.sin(k * Math.PI * 2)) ; lift += h * 0.45; const sq = h < 0.1 ? 0.9 : 1.06; rig.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq)); break; }
          case 'spin': rig.rotation.y = U.ease(k) * Math.PI * 2; lift += e * 0.25; break;
          case 'wiggle': rig.rotation.z = Math.sin(k * Math.PI * 8) * 0.22 * (1 - k); break;
          case 'look': rig.rotation.y = e * 0.65 * u.actSide; break;
          case 'puff': rig.scale.multiplyScalar(1 + e * 0.12); rig.rotation.x = -e * 0.15; break;
          case 'duck': rig.scale.y *= 1 - e * 0.18; rig.rotation.x = e * 0.25; break;
          case 'doze': rig.rotation.x = e * 0.14; rig.rotation.z = e * 0.06; break;
        }
        if (k >= 1) { u.act = null; u.nextAct = (pers === 'Hyper' ? 1.5 : 3) + Math.random() * 4; }
      }
    }
    rig.position.y = lift;
    // tail wag, ear bounce, blink
    if (u.tail) { if (p.t === 'fish') u.tail.rotation.set(0, Math.sin(t * (moving ? 14 : 6)) * 0.5, 0); else u.tail.rotation.set(0, Math.sin(t * (moving ? 16 : 5) * sf) * (moving ? 0.5 : 0.3), 0); }
    u.ears.forEach(e => e.rotation.set(-lift * 0.6 + Math.sin(t * 3 + e.userData.side) * 0.04, 0, e.userData.side * Math.max(0, Math.sin(t * 0.7 + u.id) - 0.9) * 2));
    if (u.eyes) {
      u.blinkT -= dt;
      let ey = u.blinkT < 0.12 ? Math.max(0.1, Math.abs(u.blinkT - 0.06) / 0.06) : 1;
      if (u.blinkT < 0) u.blinkT = 1.8 + Math.random() * 3.5;
      if (u.act === 'doze') ey = 0.1;
      u.eyes.scale.y = ey;
    }
    // contact shadow
    u.shadow.scale.setScalar(Math.max(0.4, 1 - lift * 0.6));
    u.shadow.material.opacity = 1;
    if (u.sparkles) { u.sparkles.rotation.y = t * 1.5; u.sparkles.children.forEach((s, i) => { if (s !== u.glow) s.material.rotation = t * 2 + i; }); }
    if (u.glow) u.glow.material.opacity = 0.28 + Math.sin(t * 3) * 0.1;
    if (u.v) { if (u.v === 2) u.mat.emissive.setHSL(0.53 + Math.sin(t * 2) * 0.04, 0.8, 0.1 + Math.sin(t * 4) * 0.04); }
    else if (p.r === 13) { const h = (t * 0.35 + u.id * 0.07) % 1; u.mat.emissive.setHSL(h, 1, 0.2 + Math.sin(t * 4) * 0.05); if (u.glow) u.glow.material.color.setHSL((h + 0.5) % 1, 1, 0.7); }
    else if (p.r === 12) { const k = 0.5 + Math.sin(t * 3) * 0.5; u.mat.emissive.setRGB(0.22 + k * 0.12, 0.02, 0.2 + k * 0.12); if (u.glow) u.glow.material.color.setHSL(0.86 + Math.sin(t * 1.3) * 0.04, 1, 0.6); }
    else if (p.r === 11) { const k = 0.5 + Math.sin(t * 2.5) * 0.5; u.mat.emissive.setRGB(0.02, 0.14 + k * 0.1, 0.08 + k * 0.05); if (u.glow) u.glow.material.color.setHSL(0.42, 1, 0.55 + k * 0.1); }
    else if (p.r === 10) { const k = 0.5 + Math.sin(t * 2.2) * 0.5; u.mat.emissive.setRGB(0.12 + k * 0.1, 0.08 + k * 0.07, 0.0); if (u.glow) u.glow.material.color.setHSL(0.11, 1, 0.5 + k * 0.12); }
    else if (p.r === 9) { u.mat.emissive.setHSL(0.5 + Math.sin(t * 1.5) * 0.08, 1, 0.16 + Math.sin(t * 3) * 0.06); if (u.glow) u.glow.material.color.setHSL(0.5 + Math.sin(t) * 0.1, 1, 0.75); }
    else if (p.r === 8) { u.mat.emissive.setHSL(0.72 + Math.sin(t * 0.8) * 0.12, 1, 0.14); if (u.glow) u.glow.material.color.setHSL(0.72 + Math.sin(t * 0.8) * 0.12, 1, 0.6); }
    else if (p.r === 7) u.mat.emissive.setRGB(0.3 + Math.sin(t * 4) * 0.12, 0.06, 0.02);
    else if (p.r === 6) { u.mat.emissive.setHSL((t * 0.25 + u.id * 0.1) % 1, 0.9, 0.18); if (u.glow) u.glow.material.color.setHSL((t * 0.25) % 1, 1, 0.6); }
    else if (p.r === 5) u.mat.emissive.setRGB(0.18 + Math.sin(t * 3) * 0.08, 0.04, 0.06);
  },

  thumb(id, v = 0) {
    const key = v ? id + '_' + v : id;
    if (this.thumbs[key]) return this.thumbs[key];
    if (!this.thumbRenderer) {
      try {
        this.thumbRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
        this.thumbRenderer.setSize(128, 128); this.thumbRenderer.setPixelRatio(1);
        this.thumbRenderer.outputColorSpace = THREE.SRGBColorSpace;
        this.thumbRenderer.toneMapping = THREE.ACESFilmicToneMapping; this.thumbRenderer.toneMappingExposure = 1.15;
        this.thumbScene = new THREE.Scene();
        this.thumbScene.add(new THREE.HemisphereLight(0xffffff, 0x8a8aa0, 1.7));
        const d = new THREE.DirectionalLight(0xffffff, 2.2); d.position.set(2, 3, 4); this.thumbScene.add(d);
        this.thumbCam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
      } catch (e) { return ''; }
    }
    const g = this.create(id, 1, v);
    const u = g.userData;
    this.animate(g, 0.6, false);
    if (u.sparkles) g.remove(u.sparkles);
    g.remove(u.shadow);
    g.scale.setScalar(1);
    g.rotation.y = -0.5;
    this.thumbScene.add(g);
    g.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(u.rig);
    const cy = (bb.max.y + bb.min.y) / 2, size = Math.max(bb.max.y - bb.min.y, bb.max.x - bb.min.x, bb.max.z - bb.min.z);
    this.thumbCam.position.set(0, cy + size * 0.35, size * 2.5);
    this.thumbCam.lookAt(0, cy, 0);
    this.thumbRenderer.render(this.thumbScene, this.thumbCam);
    const url = this.thumbRenderer.domElement.toDataURL();
    this.thumbScene.remove(g);
    if (PETS[id].r >= 5 || v) u.mat.dispose();
    this.thumbs[key] = url;
    return url;
  },
};

/* Hatch roll: rarest first; each pet's chance = luck / odds. Common is the fallback. */
function rollPet(gardenIndex, luck) {
  const pool = GARDENS[gardenIndex].pets.slice().sort((a, b) => PETS[b].odds - PETS[a].odds);
  for (const id of pool) {
    const p = PETS[id];
    if (p.r === 0) continue;
    const chance = Math.min(0.6, luck / p.odds);              // even huge luck is never a sure thing
    if (Math.random() < chance) return id;
  }
  return pool[pool.length - 1];
}
