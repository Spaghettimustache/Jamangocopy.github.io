/* =========================================================================
   WORLD — renderer, lights, sky, plaza and the 8 gardens.
   Static scenery goes through Batch (InstancedMesh) to keep draw calls low.
   ========================================================================= */
'use strict';

const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 7),
  cylT: new THREE.CylinderGeometry(0.32, 0.5, 1, 6),
  cone: new THREE.ConeGeometry(0.5, 1, 7),
  ico: new THREE.IcosahedronGeometry(0.5, 0),
  ico1: new THREE.IcosahedronGeometry(0.5, 1),
  dodec: new THREE.DodecahedronGeometry(0.5, 0),
  octa: new THREE.OctahedronGeometry(0.5, 0),
  torus: new THREE.TorusGeometry(0.5, 0.12, 5, 14),
};
GEO.box.translate(0, 0, 0);

const World = {
  scene: null, renderer: null, camera: null, sun: null, hemi: null,
  gardens: [], colliders: [], rings: [], animated: [], clouds: [],
  boardCanvas: null, boardTex: null,

  init(canvas) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.outputColorSpace = THREE.SRGBColorSpace;
    const s = this.scene = new THREE.Scene();
    s.fog = new THREE.Fog(0xbfe3ff, 90, 230);
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.1, 600);

    this.hemi = new THREE.HemisphereLight(0xdff2ff, 0x6c8a4a, 1.25);
    s.add(this.hemi);
    const sun = this.sun = new THREE.DirectionalLight(0xfff3dc, 2.1);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera; sc.left = -40; sc.right = 40; sc.top = 40; sc.bottom = -40; sc.near = 1; sc.far = 160;
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
    s.add(sun); s.add(sun.target);
    s.add(new THREE.AmbientLight(0xffffff, 0.25));

    this.buildSky();
    Batch.begin();
    this.buildGround();
    this.buildPlaza();
    for (let i = 0; i < GARDENS.length; i++) this.buildGarden(i);
    this.buildOuterRing();
    Batch.end(s);
  },

  resize(w, h) { this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); },

  setQuality(q, shadows) {
    this.renderer.setPixelRatio(q === 'low' ? 0.75 : q === 'medium' ? Math.min(window.devicePixelRatio || 1, 1.25) : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !!shadows;
    this.sun.castShadow = !!shadows;
    this.scene.traverse(o => { if (o.material) { const m = Array.isArray(o.material) ? o.material : [o.material]; m.forEach(mm => mm.needsUpdate = true); } });
  },

  /* ---------- helpers ---------- */
  mat(color, opts = {}) { return new THREE.MeshLambertMaterial(Object.assign({ color, flatShading: true }, opts)); },
  mesh(geo, color, x, y, z, sx = 1, sy = 1, sz = 1, parent) {
    const m = new THREE.Mesh(geo, color.isMaterial ? color : this.mat(color));
    m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; m.receiveShadow = true;
    (parent || this.scene).add(m); return m;
  },
  // local garden coordinates -> world. +z points toward the plaza (the gate)
  gl(g, x, z, y = 0) { return new THREE.Vector3(g.cx + g.rx * x + g.fx * z, y, g.cz + g.rz * x + g.fz * z); },
  textSprite(lines, opts = {}) {
    const c = document.createElement('canvas'); const w = opts.w || 512, h = opts.h || 160; c.width = w; c.height = h;
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
    sp.userData.canvas = c; sp.userData.tex = t; sp.userData.opts = opts;
    this.drawSprite(sp, lines);
    sp.scale.set((opts.scale || 6), (opts.scale || 6) * h / w, 1);
    return sp;
  },
  drawSprite(sp, lines) {
    const c = sp.userData.canvas, x = c.getContext('2d'), o = sp.userData.opts;
    x.clearRect(0, 0, c.width, c.height);
    if (o.bg !== false) {
      x.fillStyle = o.bg || 'rgba(20,24,40,0.72)';
      const r = 28; x.beginPath(); x.roundRect ? x.roundRect(6, 6, c.width - 12, c.height - 12, r) : x.rect(6, 6, c.width - 12, c.height - 12); x.fill();
    }
    x.textAlign = 'center'; x.textBaseline = 'middle';
    const n = lines.length;
    lines.forEach((ln, i) => {
      const size = ln.size || (i === 0 ? 54 : 40);
      x.font = `900 ${size}px "Trebuchet MS", "Arial Rounded MT Bold", Arial, sans-serif`;
      x.lineWidth = 9; x.strokeStyle = 'rgba(0,0,0,0.75)';
      const y = c.height * (i + 0.5) / n;
      x.strokeText(ln.t, c.width / 2, y); x.fillStyle = ln.c || '#fff'; x.fillText(ln.t, c.width / 2, y);
    });
    sp.userData.tex.needsUpdate = true;
  },
  addCollider(x, z, r) { this.colliders.push({ x, z, r }); },

  /* ---------- sky ---------- */
  buildSky() {
    const geo = new THREE.SphereGeometry(400, 24, 12);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color(0x3f9cff) }, bottom: { value: new THREE.Color(0xd8f0ff) } },
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = clamp(normalize(vP).y*1.4+0.15,0.0,1.0); gl_FragColor = vec4(mix(bottom, top, h),1.0); }',
    });
    this.sky = new THREE.Mesh(geo, mat); this.scene.add(this.sky);
    const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true, emissive: 0x99aabb, transparent: true, opacity: 0.95 });
    for (let i = 0; i < 22; i++) {
      const g = new THREE.Group();
      const n = 3 + (Math.random() * 3 | 0);
      for (let k = 0; k < n; k++) {
        const m = new THREE.Mesh(GEO.ico1, cloudMat);
        m.position.set(k * 3 - n * 1.5, Math.random() * 1.5, Math.random() * 2);
        const s = 4 + Math.random() * 3; m.scale.set(s, s * 0.7, s * 0.8); g.add(m);
      }
      const a = Math.random() * Math.PI * 2, d = 90 + Math.random() * 160;
      g.position.set(Math.cos(a) * d, 45 + Math.random() * 30, Math.sin(a) * d);
      g.userData.speed = 0.6 + Math.random();
      this.scene.add(g); this.clouds.push(g);
    }
  },

  buildGround() {
    const g = new THREE.Mesh(new THREE.CircleGeometry(CONFIG.WORLD_RADIUS + 60, 64), this.mat(0x8fd16a));
    g.rotation.x = -Math.PI / 2; g.receiveShadow = true; this.scene.add(g);
  },

  buildOuterRing() {
    // hills and trees outside the playable circle so the world feels bigger
    const R = CONFIG.WORLD_RADIUS;
    for (let i = 0; i < 90; i++) {
      const a = i / 90 * Math.PI * 2 + Math.random() * 0.05, d = R + 8 + Math.random() * 30;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (Math.random() < 0.5) Batch.add('ico1', x, 0, z, 18 + Math.random() * 16, 8 + Math.random() * 10, 18 + Math.random() * 16, 0, U.pick([0x7cc35a, 0x6fb64f, 0x88cf64]));
      else { Batch.add('cyl', x, 2, z, 1.2, 4, 1.2, 0, 0x8a5a2b); Batch.add('cone', x, 7, z, 6, 9, 6, 0, U.pick([0x3f9d4a, 0x4fae55])); }
    }
    // invisible wall
    this.rings.push({ x: 0, z: 0, r: R, inside: true });
  },

  /* ---------- plaza ---------- */
  buildPlaza() {
    const P = 22;
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(P, P, 0.2, 40), this.mat(0xe9e2cf));
    disc.position.y = 0.1; disc.receiveShadow = true; this.scene.add(disc);
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(P - 3, P - 3, 0.22, 40), this.mat(0xf5efe0));
    inner.position.y = 0.11; inner.receiveShadow = true; this.scene.add(inner);
    // fountain
    Batch.add('cyl', 0, 0.5, 0, 9, 1, 9, 0, 0xcfc6b0);
    const water = new THREE.Mesh(new THREE.CylinderGeometry(4.1, 4.1, 0.2, 24), new THREE.MeshLambertMaterial({ color: 0x5ec8ff, emissive: 0x1a5f8f }));
    water.position.y = 0.95; this.scene.add(water);
    Batch.add('cyl', 0, 1.8, 0, 1.2, 2.6, 1.2, 0, 0xd8d0ba);
    Batch.add('cyl', 0, 3.1, 0, 3.2, 0.4, 3.2, 0, 0xcfc6b0);
    const jet = new THREE.Mesh(GEO.ico1, new THREE.MeshLambertMaterial({ color: 0x9fe6ff, emissive: 0x3aa0d0, transparent: true, opacity: 0.85 }));
    jet.position.y = 4; jet.scale.set(1.4, 2.2, 1.4); this.scene.add(jet);
    this.animated.push(t => { jet.scale.y = 2.2 + Math.sin(t * 6) * 0.4; jet.rotation.y = t; });
    this.addCollider(0, 0, 4.8);

    // benches & lamps around plaza
    for (let i = 0; i < 8; i++) {
      const a = (i + 0.5) / 8 * Math.PI * 2;
      const x = Math.sin(a) * (P - 2), z = Math.cos(a) * (P - 2);
      Batch.add('cyl', x, 2.2, z, 0.25, 4.4, 0.25, 0, 0x2b2b35);
      Batch.add('box', x, 4.6, z, 0.8, 0.8, 0.8, 0, 0xfff2a8, true);
      this.addCollider(x, z, 0.5);
    }

    // stalls: shop, gym (upgrades), garden map, leaderboard board
    this.stalls = [];
    const stall = (angle, color, title, icon, action) => {
      const x = Math.sin(angle) * 13, z = Math.cos(angle) * 13;
      const grp = new THREE.Group(); grp.position.set(x, 0, z); grp.rotation.y = angle + Math.PI;
      this.mesh(GEO.box, 0x9c6b3a, 0, 0.7, 0, 4, 1.4, 1.6, grp);
      this.mesh(GEO.box, 0xffffff, 0, 1.45, 0, 4.2, 0.12, 1.8, grp);
      [-1.8, 1.8].forEach(px => this.mesh(GEO.box, 0x7a4f2a, px, 2.2, -0.6, 0.2, 3, 0.2, grp));
      const roof = this.mesh(GEO.box, color, 0, 3.8, 0, 4.8, 0.4, 2.6, grp); roof.rotation.x = 0.15;
      for (let k = 0; k < 6; k++) this.mesh(GEO.box, k % 2 ? 0xffffff : color, -2.2 + k * 0.88, 3.45, 1.2, 0.88, 0.5, 0.15, grp);
      const sp = this.textSprite([{ t: icon + ' ' + title }], { w: 512, h: 110, scale: 5 });
      sp.position.set(0, 5.2, 0); grp.add(sp);
      this.scene.add(grp);
      this.addCollider(x, z, 2.3);
      const front = new THREE.Vector3(Math.sin(angle) * 10, 0, Math.cos(angle) * 10);
      this.stalls.push({ pos: front, action, title });
    };
    // place stalls between garden paths
    stall(Math.PI * 2 * (1.5 / 8), 0xff5d8f, 'SHOP', '🛒', 'shop');
    stall(Math.PI * 2 * (2.5 / 8), 0x3d9bff, 'GYM', '💪', 'upgrades');
    stall(Math.PI * 2 * (6.5 / 8), 0x5fe06a, 'GARDENS', '🗺️', 'gardens');
    stall(Math.PI * 2 * (5.5 / 8), 0xb15cff, 'PET DEX', '📖', 'dex');

    // leaderboard billboard
    const a = Math.PI * 2 * (3.5 / 8) + 0.0;
    const bx = Math.sin(a) * 15, bz = Math.cos(a) * 15;
    const bg = new THREE.Group(); bg.position.set(bx, 0, bz); bg.rotation.y = a + Math.PI;
    [-3.2, 3.2].forEach(px => this.mesh(GEO.box, 0x4a3b5a, px, 3, 0, 0.4, 6, 0.4, bg));
    const c = this.boardCanvas = document.createElement('canvas'); c.width = 512; c.height = 400;
    this.boardTex = new THREE.CanvasTexture(c); this.boardTex.colorSpace = THREE.SRGBColorSpace;
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 5), new THREE.MeshBasicMaterial({ map: this.boardTex }));
    panel.position.set(0, 4.2, 0.22); bg.add(panel);
    this.mesh(GEO.box, 0x2b2238, 0, 4.2, 0, 6.8, 5.4, 0.3, bg);
    this.scene.add(bg); this.addCollider(bx, bz, 3.2);
    this.stalls.push({ pos: new THREE.Vector3(Math.sin(a) * 11.5, 0, Math.cos(a) * 11.5), action: 'leaderboard', title: 'LEADERBOARD' });

    // welcome sign
    const wsp = this.textSprite([{ t: '🌱 PUSH-UP GARDENS 🌱', c: '#ffe14d' }, { t: 'Train • Drop • Hatch • Collect', size: 34 }], { w: 640, h: 170, scale: 9 });
    wsp.position.set(0, 9, 0); this.scene.add(wsp);
    this.animated.push(t => { wsp.position.y = 9 + Math.sin(t * 1.5) * 0.3; });
  },

  drawBoard(rows, myId) {
    const c = this.boardCanvas, x = c.getContext('2d');
    const grd = x.createLinearGradient(0, 0, 0, c.height); grd.addColorStop(0, '#3b2a6b'); grd.addColorStop(1, '#1d1838');
    x.fillStyle = grd; x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = '#ffe14d'; x.font = '900 40px Trebuchet MS, Arial'; x.textAlign = 'center'; x.fillText('🏆 TOP LEVELS', c.width / 2, 50);
    x.textAlign = 'left'; x.font = '800 30px Trebuchet MS, Arial';
    rows.slice(0, 7).forEach((r, i) => {
      const y = 100 + i * 42;
      if (r.id === myId) { x.fillStyle = 'rgba(95,224,106,0.35)'; x.fillRect(16, y - 30, c.width - 32, 40); }
      x.fillStyle = ['#ffd700', '#d8d8e8', '#e0a060'][i] || '#fff';
      x.fillText('#' + (i + 1), 28, y); x.fillStyle = '#fff'; x.fillText(r.name.slice(0, 14), 100, y);
      x.textAlign = 'right'; x.fillStyle = '#7ff6ff'; x.fillText('Lv ' + r.level, c.width - 28, y); x.textAlign = 'left';
    });
    this.boardTex.needsUpdate = true;
  },

  /* ---------- gardens ---------- */
  buildGarden(i) {
    const G = GARDENS[i], R = CONFIG.GARDEN_RADIUS, ring = CONFIG.GARDEN_RING;
    const ang = i / GARDENS.length * Math.PI * 2;
    const cx = Math.sin(ang) * ring, cz = Math.cos(ang) * ring;
    // forward (toward plaza) and right vectors
    const fx = -Math.sin(ang), fz = -Math.cos(ang), rx = -fz, rz = fx;
    const g = { i, cx, cz, fx, fz, rx, rz, ang, data: G, plots: [], penPets: [], decoSeed: i * 977 };
    this.gardens.push(g);
    let seed = 1234 + i * 99;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    g.rnd = rnd;

    // ground disc + rim
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.3, 48), this.mat(G.ground));
    disc.position.set(cx, 0.15, cz); disc.receiveShadow = true; this.scene.add(disc);
    // path from plaza to garden and inner path to centre
    const pathLen = ring - R - 22 + 4;
    const mid = (22 + ring - R) / 2;
    const path = new THREE.Mesh(GEO.box, this.mat(G.path));
    path.scale.set(6, 0.26, pathLen); path.position.set(Math.sin(ang) * mid, 0.13, Math.cos(ang) * mid); path.rotation.y = ang; path.receiveShadow = true; this.scene.add(path);
    const inPath = new THREE.Mesh(GEO.box, this.mat(G.path));
    const ip = this.gl(g, 0, R / 2 + 1); inPath.scale.set(5, 0.32, R - 2); inPath.position.set(ip.x, 0.16, ip.z); inPath.rotation.y = ang; inPath.receiveShadow = true; this.scene.add(inPath);
    // path edge stones
    for (let k = 0; k < 9; k++) {
      [-3.4, 3.4].forEach(side => {
        const p = this.gl(g, side, R + 2 + k * 2.6);
        Batch.add('box', p.x, 0.25, p.z, 0.7, 0.5, 0.7, ang, 0xd8d0ba);
      });
    }

    // fence ring with a gate gap toward the plaza
    const gapHalf = 0.16;
    const posts = 64;
    for (let k = 0; k < posts; k++) {
      const a = k / posts * Math.PI * 2;
      if (Math.abs(a) < gapHalf || Math.abs(a - Math.PI * 2) < gapHalf) continue;
      const lx = Math.sin(a) * (R - 0.4), lz = Math.cos(a) * (R - 0.4);
      const p = this.gl(g, lx, lz);
      Batch.add('box', p.x, 0.9, p.z, 0.35, 1.8, 0.35, 0, G.fence);
      // rails
      const a2 = (k + 0.5) / posts * Math.PI * 2;
      if (Math.abs(a2) < gapHalf || Math.abs(a2 - Math.PI * 2) < gapHalf) continue;
      const p2 = this.gl(g, Math.sin(a2) * (R - 0.4), Math.cos(a2) * (R - 0.4));
      const railRot = Math.atan2(p2.x - g.cx, p2.z - g.cz) + Math.PI / 2;
      const seg = 2 * Math.PI * (R - 0.4) / posts + 0.1;
      Batch.add('box', p2.x, 1.25, p2.z, seg, 0.22, 0.18, railRot, G.fence);
      Batch.add('box', p2.x, 0.65, p2.z, seg, 0.22, 0.18, railRot, G.fence);
    }
    this.rings.push({ x: cx, z: cz, r: R - 0.4, gapAng: Math.atan2(fx, fz), gapHalf: gapHalf - 0.03 });

    // gate arch + name sign
    const gp1 = this.gl(g, -4, R - 0.2), gp2 = this.gl(g, 4, R - 0.2);
    [gp1, gp2].forEach(p => { Batch.add('box', p.x, 2.5, p.z, 0.9, 5, 0.9, ang, G.fence); Batch.add('box', p.x, 5.2, p.z, 1.2, 0.5, 1.2, ang, G.accent); this.addCollider(p.x, p.z, 0.7); });
    const top = this.gl(g, 0, R - 0.2);
    Batch.add('box', top.x, 5.6, top.z, 9.4, 0.7, 0.9, ang, G.fence);
    const nameSp = this.textSprite([{ t: G.name, c: U.hex(G.accent) }, { t: i === 0 ? 'Starter Garden' : `${G.xpMult}x XP Station`, size: 34 }], { w: 560, h: 150, scale: 7 });
    nameSp.position.set(top.x, 7.4, top.z); this.scene.add(nameSp);

    // centrepiece + theme decorations
    this.buildTheme(g);

    // push-up station
    const sp = this.gl(g, -9, 5);
    const st = new THREE.Group(); st.position.copy(sp); st.rotation.y = ang + Math.PI / 2; this.scene.add(st);
    this.mesh(GEO.box, 0x2f2f3a, 0, 0.18, 0, 3.6, 0.2, 5.6, st);
    this.mesh(GEO.box, G.accent, 0, 0.3, 0, 3.0, 0.08, 5.0, st);
    this.mesh(GEO.box, 0xffffff, 0, 0.35, 0, 3.0, 0.02, 0.15, st);
    // frame with banner
    [-1.6, 1.6].forEach(px => this.mesh(GEO.box, 0x4a4a58, px, 0.5, -3.1, 0.25, 1, 0.25, st));
    this.mesh(GEO.box, G.accent, 0, 0.95, -3.1, 3.5, 0.35, 0.15, st);
    // dumbbells and plates for decoration
    [-1.4, 1.4].forEach(px => { this.mesh(GEO.cyl, 0x1d1d25, px, 0.55, 2.5, 0.5, 0.2, 0.5, st).rotation.z = Math.PI / 2; });
    const stLabel = this.textSprite([{ t: '💪 PUSH-UPS', c: '#ffe14d' }, { t: `${G.xpMult}x XP`, size: 40, c: '#7ff6ff' }], { w: 420, h: 150, scale: 4.2 });
    stLabel.position.set(sp.x, 5.6, sp.z); this.scene.add(stLabel);
    this.animated.push(t => { stLabel.position.y = 5.6 + Math.sin(t * 2 + i) * 0.2; });
    const ringMark = new THREE.Mesh(new THREE.RingGeometry(3.4, 3.8, 32), new THREE.MeshBasicMaterial({ color: G.accent, transparent: true, opacity: 0.6, side: THREE.DoubleSide }));
    ringMark.rotation.x = -Math.PI / 2; ringMark.position.set(sp.x, 0.33, sp.z); this.scene.add(ringMark);
    this.animated.push(t => { ringMark.material.opacity = 0.35 + Math.sin(t * 3) * 0.25; });
    g.station = { pos: sp, yaw: ang + Math.PI / 2, group: st, label: stLabel };
    // benches used by incline/decline: hidden until needed
    g.station.bench = this.mesh(GEO.box, 0x7a4f2a, 0, 0.35, 0, 1.6, 0.7, 0.9, st); g.station.bench.visible = false;

    // drop zone
    const dp = this.gl(g, 9, 5);
    const dz = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.4, 0.36, 20), this.mat(0x7a4b25));
    dz.position.set(dp.x, 0.18, dp.z); dz.receiveShadow = true; this.scene.add(dz);
    for (let k = 0; k < 10; k++) {
      const a = k / 10 * Math.PI * 2;
      Batch.add('box', dp.x + Math.sin(a) * 3.6, 0.3, dp.z + Math.cos(a) * 3.6, 0.9, 0.3, 0.9, a, k % 2 ? 0xffffff : G.accent);
    }
    const dropLabel = this.textSprite([{ t: '🥚 DROP ZONE', c: '#ffb92e' }, { t: G.dropCost ? 'Drop: ' + U.money(G.dropCost) : 'Drop: FREE', size: 38 }], { w: 420, h: 150, scale: 4.2 });
    dropLabel.position.set(dp.x, 4.6, dp.z); this.scene.add(dropLabel);
    this.animated.push(t => { dropLabel.position.y = 4.6 + Math.sin(t * 2 + i + 1) * 0.2; });
    g.drop = { pos: dp };

    // crop plots (4)
    const plotLocal = [[-16, -6], [-11.5, -6], [-16, -11.5], [-11.5, -11.5]];
    const cropGeo = GEO.ico1;
    const cropMat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
    const crops = new THREE.InstancedMesh(cropGeo, cropMat, plotLocal.length * 6);
    crops.castShadow = true; crops.frustumCulled = false;
    const stems = new THREE.InstancedMesh(GEO.cone, new THREE.MeshLambertMaterial({ color: 0x3fae3f, flatShading: true }), plotLocal.length * 6);
    stems.frustumCulled = false;
    this.scene.add(crops); this.scene.add(stems);
    g.crops = crops; g.stems = stems;
    plotLocal.forEach(([lx, lz], k) => {
      const p = this.gl(g, lx, lz);
      Batch.add('box', p.x, 0.35, p.z, 3.6, 0.4, 3.6, ang, 0x6b4423);
      Batch.add('box', p.x, 0.3, p.z, 4.2, 0.3, 4.2, ang, G.fence);
      const spots = [];
      for (let s = 0; s < 6; s++) {
        const sx = (s % 3 - 1) * 1.1, sz = (Math.floor(s / 3) - 0.5) * 1.3;
        spots.push(this.gl(g, lx + sx, lz + sz, 0.55));
      }
      const label = this.textSprite([{ t: G.cropName }], { w: 400, h: 90, scale: 3 });
      label.position.set(p.x, 3, p.z); this.scene.add(label);
      g.plots.push({ pos: p, spots, label, k });
    });
    crops.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(plotLocal.length * 6 * 3), 3);

    // pet pen
    const pp = this.gl(g, 10, -11);
    g.pen = { pos: pp, r: 6.2 };
    for (let k = 0; k < 28; k++) {
      const a = k / 28 * Math.PI * 2;
      Batch.add('box', pp.x + Math.sin(a) * 6.2, 0.6, pp.z + Math.cos(a) * 6.2, 0.3, 1.2, 0.3, 0, 0xffffff);
      const a2 = (k + 0.5) / 28 * Math.PI * 2;
      Batch.add('box', pp.x + Math.sin(a2) * 6.2, 0.85, pp.z + Math.cos(a2) * 6.2, 1.45, 0.16, 0.14, a2 + Math.PI / 2, 0xffffff);
    }
    const penGround = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 0.34, 24), this.mat(new THREE.Color(G.ground).offsetHSL(0, 0, -0.06).getHex()));
    penGround.position.set(pp.x, 0.17, pp.z); penGround.receiveShadow = true; this.scene.add(penGround);
    this.rings.push({ x: pp.x, z: pp.z, r: 6.2 });
    const penLabel = this.textSprite([{ t: '🐾 PET PEN' }, { t: 'Your pets from here live inside', size: 28 }], { w: 460, h: 130, scale: 4.2 });
    penLabel.position.set(pp.x, 3.6, pp.z); this.scene.add(penLabel);

    // lock barrier
    if (i > 0) {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(R + 0.6, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: G.accent, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }));
      dome.position.set(cx, 0, cz); this.scene.add(dome);
      const lockSp = this.textSprite([{ t: '🔒 ' + G.name, c: '#fff' }, { t: 'Unlock: ' + U.money(G.price), c: '#5fe06a' }], { w: 560, h: 160, scale: 8 });
      const lp = this.gl(g, 0, R + 4, 5); lockSp.position.copy(lp); this.scene.add(lockSp);
      g.lock = { dome, sprite: lockSp, gate: this.gl(g, 0, R + 3) };
      this.animated.push(t => { if (dome.visible) dome.material.opacity = 0.18 + Math.sin(t * 2 + i) * 0.06; });
    }
  },

  setUnlocked(i, on) {
    const g = this.gardens[i];
    if (!g.lock) return;
    g.lock.dome.visible = !on; g.lock.sprite.visible = !on;
  },

  // is a local point (x,z) free from the important garden spots?
  freeSpot(lx, lz) {
    const d = (ax, az, r) => (lx - ax) ** 2 + (lz - az) ** 2 < r * r;
    if (d(0, 0, 6)) return false;
    if (Math.abs(lx) < 4 && lz > 0) return false;
    if (d(-9, 5, 5)) return false; if (d(9, 5, 5)) return false;
    if (lx < -8 && lx > -19 && lz < -3 && lz > -15) return false;
    if (d(10, -11, 8)) return false;
    return true;
  },

  buildTheme(g) {
    const G = g.data, R = CONFIG.GARDEN_RADIUS, rnd = g.rnd, th = G.theme;
    const place = (lx, lz) => this.gl(g, lx, lz);
    const scatter = (n, rMin, rMax, fn) => {
      let tries = 0, made = 0;
      while (made < n && tries < n * 20) {
        tries++;
        const a = rnd() * Math.PI * 2, d = rMin + rnd() * (rMax - rMin);
        const lx = Math.sin(a) * d, lz = Math.cos(a) * d;
        if (!this.freeSpot(lx, lz)) continue;
        if (Math.abs(lx) < 6 && lz > R - 8) continue;
        fn(place(lx, lz), rnd, lx, lz); made++;
      }
    };
    const tree = (p, trunk, leaves, h = 1) => {
      Batch.add('cylT', p.x, 1.6 * h, p.z, 0.9 * h, 3.2 * h, 0.9 * h, 0, trunk);
      Batch.add('ico1', p.x, 4.2 * h, p.z, 4 * h, 3.4 * h, 4 * h, rnd() * 3, leaves);
      Batch.add('ico1', p.x + 0.8 * h, 5.4 * h, p.z - 0.4 * h, 2.6 * h, 2.4 * h, 2.6 * h, rnd() * 3, leaves);
      this.addCollider(p.x, p.z, 0.8 * h);
    };
    const palm = (p, h = 1) => {
      const lean = (rnd() - 0.5) * 0.6;
      for (let s = 0; s < 6; s++) Batch.add('cyl', p.x + lean * s * 0.3, 0.5 + s * 0.9 * h, p.z, 0.55 - s * 0.03, 0.95 * h, 0.55 - s * 0.03, s * 0.3, s % 2 ? 0xa0703a : 0x8a5a2b);
      const tx = p.x + lean * 1.8, ty = 5.6 * h;
      for (let k = 0; k < 6; k++) {
        const a = k / 6 * Math.PI * 2;
        Batch.addRot('box', tx + Math.sin(a) * 1.4, ty - 0.2, p.z + Math.cos(a) * 1.4, 3.2, 0.15, 0.9, 0.35, a + Math.PI / 2, 0, 0x3fae3f);
      }
      Batch.add('ico', tx, ty - 0.5, p.z, 0.6, 0.6, 0.6, 0, 0x6b4423);
      this.addCollider(p.x, p.z, 0.6);
    };
    const flowers = (n, colors) => scatter(n, 3, R - 3, p => {
      Batch.add('cyl', p.x, 0.5, p.z, 0.08, 0.7, 0.08, 0, 0x3fae3f);
      Batch.add('ico', p.x, 0.95, p.z, 0.45, 0.35, 0.45, rnd() * 3, U.pick(colors));
    });
    const rocks = (n, colors, s = 1) => scatter(n, 4, R - 2, p => { const k = (0.6 + rnd()) * s; Batch.add('dodec', p.x, k * 0.3, p.z, k * 1.4, k, k * 1.2, rnd() * 3, U.pick(colors)); });
    const lamps = (c) => { for (let z = 6; z < R - 4; z += 6) [-3, 3].forEach(x => { const p = place(x, z); Batch.add('cyl', p.x, 1.5, p.z, 0.18, 3, 0.18, 0, 0x2b2b35); Batch.add('box', p.x, 3.2, p.z, 0.6, 0.6, 0.6, 0, c, true); this.addCollider(p.x, p.z, 0.3); }); };
    const c0 = place(0, 0);

    if (th === 'meadow') {
      Batch.add('cyl', c0.x, 0.4, c0.z, 7, 0.6, 7, 0, 0xcfc6b0);
      const w = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 0.2, 20), new THREE.MeshLambertMaterial({ color: 0x5ec8ff, emissive: 0x1a5f8f })); w.position.set(c0.x, 0.72, c0.z); this.scene.add(w);
      Batch.add('ico1', c0.x, 1.6, c0.z, 1.6, 1.6, 1.6, 0, 0xffd23f);
      this.addCollider(c0.x, c0.z, 3.6);
      scatter(13, 15, R - 3, p => tree(p, 0x8a5a2b, U.pick([0x4fbf4a, 0x5fd15a, 0x3fae3f]), 0.9 + rnd() * 0.4));
      scatter(5, 12, R - 4, p => palm(p, 0.9));
      flowers(40, [0xff5a5a, 0xffd23f, 0xff8fd8, 0xffffff, 0xb15cff]);
      scatter(10, 6, R - 4, p => Batch.add('ico1', p.x, 0.6, p.z, 1.8, 1.2, 1.8, 0, 0x4fae45));
      lamps(0xfff2a8);
    } else if (th === 'candy') {
      // giant candy cane centrepiece
      for (let s = 0; s < 10; s++) Batch.add('cyl', c0.x, 0.5 + s * 1, c0.z, 1.3, 1, 1.3, 0, s % 2 ? 0xffffff : 0xff3b3b);
      for (let s = 0; s < 6; s++) { const a = s / 5 * Math.PI; Batch.addRot('cyl', c0.x + (1 - Math.cos(a)) * 1.6, 10 + Math.sin(a) * 1.6, c0.z, 1.3, 1, 1.3, 0, 0, a, s % 2 ? 0xffffff : 0xff3b3b); }
      this.addCollider(c0.x, c0.z, 1.2);
      scatter(12, 12, R - 3, p => { // candy canes
        const h = 3 + rnd() * 3 | 0;
        for (let s = 0; s < h; s++) Batch.add('cyl', p.x, 0.5 + s, p.z, 0.45, 1, 0.45, 0, s % 2 ? 0xffffff : 0xff4d6d);
        Batch.addRot('cyl', p.x + 0.5, h + 0.3, p.z, 0.45, 1.2, 0.45, 0, 0, -1.1, 0xff4d6d);
        this.addCollider(p.x, p.z, 0.4);
      });
      scatter(8, 14, R - 3, p => { for (let s = 0; s < 3; s++) Batch.add('cone', p.x, 2 + s * 1.6, p.z, 4 - s, 2.6, 4 - s, 0, s === 2 ? 0xffffff : 0x2f8f5a); Batch.add('cyl', p.x, 0.5, p.z, 0.6, 1, 0.6, 0, 0x7a4f2a); this.addCollider(p.x, p.z, 1); });
      scatter(4, 10, R - 4, p => palm(p, 1));
      scatter(4, 8, R - 4, p => { // snowmen
        Batch.add('ico1', p.x, 0.9, p.z, 1.8, 1.8, 1.8, 0, 0xffffff); Batch.add('ico1', p.x, 2.2, p.z, 1.3, 1.3, 1.3, 0, 0xffffff); Batch.add('ico1', p.x, 3.2, p.z, 0.9, 0.9, 0.9, 0, 0xffffff);
        Batch.add('cone', p.x, 3.2, p.z + 0.5, 0.2, 0.6, 0.2, 0, 0xff8c00); Batch.add('cyl', p.x, 3.9, p.z, 0.8, 0.6, 0.8, 0, 0x2b2b35); this.addCollider(p.x, p.z, 0.9);
      });
      scatter(14, 4, R - 3, p => { const s = 0.6 + rnd() * 0.6; Batch.add('box', p.x, s / 2, p.z, s, s, s, rnd() * 3, U.pick([0xff4d6d, 0x5fe06a, 0x3d9bff, 0xffd23f])); });
      lamps(0xff4d6d);
    } else if (th === 'mushroom') {
      const mush = (p, h, cap, glow) => {
        Batch.add('cylT', p.x, h / 2, p.z, h * 0.22, h, h * 0.22, 0, 0xf5ecd8);
        Batch.add('ico1', p.x, h, p.z, h * 0.9, h * 0.45, h * 0.9, 0, cap, glow);
        for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI * 2 + rnd(); Batch.add('ico', p.x + Math.sin(a) * h * 0.28, h + h * 0.18, p.z + Math.cos(a) * h * 0.28, h * 0.12, h * 0.08, h * 0.12, 0, 0xffffff); }
        if (h > 2) this.addCollider(p.x, p.z, h * 0.15);
      };
      mush(c0, 9, 0xff4d6d); this.addCollider(c0.x, c0.z, 1.4);
      scatter(14, 12, R - 3, p => mush(p, 3 + rnd() * 4, U.pick([0xff4d6d, 0xb15cff, 0xff8c3d, 0x3d9bff])));
      scatter(30, 4, R - 3, p => mush(p, 0.6 + rnd() * 0.6, U.pick([0x7ff6ff, 0xff7af6, 0xfff17a]), true));
      rocks(8, [0x6c7a5a, 0x5a6a4a]);
      lamps(0xff7af6);
    } else if (th === 'desert') {
      const pool = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, 0.2, 20), new THREE.MeshLambertMaterial({ color: 0x2fc6c9, emissive: 0x0f5f6f }));
      pool.position.set(c0.x, 0.36, c0.z); this.scene.add(pool); this.addCollider(c0.x, c0.z, 4.2);
      [[-3, 3], [3, -3], [3, 3]].forEach(([x, z]) => palm(place(x * 1.3, z * 1.3), 1.1));
      const cactus = (p, h) => {
        Batch.add('cyl', p.x, h / 2, p.z, 0.9, h, 0.9, 0, 0x4fae45);
        Batch.add('cyl', p.x + 0.8, h * 0.55, p.z, 0.45, 0.4, 0.45, 0, 0x4fae45); Batch.add('cyl', p.x + 1.05, h * 0.7, p.z, 0.45, h * 0.35, 0.45, 0, 0x4fae45);
        Batch.add('cyl', p.x - 0.8, h * 0.4, p.z, 0.45, 0.4, 0.45, 0, 0x4fae45); Batch.add('cyl', p.x - 1.05, h * 0.55, p.z, 0.45, h * 0.3, 0.45, 0, 0x4fae45);
        Batch.add('ico', p.x, h + 0.1, p.z, 0.4, 0.3, 0.4, 0, 0xff5d8f);
        this.addCollider(p.x, p.z, 0.6);
      };
      scatter(16, 8, R - 3, p => cactus(p, 2.5 + rnd() * 3));
      rocks(14, [0xd9a35d, 0xb85c38, 0xe0b878], 1.6);
      scatter(4, 10, R - 4, p => palm(p, 1));
      lamps(0xffcf3f);
    } else if (th === 'coral') {
      const coral = (p, h, col) => {
        Batch.add('cyl', p.x, h / 2, p.z, 0.4, h, 0.4, 0, col);
        for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI * 2 + rnd(); Batch.addRot('cyl', p.x + Math.sin(a) * 0.5, h * 0.6 + k * 0.3, p.z + Math.cos(a) * 0.5, 0.3, h * 0.6, 0.3, Math.cos(a) * 0.6, 0, -Math.sin(a) * 0.6, col); }
        Batch.add('ico', p.x, h + 0.2, p.z, 0.8, 0.8, 0.8, 0, col, true);
        this.addCollider(p.x, p.z, 0.6);
      };
      coral(c0, 7, 0xff7f6e); Batch.add('ico1', c0.x, 0.5, c0.z, 6, 2, 6, 0, 0xfff0c2);
      scatter(16, 8, R - 3, p => coral(p, 2 + rnd() * 3, U.pick([0xff7f6e, 0xff8fd8, 0xffd23f, 0xb15cff, 0x6fe0ff])));
      scatter(20, 4, R - 3, p => Batch.add('box', p.x, 1.2, p.z, 0.2, 2.4 + rnd() * 2, 0.4, rnd() * 3, 0x3fae6f));
      scatter(14, 4, R - 3, p => Batch.add('cone', p.x, 0.3, p.z, 0.8, 0.6, 0.8, rnd() * 3, U.pick([0xfff0f0, 0xffd8c0])));
      scatter(4, 12, R - 4, p => palm(p, 1));
      lamps(0x7ff6ff);
    } else if (th === 'lava') {
      const lp = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.8, 0.3, 16), new THREE.MeshBasicMaterial({ color: 0xff5a1f }));
      lp.position.set(c0.x, 0.38, c0.z); this.scene.add(lp); this.addCollider(c0.x, c0.z, 4.4);
      this.animated.push(t => lp.material.color.setHSL(0.05 + Math.sin(t * 2) * 0.02, 1, 0.5));
      scatter(10, 10, R - 3, p => { const q = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.8, 0.2, 10), lp.material); q.position.set(p.x, 0.36, p.z); this.scene.add(q); });
      scatter(14, 8, R - 2, p => { // dead trees
        Batch.add('cylT', p.x, 1.8, p.z, 0.6, 3.6, 0.6, 0, 0x1d1717);
        Batch.addRot('cyl', p.x + 0.6, 3.4, p.z, 0.25, 1.8, 0.25, 0, 0, -0.8, 0x1d1717);
        Batch.addRot('cyl', p.x - 0.5, 3.0, p.z, 0.22, 1.5, 0.22, 0, 0, 0.9, 0x1d1717);
        this.addCollider(p.x, p.z, 0.5);
      });
      rocks(16, [0x2e2626, 0x3a2a2a, 0x4a3b3b], 2);
      scatter(18, 4, R - 3, p => Batch.add('octa', p.x, 0.6, p.z, 0.6, 1.4, 0.6, rnd() * 3, 0xff8c00, true));
      lamps(0xff6a00);
    } else if (th === 'crystal') {
      const crystal = (p, h, col) => {
        for (let k = 0; k < 3; k++) Batch.addRot('octa', p.x + (k - 1) * 0.5 * h * 0.2, h * 0.45, p.z, h * 0.3, h, h * 0.3, (k - 1) * 0.3, 0, (k - 1) * 0.35, col, k === 1);
        this.addCollider(p.x, p.z, h * 0.15 + 0.3);
      };
      crystal(c0, 9, 0x7ff6ff); this.addCollider(c0.x, c0.z, 1.6);
      scatter(18, 8, R - 3, p => crystal(p, 2 + rnd() * 4, U.pick([0x7ff6ff, 0xb15cff, 0xff7af6, 0x9fb8ff])));
      rocks(14, [0x2a3358, 0x3c4a7a, 0x4a5a8a], 1.6);
      scatter(24, 4, R - 3, p => Batch.add('octa', p.x, 0.4, p.z, 0.3, 0.8, 0.3, rnd() * 3, U.pick([0x7ff6ff, 0xff7af6]), true));
      lamps(0x7ff6ff);
    } else if (th === 'cosmic') {
      const orb = new THREE.Mesh(GEO.ico1, new THREE.MeshLambertMaterial({ color: 0xff7af6, emissive: 0x7a2a9a, flatShading: true }));
      orb.position.set(c0.x, 6, c0.z); orb.scale.setScalar(5); this.scene.add(orb);
      const ringM = new THREE.Mesh(GEO.torus, new THREE.MeshBasicMaterial({ color: 0x7ff6ff })); ringM.position.copy(orb.position); ringM.scale.setScalar(8); ringM.rotation.x = 1.2; this.scene.add(ringM);
      this.animated.push(t => { orb.rotation.y = t * 0.4; ringM.rotation.z = t * 0.3; orb.position.y = 6 + Math.sin(t) * 0.5; });
      Batch.add('cyl', c0.x, 0.6, c0.z, 4, 1.2, 4, 0, 0x4a3f6a); this.addCollider(c0.x, c0.z, 2.2);
      scatter(14, 10, R - 3, p => {
        Batch.add('cylT', p.x, 2, p.z, 0.5, 4, 0.5, 0, 0x6a5acd);
        Batch.add('octa', p.x, 4.8, p.z, 2, 2.4, 2, rnd() * 3, U.pick([0xfff17a, 0xff7af6, 0x7ff6ff]), true);
        this.addCollider(p.x, p.z, 0.4);
      });
      scatter(26, 4, R - 3, p => Batch.add('ico', p.x, 1.5 + rnd() * 3, p.z, 0.4, 0.4, 0.4, 0, U.pick([0xfff17a, 0xffffff, 0x7ff6ff]), true));
      rocks(12, [0x4a3f6a, 0x6a5acd, 0x2b1b5a], 1.4);
      lamps(0xff7af6);
    }
  },

  update(dt, t, focus) {
    for (const f of this.animated) f(t);
    for (const c of this.clouds) { c.position.x += c.userData.speed * dt; if (c.position.x > 260) c.position.x = -260; }
    // keep the shadow camera around the player for crisp shadows
    this.sun.position.set(focus.x + 30, 60, focus.z + 22);
    this.sun.target.position.set(focus.x, 0, focus.z);
    this.sky.position.set(focus.x, 0, focus.z);
  },
};

