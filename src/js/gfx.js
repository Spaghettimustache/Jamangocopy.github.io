/* =========================================================================
   GFX — shared smooth geometry, procedural textures, materials and the
   instancing batcher used by every static model in the world.
   ========================================================================= */
'use strict';

/* ---------- seeded random so generated art is identical on every device ---------- */
function seeded(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

/* ---------- Rounded box (smooth edges, correct normals, box UVs) ---------- */
function roundedBox(w, h, d, r, seg = 2) {
  r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
  const n = seg * 2 + 1;
  const g = new THREE.BoxGeometry(1, 1, 1, n, n, n);
  const pos = g.attributes.position, nor = g.attributes.normal;
  const half = 0.5 / n;
  const box = new THREE.Vector3(w / 2 - r, h / 2 - r, d / 2 - r);
  const p = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    q.copy(p);
    q.x -= Math.sign(q.x) * half; q.y -= Math.sign(q.y) * half; q.z -= Math.sign(q.z) * half;
    q.normalize();
    pos.setXYZ(i, box.x * Math.sign(p.x) + q.x * r, box.y * Math.sign(p.y) + q.y * r, box.z * Math.sign(p.z) + q.z * r);
    nor.setXYZ(i, q.x, q.y, q.z);
  }
  g.computeBoundingSphere();
  return g;
}

/* ---------- smooth geometry library (unit sized; scale per instance) ---------- */
const GEO = {
  box: roundedBox(1, 1, 1, 0.12, 1),
  sharpBox: new THREE.BoxGeometry(1, 1, 1),
  sphere: new THREE.SphereGeometry(0.5, 20, 14),
  sphereLo: new THREE.SphereGeometry(0.5, 12, 9),
  sphereXs: new THREE.SphereGeometry(0.5, 8, 6),
  hemi: new THREE.SphereGeometry(0.5, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 18),
  cylLo: new THREE.CylinderGeometry(0.5, 0.5, 1, 10),
  cylT: new THREE.CylinderGeometry(0.34, 0.5, 1, 14),
  cone: new THREE.ConeGeometry(0.5, 1, 18),
  cone6: new THREE.ConeGeometry(0.5, 1, 6),
  prism: new THREE.CylinderGeometry(0.3, 0.5, 1, 6),
  torus: new THREE.TorusGeometry(0.5, 0.12, 10, 28),
  capsule: new THREE.CapsuleGeometry(0.5, 1, 6, 14),
  octa: new THREE.OctahedronGeometry(0.5, 0),
  ico: new THREE.IcosahedronGeometry(0.5, 0),
  ico1: new THREE.IcosahedronGeometry(0.5, 2),
  dodec: new THREE.DodecahedronGeometry(0.5, 1),
  leafBlade: (() => { // drooping palm leaf
    const g = new THREE.PlaneGeometry(1, 0.32, 8, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) + 0.5; p.setY(i, p.getY(i) * Math.sin(Math.PI * Math.min(1, x * 1.05 + 0.05)) * 1.3); p.setZ(i, -x * x * 0.55); p.setX(i, x); }
    g.computeVertexNormals(); return g;
  })(),
  rock: (() => { // smooth lumpy rock
    const g = new THREE.IcosahedronGeometry(0.5, 2); const p = g.attributes.position; const rnd = seeded(7);
    const map = {};
    for (let i = 0; i < p.count; i++) {
      const k = p.getX(i).toFixed(3) + p.getY(i).toFixed(3) + p.getZ(i).toFixed(3);
      const f = map[k] || (map[k] = 0.85 + rnd() * 0.25);
      p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * 0.8, p.getZ(i) * f);
    }
    g.computeVertexNormals(); return g;
  })(),
  egg: (() => {
    const pts = [];
    for (let i = 0; i <= 24; i++) { const t = i / 24, a = t * Math.PI; const r = Math.sin(a) * (0.5 - 0.1 * Math.cos(a)) * 0.82; pts.push(new THREE.Vector2(Math.max(0.0001, r), -Math.cos(a) * 0.62 + 0.62)); }
    return new THREE.LatheGeometry(pts, 26);
  })(),
  bowl: (() => {
    const pts = [[0, 0], [3.6, 0], [4.4, 0.2], [4.6, 0.9], [4.3, 1.05], [3.9, 0.95], [3.8, 0.4], [0, 0.4]].map(([x, y]) => new THREE.Vector2(x, y));
    return new THREE.LatheGeometry(pts, 40);
  })(),
};
const _rbCache = {};
function rbKey(w, h, d, r = 0.08, seg = 1) {
  const k = `rb_${w}_${h}_${d}_${r}_${seg}`;
  if (!GEO[k]) GEO[k] = roundedBox(w, h, d, r, seg);
  return k;
}

