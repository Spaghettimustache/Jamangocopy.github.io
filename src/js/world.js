/* =========================================================================
   WORLD — renderer, lights, sky, plaza and the 8 gardens.
   Every garden uses the SAME layout (LAYOUT below): identical paths, plots,
   station, drop zone, pen and decoration slots. Only the THEME changes.
   ========================================================================= */
'use strict';

const LAYOUT = {
  R: 26,
  station: [-11, 7.5], drop: [11, 7.5], pen: [11.5, -9, 6],
  plotX: [-16, -11, -6], plotZ: [-6, -11], plotSize: 4, padBtn: [-11, 12.6], slotBtn: [-1.6, -10.2],
  treeAngles: [30, 50, 70, 110, 130, 150, 210, 230, 250, 290, 310, 330], treeRadius: 23,
  lamps: [[-3.4, 11], [3.4, 11], [-3.4, 18], [3.4, 18], [-16, 2.9], [16, 2.9]],
  beds: [[-17, 11], [17, 11]],
  bushes: [[-7, 21.5], [7, 21.5], [-19.5, 5], [19.5, 5]],
  side: [[-21.5, 0], [21.5, 0]],
  back: [0, -19.5],
  centerR: 6.5,
};

// colour of each player plot (and of that player's shirt)
const PLOT_COLORS = [0x2f7dff, 0xff4d6d, 0x2fb14a, 0xffb000, 0xb15cff, 0x18c2c9];

/* Theme = only the look. Slots come from LAYOUT. */
const THEMES = {
  meadow:   { ground: 'grass', tree: 'oak', bush: 'leafy', leaves: [0x58c04a, 0x4caf3f, 0x6dce55], trunk: 0x8a5a2b, bushCol: 0x4fae45, flowers: [0xff5a5a, 0xffd23f, 0xff8fd8, 0xffffff, 0xb15cff], lamp: 0xfff2a8, center: 'fountain', side: 'sunflower', back: 'windmill' },
  candy:    { ground: 'snow', tree: 'pine', bush: 'snowbush', leaves: [0x2f8f5a, 0x3a9d63, 0x2a8250], trunk: 0x7a4f2a, bushCol: 0x3a9d63, flowers: [0xff4d6d, 0xffffff, 0xffd23f], lamp: 0xff7b8f, center: 'candycane', side: 'snowman', back: 'xmastree' },
  mushroom: { ground: 'grass', tree: 'mushtree', bush: 'shrooms', leaves: [0xff4d6d, 0xb15cff, 0xff8c3d], trunk: 0xf3e6cf, bushCol: 0x7ff6ff, flowers: [0x7ff6ff, 0xff7af6, 0xfff17a], lamp: 0xff9ff3, center: 'bigshroom', side: 'shroomtrio', back: 'shroomhouse' },
  desert:   { ground: 'sand', tree: 'palm', bush: 'cactusball', leaves: [0x3fae3f, 0x4cbb4a, 0x36a03a], trunk: 0xa0703a, bushCol: 0x4fae45, flowers: [0xff5d8f, 0xffb000, 0xff7f6e], lamp: 0xffcf3f, center: 'oasis', side: 'cactus', back: 'pyramid' },
  coral:    { ground: 'sand', tree: 'coraltree', bush: 'anemone', leaves: [0xff7f6e, 0xff8fd8, 0xffb000], trunk: 0xd96a5a, bushCol: 0xff8fd8, flowers: [0x6fe0ff, 0xff8fd8, 0xffd23f], lamp: 0x7ff6ff, center: 'coralfountain', side: 'clam', back: 'lighthouse' },
  lava:     { ground: 'rock', tree: 'deadtree', bush: 'emberrock', leaves: [0xff6a00, 0xff3d00, 0xffb000], trunk: 0x2a2020, bushCol: 0x3a2a2a, flowers: [0xff6a00, 0xffb000, 0xff3d00], lamp: 0xff8a3d, center: 'lavapool', side: 'lavarock', back: 'volcano' },
  crystal:  { ground: 'rock', tree: 'crystaltree', bush: 'crystals', leaves: [0x7ff6ff, 0xb98cff, 0xff9ff3], trunk: 0x2f3a66, bushCol: 0x7ff6ff, flowers: [0x7ff6ff, 0xb98cff, 0xffffff], lamp: 0x9ffcff, center: 'floatcrystal', side: 'crystalcluster', back: 'spire' },
  cosmic:   { ground: 'rock', tree: 'startree', bush: 'orbs', leaves: [0xfff17a, 0xff7af6, 0x7ff6ff], trunk: 0x6a5acd, bushCol: 0xff7af6, flowers: [0xfff17a, 0xff7af6, 0x7ff6ff], lamp: 0xff9ff3, center: 'planet', side: 'orbpedestal', back: 'rocket' },
};