/* ---------- Batch: collect static parts, then build one InstancedMesh per geometry/material ---------- */
const Batch = {
  groups: null,
  begin() { this.groups = {}; },
  _push(key, m, color) {
    const g = this.groups[key] || (this.groups[key] = { mats: [], cols: [] });
    g.mats.push(m); g.cols.push(color);
  },
  add(geo, x, y, z, sx, sy, sz, rotY, color, glow) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY || 0, 0)), new THREE.Vector3(sx, sy, sz));
    this._push(geo + (glow ? '|b' : '|l'), m, color);
  },
  addRot(geo, x, y, z, sx, sy, sz, rx, ry, rz, color, glow) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
    this._push(geo + (glow ? '|b' : '|l'), m, color);
  },
  end(scene) {
    const col = new THREE.Color();
    for (const key in this.groups) {
      const [geo, kind] = key.split('|'), g = this.groups[key];
      const mat = kind === 'b' ? new THREE.MeshBasicMaterial({ color: 0xffffff }) : new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
      const im = new THREE.InstancedMesh(GEO[geo], mat, g.mats.length);
      g.mats.forEach((m, i) => { im.setMatrixAt(i, m); im.setColorAt(i, col.setHex(g.cols[i])); });
      im.castShadow = kind !== 'b'; im.receiveShadow = true; im.frustumCulled = false;
      scene.add(im);
    }
    this.groups = null;
  },
};