/* ---------- procedural textures (near-white so instance colours tint them) ---------- */
const TEX = {
  make(size, draw, repeat = 1) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const x = c.getContext('2d'); draw(x, size, seeded(size + draw.length));
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  },
  init() {
    const noiseFill = (x, s, rnd, base, n, amp, rMin, rMax) => {
      x.fillStyle = base; x.fillRect(0, 0, s, s);
      for (let i = 0; i < n; i++) {
        const v = Math.floor(255 - rnd() * amp), r = rMin + rnd() * (rMax - rMin);
        x.fillStyle = `rgba(${v},${v},${v},0.5)`; x.beginPath(); x.arc(rnd() * s, rnd() * s, r, 0, 7); x.fill();
      }
    };
    this.grass = this.make(256, (x, s, rnd) => {
      noiseFill(x, s, rnd, '#ececec', 900, 60, 2, 9);
      for (let i = 0; i < 1400; i++) { // blades
        const px = rnd() * s, py = rnd() * s, v = 200 + rnd() * 55 | 0;
        x.strokeStyle = `rgba(${v},${v},${v},0.7)`; x.lineWidth = 1.4; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (rnd() - 0.5) * 4, py - 4 - rnd() * 5); x.stroke();
      }
    });
    this.snow = this.make(256, (x, s, rnd) => { noiseFill(x, s, rnd, '#f6f6f6', 500, 26, 3, 14); for (let i = 0; i < 160; i++) { x.fillStyle = '#ffffff'; x.fillRect(rnd() * s, rnd() * s, 2, 2); } });
    this.sand = this.make(256, (x, s, rnd) => {
      noiseFill(x, s, rnd, '#efefef', 600, 34, 1, 4);
      x.strokeStyle = 'rgba(200,200,200,0.55)'; x.lineWidth = 3;
      for (let k = 0; k < 9; k++) { x.beginPath(); for (let i = 0; i <= s; i += 8) x.lineTo(i, k * s / 9 + Math.sin(i / s * Math.PI * 4 + k) * 6); x.stroke(); }
    });
    this.rock = this.make(256, (x, s, rnd) => {
      noiseFill(x, s, rnd, '#e2e2e2', 700, 70, 3, 16);
      x.strokeStyle = 'rgba(120,120,120,0.45)'; x.lineWidth = 2;
      for (let k = 0; k < 14; k++) { let px = rnd() * s, py = rnd() * s; x.beginPath(); x.moveTo(px, py); for (let i = 0; i < 5; i++) { px += (rnd() - 0.5) * 50; py += (rnd() - 0.5) * 50; x.lineTo(px, py); } x.stroke(); }
    });
    this.stone = this.make(256, (x, s, rnd) => { // cobble paving
      x.fillStyle = '#9a9a9a'; x.fillRect(0, 0, s, s);
      const cell = s / 4;
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
        const off = j % 2 ? cell / 2 : 0;
        for (const dx of [0, -s]) {
          const cx = i * cell + off + dx + cell / 2, cy = j * cell + cell / 2, v = 225 + rnd() * 30 | 0;
          x.fillStyle = `rgb(${v},${v},${v})`; x.beginPath();
          x.roundRect ? x.roundRect(cx - cell / 2 + 4, cy - cell / 2 + 4, cell - 8, cell - 8, 14) : x.rect(cx - cell / 2 + 4, cy - cell / 2 + 4, cell - 8, cell - 8);
          x.fill();
          x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(cx - cell / 2 + 10, cy - cell / 2 + 8, cell - 24, 4);
        }
      }
    });
    this.wood = this.make(128, (x, s, rnd) => {
      x.fillStyle = '#e8e8e8'; x.fillRect(0, 0, s, s);
      for (let i = 0; i < 40; i++) { const v = 190 + rnd() * 50 | 0, y = rnd() * s; x.strokeStyle = `rgba(${v},${v},${v},0.8)`; x.lineWidth = 1 + rnd() * 2; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(s / 3, y + (rnd() - 0.5) * 8, s * 2 / 3, y + (rnd() - 0.5) * 8, s, y); x.stroke(); }
      for (let i = 0; i < 3; i++) { x.strokeStyle = 'rgba(150,150,150,0.5)'; x.beginPath(); x.ellipse(rnd() * s, rnd() * s, 6, 3, 0, 0, 7); x.stroke(); }
    });
    this.bark = this.make(128, (x, s, rnd) => {
      x.fillStyle = '#dedede'; x.fillRect(0, 0, s, s);
      for (let i = 0; i < 60; i++) { const v = 150 + rnd() * 70 | 0, px = rnd() * s; x.strokeStyle = `rgba(${v},${v},${v},0.8)`; x.lineWidth = 1 + rnd() * 3; x.beginPath(); x.moveTo(px, 0); x.lineTo(px + (rnd() - 0.5) * 10, s); x.stroke(); }
    });
    this.leaf = this.make(128, (x, s, rnd) => noiseFill(x, s, rnd, '#eeeeee', 500, 55, 3, 9));
    this.soil = this.make(128, (x, s, rnd) => {
      noiseFill(x, s, rnd, '#d8d8d8', 300, 70, 1, 4);
      for (let k = 0; k < 4; k++) { const g = x.createLinearGradient(0, k * s / 4, 0, (k + 1) * s / 4); g.addColorStop(0, 'rgba(0,0,0,0.25)'); g.addColorStop(0.5, 'rgba(255,255,255,0.12)'); g.addColorStop(1, 'rgba(0,0,0,0.25)'); x.fillStyle = g; x.fillRect(0, k * s / 4, s, s / 4); }
    });
    this.soft = this.make(64, x => { // soft round particle
      const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,0.75)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    });
    this.star = this.make(64, x => {
      x.translate(32, 32); x.fillStyle = '#fff'; x.beginPath();
      for (let i = 0; i < 10; i++) { const r = i % 2 ? 11 : 30, a = i / 10 * Math.PI * 2 - Math.PI / 2; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      x.fill();
    });
    this.shadow = this.make(64, x => {
      const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,0.45)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    });
  },
  // world-space tiling copy of a texture
  tiled(base, rep) { const t = base.clone(); t.repeat.set(rep, rep); t.needsUpdate = true; return t; },
};