const World = {
  scene: null, renderer: null, camera: null, sun: null, hemi: null,
  gardens: [], colliders: [], rings: [], animated: [], clouds: [], stalls: [],
  boardCanvas: null, boardTex: null,

  init(canvas) {
    TEX.init();
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.12;
    const s = this.scene = new THREE.Scene();
    s.fog = new THREE.Fog(0xd3e3ef, 110, 260);
    this.camera = new THREE.PerspectiveCamera(58, 1, 0.3, 700);

    this.hemi = new THREE.HemisphereLight(0xd6eaff, 0x6f8450, 1.35);
    s.add(this.hemi);
    const sun = this.sun = new THREE.DirectionalLight(0xffecd0, 2.9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera; sc.left = -42; sc.right = 42; sc.top = 42; sc.bottom = -42; sc.near = 1; sc.far = 170;
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05; sun.shadow.radius = 3;
    s.add(sun); s.add(sun.target);
    s.add(new THREE.AmbientLight(0xffffff, 0.18));

    this.buildSky();
    Batch.begin();
    Batch.setRegion('plaza'); this.buildPlaza();
    for (let i = 0; i < GARDENS.length; i++) { Batch.setRegion('g' + i); this.buildGarden(i); }
    this.buildOuter();
    this.drawCalls = Batch.end(s);
    this.buildGround();
    this.buildNature();
  },

  resize(w, h) { this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); },

  setQuality(q, shadows) {
    const dpr = window.devicePixelRatio || 1;
    this.maxRatio = this.ratio = q === 'low' ? Math.min(dpr, 1) * 0.75 : q === 'medium' ? Math.min(dpr, 1.25) : Math.min(dpr, 2);
    this.renderer.setPixelRatio(this.ratio);
    // nothing past the fog is visible, so don't draw it
    const far = q === 'low' ? 190 : q === 'medium' ? 240 : 275;
    this.scene.fog.near = q === 'low' ? 80 : 110; this.scene.fog.far = far - 15;
    this.camera.far = far; this.camera.updateProjectionMatrix();
    this.setNatureQuality(q);
    this.renderer.shadowMap.enabled = !!shadows;
    this.sun.castShadow = !!shadows;
    this.sun.shadow.mapSize.set(q === 'high' ? 2048 : 1024, q === 'high' ? 2048 : 1024);
    if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    this.scene.traverse(o => { if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.needsUpdate = true); } });
  },

  // dynamic resolution: if frames get slow, render fewer pixels; raise it again when there is headroom
  adapt(frameMs) {
    if (!this.maxRatio || frameMs > 250) return;
    this.ema = (this.ema || 16) * 0.94 + frameMs * 0.06;
    this.adaptT = (this.adaptT || 0) + frameMs / 1000;
    if (this.adaptT < 1.5) return;
    this.adaptT = 0;
    const min = Math.max(0.5, this.maxRatio * 0.55);
    let r = this.ratio;
    if (this.ema > 24 && r > min) r = Math.max(min, r * 0.85);
    else if (this.ema < 14 && r < this.maxRatio) r = Math.min(this.maxRatio, r * 1.08);
    if (Math.abs(r - this.ratio) > 0.01) { this.ratio = r; this.renderer.setPixelRatio(r); }
  },

  /* ---------- player plots and pads ---------- */
  // name: player name on plot k (null = empty); you: true for your own plot
  setPlotName(k, name, you) {
    const key = (name || '') + (you ? '*' : '');
    this.gardens.forEach(g => {
      const pl = g.plots[k]; if (!pl || pl.name === key) return; pl.name = key;
      this.drawSprite(pl.label, name ? [{ t: (you ? '⭐ ' : '') + name, size: 50, c: you ? '#ffe14d' : '#ffffff' }] : [{ t: 'Empty plot', size: 44, c: '#cfd6e6' }]);
    });
  },
  setPad(gi, tier) {
    const g = this.gardens[gi], st = g.station, P = PADS[tier];
    if (st.tier === tier) return; st.tier = tier;
    st.padTop.material.color.setHex(P.top); st.padBase.material.color.setHex(P.base);
    st.padTop.material.metalness = tier >= 6 ? 0.45 : 0; st.padTop.material.roughness = tier >= 6 ? 0.28 : 0.6;
    st.padTop.material.emissive.setHex(P.glow ? P.top : 0); st.padTop.material.emissiveIntensity = P.glow ? 0.25 : 0;
    st.padRim.visible = P.glow; st.padRim.material.color.setHex(P.base); st.padRim.material.emissive.setHex(P.base);
    this.drawSprite(st.label, [{ t: '💪 ' + P.n.toUpperCase(), c: '#ffe14d' }, { t: `+${U.num(Math.round(P.xp * GARDENS[gi].xpMult))} XP per rep`, size: 38, c: '#7ff6ff' }]);

    // every tier has its own pattern on top (planks, scales, stars, circuits…)
    if (!st.padDeco) {
      st.padDeco = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 5.4), new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.45, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
      st.padDeco.rotation.x = -Math.PI / 2; st.padDeco.position.y = 0.343; st.padDeco.receiveShadow = true; st.group.add(st.padDeco);
    }
    const tex = this.padTexture(tier), m = st.padDeco.material;
    m.map = tex; m.emissiveMap = tex; m.emissive.setHex(P.glow ? 0xffffff : 0); m.emissiveIntensity = P.glow ? 0.35 + Math.min(0.5, tier * 0.01) : 0; m.needsUpdate = true;
  },
  padTexCache: {},
  padTexture(tier) {
    if (this.padTexCache[tier]) return this.padTexCache[tier];
    const P = PADS[tier], W = 256, H = 384, c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'), hex = n => '#' + n.toString(16).padStart(6, '0');
    const base = hex(P.base), light = 'rgba(255,255,255,0.55)', dark = 'rgba(0,0,0,0.28)';
    let seed = tier * 977 + 13; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const n = P.n.toLowerCase();
    const kind = /wood|deck/.test(n) ? 'planks' : /stone|slab|titanium|iron|lunar/.test(n) ? 'plates' : /lava|magma|meteor|solar|supernova|phoenix/.test(n) ? 'veins'
      : /galaxy|cosmic|nebula|universe|void|starlight|black hole|comet/.test(n) ? 'stars' : /thunder/.test(n) ? 'bolts' : /frost/.test(n) ? 'snow'
      : /dragon|scale/.test(n) ? 'scales' : /quantum|plasma|neon|omega/.test(n) ? 'circuit' : /diamond|crystal|prism|platinum/.test(n) ? 'diamonds'
      : /emerald|ruby|sapphire|jade|amethyst/.test(n) ? 'hex' : /aurora|rainbow|infinity|celestial|eternal/.test(n) ? 'waves' : /godly|mythic|ultimate|gold|bronze|silver/.test(n) ? 'crown'
      : ['stripes', 'dots', 'grid', 'checker'][tier % 4];
    x.lineCap = 'round'; x.lineJoin = 'round';
    const border = () => { x.strokeStyle = base; x.lineWidth = 10; x.strokeRect(8, 8, W - 16, H - 16); x.strokeStyle = light; x.lineWidth = 3; x.strokeRect(18, 18, W - 36, H - 36); };
    switch (kind) {
      case 'planks': for (let i = 0; i < 6; i++) { x.fillStyle = i % 2 ? dark : 'rgba(255,255,255,0.08)'; x.fillRect(0, i * 64, W, 64); x.fillStyle = dark; x.fillRect(0, i * 64, W, 4); for (let k = 0; k < 3; k++) { x.strokeStyle = 'rgba(0,0,0,0.18)'; x.lineWidth = 2; x.beginPath(); const yy = i * 64 + 14 + k * 16; x.moveTo(0, yy); for (let xx = 0; xx <= W; xx += 32) x.lineTo(xx, yy + Math.sin(xx * 0.05 + i + k) * 3); x.stroke(); } x.fillRect(((i * 97) % 200) + 20, i * 64, 4, 64); } break;
      case 'plates': for (let r = 0; r < 4; r++) for (let q = 0; q < 3; q++) { x.strokeStyle = dark; x.lineWidth = 5; x.strokeRect(q * 86 + 4, r * 96 + 4, 78, 88); x.fillStyle = light; [[12, 12], [74, 12], [12, 84], [74, 84]].forEach(([a, b]) => { x.beginPath(); x.arc(q * 86 + a, r * 96 + b, 4, 0, 7); x.fill(); }); } break;
      case 'veins': for (let i = 0; i < 14; i++) { x.strokeStyle = i % 3 ? 'rgba(255,180,40,0.75)' : 'rgba(255,240,120,0.9)'; x.lineWidth = 3 + rnd() * 5; x.beginPath(); let px = rnd() * W, py = rnd() * H; x.moveTo(px, py); for (let k = 0; k < 6; k++) { px += (rnd() - 0.5) * 90; py += (rnd() - 0.5) * 90; x.lineTo(px, py); } x.stroke(); } break;
      case 'stars': { const g = x.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, 220); g.addColorStop(0, 'rgba(255,120,255,0.35)'); g.addColorStop(1, 'rgba(0,0,30,0.35)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
        for (let i = 0; i < 90; i++) { const r = rnd() < 0.1 ? 3.5 : 1 + rnd() * 1.5; x.fillStyle = `rgba(255,255,255,${0.5 + rnd() * 0.5})`; x.beginPath(); x.arc(rnd() * W, rnd() * H, r, 0, 7); x.fill(); }
        for (let i = 0; i < 5; i++) { const cx = rnd() * W, cy = rnd() * H, s = 10 + rnd() * 8; x.fillStyle = '#fff'; x.beginPath(); for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, rr = k % 2 ? s * 0.3 : s; x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } x.fill(); } break; }
      case 'bolts': for (let i = 0; i < 7; i++) { const bx = 20 + (i % 3) * 80 + rnd() * 30, by = Math.floor(i / 3) * 130 + 20; x.fillStyle = 'rgba(255,240,90,0.95)'; x.strokeStyle = base; x.lineWidth = 3; x.beginPath(); [[30, 0], [5, 50], [25, 50], [10, 100], [55, 38], [32, 38], [50, 0]].forEach(([a, b], k) => x[k ? 'lineTo' : 'moveTo'](bx + a, by + b)); x.closePath(); x.fill(); x.stroke(); } break;
      case 'snow': for (let i = 0; i < 14; i++) { const cx = rnd() * W, cy = rnd() * H, s = 10 + rnd() * 16; x.strokeStyle = 'rgba(255,255,255,0.9)'; x.lineWidth = 3; for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; x.beginPath(); x.moveTo(cx - Math.cos(a) * s, cy - Math.sin(a) * s); x.lineTo(cx + Math.cos(a) * s, cy + Math.sin(a) * s); x.stroke(); } } break;
      case 'scales': for (let r = 0; r < 14; r++) for (let q = -1; q < 7; q++) { const cx = q * 40 + (r % 2) * 20, cy = r * 28; x.fillStyle = r % 2 ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.1)'; x.strokeStyle = base; x.lineWidth = 3; x.beginPath(); x.arc(cx, cy, 22, 0, Math.PI); x.fill(); x.stroke(); } break;
      case 'circuit': x.strokeStyle = 'rgba(255,255,255,0.8)'; x.lineWidth = 3; for (let i = 0; i < 22; i++) { let px = Math.round(rnd() * 8) * 32, py = Math.round(rnd() * 12) * 32; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 4; k++) { if (rnd() < 0.5) px += (rnd() < 0.5 ? -1 : 1) * 32; else py += (rnd() < 0.5 ? -1 : 1) * 32; x.lineTo(px, py); } x.stroke(); x.fillStyle = base; x.beginPath(); x.arc(px, py, 6, 0, 7); x.fill(); x.stroke(); } break;
      case 'diamonds': for (let r = 0; r < 9; r++) for (let q = 0; q < 6; q++) { const cx = q * 52 + (r % 2) * 26, cy = r * 46; x.fillStyle = (q + r) % 3 ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.12)'; x.strokeStyle = base; x.lineWidth = 2; x.beginPath(); x.moveTo(cx, cy - 22); x.lineTo(cx + 22, cy); x.lineTo(cx, cy + 22); x.lineTo(cx - 22, cy); x.closePath(); x.fill(); x.stroke(); } break;
      case 'hex': for (let r = 0; r < 12; r++) for (let q = 0; q < 7; q++) { const cx = q * 44 + (r % 2) * 22, cy = r * 36; x.fillStyle = (q * 7 + r * 3) % 4 ? 'rgba(255,255,255,0.15)' : 'rgba(255,255,255,0.4)'; x.strokeStyle = base; x.lineWidth = 3; x.beginPath(); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + Math.PI / 6; x.lineTo(cx + Math.cos(a) * 22, cy + Math.sin(a) * 22); } x.closePath(); x.fill(); x.stroke(); } break;
      case 'waves': for (let i = 0; i < 9; i++) { x.strokeStyle = `hsla(${i * 40},90%,70%,0.75)`; x.lineWidth = 10; x.beginPath(); for (let xx = -10; xx <= W + 10; xx += 8) x.lineTo(xx, 24 + i * 42 + Math.sin(xx * 0.04 + i) * 12); x.stroke(); } break;
      case 'crown': { x.fillStyle = 'rgba(255,255,255,0.12)'; for (let i = -H; i < W; i += 36) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 18, 0); x.lineTo(i + 18 + H, H); x.lineTo(i + H, H); x.fill(); }
        x.fillStyle = 'rgba(255,230,120,0.95)'; x.strokeStyle = base; x.lineWidth = 4; x.beginPath(); const cx = W / 2, cy = H / 2 + 30;
        [[-60, 30], [-60, -30], [-30, 0], [0, -50], [30, 0], [60, -30], [60, 30]].forEach(([a, b], k) => x[k ? 'lineTo' : 'moveTo'](cx + a, cy + b)); x.closePath(); x.fill(); x.stroke(); break; }
      case 'stripes': for (let i = 0; i < 12; i++) { x.fillStyle = i % 2 ? dark : 'rgba(255,255,255,0.12)'; x.fillRect(0, i * 32, W, 32); } break;
      case 'dots': for (let r = 0; r < 12; r++) for (let q = 0; q < 8; q++) { x.fillStyle = (r + q) % 2 ? light : dark; x.beginPath(); x.arc(q * 32 + 16 + (r % 2) * 8, r * 32 + 16, 7, 0, 7); x.fill(); } break;
      case 'grid': x.strokeStyle = light; x.lineWidth = 3; for (let i = 0; i <= W; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, H); x.stroke(); } for (let i = 0; i <= H; i += 32) { x.beginPath(); x.moveTo(0, i); x.lineTo(W, i); x.stroke(); } break;
      default: for (let r = 0; r < 12; r++) for (let q = 0; q < 8; q++) if ((r + q) % 2) { x.fillStyle = dark; x.fillRect(q * 32, r * 32, 32, 32); }
    }
    border();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return (this.padTexCache[tier] = t);
  },
  // state: 'buy' (can afford), 'poor', 'max'
  setPadButton(gi, tier, state) {
    const b = this.gardens[gi].padBtn, key = tier + state;
    if (b.key === key) return; b.key = key;
    const col = state === 'max' ? 0xffd23f : state === 'buy' ? 0x5fe06a : 0xff5a5a;
    b.top.material.color.setHex(col); b.top.material.emissive.setHex(col); b.ring.material.color.setHex(col);
    if (state === 'max') this.drawSprite(b.label, [{ t: '⭐ MAX PAD', c: '#ffe14d' }, { t: PADS[tier].n, size: 40 }]);
    else this.drawSprite(b.label, [{ t: '⬆ ' + PADS[tier + 1].n, size: 40 }, { t: U.money(padPrice(tier + 1, gi)), size: 54, c: state === 'buy' ? '#7dff7a' : '#ff8f8f' }]);
  },

  setSlotButton(gi, state) {
    const b = this.gardens[gi].slotBtn, next = SHOP.slots.find(x => x.slots > S.slots), key = S.slots + state;
    if (b.key === key) return; b.key = key;
    const col = state === 'max' ? 0xffd23f : state === 'buy' ? 0x5fe06a : 0xff5a5a;
    b.top.material.color.setHex(col); b.top.material.emissive.setHex(col); b.ring.material.color.setHex(col);
    if (!next) this.drawSprite(b.label, [{ t: '🐾 PET SLOTS', size: 40, c: '#ffe14d' }, { t: `MAX ${S.slots}`, size: 50 }]);
    else this.drawSprite(b.label, [{ t: `🐾 ${S.slots} → ${next.slots} SLOTS`, size: 40 }, { t: U.money(next.price), size: 54, c: state === 'buy' ? '#7dff7a' : '#ff8f8f' }]);
  },
  // round button the player stands on and holds E (pad upgrades, pet slots)
  holdButton(bp, i) {
    Batch.add('cyl', bp.x, 0.12, bp.z, 2.3, 0.24, 2.3, 0, 0x2f3140, 'stone');
    const top = this.mesh(new THREE.CylinderGeometry(0.85, 0.92, 0.22, 32), new THREE.MeshStandardMaterial({ color: 0x5fe06a, roughness: 0.35, emissive: 0x5fe06a, emissiveIntensity: 0.25 }), bp.x, 0.33, bp.z);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.4, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, side: THREE.DoubleSide, toneMapped: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(bp.x, 0.26, bp.z); this.scene.add(ring);
    const label = this.textSprite([{ t: '...' }, { t: '$0', size: 46 }], { w: 400, h: 150, scale: 3.4 });
    label.position.set(bp.x, 2.6, bp.z); label.userData.far = 70; this.scene.add(label);
    this.animated.push(t => { label.position.y = 2.6 + Math.sin(t * 2.4 + i) * 0.15; ring.material.opacity = 0.3 + Math.sin(t * 4) * 0.2; });
    return { pos: bp, top, ring, label, key: '' };
  },

  /* ---------- helpers ---------- */
  mesh(geo, mat, x, y, z, sx = 1, sy = 1, sz = 1, parent) {
    const m = new THREE.Mesh(typeof geo === 'string' ? GEO[geo] : geo, typeof mat === 'number' ? MAT.solid(mat) : mat);
    m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; m.receiveShadow = true;
    (parent || this.scene).add(m); return m;
  },
  // local garden coordinates -> world. +z points toward the plaza (the gate)
  gl(g, x, z, y = 0) { return new THREE.Vector3(g.cx + g.rx * x + g.fx * z, y, g.cz + g.rz * x + g.fz * z); },
  textSprite(lines, opts = {}) {
    const c = document.createElement('canvas'); const w = opts.w || 512, h = opts.h || 160; c.width = w; c.height = h;
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false }));
    sp.userData.canvas = c; sp.userData.tex = t; sp.userData.opts = opts;
    (this.labels || (this.labels = [])).push(sp);
    this.drawSprite(sp, lines);
    sp.scale.set((opts.scale || 6), (opts.scale || 6) * h / w, 1);
    return sp;
  },
  drawSprite(sp, lines) {
    const c = sp.userData.canvas, x = c.getContext('2d'), o = sp.userData.opts;
    x.clearRect(0, 0, c.width, c.height);
    if (o.bg !== false) {
      const g = x.createLinearGradient(0, 0, 0, c.height);
      g.addColorStop(0, o.bgTop || 'rgba(58,72,140,0.92)'); g.addColorStop(1, o.bgBot || 'rgba(30,36,80,0.92)');
      x.fillStyle = g; x.strokeStyle = 'rgba(255,255,255,0.95)'; x.lineWidth = 7;
      x.beginPath(); x.roundRect ? x.roundRect(8, 8, c.width - 16, c.height - 16, 30) : x.rect(8, 8, c.width - 16, c.height - 16); x.fill(); x.stroke();
    }
    x.textAlign = 'center'; x.textBaseline = 'middle';
    const n = lines.length;
    lines.forEach((ln, i) => {
      const size = ln.size || (i === 0 ? 52 : 38);
      x.font = `900 ${size}px "Trebuchet MS", "Arial Rounded MT Bold", Arial, sans-serif`;
      x.lineWidth = 8; x.strokeStyle = 'rgba(0,0,0,0.6)'; x.lineJoin = 'round';
      const y = c.height * (i + 0.5) / n + (n === 1 ? 2 : 0);
      x.strokeText(ln.t, c.width / 2, y, c.width - 40); x.fillStyle = ln.c || "#fff"; x.fillText(ln.t, c.width / 2, y, c.width - 40);
    });
    sp.userData.tex.needsUpdate = true;
  },
  // flat text board (for signs that are part of a model)
  board(text, sub, color, w = 3.4, h = 1.3) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 196;
    const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, 196); g.addColorStop(0, U.hex(new THREE.Color(color).offsetHSL(0, 0, 0.1).getHex())); g.addColorStop(1, U.hex(color));
    x.fillStyle = g; x.beginPath(); x.roundRect ? x.roundRect(0, 0, 512, 196, 36) : x.rect(0, 0, 512, 196); x.fill();
    x.strokeStyle = '#fff'; x.lineWidth = 12; x.stroke();
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    x.font = `900 ${sub ? 64 : 76}px "Trebuchet MS", Arial, sans-serif`;
    x.lineWidth = 10; x.strokeStyle = 'rgba(0,0,0,0.45)'; x.strokeText(text, 256, sub ? 74 : 100); x.fillStyle = '#fff'; x.fillText(text, 256, sub ? 74 : 100);
    if (sub) { x.font = '800 44px "Trebuchet MS", Arial, sans-serif'; x.strokeText(sub, 256, 146); x.fillStyle = '#fff6c0'; x.fillText(sub, 256, 146); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }));
    return m;
  },
  addCollider(x, z, r) { this.colliders.push({ x, z, r }); },
  // merge simple boxes/discs into one mesh with world-space (planar) UVs: seamless paths
  mergePlanar(parts, uvScale) {
    const geos = parts.map(({ geo, m }) => { const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(m); return g; });
    let total = 0; geos.forEach(g => total += g.attributes.position.count);
    const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2);
    let o = 0;
    geos.forEach(g => {
      pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
      for (let i = 0; i < g.attributes.position.count; i++) { uv[(o + i) * 2] = g.attributes.position.getX(i) * uvScale; uv[(o + i) * 2 + 1] = g.attributes.position.getZ(i) * uvScale; }
      o += g.attributes.position.count; g.dispose();
    });
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    out.computeBoundingSphere();
    return out;
  },
  slab(w, d, h = 0.1) { return roundedBox(w, h, d, Math.min(0.05, h / 2 - 0.001), 1); },

  /* ---------- sky ---------- */
  buildSky() {
    const geo = new THREE.SphereGeometry(200, 32, 16);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
      uniforms: { top: { value: new THREE.Color(0x3d7fd9) }, mid: { value: new THREE.Color(0x8cbce8) }, bottom: { value: new THREE.Color(0xd6e4ee) }, sunDir: { value: new THREE.Vector3(0.45, 0.6, 0.35).normalize() } },
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 bottom; uniform vec3 sunDir; varying vec3 vP;
        void main(){ vec3 d = normalize(vP); float h = d.y;
          vec3 c = h > 0.22 ? mix(mid, top, smoothstep(0.22, 0.85, h)) : mix(bottom, mid, smoothstep(-0.02, 0.22, h));
          float s = max(dot(d, sunDir), 0.0); c += vec3(1.0,0.92,0.7) * (pow(s, 600.0) * 1.5 + pow(s, 12.0) * 0.18);
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    this.sky = new THREE.Mesh(geo, mat); this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.scene.add(this.sky);
    this.cloudRoot = new THREE.Group(); this.scene.add(this.cloudRoot);
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xb8c8dd, emissiveIntensity: 0.55, fog: false });
    const layouts = [[[0, 0, 0, 5], [3.6, 0.6, 0.4, 4], [-3.4, 0.2, 0.2, 3.6], [1.4, 2.0, 0, 3.6]], [[0, 0, 0, 4.4], [3.2, -0.3, 0, 3.4], [-3, 0.4, 0.3, 3.2]], [[0, 0, 0, 3.8], [3, 0.2, 0, 3], [6, -0.2, 0.2, 2.6], [-2.8, 0.1, 0, 2.8]]];
    for (let i = 0; i < 18; i++) {
      const g = new THREE.Group();
      layouts[i % 3].forEach(([x, y, z, s]) => { const m = new THREE.Mesh(GEO.sphere, cloudMat); m.position.set(x, y, z); m.scale.set(s * 1.6, s * 1.05, s * 1.3); g.add(m); });
      const a = i / 18 * Math.PI * 2, d = 95 + (i % 4) * 22;
      g.position.set(Math.cos(a) * d, 55 + (i % 5) * 7, Math.sin(a) * d);
      g.userData.speed = 0.8 + (i % 3) * 0.4;
      this.cloudRoot.add(g); this.clouds.push(g);
    }
  },

  /* ---------- nature: rolling terrain, far mountains, wind-blown grass, wildflowers, rocks ---------- */
  // smooth value noise (no textures needed)
  noise(x, z) {
    const h = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
    const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
    const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
    return U.lerp(U.lerp(h(xi, zi), h(xi + 1, zi), u), U.lerp(h(xi, zi + 1), h(xi + 1, zi + 1), u), v);
  },
  fbm(x, z) { return this.noise(x, z) * 0.6 + this.noise(x * 2.1 + 5, z * 2.1 + 9) * 0.3 + this.noise(x * 4.3 + 1, z * 4.3 + 3) * 0.1; },
  // ground height: flat where people play, rolling hills outside the world edge
  terrainH(x, z) {
    const r = Math.hypot(x, z), e = CONFIG.WORLD_RADIUS + 4;
    if (r <= e) return 0;
    const k = Math.min(1, (r - e) / 70);
    return (Math.pow(k, 1.5) * 26 + (this.fbm(x / 22, z / 22) - 0.4) * 10 * k) ;
  },
  // places where loose grass / rocks look wrong: plaza, paths, inside the gardens
  natureFree(x, z) {
    const r = Math.hypot(x, z);
    if (r < 23.5) return false;
    for (const g of this.gardens) if (Math.hypot(x - g.cx, z - g.cz) < CONFIG.GARDEN_RADIUS + 0.8) return false;
    if (r < CONFIG.GARDEN_RING) for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2, along = x * Math.sin(a) + z * Math.cos(a), perp = Math.abs(x * Math.cos(a) - z * Math.sin(a));
      if (along > 0 && perp < 6.2) return false;
    }
    return true;
  },

  buildGround() {
    const R = CONFIG.WORLD_RADIUS + 92, N = 150;
    const geo = new THREE.PlaneGeometry(R * 2, R * 2, N, N); geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position, col = new Float32Array(pos.count * 3), c = new THREE.Color();
    const base = new THREE.Color(0x7cc25a), dry = new THREE.Color(0xb7c46a), deep = new THREE.Color(0x4f9a3e), dirt = new THREE.Color(0x9a8a5a);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      pos.setY(i, this.terrainH(x, z) - 0.02);
      // natural colour patches: lush, dry and a few dirt spots
      const n1 = this.fbm(x / 18, z / 18), n2 = this.noise(x / 6 + 30, z / 6 + 40);
      c.copy(base).lerp(deep, U.clamp((n1 - 0.45) * 2.2, 0, 1)).lerp(dry, U.clamp((0.42 - n1) * 2.5, 0, 0.8));
      if (n2 > 0.82) c.lerp(dirt, (n2 - 0.82) * 3);
      c.multiplyScalar(0.93 + n2 * 0.12);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    const g = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, map: TEX.tiled(TEX.grass, R / 5), roughness: 1 }));
    g.receiveShadow = true; this.scene.add(g); this.ground = g;
  },

  buildNature() {
    const rnd = (() => { let s = 1234567; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), Sc = new THREE.Vector3(), E = new THREE.Euler();
    const pick = (rMin, rMax) => {
      for (let t = 0; t < 30; t++) {
        const a = rnd() * Math.PI * 2, r = Math.sqrt(U.lerp(rMin * rMin, rMax * rMax, rnd()));
        const x = Math.sin(a) * r, z = Math.cos(a) * r;
        if (this.natureFree(x, z)) return [x, z];
      }
      return null;
    };

    // --- far mountains: two hazy ranges that travel with the camera, like the sky ---
    {
      const geos = [], haze = new THREE.Color(0xc9dbe8), c = new THREE.Color();
      const ranges = [{ n: 34, d: 238, h: [60, 110], w: [45, 70], hz: 0.55 }, { n: 30, d: 200, h: [30, 62], w: [38, 60], hz: 0.3 }];
      ranges.forEach((Rg, ri) => {
        for (let i = 0; i < Rg.n; i++) {
          const a = (i + rnd() * 0.6) / Rg.n * Math.PI * 2, d = Rg.d + rnd() * 18;
          const h = U.lerp(Rg.h[0], Rg.h[1], rnd()), w = U.lerp(Rg.w[0], Rg.w[1], rnd());
          const m = new THREE.ConeGeometry(w, h, 12, 8, true);
          const p = m.attributes.position, seed = rnd() * 100;
          for (let k = 0; k < p.count; k++) {
            const x = p.getX(k), y = p.getY(k), z = p.getZ(k), t = (y + h / 2) / h, ang = Math.atan2(z, x);
            if (t > 0.99) { p.setXYZ(k, (rnd() - 0.5) * w * 0.12, y - rnd() * h * 0.06, (rnd() - 0.5) * w * 0.12); continue; }
            // ridges and gullies
            const f = 1 + (this.fbm(Math.cos(ang) * 2 + seed, Math.sin(ang) * 2 + t * 3) - 0.5) * 0.7;
            p.setXYZ(k, x * f, y + (this.noise(ang * 3 + seed, t * 5) - 0.5) * h * 0.12 * (1 - t), z * f);
          }
          m.computeVertexNormals();
          const cc = new Float32Array(p.count * 3);
          for (let k = 0; k < p.count; k++) {
            const t = (p.getY(k) + h / 2) / h, sn = this.noise(p.getX(k) * 0.08 + seed, p.getZ(k) * 0.08);
            if (t > 0.68 + sn * 0.12 && ri === 0) c.set(0xf4f8fc);                    // snow caps on the far range
            else if (t > 0.45) c.set(0x7f8c98).lerp(new THREE.Color(0x9aa6b0), sn);  // bare rock
            else c.set(0x4f7a52).lerp(new THREE.Color(0x6b8f5a), sn);              // forested slopes
            c.lerp(haze, Rg.hz);                                                    // distance haze
            cc[k * 3] = c.r; cc[k * 3 + 1] = c.g; cc[k * 3 + 2] = c.b;
          }
          m.setAttribute('color', new THREE.BufferAttribute(cc, 3));
          m.translate(Math.sin(a) * d, h / 2 - 14, Math.cos(a) * d);
          geos.push(m.toNonIndexed());
        }
      });
      const merged = this.mergeSimple(geos);
      const mat = new THREE.MeshLambertMaterial({ vertexColors: true, fog: false });
      this.mountains = new THREE.Mesh(merged, mat); this.mountains.frustumCulled = false; this.mountains.renderOrder = -1;
      this.scene.add(this.mountains);
    }

    // --- grass tufts (one draw call; sways in the wind) ---
    {
      const blade = [];
      const cols = [], c0 = new THREE.Color(0x3f8a2e), c1 = new THREE.Color(0xa7dc6a);
      for (let b = 0; b < 5; b++) {
        const a = b / 5 * Math.PI * 2 + 0.3, lean = 0.12 + (b % 2) * 0.1, h = 0.42 + (b % 3) * 0.12, w = 0.07;
        const bx = Math.sin(a) * 0.06, bz = Math.cos(a) * 0.06, tx = Math.sin(a) * lean, tz = Math.cos(a) * lean;
        const px = Math.cos(a) * w, pz = -Math.sin(a) * w;
        blade.push(bx - px, 0, bz - pz, bx + px, 0, bz + pz, tx, h, tz);
        cols.push(c0.r, c0.g, c0.b, c0.r, c0.g, c0.b, c1.r, c1.g, c1.b);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(blade, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      geo.computeVertexNormals();
      // normals straight up so blades are lit like the ground (no dark backsides)
      const nrm = geo.attributes.normal; for (let k = 0; k < nrm.count; k++) nrm.setXYZ(k, 0, 1, 0);
      const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 1 });
      mat.onBeforeCompile = sh => {
        sh.uniforms.uTime = { value: 0 }; this.grassShader = sh;
        sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
          float hh = clamp(position.y / 0.6, 0.0, 1.0); hh *= hh;
          vec4 wp = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float gust = sin(uTime * 0.6 + wp.x * 0.05) * 0.5 + 0.5;
          transformed.x += sin(uTime * 1.9 + wp.x * 0.35 + wp.z * 0.21) * (0.06 + gust * 0.1) * hh;
          transformed.z += cos(uTime * 1.4 + wp.z * 0.3) * 0.06 * hh;`);
      };
      const N = 11000, im = new THREE.InstancedMesh(geo, mat, N), tint = new THREE.Color();
      let n = 0;
      while (n < N) {
        const p = pick(24, 175); if (!p) continue;
        const clump = 3 + Math.floor(rnd() * 5);
        for (let k = 0; k < clump && n < N; k++) {
          const x = p[0] + (rnd() - 0.5) * 2.2, z = p[1] + (rnd() - 0.5) * 2.2;
          const s = 0.7 + rnd() * 0.8;
          V.set(x, this.terrainH(x, z) - 0.03, z); Q.setFromEuler(E.set(0, rnd() * 6.28, 0)); Sc.set(s, s * (0.8 + rnd() * 0.6), s);
          im.setMatrixAt(n, M.compose(V, Q, Sc));
          im.setColorAt(n, tint.setHSL(0.24 + rnd() * 0.07, 0.45 + rnd() * 0.2, 0.45 + rnd() * 0.15));
          n++;
        }
      }
      im.receiveShadow = true; im.frustumCulled = false;
      this.scene.add(im); this.grass = im;
    }

    // --- wildflowers in the grass ---
    {
      const geo = new THREE.SphereGeometry(0.09, 6, 4); geo.translate(0, 0.42, 0);
      const stem = new THREE.CylinderGeometry(0.015, 0.015, 0.42, 4); stem.translate(0, 0.21, 0);
      const g = this.mergeSimple([geo.toNonIndexed(), stem.toNonIndexed()]);
      const N = 1800, im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: 0.7 }), N);
      const fc = [0xffffff, 0xfff06a, 0xffd23f, 0xb98cff, 0xff8fd8, 0x7fb8ff, 0xff6b6b], c = new THREE.Color();
      let n = 0;
      while (n < N) {
        const p = pick(24, 150); if (!p) continue;
        const col = fc[Math.floor(rnd() * fc.length)];
        for (let k = 0; k < 4 && n < N; k++) {
          const x = p[0] + (rnd() - 0.5) * 1.6, z = p[1] + (rnd() - 0.5) * 1.6, s = 0.7 + rnd() * 0.6;
          V.set(x, this.terrainH(x, z), z); Q.identity(); Sc.set(s, s, s);
          im.setMatrixAt(n, M.compose(V, Q, Sc)); im.setColorAt(n, c.set(col)); n++;
        }
      }
      im.frustumCulled = false; this.scene.add(im); this.flowersInst = im;
    }

    // --- rocks and boulders ---
    {
      const geo = new THREE.IcosahedronGeometry(1, 1);
      const p = geo.attributes.position;
      for (let k = 0; k < p.count; k++) { V.fromBufferAttribute(p, k); const f = 0.82 + this.noise(V.x * 3 + 7, V.z * 3 + V.y * 2) * 0.35; p.setXYZ(k, V.x * f, V.y * f * 0.75, V.z * f); }
      geo.computeVertexNormals();
      const N = 320, im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.92, flatShading: true }), N), c = new THREE.Color();
      for (let n = 0; n < N; n++) {
        let pp; do { pp = pick(25, 190); } while (!pp);
        const [x, z] = pp, big = rnd() < 0.12, s = big ? 1.4 + rnd() * 1.8 : 0.25 + rnd() * 0.6;
        V.set(x, this.terrainH(x, z) - s * 0.25, z); Q.setFromEuler(E.set(rnd() * 0.4, rnd() * 6.28, rnd() * 0.4)); Sc.set(s * (0.8 + rnd() * 0.5), s, s * (0.8 + rnd() * 0.5));
        im.setMatrixAt(n, M.compose(V, Q, Sc));
        im.setColorAt(n, c.setHSL(0.09 + rnd() * 0.05, 0.06 + rnd() * 0.08, 0.42 + rnd() * 0.16));
        if (big && Math.hypot(x, z) < CONFIG.WORLD_RADIUS) this.addCollider(x, z, s * 0.9);
      }
      im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false;
      this.scene.add(im); this.rocks = im;
    }
  },
  // merge non-indexed geometries that share the same attributes
  mergeSimple(list) {
    const names = Object.keys(list[0].attributes).filter(n => list.every(g => g.attributes[n]));
    const out = new THREE.BufferGeometry();
    names.forEach(n => {
      const size = list[0].attributes[n].itemSize, total = list.reduce((a, g) => a + g.attributes[n].count, 0);
      const arr = new Float32Array(total * size); let o = 0;
      list.forEach(g => { arr.set(g.attributes[n].array, o); o += g.attributes[n].array.length; });
      out.setAttribute(n, new THREE.BufferAttribute(arr, size));
    });
    out.computeBoundingSphere();
    return out;
  },
  setNatureQuality(q) {
    if (!this.grass) return;
    this.grass.count = q === 'low' ? 0 : q === 'medium' ? 5000 : 11000;
    this.flowersInst.count = q === 'low' ? 600 : 1800;
    if (this.mountains) this.mountains.scale.setScalar(this.camera.far / 275);
  },

  /* ---------- outer world: evenly placed hills, trees, path decorations ---------- */
  buildOuter() {
    const R = CONFIG.WORLD_RADIUS;
    for (let sec = 0; sec < 8; sec++) {
      Batch.setRegion('outer' + sec, false, true);
      for (let k = 0; k < 9; k++) {
        const a = (sec + k / 9) / 8 * Math.PI * 2;
        const d = R + 16 + (k % 3) * 10;
        const x = Math.cos(a) * d, z = Math.sin(a) * d;
        Batch.add('sphere', x, -2, z, 30 + (k % 4) * 6, 14 + (k % 3) * 5, 30 + (k % 2) * 8, 0, [0x79c257, 0x6db84e, 0x84cb60][k % 3], 'leaf');
        const tx = Math.cos(a + 0.03) * (R + 6), tz = Math.sin(a + 0.03) * (R + 6);
        this.treeModel('oak', tx, tz, a, 1.1, THEMES.meadow, k);
      }
    }
    // decorations along the paths from the plaza and in the wedges between gardens
    Batch.setRegion('paths');
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      const sx = Math.sin(a), sz = Math.cos(a), px = Math.cos(a), pz = -Math.sin(a);
      for (let d = 27; d <= 44; d += 8.5) {
        [-1, 1].forEach(side => {
          const x = sx * d + px * side * 4.4, z = sz * d + pz * side * 4.4;
          this.lampModel(x, z, 0xfff2a8);
          this.addCollider(x, z, 0.35);
        });
      }
      for (let d = 30; d <= 42; d += 8.5) [-1, 1].forEach(side => {
        const x = sx * (d + 0.3) + px * side * 4.6, z = sz * (d + 0.3) + pz * side * 4.6;
        Batch.add(rbKey(1.2, 1.1, 5.8, 0.45, 2), x, 0.55, z, 1, 1, 1, a, 0x4fae45, 'leaf');
        this.addCollider(x, z, 0.8); this.addCollider(x + sx * 2.2, z + sz * 2.2, 0.8); this.addCollider(x - sx * 2.2, z - sz * 2.2, 0.8);
      });
      // wedge garden between two paths
      const w = a + Math.PI / 8, wd = 37;
      const wx = Math.sin(w) * wd, wz = Math.cos(w) * wd;
      this.treeModel('oak', wx, wz, w, 1.15, THEMES.meadow, i);
      this.addCollider(wx, wz, 0.9);
      [[-4, 0], [4, 0], [0, 4]].forEach(([ox, oz], k) => {
        const bx = wx + Math.cos(w) * ox + Math.sin(w) * oz, bz = wz - Math.sin(w) * ox + Math.cos(w) * oz;
        this.flowerBed(bx, bz, 1.4, THEMES.meadow.flowers, k + i);
        this.addCollider(bx, bz, 1.5);
      });
    }
    this.rings.push({ x: 0, z: 0, r: R, inside: true });
  },

  /* ---------- plaza ---------- */
  buildPlaza() {
    const P = 22;
    // paving with seamless cobble texture
    const parts = [{ geo: new THREE.CylinderGeometry(P, P, 0.08, 64), m: new THREE.Matrix4().makeTranslation(0, 0.04, 0) }];
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2, len = CONFIG.GARDEN_RING - CONFIG.GARDEN_RADIUS - P + 3, mid = P + len / 2 - 1.5;
      parts.push({ geo: this.slab(6, len, 0.1), m: new THREE.Matrix4().compose(new THREE.Vector3(Math.sin(a) * mid, 0.05, Math.cos(a) * mid), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a, 0)), new THREE.Vector3(1, 1, 1)) });
    }
    const paving = new THREE.Mesh(this.mergePlanar(parts, 0.22), new THREE.MeshStandardMaterial({ color: 0xf1e6cf, map: TEX.stone, roughness: 0.9 }));
    paving.receiveShadow = true; this.scene.add(paving);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(P, 0.28, 8, 96), MAT.solid(0xd9ccb0));
    rim.rotation.x = Math.PI / 2; rim.position.y = 0.06; rim.receiveShadow = true; this.scene.add(rim);

    this.fountain(0, 0, 0xd9d0bc, 0x4fc3ff, 1.25);
    this.addCollider(0, 0, 5.6);

    for (let i = 0; i < 8; i++) {
      const a = (i + 0.5) / 8 * Math.PI * 2;
      const x = Math.sin(a) * (P - 2), z = Math.cos(a) * (P - 2);
      this.lampModel(x, z, 0xfff2a8, 1.15);
      this.addCollider(x, z, 0.45);
    }

    const stall = (angle, color, title, action) => {
      const x = Math.sin(angle) * 13, z = Math.cos(angle) * 13;
      const P2 = new Placer(x, z, angle + Math.PI);
      P2.part(rbKey(4.4, 1.3, 1.8, 0.14, 2), 0, 0.65, 0, 1, 1, 1, 0xb07a45, 'wood');
      P2.part(rbKey(4.7, 0.16, 2.1, 0.06, 1), 0, 1.37, 0, 1, 1, 1, 0xfff6e6);
      [-2.05, 2.05].forEach(px => P2.part('cyl', px, 2.35, -0.75, 0.22, 2.2, 0.22, 0x8a5a2b, 'wood'));
      [-2.05, 2.05].forEach(px => P2.part('cyl', px, 2.35, 0.85, 0.22, 2.2, 0.22, 0x8a5a2b, 'wood'));
      for (let k = 0; k < 7; k++) P2.part(rbKey(0.74, 0.16, 2.8, 0.07, 1), -2.22 + k * 0.74, 3.6, 0.1, 1, 1, 1, k % 2 ? 0xffffff : color, 'std', 0.22);
      for (let k = 0; k < 7; k++) P2.part('sphere', -2.22 + k * 0.74, 3.25, 1.5, 0.74, 0.5, 0.3, k % 2 ? 0xffffff : color);
      // goods on the counter
      [[-1.3, 0xff5d8f], [-0.4, 0xffd23f], [0.5, 0x5fe06a], [1.4, 0x3d9bff]].forEach(([px, c]) => P2.part('sphere', px, 1.66, 0.2, 0.5, 0.5, 0.5, c, 'shiny'));
      const sign = this.board(title, null, color, 3.6, 1.1);
      sign.position.set(x - Math.sin(angle) * 0.4, 4.35, z - Math.cos(angle) * 0.4); sign.rotation.y = angle + Math.PI; this.scene.add(sign);
      const back = sign.clone(); back.rotation.y = angle; back.position.set(x - Math.sin(angle) * 0.42, 4.35, z - Math.cos(angle) * 0.42); this.scene.add(back);
      this.addCollider(x, z, 2.4);
      const front = new THREE.Vector3(Math.sin(angle) * 10, 0, Math.cos(angle) * 10);
      this.stalls.push({ pos: front, action, title });
    };
    stall(Math.PI * 2 * (1.5 / 8), 0xff5d8f, 'SHOP', 'shop');
    stall(Math.PI * 2 * (2.5 / 8), 0x3d9bff, 'GYM', 'upgrades');
    stall(Math.PI * 2 * (6.5 / 8), 0x2fb14a, 'GARDENS', 'gardens');
    stall(Math.PI * 2 * (5.5 / 8), 0xb15cff, 'PET DEX', 'dex');

    // leaderboard billboard
    const a = Math.PI * 2 * (3.5 / 8);
    const bx = Math.sin(a) * 15, bz = Math.cos(a) * 15;
    const PB = new Placer(bx, bz, a + Math.PI);
    [-3.4, 3.4].forEach(px => { PB.part(rbKey(0.5, 7, 0.5, 0.12, 1), px, 3.5, 0, 1, 1, 1, 0x4a3b6a); PB.part('sphere', px, 7.2, 0, 0.8, 0.8, 0.8, 0xffd23f, 'shiny'); });
    PB.part(rbKey(7.2, 5.6, 0.4, 0.18, 2), 0, 4.3, 0, 1, 1, 1, 0x2b2248);
    const c = this.boardCanvas = document.createElement('canvas'); c.width = 512; c.height = 400;
    this.boardTex = new THREE.CanvasTexture(c); this.boardTex.colorSpace = THREE.SRGBColorSpace;
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 5.1), new THREE.MeshBasicMaterial({ map: this.boardTex, toneMapped: false }));
    panel.position.set(bx - Math.sin(a) * 0.22, 4.3, bz - Math.cos(a) * 0.22); panel.rotation.y = a + Math.PI; this.scene.add(panel);
    this.addCollider(bx, bz, 3.4);
    this.stalls.push({ pos: new THREE.Vector3(Math.sin(a) * 11.5, 0, Math.cos(a) * 11.5), action: 'leaderboard', title: 'LEADERBOARD' });

    const wsp = this.textSprite([{ t: '🌱 PUSH-UP GARDENS 🌱', c: '#ffe14d' }, { t: 'Train • Drop • Hatch • Collect', size: 34 }], { w: 640, h: 170, scale: 9 });
    wsp.position.set(0, 10.5, 0); this.scene.add(wsp);
    this.animated.push(t => { wsp.position.y = 10.5 + Math.sin(t * 1.5) * 0.3; });
  },

  drawBoard(rows, myId) {
    const c = this.boardCanvas, x = c.getContext('2d');
    const grd = x.createLinearGradient(0, 0, 0, c.height); grd.addColorStop(0, '#4b36a0'); grd.addColorStop(1, '#1d1838');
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

  /* ============ reusable models (all smooth, all instanced) ============ */
  lampModel(x, z, color, s = 1) {
    const P = new Placer(x, z, 0, 0, s);
    P.part('cyl', 0, 0.18, 0, 0.7, 0.36, 0.7, 0x2b2b35, 'shiny');
    P.part('cyl', 0, 1.8, 0, 0.18, 3.2, 0.18, 0x2b2b35, 'shiny');
    P.part(rbKey(0.62, 0.7, 0.62, 0.1, 1), 0, 3.6, 0, 1, 1, 1, color, 'glow');
    P.part('cone', 0, 4.15, 0, 0.95, 0.45, 0.95, 0x2b2b35, 'shiny');
    P.part('sphereLo', 0, 4.45, 0, 0.22, 0.22, 0.22, 0x2b2b35, 'shiny');
  },
  flowerBed(x, z, r, colors, seed = 0) {
    Batch.add('torus', x, 0.12, z, r * 2, r * 2, 1.4, 0, 0xcfc6b0, 'stone');
    Batch.addRot('torus', x, 0.12, z, r * 2, r * 2, 1.4, Math.PI / 2, 0, 0, 0xcfc6b0, 'stone');
    Batch.add('cyl', x, 0.14, z, r * 1.85, 0.22, r * 1.85, 0, 0x6b4423, 'soil');
    const pts = [[0, 0]]; for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; pts.push([Math.sin(a) * r * 0.55, Math.cos(a) * r * 0.55]); }
    pts.forEach(([fx, fz], k) => {
      const c = colors[(k + seed) % colors.length], px = x + fx, pz = z + fz, h = 0.7 + (k % 2) * 0.2;
      Batch.add('cylLo', px, 0.25 + h / 2, pz, 0.07, h, 0.07, 0, 0x3f9a3a);
      Batch.add('sphereLo', px + 0.12, 0.35 + h * 0.4, pz, 0.28, 0.08, 0.16, 0.5, 0x4caf3f);
      for (let p = 0; p < 5; p++) { const a = p / 5 * Math.PI * 2; Batch.add('sphereLo', px + Math.sin(a) * 0.16, 0.28 + h, pz + Math.cos(a) * 0.16, 0.24, 0.1, 0.24, a, c); }
      Batch.add('sphereLo', px, 0.31 + h, pz, 0.17, 0.12, 0.17, 0, 0xffd23f);
    });
  },
  treeModel(kind, x, z, rot, s, T, idx = 0) {
    const P = new Placer(x, z, rot, 0, s);
    const leaf = T.leaves[idx % T.leaves.length], leaf2 = T.leaves[(idx + 1) % T.leaves.length];
    switch (kind) {
      case 'oak':
        P.part('cylT', 0, 1.7, 0, 0.95, 3.4, 0.95, T.trunk, 'bark');
        P.part('cylT', 0.55, 3.1, 0, 0.35, 1.4, 0.35, T.trunk, 'bark', 0, 0, -0.7);
        P.part('sphere', 0, 4.6, 0, 3.8, 3.3, 3.8, leaf, 'leaf');
        P.part('sphere', 1.25, 5.3, 0.4, 2.7, 2.5, 2.7, leaf2, 'leaf');
        P.part('sphere', -1.1, 5.0, -0.5, 2.6, 2.3, 2.6, leaf, 'leaf');
        P.part('sphere', 0.1, 6.0, -0.3, 2.3, 2.1, 2.3, leaf2, 'leaf');
        break;
      case 'pine':
        P.part('cylT', 0, 0.8, 0, 0.7, 1.6, 0.7, T.trunk, 'bark');
        [[2.3, 4.4, 3], [3.9, 3.5, 2.7], [5.3, 2.5, 2.3]].forEach(([y, r, h], k) => {
          P.part('cone', 0, y, 0, r, h, r, leaf, 'leaf');
          P.part('cone', 0, y + h * 0.28, 0, r * 0.72, h * 0.45, r * 0.72, 0xffffff);
        });
        [[1.3, 2.2, 0.8, 0xff3b3b], [-1.1, 3.6, 0.7, 0xffd23f], [0.6, 4.9, -0.7, 0x3d9bff], [-0.9, 2.0, -1.2, 0xffd23f]].forEach(([ox, oy, oz, c]) => P.part('sphereLo', ox, oy, oz, 0.38, 0.38, 0.38, c, 'shiny'));
        P.part('octa', 0, 6.7, 0, 0.7, 0.9, 0.3, 0xffe14d, 'glow');
        break;
      case 'mushtree':
        P.part('cylT', 0, 2.1, 0, 1.0, 4.2, 1.0, T.trunk);
        P.part('hemi', 0, 3.95, 0, 5.4, 3.0, 5.4, leaf, 'shiny');
        P.part('cyl', 0, 4.0, 0, 5.2, 0.18, 5.2, 0xfff0d8);
        [0, 1, 2, 3, 4, 5].forEach(k => { const a = k / 6 * Math.PI * 2; P.part('sphereLo', Math.sin(a) * 1.6, 4.9 + (k % 2) * 0.2, Math.cos(a) * 1.6, 0.6, 0.3, 0.6, 0xffffff); });
        P.part('sphereLo', 0, 5.45, 0, 0.7, 0.35, 0.7, 0xffffff);
        break;
      case 'palm': {
        let px = 0;
        for (let k = 0; k < 8; k++) { px = Math.pow(k / 8, 2) * 1.4; P.part('cylT', px, 0.4 + k * 0.78, 0, 0.62 - k * 0.025, 0.85, 0.62 - k * 0.025, k % 2 ? 0xb07f48 : 0x9a6a38, 'bark', 0, 0, -k * 0.035); }
        const ty = 6.5, tx = 1.4;
        for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; P.part('leafBlade', tx, ty, 0, 3.4, 3.4, 3.4, k % 2 ? leaf : leaf2, 'leaf', 0, a, 0); }
        [0, 2.1, 4.2].forEach(a => P.part('sphereLo', tx + Math.sin(a) * 0.35, ty - 0.4, Math.cos(a) * 0.35, 0.5, 0.5, 0.5, 0x6b4423, 'shiny'));
        break;
      }
      case 'coraltree': {
        P.part('cylT', 0, 1.5, 0, 0.9, 3, 0.9, T.trunk, 'shiny');
        [[0.9, 0.5], [-0.9, -0.4], [0.2, 1.2], [-0.4, -1.1]].forEach(([ax, az], k) => {
          const col = T.leaves[(idx + k) % 3];
          P.part('cylT', ax * 0.9, 3.4, az * 0.9, 0.45, 2.4, 0.45, col, 'shiny', az * 0.5, 0, -ax * 0.5);
          P.part('sphere', ax * 1.6, 4.6 + (k % 2) * 0.4, az * 1.6, 1.3, 1.3, 1.3, col, 'shiny');
        });
        P.part('sphere', 0, 4.9, 0, 1.6, 1.6, 1.6, leaf, 'shiny');
        break;
      }
      case 'deadtree':
        P.part('cylT', 0, 2.1, 0, 0.9, 4.2, 0.9, T.trunk, 'bark');
        P.part('cylT', 0.8, 4.2, 0, 0.35, 2.2, 0.35, T.trunk, 'bark', 0, 0, -0.8);
        P.part('cylT', -0.7, 3.6, 0.3, 0.3, 1.8, 0.3, T.trunk, 'bark', 0.3, 0, 0.9);
        P.part('cylT', 0.1, 4.8, -0.5, 0.28, 1.6, 0.28, T.trunk, 'bark', -0.6, 0, 0);
        [[1.6, 5.0, 0], [-1.4, 4.3, 0.6], [0.1, 5.6, -1.1]].forEach(([ox, oy, oz]) => P.part('sphereLo', ox, oy, oz, 0.5, 0.5, 0.5, leaf, 'glow'));
        break;
      case 'crystaltree':
        P.part('cylT', 0, 1.6, 0, 0.8, 3.2, 0.8, T.trunk, 'shiny');
        [[0, 4.4, 0, 0, 0], [1.1, 3.9, 0, 0, -0.6], [-1.1, 3.9, 0.2, 0, 0.6], [0.2, 3.9, 1.1, 0.6, 0], [-0.2, 3.8, -1.1, -0.6, 0]].forEach(([ox, oy, oz, rx, rz], k) =>
          P.part('prism', ox, oy, oz, 0.9, 2.8 - (k ? 0.6 : 0), 0.9, T.leaves[(idx + k) % 3], 'shiny', rx, 0, rz));
        P.part('sphereLo', 0, 3.4, 0, 1.1, 1.1, 1.1, 0xffffff, 'glow');
        break;
      case 'startree':
        P.part('cylT', 0, 2, 0, 0.6, 4, 0.6, T.trunk, 'shiny');
        P.part('sphere', 0, 4.9, 0, 1.9, 1.9, 1.9, leaf, 'glow');
        P.part('torus', 0, 4.9, 0, 3.4, 3.4, 1.2, leaf2, 'glow', 1.2, 0, 0.3);
        [0, 1, 2, 3, 4].forEach(k => { const a = k / 5 * Math.PI * 2; P.part('sphereLo', Math.sin(a) * 2.2, 4.4 + (k % 2) * 1.0, Math.cos(a) * 2.2, 0.4, 0.4, 0.4, 0xffffff, 'glow'); });
        break;
    }
  },
  bushModel(kind, x, z, T, idx) {
    const P = new Placer(x, z, idx * 1.3);
    const c = T.bushCol;
    switch (kind) {
      case 'leafy': P.part('sphere', 0, 0.7, 0, 2.2, 1.6, 2.2, c, 'leaf').part('sphere', 0.8, 0.6, 0.3, 1.5, 1.2, 1.5, 0x5cbf4e, 'leaf').part('sphere', -0.7, 0.55, -0.2, 1.4, 1.1, 1.4, 0x47a63e, 'leaf');
        [[0.4, 1.35, 0.6], [-0.5, 1.2, 0.5], [0.9, 1.0, -0.4]].forEach(([a, b, d]) => P.part('sphereLo', a, b, d, 0.25, 0.25, 0.25, 0xff6b8a)); break;
      case 'snowbush': P.part('sphere', 0, 0.7, 0, 2.2, 1.6, 2.2, c, 'leaf').part('sphere', 0.1, 1.15, 0, 1.9, 0.9, 1.9, 0xffffff).part('sphereLo', 0.8, 0.9, 0.7, 0.35, 0.35, 0.35, 0xff3b3b, 'shiny'); break;
      case 'shrooms': [[0, 0, 1], [0.8, 0.3, 0.7], [-0.7, 0.4, 0.6]].forEach(([a, b, s]) => { P.part('cylT', a, 0.45 * s, b, 0.3 * s, 0.9 * s, 0.3 * s, 0xf3e6cf); P.part('hemi', a, 0.85 * s, b, 1.1 * s, 0.7 * s, 1.1 * s, c, 'glow'); }); break;
      case 'cactusball': P.part('sphere', 0, 0.65, 0, 1.4, 1.3, 1.4, 0x4fae45, 'leaf').part('sphere', 0.9, 0.45, 0.2, 0.9, 0.85, 0.9, 0x5cbf4e, 'leaf').part('sphereLo', 0, 1.35, 0, 0.35, 0.25, 0.35, 0xff5d8f); break;
      case 'anemone': for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; P.part('cylLo', Math.sin(a) * 0.4, 0.6, Math.cos(a) * 0.4, 0.2, 1.2, 0.2, c, 'shiny', Math.cos(a) * 0.4, 0, -Math.sin(a) * 0.4); P.part('sphereLo', Math.sin(a) * 0.65, 1.2, Math.cos(a) * 0.65, 0.32, 0.32, 0.32, 0xffffff, 'glow'); } P.part('sphere', 0, 0.3, 0, 1.4, 0.6, 1.4, 0xff7f6e, 'shiny'); break;
      case 'emberrock': P.part('rock', 0, 0.55, 0, 2, 1.6, 1.8, c, 'stone').part('sphereLo', 0.5, 1.05, 0.5, 0.35, 0.35, 0.35, 0xff6a00, 'glow').part('sphereLo', -0.4, 0.8, 0.7, 0.25, 0.25, 0.25, 0xffb000, 'glow'); break;
      case 'crystals': [[0, 0, 0, 1.8], [0.5, 0.3, -0.4, 1.2], [-0.5, 0.2, 0.4, 1.0]].forEach(([a, b, r, h], k) => P.part('prism', a, h / 2, b, 0.5, h, 0.5, T.leaves[k], 'shiny', r, 0, -r)); P.part('rock', 0, 0.2, 0, 1.6, 0.6, 1.6, 0x2f3a66, 'stone'); break;
      case 'orbs': P.part('rock', 0, 0.3, 0, 1.8, 0.8, 1.8, 0x4a3f6a, 'stone'); [[0, 1.2, 0, 0.7], [0.6, 0.9, 0.3, 0.45], [-0.5, 0.95, -0.2, 0.4]].forEach(([a, b, d, s], k) => P.part('sphere', a, b, d, s, s, s, T.leaves[k], 'glow')); break;
    }
  },

  // centrepiece fountain (also used in plaza)
  fountain(x, z, stone, water, s = 1) {
    const P = new Placer(x, z, 0, 0, s);
    P.part('bowl', 0, 0, 0, 1, 1, 1, stone, 'stone');
    P.part('cyl', 0, 1.6, 0, 1.2, 2.4, 1.2, stone, 'stone');
    P.part('cyl', 0, 2.9, 0, 3.4, 0.35, 3.4, stone, 'stone');
    P.part('torus', 0, 3.05, 0, 3.4, 3.4, 2, stone, 'stone', Math.PI / 2);
    const wm = new THREE.MeshStandardMaterial({ color: water, roughness: 0.12, metalness: 0.15, transparent: true, opacity: 0.88, emissive: water, emissiveIntensity: 0.15 });
    const pool = this.mesh(new THREE.CylinderGeometry(3.9, 3.9, 0.12, 40), wm, x, 0.82 * s, z, s, 1, s); pool.castShadow = false;
    const top = this.mesh(new THREE.CylinderGeometry(1.55, 1.55, 0.1, 30), wm, x, 3.13 * s, z, s, 1, s); top.castShadow = false;
    const jet = this.mesh(GEO.sphere, new THREE.MeshStandardMaterial({ color: 0xbfefff, roughness: 0.1, transparent: true, opacity: 0.7, emissive: 0x4fb0e0, emissiveIntensity: 0.3 }), x, 3.6 * s, z, 0.9 * s, 1.6 * s, 0.9 * s);
    jet.castShadow = false;
    this.animated.push(t => { jet.scale.y = (1.6 + Math.sin(t * 5) * 0.25) * s; pool.material.emissiveIntensity = 0.12 + Math.sin(t * 2) * 0.05; });
  },

  /* ---------- gardens ---------- */
  buildGarden(i) {
    const G = GARDENS[i], T = THEMES[G.theme], R = LAYOUT.R, ring = CONFIG.GARDEN_RING;
    const ang = i / GARDENS.length * Math.PI * 2;
    const cx = Math.sin(ang) * ring, cz = Math.cos(ang) * ring;
    const fx = -Math.sin(ang), fz = -Math.cos(ang), rx = -fz, rz = fx;
    const g = { i, cx, cz, fx, fz, rx, rz, ang, data: G, theme: T, plots: [], penPets: [] };
    this.gardens.push(g);
    const L = (x, z, y = 0) => this.gl(g, x, z, y);
    const yawL = a => ang + a; // local yaw -> world yaw

    // ground disc with themed texture + soft stone rim
    const gt = { grass: TEX.grass, snow: TEX.snow, sand: TEX.sand, rock: TEX.rock }[T.ground];
    const disc = new THREE.Mesh(new THREE.CircleGeometry(R, 80), new THREE.MeshStandardMaterial({ color: G.ground, map: TEX.tiled(gt, R / 4), roughness: 0.95 }));
    disc.rotation.x = -Math.PI / 2; disc.position.set(cx, 0.06, cz); disc.receiveShadow = true; this.scene.add(disc);
    const rimM = new THREE.Mesh(new THREE.TorusGeometry(R + 0.15, 0.3, 8, 120), new THREE.MeshStandardMaterial({ color: new THREE.Color(G.path).offsetHSL(0, -0.1, -0.08), map: TEX.rock, roughness: 0.9 }));
    rimM.rotation.x = Math.PI / 2; rimM.position.set(cx, 0.05, cz); rimM.receiveShadow = true; this.scene.add(rimM);

    // all garden paths merged into one seamless mesh (identical layout everywhere)
    const pathParts = [];
    const slabAt = (x0, z0, w, d) => { const p = L(x0, z0); pathParts.push({ geo: this.slab(w, d, 0.1), m: new THREE.Matrix4().compose(new THREE.Vector3(p.x, 0.07, p.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ang, 0)), new THREE.Vector3(1, 1, 1)) }); };
    slabAt(0, (LAYOUT.centerR + R + 1) / 2, 4, R + 1 - LAYOUT.centerR + 0.4);  // main path to the gate
    slabAt(-(19 + LAYOUT.centerR) / 2, 0, 19 - LAYOUT.centerR + 0.4, 3.2);     // cross path left
    slabAt((19 + LAYOUT.centerR) / 2, 0, 19 - LAYOUT.centerR + 0.4, 3.2);      // cross path right
    slabAt(LAYOUT.station[0], 3.0, 2.4, 2.9);                                  // spur to station
    slabAt(LAYOUT.drop[0], 3.0, 2.4, 2.9);                                     // spur to drop zone
    slabAt(-11, -2.8, 2.4, 2.6);                                               // spur to plots
    slabAt(LAYOUT.pen[0], -2.3, 2.4, 1.6);                                     // spur to pen
    const cp = L(0, 0);
    pathParts.push({ geo: new THREE.CylinderGeometry(LAYOUT.centerR, LAYOUT.centerR, 0.1, 48), m: new THREE.Matrix4().makeTranslation(cp.x, 0.07, cp.z) });
    const paths = new THREE.Mesh(this.mergePlanar(pathParts, 0.24), new THREE.MeshStandardMaterial({ color: G.path, map: TEX.stone, roughness: 0.88 }));
    paths.receiveShadow = true; this.scene.add(paths);

    // fence ring with a gate gap toward the plaza
    const gapHalf = 0.19, posts = 56, fr = R - 0.5;
    const seg = 2 * Math.PI * fr / posts;
    const railKey = rbKey(+seg.toFixed(3), 0.2, 0.14, 0.06, 1), postKey = rbKey(0.36, 1.5, 0.36, 0.1, 1);
    for (let k = 0; k < posts; k++) {
      const a = k / posts * Math.PI * 2;
      const inGap = x => Math.abs(x) < gapHalf || Math.abs(x - Math.PI * 2) < gapHalf;
      if (!inGap(a)) {
        const p = L(Math.sin(a) * fr, Math.cos(a) * fr);
        Batch.add(postKey, p.x, 0.75, p.z, 1, 1, 1, yawL(a), G.fence, 'wood');
        Batch.add('sphereLo', p.x, 1.56, p.z, 0.42, 0.42, 0.42, 0, G.fence, 'wood');
      }
      const a2 = (k + 0.5) / posts * Math.PI * 2;
      if (inGap(a2) || inGap(a)) continue;
      const p2 = L(Math.sin(a2) * fr, Math.cos(a2) * fr);
      const rot = Math.atan2(p2.x - cx, p2.z - cz) + Math.PI / 2;
      Batch.add(railKey, p2.x, 1.15, p2.z, 1, 1, 1, rot, G.fence, 'wood');
      Batch.add(railKey, p2.x, 0.6, p2.z, 1, 1, 1, rot, G.fence, 'wood');
    }
    this.rings.push({ x: cx, z: cz, r: fr, gapAng: Math.atan2(fx, fz), gapHalf: gapHalf - 0.04 });

    // gate: stone pillars, beam and a name banner on both sides
    const gp = [L(-4.6, R - 0.3), L(4.6, R - 0.3)];
    gp.forEach(p => {
      Batch.add(rbKey(1.3, 0.5, 1.3, 0.12, 1), p.x, 0.25, p.z, 1, 1, 1, ang, G.path, 'stone');
      Batch.add(rbKey(1.05, 5.4, 1.05, 0.16, 2), p.x, 2.9, p.z, 1, 1, 1, ang, G.path, 'stone');
      Batch.add('sphere', p.x, 6.35, p.z, 1.1, 1.1, 1.1, 0, G.accent, 'shiny');
      this.addCollider(p.x, p.z, 0.8);
    });
    const top = L(0, R - 0.3);
    Batch.add(rbKey(10.6, 0.8, 1.1, 0.2, 2), top.x, 5.6, top.z, 1, 1, 1, ang, G.fence, 'wood');
    const banner = this.board(G.name, i === 0 ? 'Starter Garden' : `${G.xpMult}x XP Garden`, G.accent, 8.2, 2.6);
    banner.position.set(top.x - fx * 0.58, 4.35, top.z - fz * 0.58); banner.rotation.y = ang + Math.PI; this.scene.add(banner);
    const banner2 = banner.clone(); banner2.position.set(top.x + fx * 0.58, 4.35, top.z + fz * 0.58); banner2.rotation.y = ang; this.scene.add(banner2);

    // ---- themed decorations in FIXED slots ----
    LAYOUT.treeAngles.forEach((deg, k) => {
      const a = deg * Math.PI / 180, p = L(Math.sin(a) * LAYOUT.treeRadius, Math.cos(a) * LAYOUT.treeRadius);
      this.treeModel(T.tree, p.x, p.z, ang + a, 1, T, k);
      this.addCollider(p.x, p.z, 0.8);
    });
    LAYOUT.lamps.forEach(([x, z]) => { const p = L(x, z); this.lampModel(p.x, p.z, T.lamp); this.addCollider(p.x, p.z, 0.35); });
    LAYOUT.beds.forEach(([x, z], k) => { const p = L(x, z); this.flowerBed(p.x, p.z, 1.8, T.flowers, k); this.addCollider(p.x, p.z, 1.9); });
    LAYOUT.bushes.forEach(([x, z], k) => { const p = L(x, z); this.bushModel(T.bush, p.x, p.z, T, k); this.addCollider(p.x, p.z, 1.0); });
    LAYOUT.side.forEach(([x, z], k) => { const p = L(x, z); this.sideProp(G.theme, p.x, p.z, yawL(k ? -Math.PI / 2 : Math.PI / 2), T, G); this.addCollider(p.x, p.z, 1.6); });
    { const p = L(LAYOUT.back[0], LAYOUT.back[1]); this.landmark(G.theme, p.x, p.z, ang + Math.PI, T, G); this.addCollider(p.x, p.z, 3.4); }
    { const p = L(0, 0); this.centerpiece(G.theme, p.x, p.z, ang + Math.PI, T, G); this.addCollider(p.x, p.z, 3.6); }

    // ---- push-up station (same in every garden) ----
    const sp = L(LAYOUT.station[0], LAYOUT.station[1]);
    const st = new THREE.Group(); st.position.copy(sp); st.rotation.y = ang + Math.PI / 2; this.scene.add(st);
    const padBase = this.mesh(rbKey(4.4, 0.24, 6.2, 0.1, 2), new THREE.MeshStandardMaterial({ color: 0x2f3140, roughness: 0.7 }), 0, 0.18, 0, 1, 1, 1, st);
    const padTop = this.mesh(rbKey(3.7, 0.06, 5.5, 0.03, 1), new THREE.MeshStandardMaterial({ color: G.accent, roughness: 0.6 }), 0, 0.31, 0, 1, 1, 1, st);
    const padRim = this.mesh(new THREE.TorusGeometry(1, 0.06, 6, 4), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, emissive: 0xffffff, emissiveIntensity: 0 }), 0, 0.34, 0, 2.65, 3.85, 1, st);
    padRim.rotation.set(Math.PI / 2, 0, Math.PI / 4); padRim.visible = false; padRim.castShadow = false;
    this.mesh(rbKey(3.7, 0.02, 0.14, 0.01, 1), 0xffffff, 0, 0.35, 0, 1, 1, 1, st);
    [[-1.7, 2.7], [1.7, 2.7]].forEach(([px, pz]) => {
      const kb = this.mesh('sphere', MAT.solid(0x1d1d25, { roughness: 0.35, metalness: 0.4 }), px, 0.62, pz, 0.62, 0.58, 0.62, st);
      const h = this.mesh('torus', kb.material, px, 0.98, pz, 0.5, 0.5, 0.8, st); h.rotation.y = Math.PI / 2;
    });
    const sign = this.board('PUSH-UPS', `${G.xpMult}x XP`, 0x3d9bff, 2.6, 1.0);
    sign.position.set(0, 1.6, -3.4); st.add(sign);
    this.mesh('cyl', 0x4a4a58, -0.9, 0.7, -3.45, 0.12, 1.4, 0.12, st); this.mesh('cyl', 0x4a4a58, 0.9, 0.7, -3.45, 0.12, 1.4, 0.12, st);
    const stLabel = this.textSprite([{ t: '💪 PUSH-UPS', c: '#ffe14d' }, { t: `${G.xpMult}x XP`, size: 40, c: '#7ff6ff' }], { w: 460, h: 150, scale: 4.4 });
    stLabel.position.set(sp.x, 5.2, sp.z); this.scene.add(stLabel);
    this.animated.push(t => { stLabel.position.y = 5.2 + Math.sin(t * 2 + i) * 0.2; });
    const ringMark = new THREE.Mesh(new THREE.RingGeometry(3.6, 3.95, 48), new THREE.MeshBasicMaterial({ color: G.accent, transparent: true, opacity: 0.6, side: THREE.DoubleSide, toneMapped: false }));
    ringMark.rotation.x = -Math.PI / 2; ringMark.position.set(sp.x, 0.13, sp.z); this.scene.add(ringMark);
    this.animated.push(t => { ringMark.material.opacity = 0.35 + Math.sin(t * 3) * 0.25; });
    g.station = { pos: sp, yaw: ang + Math.PI / 2, group: st, label: stLabel, padBase, padTop, padRim, tier: -1 };
    this.animated.push(t => { if (PADS[g.station.tier] && PADS[g.station.tier].rainbow) padTop.material.color.setHSL((t * 0.15) % 1, 0.8, 0.62); if (padRim.visible) padRim.material.emissiveIntensity = 0.6 + Math.sin(t * 3 + i) * 0.3; });

    // ---- pad upgrade button: stand on it and hold E ----
    g.padBtn = this.holdButton(L(LAYOUT.padBtn[0], LAYOUT.padBtn[1]), i);
    // ---- pet slot button + sign next to the player plots ----
    g.slotBtn = this.holdButton(L(LAYOUT.slotBtn[0], LAYOUT.slotBtn[1]), i + 3);
    {
      const sp2 = L(LAYOUT.slotBtn[0], LAYOUT.slotBtn[1] - 2.1);
      const post = new THREE.Group(); post.position.copy(sp2); post.rotation.y = ang; this.scene.add(post);
      this.mesh('cyl', 0x6b4a2a, -1.2, 1.0, 0, 0.13, 2, 0.13, post); this.mesh('cyl', 0x6b4a2a, 1.2, 1.0, 0, 0.13, 2, 0.13, post);
      const b1 = this.board('PET SLOTS', 'Hold E on the button', 0xff8fd8, 3.0, 1.2); b1.position.set(0, 1.75, 0.08); post.add(b1);
      const b2 = b1.clone(); b2.position.set(0, 1.75, -0.08); b2.rotation.y = Math.PI; post.add(b2);
      this.addCollider(sp2.x, sp2.z, 0.5);
    }
    g.station.bench = this.mesh(rbKey(1, 1, 1, 0.12, 1), MAT.get('wood').clone(), 0, 0.35, 0, 1.6, 0.7, 0.9, st);
    g.station.bench.material.color.set(0x9c6b3a); g.station.bench.visible = false;

    // ---- drop zone ----
    const dp = L(LAYOUT.drop[0], LAYOUT.drop[1]);
    const pit = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.1, 0.1, 40), new THREE.MeshStandardMaterial({ color: 0x7a4b25, map: TEX.tiled(TEX.soil, 2), roughness: 1 }));
    pit.position.set(dp.x, 0.1, dp.z); pit.receiveShadow = true; this.scene.add(pit);
    Batch.addRot('torus', dp.x, 0.14, dp.z, 6.6, 6.6, 3, Math.PI / 2, 0, 0, G.path, 'stone');
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; Batch.add('sphereLo', dp.x + Math.sin(a) * 3.3, 0.35, dp.z + Math.cos(a) * 3.3, 0.5, 0.5, 0.5, k % 2 ? 0xffffff : G.accent, 'shiny'); }
    const dropRing = new THREE.Mesh(new THREE.RingGeometry(2.0, 2.4, 40), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.6, side: THREE.DoubleSide, toneMapped: false }));
    dropRing.rotation.x = -Math.PI / 2; dropRing.position.set(dp.x, 0.17, dp.z); this.scene.add(dropRing);
    this.animated.push(t => { const s = 1 + (t * 0.6 % 1) * 0.35; dropRing.scale.set(s, s, s); dropRing.material.opacity = 0.7 * (1 - (t * 0.6 % 1)); });
    const dropLabel = this.textSprite([{ t: '🥚 DROP ZONE', c: '#ffb92e' }, { t: 'FREE drops!', size: 38 }], { w: 420, h: 150, scale: 4.2 });
    dropLabel.position.set(dp.x, 4.4, dp.z); this.scene.add(dropLabel);
    this.animated.push(t => { dropLabel.position.y = 4.4 + Math.sin(t * 2 + i + 1) * 0.2; });
    g.drop = { pos: dp };

    // ---- 6 player plots: every player in a server spawns on their own plot, with their name above it ----
    const S2 = LAYOUT.plotSize;
    let k = 0;
    LAYOUT.plotZ.forEach(lz => LAYOUT.plotX.forEach(lx => {
      const p = L(lx, lz), col = PLOT_COLORS[k];
      Batch.add(rbKey(S2, 0.3, S2, 0.12, 1), p.x, 0.15, p.z, 1, 1, 1, ang, G.path, 'stone');
      Batch.add(rbKey(S2 - 0.7, 0.08, S2 - 0.7, 0.04, 1), p.x, 0.32, p.z, 1, 1, 1, ang, col, 'shiny');
      Batch.add('cyl', p.x, 0.37, p.z, 1.3, 0.04, 1.3, 0, 0xffffff, 'shiny');
      [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([ox, oz]) => {
        const q = L(lx + ox * (S2 / 2 - 0.25), lz + oz * (S2 / 2 - 0.25));
        Batch.add(rbKey(0.32, 0.9, 0.32, 0.08, 1), q.x, 0.6, q.z, 1, 1, 1, ang, G.fence, 'wood');
        Batch.add('sphereLo', q.x, 1.12, q.z, 0.38, 0.38, 0.38, 0, col, 'shiny');
      });
      const label = this.textSprite([{ t: 'Empty plot', size: 44, c: '#cfd6e6' }], { w: 420, h: 110, scale: 3.4, bgTop: 'rgba(30,36,60,0.75)', bgBot: 'rgba(20,24,40,0.75)' });
      label.position.set(p.x, 3.4, p.z); label.userData.far = 60; this.scene.add(label);
      g.plots.push({ pos: p, k: k++, label, name: null });
    }));

    // ---- pet pen ----
    const pp = L(LAYOUT.pen[0], LAYOUT.pen[1]), PR = LAYOUT.pen[2];
    g.pen = { pos: pp, r: PR - 0.6 };
    const penGround = new THREE.Mesh(new THREE.CircleGeometry(PR, 40), new THREE.MeshStandardMaterial({ color: new THREE.Color(G.ground).offsetHSL(0, 0.05, -0.05), map: TEX.tiled(gt, 2), roughness: 0.95 }));
    penGround.rotation.x = -Math.PI / 2; penGround.position.set(pp.x, 0.08, pp.z); penGround.receiveShadow = true; this.scene.add(penGround);
    const pposts = 26, pseg = 2 * Math.PI * PR / pposts;
    const pRail = rbKey(+pseg.toFixed(3), 0.16, 0.12, 0.05, 1), pPost = rbKey(0.26, 1.1, 0.26, 0.08, 1);
    for (let n = 0; n < pposts; n++) {
      const a = n / pposts * Math.PI * 2, a2 = (n + 0.5) / pposts * Math.PI * 2;
      Batch.add(pPost, pp.x + Math.sin(a) * PR, 0.55, pp.z + Math.cos(a) * PR, 1, 1, 1, a, 0xffffff, 'wood');
      Batch.add(pRail, pp.x + Math.sin(a2) * PR, 0.85, pp.z + Math.cos(a2) * PR, 1, 1, 1, a2 + Math.PI / 2, 0xffffff, 'wood');
      Batch.add(pRail, pp.x + Math.sin(a2) * PR, 0.45, pp.z + Math.cos(a2) * PR, 1, 1, 1, a2 + Math.PI / 2, 0xffffff, 'wood');
    }
    // pet house + water bowl at the back of the pen
    const hp = L(LAYOUT.pen[0] + 2.6, LAYOUT.pen[1] - 3.2);
    const H = new Placer(hp.x, hp.z, Math.atan2(pp.x - hp.x, pp.z - hp.z));
    H.part(rbKey(2.2, 1.5, 1.9, 0.12, 1), 0, 0.85, 0, 1, 1, 1, 0xfff0d8, 'wood');
    H.part(rbKey(2.6, 0.18, 1.6, 0.06, 1), 0.62, 2.0, 0, 1, 1, 1, G.accent, 'std', 0, 0, -0.62);
    H.part(rbKey(2.6, 0.18, 1.6, 0.06, 1), -0.62, 2.0, 0, 1, 1, 1, G.accent, 'std', 0, 0, 0.62);
    H.part('cyl', 0, 0.7, 0.96, 0.9, 0.04, 1.1, 0x3a2a1a, 'std', Math.PI / 2);
    const bw = L(LAYOUT.pen[0] - 3, LAYOUT.pen[1] - 2.5);
    Batch.add('torus', bw.x, 0.22, bw.z, 1.1, 1.1, 1.4, 0, 0x3d9bff, 'shiny'); Batch.addRot('torus', bw.x, 0.22, bw.z, 1.1, 1.1, 1.4, Math.PI / 2, 0, 0, 0x3d9bff, 'shiny');
    Batch.add('cyl', bw.x, 0.24, bw.z, 0.9, 0.1, 0.9, 0, 0x7fd8ff, 'glow');
    this.rings.push({ x: pp.x, z: pp.z, r: PR });
    const penLabel = this.textSprite([{ t: '🐾 PET PEN' }, { t: 'Your pets from here live inside', size: 28 }], { w: 460, h: 130, scale: 4.2 });
    penLabel.position.set(pp.x, 3.4, pp.z); this.scene.add(penLabel);

    // ---- lock barrier ----
    if (i > 0) {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(R + 0.8, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: G.accent, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
      dome.position.set(cx, 0, cz); this.scene.add(dome);
      const lockSp = this.textSprite([{ t: '🔒 ' + G.name, c: '#fff' }, { t: 'Unlock: ' + U.money(G.price), c: '#5fe06a' }], { w: 560, h: 160, scale: 8 });
      const lp = L(0, R + 4, 5.5); lockSp.position.copy(lp); this.scene.add(lockSp);
      g.lock = { dome, sprite: lockSp, gate: L(0, R + 3) };
      this.animated.push(t => { if (dome.visible) dome.material.opacity = 0.16 + Math.sin(t * 2 + i) * 0.05; });
    }
  },

  /* ---------- themed side props (two per garden, same slots) ---------- */
  sideProp(theme, x, z, rot, T, G) {
    const P = new Placer(x, z, rot);
    switch (theme) {
      case 'meadow':
        P.part('cylT', 0, 0.6, 0, 1.8, 1.2, 1.8, 0xc8704a, 'std').part('torus', 0, 1.2, 0, 1.8, 1.8, 1.6, 0xb8603a, 'std', Math.PI / 2).part('cyl', 0, 1.15, 0, 1.6, 0.1, 1.6, 0x6b4423, 'soil');
        P.part('cylLo', 0, 2.4, 0, 0.18, 2.6, 0.18, 0x3f9a3a).part('sphereLo', 0.4, 2.0, 0, 0.7, 0.2, 0.35, 0x4caf3f, 'std', 0, 0, 0.5);
        for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; P.part('sphereLo', Math.sin(a) * 0.55, 3.8 + Math.cos(a) * 0.55, 0.1, 0.5, 0.26, 0.12, 0xffd23f, 'std', 0, 0, a); }
        P.part('sphere', 0, 3.8, 0.18, 0.7, 0.7, 0.3, 0x6b4423);
        break;
      case 'candy':
        P.part('sphere', 0, 0.9, 0, 1.9, 1.8, 1.9, 0xffffff).part('sphere', 0, 2.25, 0, 1.4, 1.35, 1.4, 0xffffff).part('sphere', 0, 3.3, 0, 1.0, 1.0, 1.0, 0xffffff);
        P.part('cone', 0, 3.3, 0.62, 0.18, 0.55, 0.18, 0xff8c00, 'std', Math.PI / 2).part('sphereLo', -0.2, 3.45, 0.45, 0.12, 0.12, 0.12, 0x1d1d25).part('sphereLo', 0.2, 3.45, 0.45, 0.12, 0.12, 0.12, 0x1d1d25);
        P.part('cyl', 0, 3.95, 0, 0.75, 0.55, 0.75, 0x2b2b35, 'shiny').part('cyl', 0, 3.7, 0, 1.15, 0.08, 1.15, 0x2b2b35, 'shiny');
        P.part('torus', 0, 2.8, 0, 1.3, 1.3, 1.6, 0xff3b3b, 'std', Math.PI / 2);
        [2.0, 2.45].forEach(y => P.part('sphereLo', 0, y, 0.68, 0.16, 0.16, 0.16, 0x1d1d25));
        break;
      case 'mushroom':
        [[0, 0, 1.2], [1.1, 0.4, 0.8], [-0.9, -0.5, 0.7]].forEach(([a, b, s]) => { P.part('cylT', a, 1.0 * s, b, 0.5 * s, 2 * s, 0.5 * s, 0xf3e6cf); P.part('hemi', a, 1.9 * s, b, 1.9 * s, 1.2 * s, 1.9 * s, T.leaves[1], 'shiny'); P.part('sphereLo', a + 0.3 * s, 2.3 * s, b, 0.3 * s, 0.15 * s, 0.3 * s, 0xffffff); });
        break;
      case 'desert':
        P.part('capsule', 0, 2.2, 0, 1.0, 1.7, 1.0, 0x4fae45, 'leaf').part('capsule', 0.95, 2.4, 0, 0.55, 0.8, 0.55, 0x4fae45, 'leaf').part('capsule', 0.65, 1.9, 0, 0.5, 0.25, 0.5, 0x4fae45, 'leaf', 0, 0, Math.PI / 2);
        P.part('capsule', -0.95, 2.0, 0, 0.5, 0.7, 0.5, 0x4fae45, 'leaf').part('capsule', -0.65, 1.6, 0, 0.45, 0.25, 0.45, 0x4fae45, 'leaf', 0, 0, Math.PI / 2).part('sphereLo', 0, 3.9, 0, 0.45, 0.3, 0.45, 0xff5d8f);
        break;
      case 'coral':
        P.part('sphere', 0, 0.55, 0, 2.6, 0.9, 2.2, 0xf5e6d3, 'shiny').part('sphere', 0, 1.3, -0.7, 2.6, 1.6, 0.5, 0xffd8c0, 'shiny', -0.5).part('sphere', 0, 1.15, 0.05, 0.85, 0.85, 0.85, 0xffffff, 'shiny');
        break;
      case 'lava':
        P.part('rock', 0, 0.9, 0, 2.6, 2.2, 2.4, 0x2e2626, 'stone').part('sphereLo', 0.6, 1.6, 0.7, 0.5, 0.5, 0.5, 0xff6a00, 'glow').part('sphereLo', -0.5, 1.3, 0.9, 0.35, 0.35, 0.35, 0xffb000, 'glow').part('cyl', 0, 0.1, 1.6, 1.6, 0.06, 1.0, 0xff5a1f, 'glow');
        break;
      case 'crystal':
        [[0, 0, 0, 3.2], [0.6, 0.3, -0.5, 2.2], [-0.6, -0.2, 0.5, 1.8], [0.1, 0.6, 0.3, 1.5]].forEach(([a, b, r, h], k) => P.part('prism', a, h / 2, b, 0.8, h, 0.8, T.leaves[k % 3], 'shiny', r * 0.6, 0, -r * 0.6));
        P.part('rock', 0, 0.2, 0, 2.2, 0.6, 2.2, 0x2a3358, 'stone');
        break;
      case 'cosmic': {
        P.part('cylT', 0, 0.9, 0, 1.0, 1.8, 1.0, 0x6a5acd, 'shiny').part('cyl', 0, 1.85, 0, 1.4, 0.15, 1.4, 0x4a3f6a, 'shiny');
        const orb = this.mesh('sphere', MAT.solid(T.leaves[1], { emissive: T.leaves[1], emissiveIntensity: 0.9, roughness: 0.3 }), x, 2.9, z, 1.1, 1.1, 1.1);
        this.animated.push(t => { orb.position.y = 2.9 + Math.sin(t * 2 + x) * 0.25; });
        break;
      }
    }
  },

  /* ---------- back landmark (one per garden, same slot) ---------- */
  landmark(theme, x, z, rot, T, G) {
    const P = new Placer(x, z, rot);
    switch (theme) {
      case 'meadow': {
        P.part('cylT', 0, 3.5, 0, 3.4, 7, 3.4, 0xf5ecd8, 'stone').part('cone', 0, 8.0, 0, 4.2, 2.2, 4.2, 0xd94f3a, 'std').part(rbKey(1.1, 1.8, 0.3, 0.1, 1), 0, 1.0, 1.55, 1, 1, 1, 0x8a5a2b, 'wood');
        const hub = new THREE.Group(); hub.position.copy(new THREE.Vector3(x, 6.2, z).add(new THREE.Vector3(Math.sin(rot) * 1.9, 0, Math.cos(rot) * 1.9))); hub.rotation.y = rot; this.scene.add(hub);
        const blades = new THREE.Group(); hub.add(blades);
        for (let k = 0; k < 4; k++) { const b = this.mesh(rbKey(0.9, 4.4, 0.12, 0.05, 1), MAT.get('wood'), 0, 2.3, 0, 1, 1, 1, new THREE.Group()); const holder = b.parent; holder.rotation.z = k * Math.PI / 2; blades.add(holder); b.material = MAT.solid(0xfff6e6); }
        this.mesh('sphere', 0x8a5a2b, 0, 0, 0.1, 0.7, 0.7, 0.5, blades);
        this.animated.push((t, dt) => { blades.rotation.z = t * 0.8; });
        break;
      }
      case 'candy':
        this.treeModel('pine', x, z, rot, 1.75, T, 0);
        [[-2.2, 1.6, 0xff3b3b], [2.0, 1.8, 0x3d9bff], [0.3, 2.6, 0x5fe06a]].forEach(([ox, oz, c]) => { P.part(rbKey(1.3, 1.1, 1.3, 0.12, 1), ox, 0.55, oz, 1, 1, 1, c, 'shiny'); P.part(rbKey(1.35, 0.2, 0.3, 0.06, 1), ox, 0.56, oz, 1, 5.6, 1, 0xffd23f); P.part('torus', ox, 1.2, oz, 0.5, 0.5, 0.6, 0xffd23f, 'std', 0, Math.PI / 2); });
        break;
      case 'mushroom':
        P.part('cylT', 0, 2.2, 0, 3.6, 4.4, 3.6, 0xfff0d8).part('hemi', 0, 4.2, 0, 8.2, 4.6, 8.2, 0xff4d6d, 'shiny').part('cyl', 0, 4.25, 0, 7.8, 0.2, 7.8, 0xfff0d8);
        [0, 1, 2, 3, 4, 5, 6].forEach(k => { const a = k / 7 * Math.PI * 2; P.part('sphereLo', Math.sin(a) * 2.6, 5.4, Math.cos(a) * 2.6, 0.9, 0.45, 0.9, 0xffffff); });
        P.part(rbKey(1.2, 2.0, 0.3, 0.3, 2), 0, 1.0, 1.75, 1, 1, 1, 0x8a5a2b, 'wood').part('cyl', -1.1, 2.6, 1.55, 0.7, 0.08, 0.7, 0xfff17a, 'glow', Math.PI / 2).part('cyl', 1.1, 2.6, 1.55, 0.7, 0.08, 0.7, 0xfff17a, 'glow', Math.PI / 2);
        break;
      case 'desert':
        P.part('cone6', 0, 3.2, 0, 7.6, 6.4, 7.6, 0xe9c27a, 'stone', 0, Math.PI / 4, 0).part('cone6', 0, 6.0, 0, 1.6, 1.0, 1.6, 0xffd23f, 'shiny', 0, Math.PI / 4, 0);
        P.part(rbKey(1.2, 1.6, 0.4, 0.1, 1), 0, 0.8, 2.6, 1, 1, 1, 0x3a2a1a);
        break;
      case 'coral':
        [0, 1, 2, 3, 4].forEach(k => P.part('cylT', 0, 0.9 + k * 1.6, 0, 3.0 - k * 0.25, 1.6, 3.0 - k * 0.25, k % 2 ? 0xffffff : 0xff4d4d, 'std'));
        P.part('cyl', 0, 8.6, 0, 2.6, 0.3, 2.6, 0x2b2b35, 'shiny').part('cyl', 0, 9.3, 0, 1.6, 1.2, 1.6, 0xfff6a0, 'glow').part('cone', 0, 10.4, 0, 2.2, 1.2, 2.2, 0xff4d4d, 'std');
        break;
      case 'lava': {
        P.part('cylT', 0, 2.6, 0, 7.4, 5.2, 7.4, 0x3a2a2a, 'stone').part('cyl', 0, 5.25, 0, 2.2, 0.15, 2.2, 0xff5a1f, 'glow');
        [[-1.4, 1], [1.2, 1.4]].forEach(([ox, oz]) => P.part('capsule', ox, 2.6, oz + 1.9, 0.5, 2.6, 0.3, 0xff6a00, 'glow', -0.3, 0, ox * 0.05));
        const smoke = [];
        for (let k = 0; k < 4; k++) { const s = this.mesh('sphere', new THREE.MeshStandardMaterial({ color: 0x777777, transparent: true, opacity: 0.5, roughness: 1 }), x, 6, z, 1.5, 1.5, 1.5); s.castShadow = false; smoke.push(s); }
        this.animated.push(t => smoke.forEach((s, k) => { const p = (t * 0.25 + k / 4) % 1; s.position.y = 5.6 + p * 6; s.scale.setScalar(1 + p * 2.2); s.material.opacity = 0.5 * (1 - p); s.position.x = x + Math.sin(p * 3 + k) * 0.8; }));
        break;
      }
      case 'crystal': {
        P.part('rock', 0, 0.6, 0, 5, 1.6, 5, 0x2a3358, 'stone').part('prism', 0, 5, 0, 2.4, 9, 2.4, 0x7ff6ff, 'shiny').part('prism', 1.6, 3, 0.4, 1.2, 5, 1.2, 0xb98cff, 'shiny', 0, 0, -0.35).part('prism', -1.5, 2.6, -0.5, 1.1, 4.4, 1.1, 0xff9ff3, 'shiny', 0, 0, 0.35);
        const glow = this.mesh('octa', new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), x, 10.8, z, 1, 1.5, 1); glow.castShadow = false;
        this.animated.push(t => { glow.rotation.y = t; glow.position.y = 10.8 + Math.sin(t * 1.5) * 0.3; });
        break;
      }
      case 'cosmic':
        P.part('cyl', 0, 0.3, 0, 6, 0.6, 6, 0x4a3f6a, 'stone');
        P.part('capsule', 0, 4.6, 0, 2.2, 2.6, 2.2, 0xf2f2ff, 'shiny').part('cone', 0, 8.3, 0, 2.2, 2.2, 2.2, 0xff4d6d, 'shiny').part('cyl', 0, 5.6, 1.08, 0.9, 0.1, 0.9, 0x7ff6ff, 'glow', Math.PI / 2);
        [0, 1, 2].forEach(k => { const a = k / 3 * Math.PI * 2; P.part(rbKey(0.2, 2.2, 1.4, 0.08, 1), Math.sin(a) * 1.25, 1.9, Math.cos(a) * 1.25, 1, 1, 1, 0xff4d6d, 'shiny', 0, a, 0); });
        P.part('cone', 0, 1.0, 0, 1.3, 0.8, 1.3, 0xffb000, 'glow', Math.PI);
        break;
    }
  },

  /* ---------- centrepiece (one per garden, same slot) ---------- */
  centerpiece(theme, x, z, rot, T, G) {
    const P = new Placer(x, z, rot);
    switch (theme) {
      case 'meadow': this.fountain(x, z, 0xe8e0cc, 0x4fc3ff, 0.82); break;
      case 'candy': {
        this.fountain(x, z, 0xdff0ff, 0x9fe6ff, 0.82);
        break;
      }
      case 'mushroom':
        P.part('cyl', 0, 0.25, 0, 7, 0.5, 7, 0x6c8a5a, 'leaf');
        P.part('cylT', 0, 2.6, 0, 1.6, 5.2, 1.6, 0xfff0d8).part('hemi', 0, 5.0, 0, 6.4, 3.6, 6.4, 0xb15cff, 'shiny');
        [0, 1, 2, 3, 4].forEach(k => { const a = k / 5 * Math.PI * 2; P.part('sphereLo', Math.sin(a) * 1.9, 6.1, Math.cos(a) * 1.9, 0.7, 0.35, 0.7, 0xfff17a, 'glow'); });
        for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; P.part('cylT', Math.sin(a) * 3.2, 0.7, Math.cos(a) * 3.2, 0.25, 0.9, 0.25, 0xf3e6cf).part('hemi', Math.sin(a) * 3.2, 1.1, Math.cos(a) * 3.2, 0.9, 0.6, 0.9, T.leaves[k % 3], 'glow'); }
        break;
      case 'desert': {
        P.part('torus', 0, 0.2, 0, 7.6, 7.6, 2.5, 0xd9a35d, 'stone', Math.PI / 2);
        const w = this.mesh(new THREE.CircleGeometry(3.7, 40), new THREE.MeshStandardMaterial({ color: 0x2fc6c9, roughness: 0.1, metalness: 0.15, emissive: 0x0f5f6f, emissiveIntensity: 0.3 }), x, 0.2, z); w.rotation.x = -Math.PI / 2; w.castShadow = false;
        [0, 2.1, 4.2].forEach((a, k) => { const r = 3.1; this.treeModel('palm', x + Math.sin(a + rot) * r, z + Math.cos(a + rot) * r, rot + a + Math.PI, 0.75, T, k); });
        break;
      }
      case 'coral': this.fountain(x, z, 0xfff0d8, 0x6fe0ff, 0.82); this.treeModel('coraltree', x, z, rot, 0.55, T, 0); break;
      case 'lava': {
        P.part('torus', 0, 0.25, 0, 7.4, 7.4, 2.6, 0x2e2626, 'stone', Math.PI / 2);
        const lp = this.mesh(new THREE.CircleGeometry(3.6, 40), new THREE.MeshBasicMaterial({ color: 0xff5a1f, toneMapped: false }), x, 0.2, z); lp.rotation.x = -Math.PI / 2; lp.castShadow = false;
        this.animated.push(t => lp.material.color.setHSL(0.05 + Math.sin(t * 2) * 0.02, 1, 0.52));
        P.part('prism', 0, 2.6, 0, 1.6, 5.2, 1.6, 0x1d1717, 'shiny').part('sphereLo', 0, 5.4, 0, 0.9, 0.9, 0.9, 0xffb000, 'glow');
        break;
      }
      case 'crystal': {
        P.part('cyl', 0, 0.4, 0, 6, 0.8, 6, 0x3c4a7a, 'stone').part('torus', 0, 0.8, 0, 6, 6, 1.6, 0x7ff6ff, 'glow', Math.PI / 2);
        const c = this.mesh('octa', MAT.solid(0x7ff6ff, { roughness: 0.15, metalness: 0.2, emissive: 0x3fb8c8, emissiveIntensity: 0.6 }), x, 4, z, 2.4, 4, 2.4);
        this.animated.push(t => { c.rotation.y = t * 0.6; c.position.y = 4 + Math.sin(t * 1.4) * 0.35; });
        break;
      }
      case 'cosmic': {
        P.part('cyl', 0, 0.4, 0, 6, 0.8, 6, 0x4a3f6a, 'stone').part('cylT', 0, 1.6, 0, 1.2, 1.6, 1.2, 0x6a5acd, 'shiny');
        const pl = this.mesh('sphere', MAT.solid(0xff7af6, { roughness: 0.5, emissive: 0x7a2a9a, emissiveIntensity: 0.5 }), x, 5.4, z, 3.6, 3.6, 3.6);
        const rg = this.mesh('torus', new THREE.MeshBasicMaterial({ color: 0x7ff6ff, toneMapped: false }), x, 5.4, z, 5.6, 5.6, 1.2); rg.rotation.x = 1.25; rg.castShadow = false;
        this.animated.push(t => { pl.rotation.y = t * 0.4; rg.rotation.z = t * 0.3; pl.position.y = rg.position.y = 5.4 + Math.sin(t) * 0.3; });
        break;
      }
    }
    if (theme === 'candy') { // giant candy cane on the fountain
      for (let s = 0; s < 8; s++) P.part('cyl', 0, 3.0 + s * 0.6, 0, 0.7, 0.6, 0.7, s % 2 ? 0xffffff : 0xff3b3b, 'shiny');
      for (let s = 0; s < 7; s++) { const a = s / 6 * Math.PI; P.part('sphere', (1 - Math.cos(a)) * 0.9, 7.8 + Math.sin(a) * 0.9, 0, 0.72, 0.72, 0.72, s % 2 ? 0xffffff : 0xff3b3b, 'shiny'); }
    }
  },

  setUnlocked(i, on) {
    const g = this.gardens[i];
    if (!g.lock) return;
    g.lock.dome.visible = !on; g.lock.sprite.visible = !on;
  },

  update(dt, t, focus) {
    for (const f of this.animated) f(t, dt);
    // sky and clouds travel with the player (always inside the draw distance); clouds drift around in a loop
    for (const c of this.clouds) { c.position.x += c.userData.speed * dt; if (Math.hypot(c.position.x, c.position.z) > 175 && c.position.x > 0) c.position.x = -c.position.x + 2; }
    this.sun.position.set(focus.x + 30, 62, focus.z + 24);
    this.sun.target.position.set(focus.x, 0, focus.z);
    this.sky.position.set(focus.x, 0, focus.z); this.cloudRoot.position.set(focus.x, 0, focus.z);
    if (this.mountains) this.mountains.position.set(focus.x, 0, focus.z);
    if (this.grassShader) this.grassShader.uniforms.uTime.value = t;
    // signs fade out when the camera gets right up to them (e.g. while flying)
    if (this.labels && this.camera) {
      const cp = this.camera.position, v = this._lv || (this._lv = new THREE.Vector3());
      for (const sp of this.labels) {
        if (!sp.parent) continue;
        sp.getWorldPosition(v);
        const dist = v.distanceTo(cp), d = dist / Math.max(1, sp.scale.x * 0.6);
        sp.material.opacity = U.clamp((d - 0.5) * 1.5, 0, 1);
        if (sp.userData.far) sp.visible = dist < sp.userData.far;   // small signs far away are not worth a draw call
      }
    }
  },
};
