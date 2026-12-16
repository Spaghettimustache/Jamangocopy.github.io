/* =========================================================================
   PETS — procedural voxel pets merged into a single mesh each,
   hatch rolls, thumbnails for menus and following behaviour.
   ========================================================================= */
'use strict';

const PetFactory = {
  cache: {},
  thumbs: {},
  thumbRenderer: null,

  // Merge simple parts (geometry + transform + colour) into one vertex-coloured geometry
  merge(parts) {
    let total = 0;
    const geos = parts.map(p => {
      const g = (p.geo.index ? p.geo.toNonIndexed() : p.geo.clone());
      g.applyMatrix4(p.m);
      total += g.attributes.position.count;
      return { g, c: p.c, glow: p.glow };
    });
    const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3);
    let o = 0; const c = new THREE.Color();
    geos.forEach(({ g, c: hex }) => {
      const P = g.attributes.position.array, N = g.attributes.normal.array;
      pos.set(P, o * 3); nor.set(N, o * 3);
      c.setHex(hex);
      for (let i = 0; i < g.attributes.position.count; i++) { col[(o + i) * 3] = c.r; col[(o + i) * 3 + 1] = c.g; col[(o + i) * 3 + 2] = c.b; }
      o += g.attributes.position.count; g.dispose();
    });
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    out.computeBoundingSphere();
    return out;
  },

  geometry(id) {
    if (this.cache[id]) return this.cache[id];
    const p = PETS[id], f = new Set(p.f), parts = [];
    const add = (geo, c, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
      parts.push({ geo, m, c });
    };
    const B = GEO.box, S = GEO.ico1, Co = GEO.cone, Cy = GEO.cyl, O = GEO.octa;
    const C = p.c, A = p.a, white = 0xffffff, black = 0x1b1b22;
    let headY = 0.9, headZ = 0.45, headS = 0.62, eyeZ;
    const eyes = (hy, hz, hs, wide = 0.17) => {
      eyeZ = hz + hs / 2 + 0.01;
      [-1, 1].forEach(s => { add(B, white, s * wide, hy + 0.05, eyeZ, 0.17, 0.19, 0.04); add(B, black, s * wide, hy + 0.04, eyeZ + 0.02, 0.09, 0.12, 0.04); });
    };
    switch (p.t) {
      case 'quad': {
        const tall = f.has('tall') ? 1.25 : 1, low = f.has('low') ? 0.7 : 1;
        add(B, C, 0, 0.55 * low * tall, 0, 0.7, 0.55 * low, 1.0);
        [[-0.22, 0.32], [0.22, 0.32], [-0.22, -0.32], [0.22, -0.32]].forEach(([x, z]) => add(B, C, x, 0.18 * tall * low, z, 0.2, 0.38 * tall * low, 0.2));
        headY = 0.95 * low * tall; headZ = 0.55; headS = 0.6;
        add(B, C, 0, headY, headZ, headS, headS, headS);
        add(B, A, 0, headY - 0.12, headZ + headS / 2 + 0.06, 0.32, 0.22, 0.14);
        eyes(headY + 0.06, headZ, headS);
        break;
      }
      case 'hopper': {
        add(S, C, 0, 0.45, 0, 0.95, 0.85, 0.9);
        add(B, A, 0, 0.35, 0.38, 0.5, 0.4, 0.1);
        [-0.28, 0.28].forEach(x => add(B, C, x, 0.08, 0.2, 0.3, 0.16, 0.45));
        headY = 0.62; headZ = 0.12; headS = 0.6;
        eyes(0.62, 0.15, 0.6, 0.2);
        break;
      }
      case 'blob': {
        add(S, C, 0, 0.42, 0, 1.0, 0.8, 1.0);
        add(S, C, 0, 0.18, 0, 1.15, 0.35, 1.15);
        headY = 0.48; headZ = 0.12; headS = 0.75;
        eyes(0.5, 0.1, 0.75, 0.2);
        break;
      }
      case 'bird': {
        add(S, C, 0, 0.55, 0, 0.8, 0.95, 0.75);
        if (f.has('belly')) add(S, white, 0, 0.5, 0.2, 0.55, 0.7, 0.4);
        [-0.18, 0.18].forEach(x => add(B, 0xffa500, x, 0.06, 0.1, 0.16, 0.1, 0.3));
        headY = 0.8; headZ = 0.05; headS = 0.6;
        eyes(0.82, 0.05, 0.62, 0.16);
        break;
      }
      case 'bug': {
        add(S, C, 0, 0.42, -0.1, 0.85, 0.65, 0.95);
        add(S, C, 0, 0.5, 0.42, 0.55, 0.5, 0.5);
        [-1, 1].forEach(s => [-0.25, 0, 0.25].forEach(z => add(B, black, s * 0.42, 0.15, z, 0.3, 0.06, 0.06, 0, 0, s * 0.5)));
        headY = 0.5; headZ = 0.42; headS = 0.5;
        eyes(0.52, 0.42, 0.5, 0.14);
        break;
      }
      case 'fish': {
        const big = f.has('big') ? 1.3 : 1, tall = f.has('tall');
        if (tall) { add(B, C, 0, 0.7, 0, 0.5, 1.0, 0.5); add(B, C, 0, 0.25, -0.2, 0.35, 0.4, 0.35, 0.6); }
        else add(S, C, 0, 0.55, 0, 0.75 * big, 0.75 * big, 1.15 * big);
        add(Co, A, 0, 0.55, -0.75 * big, 0.6 * big, 0.5 * big, 0.2, Math.PI / 2, 0, 0);
        headY = tall ? 1.05 : 0.6; headZ = tall ? 0.12 : 0.25 * big; headS = tall ? 0.5 : 0.6 * big;
        if (tall) add(B, C, 0, headY, headZ + 0.1, 0.45, 0.4, 0.6);
        eyes(headY + 0.05, tall ? 0.18 : 0.18 * big, headS, 0.24 * (tall ? 0.8 : big));
        break;
      }
      case 'golem': {
        add(B, C, 0, 0.75, 0, 0.95, 0.85, 0.6);
        [-0.62, 0.62].forEach(x => add(B, C, x, 0.65, 0, 0.32, 0.8, 0.32));
        [-0.24, 0.24].forEach(x => add(B, C, x, 0.18, 0, 0.32, 0.36, 0.34));
        headY = 1.38; headZ = 0.02; headS = 0.55;
        add(B, C, 0, headY, headZ, headS, headS, headS);
        eyes(headY, headZ, headS, 0.14);
        break;
      }
      case 'fruit': {
        // rainbow mango: stacked coloured slices
        const cols = [0xff3b3b, 0xff8c00, 0xffd23f, 0x5fe06a, 0x3d9bff, 0x8a5cff, 0xff7af6];
        cols.forEach((c, i) => add(Cy, c, 0, 0.12 + i * 0.16, 0, 0.9 - Math.abs(i - 3) * 0.1, 0.17, 0.85 - Math.abs(i - 3) * 0.1));
        add(Cy, 0x6b4423, 0, 1.3, 0, 0.08, 0.25, 0.08);
        headY = 0.6; headZ = 0.05; headS = 0.8;
        eyes(0.62, 0.02, 0.86, 0.18);
        break;
      }
    }
    const hy = headY, hz = headZ, hs = headS;
    if (f.has('ears_long')) [-1, 1].forEach(s => { add(B, C, s * 0.15, hy + hs / 2 + 0.3, hz - 0.05, 0.14, 0.6, 0.1, 0, 0, s * -0.12); add(B, 0xffb0c8, s * 0.15, hy + hs / 2 + 0.3, hz, 0.07, 0.45, 0.04, 0, 0, s * -0.12); });
    if (f.has('ears_cat')) [-1, 1].forEach(s => add(Co, C, s * hs * 0.32, hy + hs / 2 + 0.12, hz, 0.22, 0.28, 0.16, 0, Math.PI / 4));
    if (f.has('ears_round')) [-1, 1].forEach(s => add(Cy, C, s * hs * 0.38, hy + hs / 2 + 0.05, hz, 0.24, 0.08, 0.24, Math.PI / 2));
    if (f.has('eyes_top')) [-1, 1].forEach(s => { add(S, C, s * 0.22, hy + hs / 2 + 0.05, hz, 0.28, 0.28, 0.28); add(B, black, s * 0.22, hy + hs / 2 + 0.07, hz + 0.13, 0.1, 0.12, 0.04); });
    if (f.has('leaf')) { add(Cy, 0x6b4423, 0, hy + hs / 2 + 0.1, hz, 0.05, 0.2, 0.05); add(S, 0x5fe06a, 0.14, hy + hs / 2 + 0.22, hz, 0.3, 0.08, 0.16, 0, 0, 0.4); }
    if (f.has('horn')) add(Co, p.t === 'quad' ? 0xffe14d : A, 0, hy + hs / 2 + 0.22, hz + hs * 0.25, 0.14, 0.5, 0.14, 0.35);
    if (f.has('horns')) [-1, 1].forEach(s => add(Co, A, s * hs * 0.3, hy + hs / 2 + 0.15, hz - 0.05, 0.12, 0.35, 0.12, -0.3, 0, s * -0.35));
    if (f.has('antlers')) [-1, 1].forEach(s => { add(B, 0x8a5a2b, s * 0.2, hy + hs / 2 + 0.25, hz, 0.06, 0.45, 0.06, 0, 0, s * -0.35); add(B, 0x8a5a2b, s * 0.36, hy + hs / 2 + 0.38, hz, 0.25, 0.06, 0.06); });
    if (f.has('antennae')) [-1, 1].forEach(s => { add(B, black, s * 0.12, hy + hs / 2 + 0.18, hz, 0.04, 0.35, 0.04, 0.2, 0, s * -0.3); add(S, A, s * 0.2, hy + hs / 2 + 0.36, hz + 0.05, 0.12, 0.12, 0.12); });
    if (f.has('nose_red')) add(S, 0xff3b3b, 0, hy - 0.08, hz + hs / 2 + 0.14, 0.15, 0.15, 0.15);
    if (f.has('beak')) add(Co, 0xffa500, 0, hy - 0.1, hz + hs / 2 + 0.1, 0.16, 0.22, 0.16, Math.PI / 2);
    if (f.has('crest')) [0, 1, 2].forEach(k => add(B, A, 0, hy + hs / 2 + 0.1 + k * 0.05, hz - 0.1 - k * 0.12, 0.08, 0.25, 0.12, -0.5));
    if (f.has('mane')) add(S, A, 0, hy, hz - 0.1, hs * 1.5, hs * 1.45, hs * 0.9);
    if (f.has('cap')) { add(S, A, 0, hy + hs / 2 + 0.1, hz - 0.03, hs * 1.4, hs * 0.55, hs * 1.4); [-1, 1].forEach(s => add(S, white, s * hs * 0.3, hy + hs / 2 + 0.25, hz + 0.1, 0.12, 0.08, 0.12)); }
    if (f.has('headdress')) { add(B, A, 0, hy + 0.05, hz - 0.1, hs * 1.25, hs * 0.9, hs * 0.9); add(B, 0xffd23f, 0, hy + hs / 2 + 0.05, hz, hs * 1.1, 0.1, hs * 1.1); }
    if (f.has('crown')) { add(Cy, 0xffd23f, 0, hy + hs / 2 + 0.1, hz, 0.4, 0.16, 0.4); [0, 1, 2, 3, 4].forEach(k => { const a = k / 5 * Math.PI * 2; add(Co, 0xffd23f, Math.sin(a) * 0.16, hy + hs / 2 + 0.25, hz + Math.cos(a) * 0.16, 0.08, 0.15, 0.08); }); }
    if (f.has('crown_fire')) [0, 1, 2, 3, 4].forEach(k => { const a = k / 5 * Math.PI * 2; add(Co, k % 2 ? 0xffd23f : 0xff3d00, Math.sin(a) * 0.18, hy + hs / 2 + 0.25, hz + Math.cos(a) * 0.18, 0.15, 0.4, 0.15); });
    if (f.has('halo')) add(GEO.torus, 0xfff17a, 0, hy + hs / 2 + 0.45, hz, 0.45, 0.45, 0.45, Math.PI / 2);
    if (f.has('tusks')) [-1, 1].forEach(s => add(Co, 0xffffff, s * 0.18, hy - 0.2, hz + hs / 2 + 0.05, 0.08, 0.22, 0.08, -0.5));
    if (f.has('wings') || f.has('wings_bat')) {
      const wc = f.has('wings_bat') ? A : (p.t === 'bird' ? C : A);
      [-1, 1].forEach(s => add(B, wc, s * 0.55, 0.85, -0.1, 0.75, 0.08, 0.5, 0, 0, s * 0.45));
    }
    if (f.has('tail')) add(B, C, 0, 0.6, -0.6, 0.14, 0.14, 0.55, -0.6);
    if (f.has('tail_thin')) add(B, A, 0, 0.35, -0.65, 0.06, 0.06, 0.6, -0.3);
    if (f.has('tail_fluffy')) { add(S, C, 0, 0.65, -0.65, 0.35, 0.35, 0.6, -0.5); add(S, white, 0, 0.82, -0.88, 0.22, 0.22, 0.25); }
    if (f.has('tail_long')) [0, 1, 2].forEach(k => add(B, k === 2 ? A : C, 0, 0.55 + k * 0.1, -0.55 - k * 0.3, 0.16, 0.16, 0.35, -0.3));
    if (f.has('spikes')) [0, 1, 2, 3].forEach(k => add(Co, A, 0, (p.t === 'blob' ? 0.85 : p.t === 'fish' ? 0.95 : 0.88) - k * 0.03, 0.3 - k * 0.25, 0.14, 0.25, 0.14));
    if (f.has('stripes')) [-0.15, 0.15].forEach(z => add(B, A, 0, p.t === 'bug' ? 0.43 : 0.6, z - (p.t === 'bug' ? 0.1 : 0), p.t === 'bug' ? 0.87 : 0.72, p.t === 'bug' ? 0.66 : 0.56, 0.1));
    if (f.has('shell')) { add(S, A, 0, 0.75, -0.2, 0.8, 0.8, 0.8); add(GEO.torus, 0xffffff, 0, 0.75, -0.2, 0.42, 0.42, 0.5, 0, Math.PI / 2); }
    if (f.has('shell_bug')) add(S, A, 0, 0.56, -0.15, 0.78, 0.48, 0.85);
    if (f.has('shell_turtle')) { add(S, A, 0, 0.62, -0.05, 1.0, 0.55, 1.2); add(S, 0x3f8f5a, 0, 0.82, -0.05, 0.55, 0.25, 0.7); }
    if (f.has('hump')) add(S, C, 0, 1.0, -0.1, 0.5, 0.45, 0.5);
    if (f.has('claws')) [-1, 1].forEach(s => add(B, C, s * 0.6, 0.45, 0.35, 0.3, 0.25, 0.35));
    if (f.has('fins')) [-1, 1].forEach(s => add(B, A, s * 0.42, 0.5, 0, 0.4, 0.06, 0.3, 0, 0, s * -0.4));
    if (f.has('tentacles')) for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; add(B, A, Math.sin(a) * 0.38, 0.05, Math.cos(a) * 0.38, 0.14, 0.4, 0.14, Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5); }
    if (f.has('crystals')) [[-0.25, -0.2], [0.2, -0.3], [0, 0.1]].forEach(([x, z]) => add(O, A, x, 1.0, z, 0.18, 0.4, 0.18));
    if (f.has('star') || f.has('stars')) [[-0.35, 0.9, 0], [0.35, 0.8, -0.2], [0, 1.05, -0.3]].forEach(([x, y, z]) => add(O, 0xfff17a, x, y, z, 0.15, 0.15, 0.15));
    if (f.has('drip')) [[-0.3, 0.25], [0.35, 0.1], [0.1, -0.35]].forEach(([x, z]) => add(S, A, x, 0.12, z, 0.2, 0.25, 0.2));
    if (f.has('cracks')) [[0.3, 0.9], [-0.25, 0.6], [0.1, 0.45]].forEach(([x, y]) => add(B, A, x, y, 0.31, 0.25, 0.06, 0.02, 0, 0, 0.6));
    if (f.has('aurora')) [0, 1, 2].forEach(k => add(B, [0x7affd6, 0x7ab8ff, 0xff7af6][k], (k - 1) * 0.25, 1.85, -0.15, 0.2, 0.5, 0.05, 0, 0, (k - 1) * 0.4));
    // mouth
    if (eyeZ !== undefined && !f.has('beak')) add(B, 0x5a1a2a, 0, hy - 0.14, eyeZ, 0.14, 0.05, 0.03);
    const geo = this.merge(parts);
    geo.computeBoundingBox();
    this.cache[id] = geo;
    return geo;
  },

  material(id) {
    const r = PETS[id].r;
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    if (r >= 5) m.emissive = new THREE.Color(r === 6 ? 0x442244 : 0x331111);
    return m;
  },

  // returns a Group (so we can bob/rotate it) containing the pet mesh and rarity effects
  create(id, scale = 1) {
    const p = PETS[id];
    const g = new THREE.Group();
    const m = new THREE.Mesh(this.geometry(id), this.material(id));
    m.castShadow = true;
    g.add(m); g.userData.mesh = m; g.userData.id = id;
    const sz = (p.r >= 4 ? 1.15 : 1) * (p.t === 'golem' ? 0.9 : 1) * scale;
    g.scale.setScalar(sz);
    if (p.r >= 4) {
      // sparkle orbit for legendary+
      const col = p.r === 6 ? 0xffffff : RARITIES[p.r].color === 'rainbow' ? 0xffffff : new THREE.Color(RARITIES[p.r].color).getHex();
      const spk = new THREE.Group();
      for (let k = 0; k < (p.r >= 5 ? 5 : 3); k++) {
        const s = new THREE.Mesh(GEO.octa, new THREE.MeshBasicMaterial({ color: col }));
        s.scale.setScalar(0.14); const a = k / 5 * Math.PI * 2; s.position.set(Math.sin(a) * 0.8, 0.6 + (k % 2) * 0.4, Math.cos(a) * 0.8); spk.add(s);
      }
      g.add(spk); g.userData.sparkles = spk;
    }
    return g;
  },

  animate(g, t, moving) {
    const id = g.userData.id, p = PETS[id];
    const m = g.userData.mesh;
    const floaty = p.t === 'bird' || p.t === 'fish' || p.f.includes('wings') || p.f.includes('float') || p.t === 'fruit';
    if (floaty) { m.position.y = 0.5 + Math.sin(t * 3 + id) * 0.15; m.rotation.z = Math.sin(t * 2 + id) * 0.08; }
    else if (moving) { m.position.y = Math.abs(Math.sin(t * 9 + id)) * 0.3; m.rotation.z = 0; }
    else { m.position.y = 0; m.scale.y = 1 + Math.sin(t * 3 + id) * 0.03; }
    if (g.userData.sparkles) g.userData.sparkles.rotation.y = t * 1.5;
    if (p.r === 6) m.material.emissive.setHSL((t * 0.25 + id * 0.1) % 1, 0.9, 0.25);
    else if (p.r === 5) m.material.emissive.setRGB(0.25 + Math.sin(t * 3) * 0.12, 0.05, 0.08);
  },

  thumb(id) {
    if (this.thumbs[id]) return this.thumbs[id];
    if (!this.thumbRenderer) {
      try {
        this.thumbRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
        this.thumbRenderer.setSize(128, 128); this.thumbRenderer.setPixelRatio(1);
        this.thumbRenderer.outputColorSpace = THREE.SRGBColorSpace;
        this.thumbScene = new THREE.Scene();
        this.thumbScene.add(new THREE.HemisphereLight(0xffffff, 0x777788, 1.6));
        const d = new THREE.DirectionalLight(0xffffff, 1.8); d.position.set(2, 3, 4); this.thumbScene.add(d);
        this.thumbCam = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
      } catch (e) { return ''; }
    }
    const g = this.create(id);
    if (g.userData.sparkles) g.remove(g.userData.sparkles);
    g.scale.setScalar(1);
    g.rotation.y = -0.55;
    this.thumbScene.add(g);
    const bb = this.geometry(id).boundingBox;
    const cy = (bb.max.y + bb.min.y) / 2, size = Math.max(bb.max.y - bb.min.y, bb.max.x - bb.min.x, bb.max.z - bb.min.z);
    this.thumbCam.position.set(0, cy + size * 0.35, size * 2.6);
    this.thumbCam.lookAt(0, cy, 0);
    this.thumbRenderer.render(this.thumbScene, this.thumbCam);
    const url = this.thumbRenderer.domElement.toDataURL();
    this.thumbScene.remove(g);
    g.userData.mesh.material.dispose();
    this.thumbs[id] = url;
    return url;
  },
};

/* Hatch roll: rarest first; each pet's chance = luck / odds. Common is the fallback. */
function rollPet(gardenIndex, luck) {
  const pool = GARDENS[gardenIndex].pets.slice().sort((a, b) => PETS[b].odds - PETS[a].odds);
  for (const id of pool) {
    const p = PETS[id];
    if (p.r === 0) continue;
    const chance = Math.min(0.92, luck / p.odds);
    if (Math.random() < chance) return id;
  }
  return pool[pool.length - 1];
}