/* ---------- materials ---------- */
const MAT = {
  cache: {},
  // kind: std | wood | bark | stone | leaf | soil | glow | glass
  get(kind) {
    if (this.cache[kind]) return this.cache[kind];
    let m;
    const std = (o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: 0xffffff, roughness: 0.82, metalness: 0 }, o));
    switch (kind) {
      case 'wood': m = std({ map: TEX.wood, roughness: 0.85 }); break;
      case 'bark': m = std({ map: TEX.bark, roughness: 0.95 }); break;
      case 'stone': m = std({ map: TEX.rock, roughness: 0.9 }); break;
      case 'leaf': m = std({ map: TEX.leaf, roughness: 0.75 }); break;
      case 'soil': m = std({ map: TEX.soil, roughness: 1 }); break;
      case 'shiny': m = std({ roughness: 0.35, metalness: 0.1 }); break;
      case 'glow': m = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }); break;
      case 'glass': m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.55 }); break;
      default: m = std();
    }
    this.cache[kind] = m;
    return m;
  },
  solid(color, o = {}) { return new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.8, metalness: 0 }, o)); },
};

/* ---------- Batch: static parts -> one InstancedMesh per (region, geometry, material) ----------
   Each region (plaza, garden 0..7, outer sectors) gets its own meshes with a bounding sphere,
   so the GPU only draws (and shadows) what the camera can see.                          */
const Batch = {
  groups: null, region: 'misc', shadow: true,
  begin() { this.groups = {}; },
  setRegion(r, shadow = true, far = false) { this.region = r; this.shadow = shadow; this.far = far; },
  _m: new THREE.Matrix4(), _q: new THREE.Quaternion(), _e: new THREE.Euler(), _p: new THREE.Vector3(), _s: new THREE.Vector3(),
  add(geo, x, y, z, sx, sy, sz, rotY, color, mat = 'std') {
    return this.addRot(geo, x, y, z, sx, sy, sz, 0, rotY || 0, 0, color, mat);
  },
  addRot(geo, x, y, z, sx, sy, sz, rx, ry, rz, color, mat = 'std') {
    this.addM(geo, this._m.compose(this._p.set(x, y, z), this._q.setFromEuler(this._e.set(rx, ry, rz)), this._s.set(sx, sy, sz)), color, mat);
  },
  // automatic level of detail: small things get cheaper geometry and do not cast shadows
  LOD: { sphere: [[1.4, 'sphereLo'], [0.45, 'sphereXs']], sphereLo: [[0.45, 'sphereXs']], ico1: [[0.6, 'dodec']], cyl: [[0.5, 'cylLo']] },
  // add with an explicit matrix (used by composite models)
  addM(geo, m, color, mat = 'std') {
    if (mat === true) mat = 'glow';
    const size = m.getMaxScaleOnAxis();
    const lod = this.LOD[geo];
    if (lod) for (const [lim, alt] of lod) if (size < lim * (this.far ? 4 : 1)) geo = alt;
    const shadow = this.shadow && size >= 0.3;
    const key = this.region + '|' + geo + '|' + mat + '|' + (shadow ? 1 : 0);
    const g = this.groups[key] || (this.groups[key] = { geo, mat, shadow, mats: [], cols: [] });
    g.mats.push(m.clone()); g.cols.push(color);
  },
  end(scene) {
    const col = new THREE.Color();
    let n = 0;
    for (const key in this.groups) {
      const g = this.groups[key];
      const im = new THREE.InstancedMesh(GEO[g.geo], MAT.get(g.mat), g.mats.length);
      g.mats.forEach((m, i) => { im.setMatrixAt(i, m); im.setColorAt(i, col.setHex(g.cols[i])); });
      im.castShadow = g.shadow && g.mat !== 'glow'; im.receiveShadow = g.mat !== 'glow';
      im.computeBoundingSphere();
      scene.add(im); n++;
    }
    this.groups = null;
    return n;
  },
};

/* Model helper: a local transform stack so composite models can be placed/rotated as a unit */
class Placer {
  constructor(x, z, rotY = 0, y = 0, scale = 1) { this.base = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY, 0)), new THREE.Vector3(scale, scale, scale)); this.tmp = new THREE.Matrix4(); }
  part(geo, x, y, z, sx, sy, sz, color, mat = 'std', rx = 0, ry = 0, rz = 0) {
    this.tmp.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
    Batch.addM(geo, this.tmp.premultiply(this.base), color, mat);
    return this;
  }
}
