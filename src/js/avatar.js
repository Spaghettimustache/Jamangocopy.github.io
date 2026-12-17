'use strict';
/* =====================================================================
   Avatar: the uploaded R15-style avatar (embedded GLB with every clothing
   item as its own skinned mesh). Each Character gets a clone; the game's
   procedural rig still drives the pose, and its rotations are copied onto
   the avatar bones every frame (plus IK so hands/feet stay planted).
   ===================================================================== */
const AVATAR_SCALE = 1.3;
// shop items: [mesh name, display name, slot, price, icon colour]
const CLOTHES = [
  ['ClassicTee', 'Classic Tee', 'shirt', 0, '#2f7dff'],
  ['StripedTee', 'Striped Tee', 'shirt', 2500, '#3fae6a'],
  ['Hoodie', 'Cozy Hoodie', 'shirt', 25000, '#8a8f99'],
  ['FlannelShirt', 'Flannel Shirt', 'shirt', 120000, '#c0392b'],
  ['SportsJersey', 'Sports Jersey', 'shirt', 900000, '#7b3fe4'],
  ['Jeans', 'Jeans', 'pants', 0, '#3b5b8c'],
  ['CargoShorts', 'Cargo Shorts', 'pants', 4000, '#b8a27a'],
  ['Joggers', 'Joggers', 'pants', 40000, '#4a5560'],
  ['CamoPants', 'Camo Pants', 'pants', 300000, '#5d6b3a'],
  ['Sneakers', 'Sneakers', 'shoes', 0, '#ff4757'],
  ['Boots', 'Boots', 'shoes', 60000, '#6b4428'],
  ['MessyHair', 'Messy Hair', 'hair', 0, '#5a3a22'],
  ['SpikyHair', 'Spiky Hair', 'hair', 15000, '#f2c94c'],
  ['Headphones', 'Headphones', 'head', 80000, '#2b2b33'],
  ['TopHat', 'Top Hat', 'head', 500000, '#1d1d22'],
  ['RoyalCrown', 'Royal Crown', 'head', 25e6, '#ffc83a'],
  ['GlowHalo', 'Glow Halo', 'head', 2e9, '#fff7a8'],
  ['CoolShades', 'Cool Shades', 'face', 150000, '#111111'],
  ['CozyScarf', 'Cozy Scarf', 'neck', 50000, '#d35454'],
  ['AdventureBackpack', 'Backpack', 'back', 200000, '#2e8b57'],
  ['HeroCape', 'Hero Cape', 'back', 5e6, '#b0182a'],
  ['AngelWings', 'Angel Wings', 'back', 5e10, '#ffffff'],
];
const CLOTH_SLOTS = ['shirt', 'pants', 'shoes', 'hair', 'head', 'face', 'neck', 'back'];
const DEFAULT_OUTFIT = { shirt: 0, pants: 5, shoes: 9, hair: 11, head: -1, face: -1, neck: -1, back: -1 };
// emotes = clips in the avatar file
// emotes: [clip name, label, icon]. All free. Wave and Dance come with the avatar file,
// the rest are keyframed here (see Avatar.buildEmotes).
const EMOTES = [['Wave', 'Wave', '👋'], ['Dance', 'Dance', '🕺'], ['Cheer', 'Cheer', '🙌'], ['Clap', 'Clap', '👏'],
  ['Flex', 'Flex', '💪'], ['Salute', 'Salute', '🫡'], ['Point', 'Point', '👉'], ['Bow', 'Bow', '🙇'],
  ['Shrug', 'Shrug', '🤷'], ['Jacks', 'Jumping Jacks', '🤸'], ['Spin', 'Spin', '🌀'], ['Dab', 'Dab', '😎'],
  ['Floss', 'Floss', '🦷'], ['Robot', 'Robot', '🤖'], ['Sit', 'Sit', '🪑'], ['Laugh', 'Laugh', '😂'],
  ['Facepalm', 'Facepalm', '🤦'], ['Think', 'Think', '🤔'], ['Guitar', 'Air Guitar', '🎸'], ['Kick', 'Karate Kick', '🥋'],
  ['Victory', 'Victory', '🏆'], ['Chicken', 'Chicken Dance', '🐔'], ['Disco', 'Disco', '🪩'], ['Yawn', 'Sleepy', '😴']];

const Avatar = {
  ready: false, failed: false, gltf: null, waiting: [],
  load() {
    if (this.gltf || this.loading) return; this.loading = true;
    try {
      if (typeof GLTFLoader === 'undefined' || !window.AVATAR_GLB_B64) throw new Error('no avatar data');
      const bin = atob(window.AVATAR_GLB_B64), buf = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
      const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
      loader.parse(buf.buffer, '', g => {
        this.gltf = g;
        g.scene.traverse(o => {
          if (o.isMesh) {
            o.castShadow = true; o.frustumCulled = false;
            const ms = Array.isArray(o.material) ? o.material : [o.material];
            ms.forEach(m => { if (m.name === 'HaloGlow') { m.emissive = new THREE.Color(0xfff2a0); m.emissiveIntensity = 1.2; } });
          }
        });
        this.clips = {}; g.animations.forEach(a => this.clips[a.name] = a);
        this.buildEmotes();
        this.ready = true; const w = this.waiting; this.waiting = []; w.forEach(f => f());
      }, e => { this.failed = true; console.warn('avatar failed to load', e); });
    } catch (e) { this.failed = true; console.warn(e); }
  },
  whenReady(f) { if (this.ready) f(); else if (!this.failed) { this.waiting.push(f); this.load(); } },
  create() {
    const scene = SkeletonUtils.clone(this.gltf.scene);
    const bones = {}, meshes = {};
    scene.traverse(o => { if (o.isBone) bones[o.name] = o; });
    // clothing items with several materials load as a Group of skinned meshes, so look them up by name
    CLOTHES.forEach(([name]) => { const o = scene.getObjectByName(name); if (o) meshes[name] = o; });
    scene.scale.setScalar(AVATAR_SCALE);
    return { scene, bones, meshes, mixer: null, action: null, emote: null, outfit: null };
  },
  // outfit: {slot: item index or -1}
  dress(av, outfit) {
    const o = Object.assign({}, DEFAULT_OUTFIT, outfit || {});
    av.outfit = o;
    CLOTHES.forEach(([name]) => { if (av.meshes[name]) av.meshes[name].visible = false; });
    CLOTH_SLOTS.forEach(s => { const it = CLOTHES[o[s]]; if (it && it[2] === s && av.meshes[it[0]]) av.meshes[it[0]].visible = true; });
  },
  // wire format: array of item indices (one per slot, -1 = none)
  pack(o) { return CLOTH_SLOTS.map(s => (o && Number.isInteger(o[s])) ? o[s] : DEFAULT_OUTFIT[s]); },
  unpack(a) {
    const o = Object.assign({}, DEFAULT_OUTFIT);
    if (Array.isArray(a)) CLOTH_SLOTS.forEach((s, i) => { const v = a[i] | 0; if (v === -1 || (CLOTHES[v] && CLOTHES[v][2] === s)) o[s] = v; });
    return o;
  },
};

/* ---------- Character <-> avatar glue ---------- */
const _aq = new THREE.Quaternion(), _aq2 = new THREE.Quaternion(), _av1 = new THREE.Vector3(), _av2 = new THREE.Vector3(), _av3 = new THREE.Vector3(),
  _av4 = new THREE.Vector3(), _av5 = new THREE.Vector3(), _av6 = new THREE.Vector3();
const HAND_FLAT = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));

Character.prototype.useAvatar = function (outfit) {
  this.wantOutfit = outfit;
  if (this.av) { Avatar.dress(this.av, outfit); return; }
  if (this.avPending) return; this.avPending = true;
  Avatar.whenReady(() => {
    if (this.disposed) return;
    const av = this.av = Avatar.create();
    Avatar.dress(av, this.wantOutfit);
    this.root.add(av.scene);
    this.body.visible = false;             // procedural body is still posed (hidden) and drives the avatar
    if (this.chain) this._chainToAvatar();
    this.syncAvatar(0);
  });
};
Character.prototype.setOutfit = function (outfit) { this.wantOutfit = outfit; if (this.av) Avatar.dress(this.av, outfit); };

// the S chain sits on the avatar's chest when the avatar is active
Character.prototype._chainToAvatar = function () {
  const ut = this.av.bones.UpperTorso; if (!ut || !this.chain) return;
  ut.add(this.chain);
  // the chain was built for the old torso (neck at ~1.0 above the hip); avatar neck is 0.49 above UpperTorso (avatar units)
  this.chain.scale.setScalar(0.62 / AVATAR_SCALE * 1.25);
  this.chain.position.set(0, (0.49 - 0.97 * 0.62 * 1.25 / AVATAR_SCALE), -0.01);
};

Character.prototype.playEmote = function (name) {
  if (!this.av || !Avatar.clips[name]) return false;
  const av = this.av;
  if (!av.mixer) av.mixer = new THREE.AnimationMixer(av.scene);
  if (av.emote === name) return true;
  if (av.action) av.action.stop();
  av.action = av.mixer.clipAction(Avatar.clips[name]); av.action.reset().play(); av.emote = name;
  return true;
};
Character.prototype.stopEmote = function () { const av = this.av; if (av && av.action) { av.action.stop(); av.action = null; av.emote = null; } };

Character.prototype.handsWorldAvatar = function (out) {
  const B = this.av.bones; this.syncAvatar(0); this.root.updateMatrixWorld(true);
  B.LeftHand.localToWorld(_av1.set(0, -0.08, 0)); B.RightHand.localToWorld(_av2.set(0, -0.08, 0));
  return out.copy(_av1).add(_av2).multiplyScalar(0.5);
};

// swing a bone (world space) so that its child direction points along `dir`
function _swing(bone, from, to) {
  _aq.setFromUnitVectors(from, to);
  bone.getWorldQuaternion(_aq2);
  _aq2.premultiply(_aq);                                  // desired world rotation
  bone.parent.getWorldQuaternion(_aq).invert();
  bone.quaternion.copy(_aq.multiply(_aq2));
  bone.updateMatrixWorld(true);
}
// 2-bone IK on avatar bones A->B->C towards world target T, bending toward pole point
function _ik2(A, B, C, T, pole) {
  A.getWorldPosition(_av1); B.getWorldPosition(_av2); C.getWorldPosition(_av3);
  const la = _av1.distanceTo(_av2), lb = _av2.distanceTo(_av3);
  const d = _av4.copy(T).sub(_av1); let dist = d.length();
  dist = Math.min(Math.max(dist, 0.02), (la + lb) * 0.999); d.normalize();
  const cosA = Math.min(1, Math.max(-1, (la * la + dist * dist - lb * lb) / (2 * la * dist)));
  const along = la * cosA, h = Math.sqrt(Math.max(0, la * la - along * along));
  const bn = _av5.copy(pole).sub(_av1); bn.addScaledVector(d, -bn.dot(d));
  if (bn.lengthSq() < 1e-8) bn.set(0, 0, 1); bn.normalize();
  const E = _av6.copy(_av1).addScaledVector(d, along).addScaledVector(bn, h);
  // upper bone: current dir A->B  ->  A->E
  const cur = _av2.clone().sub(_av1).normalize(), want = E.clone().sub(_av1).normalize();
  _swing(A, cur, want);
  B.getWorldPosition(_av2); C.getWorldPosition(_av3);
  const tgt = _av1.copy(_av1).addScaledVector(d, dist);
  const cur2 = _av3.clone().sub(_av2).normalize(), want2 = tgt.sub(_av2).normalize();
  _swing(B, cur2, want2);
}

Character.prototype.syncAvatar = function (dt) {
  const av = this.av; if (!av) return;
  const B = av.bones;
  this.body.visible = false;
  B.LowerTorso.quaternion.copy(this.body.quaternion);
  B.LowerTorso.position.copy(this.body.position).divideScalar(AVATAR_SCALE);
  B.UpperTorso.quaternion.identity();
  B.Head.quaternion.copy(this.head.quaternion);
  const pairs = [[this.armL, 'Left', 'Arm'], [this.armR, 'Right', 'Arm'], [this.legL, 'Left', 'Leg'], [this.legR, 'Right', 'Leg']];
  for (const [l, s, k] of pairs) {
    B[s + 'Upper' + k].quaternion.copy(l.up.quaternion);
    B[s + 'Lower' + k].quaternion.copy(l.low.quaternion);
  }
  B.LeftHand.quaternion.identity(); B.RightHand.quaternion.identity(); B.LeftFoot.quaternion.identity(); B.RightFoot.quaternion.identity();

  // emote (only while standing still): the clip overrides the bones it animates
  if (av.action) {
    if (this.mode !== 'loco' || this.lastSpeed > 0.4) this.stopEmote();
    else { av.mixer.update(dt); return; }
  }
  // exercise poses: IK so hands / toes land where the game rig put them (avatar proportions differ)
  if (this.ikP && this.mode === 'push' && this.blendT > 0.3) {
    const P = this.ikP;
    this.root.updateMatrixWorld(true);
    const R = this.root, gsh = _av1, ash = _av2;
    const doLimb = (limb, s, end, flatten) => {
      const up = B[s + 'Upper' + end], low = B[s + 'Lower' + end], tip = B[s + (end === 'Arm' ? 'Hand' : 'Foot')];
      // offset the target by how far the avatar's limb root sits from the game rig's limb root
      limb.up.getWorldPosition(gsh); up.getWorldPosition(ash);
      const tgtRoot = (end === 'Arm' ? (s === 'Left' ? P.handL : P.handR) : (s === 'Left' ? P.footL : P.footR));
      const T = R.localToWorld(tgtRoot.clone());
      T.x += ash.x - gsh.x; T.z += ash.z - gsh.z;
      if (end === 'Arm') { if (flatten) { const back = new THREE.Vector3(0, 0, -0.1).applyQuaternion(R.quaternion); T.add(back); T.y += 0.02; } }
      else T.y += 0.1;
      const pole = limb.low.getWorldPosition(new THREE.Vector3()).sub(gsh).add(ash);
      _ik2(up, low, tip, T, pole);
      if (flatten) {
        // lay the hand flat on the ground, fingers forward
        R.getWorldQuaternion(_aq2); _aq2.multiply(HAND_FLAT);
        tip.parent.getWorldQuaternion(_aq).invert();
        tip.quaternion.copy(_aq.multiply(_aq2));
      }
    };
    doLimb(this.armL, 'Left', 'Arm', P.handL.y < 0.3);
    doLimb(this.armR, 'Right', 'Arm', P.handR.y < 0.3);
    doLimb(this.legL, 'Left', 'Leg', false);
    doLimb(this.legR, 'Right', 'Leg', false);
  }
};

/* ---------- shop thumbnails: each item rendered on its own ---------- */
Avatar.thumbs = {};
Avatar.thumb = function (i) {
  if (this.thumbs[i]) return this.thumbs[i];
  if (!this.ready) return '';
  if (!PetFactory.thumbRenderer) PetFactory.thumb(0);
  const R = PetFactory.thumbRenderer, scene = PetFactory.thumbScene, cam = PetFactory.thumbCam;
  if (!R) return '';
  if (!this.thumbAv) this.thumbAv = this.create();
  const av = this.thumbAv, it = CLOTHES[i];
  Object.values(av.meshes).forEach(m => m.visible = false);
  const body = av.scene.getObjectByName('Body'); if (body) body.visible = it[2] === 'hair' || it[2] === 'face' || it[2] === 'head';
  const m = av.meshes[it[0]]; if (!m) return '';
  m.visible = true;
  av.scene.rotation.y = it[2] === 'back' ? Math.PI - 0.45 : 0.45;
  scene.add(av.scene); av.scene.updateMatrixWorld(true);
  const bb = new THREE.Box3();
  m.traverse(o => { if (o.isMesh) { o.computeBoundingBox && o.computeBoundingBox(); bb.union(new THREE.Box3().copy(o.boundingBox || new THREE.Box3()).applyMatrix4(o.matrixWorld)); } });
  if (body && body.visible) { const hb = new THREE.Box3(); body.traverse(o => { if (o.isMesh) { o.computeBoundingBox(); hb.union(o.boundingBox.clone().applyMatrix4(o.matrixWorld)); } }); bb.min.y = Math.max(Math.min(bb.min.y, hb.max.y - 0.75 * AVATAR_SCALE), hb.max.y - 0.75 * AVATAR_SCALE); bb.min.x = Math.min(bb.min.x, -0.3); bb.max.x = Math.max(bb.max.x, 0.3); }
  const c = bb.getCenter(new THREE.Vector3()), size = Math.max(bb.max.y - bb.min.y, bb.max.x - bb.min.x, bb.max.z - bb.min.z, 0.2);
  cam.position.set(c.x, c.y + size * 0.25, c.z + size * 2.6); cam.lookAt(c);
  R.render(scene, cam);
  const url = this.thumbs[i] = R.domElement.toDataURL();
  scene.remove(av.scene);
  return url;
};


/* ---------- keyframed emotes ----------
   Angles in degrees on the avatar's bones (rest pose: arms hang down, +x = the avatar's left).
   Arm: x -90 = forward, x -180 = straight up, z +90 (left) / -90 (right) = out to the side.
   Forearm x -90 bends the elbow forward. Leg x -90 = leg forward, lower leg x +90 bends the knee.
   UpperTorso x +30 bows forward. 'y' = hip height offset (avatar units).                     */
Avatar.buildEmotes = function () {
  const D = Math.PI / 180, Q = new THREE.Quaternion(), E = new THREE.Euler();
  const L = 'Left', R = 'Right';
  // mirror a left-side pose onto the right side
  const mir = ([x, y, z]) => [x, -y, -z];
  const defs = {
    Cheer: { t: 1, k: { LeftUpperArm: [[-170, 0, 25], [-180, 0, 10], [-170, 0, 25]], RightUpperArm: [[-170, 0, -25], [-180, 0, -10], [-170, 0, -25]],
      LeftLowerArm: [[-10, 0, 0], [-40, 0, 0], [-10, 0, 0]], RightLowerArm: [[-10, 0, 0], [-40, 0, 0], [-10, 0, 0]], Head: [[-15, 0, 0], [-20, 0, 0], [-15, 0, 0]] }, y: [0, 0.12, 0] },
    Clap: { t: 0.5, k: { LeftUpperArm: [[-70, 0, 30], [-75, 0, 8], [-70, 0, 30]], RightUpperArm: [[-70, 0, -30], [-75, 0, -8], [-70, 0, -30]],
      LeftLowerArm: [[-40, 0, 0], [-30, 0, 0], [-40, 0, 0]], RightLowerArm: [[-40, 0, 0], [-30, 0, 0], [-40, 0, 0]] } },
    Flex: { t: 1.4, k: { LeftUpperArm: [[0, 0, 90], [0, 0, 95], [0, 0, 90]], RightUpperArm: [[0, 0, -90], [0, 0, -95], [0, 0, -90]],
      LeftLowerArm: [[0, 0, 100], [0, 0, 125], [0, 0, 100]], RightLowerArm: [[0, 0, -100], [0, 0, -125], [0, 0, -100]], UpperTorso: [[0, 0, 0], [-6, 0, 0], [0, 0, 0]], Head: [[-10, 20, 0], [-10, -20, 0], [-10, 20, 0]] } },
    Salute: { t: 2, k: { RightUpperArm: [[-90, 0, -60], [-92, 0, -62], [-90, 0, -60]], RightLowerArm: [[-130, 0, 0], [-132, 0, 0], [-130, 0, 0]], Head: [[-5, 0, 0], [-5, 0, 0], [-5, 0, 0]] }, once: 0 },
    Point: { t: 1.6, k: { RightUpperArm: [[-90, 0, -10], [-95, 25, -10], [-90, 0, -10]], RightLowerArm: [[0, 0, 0], [0, 0, 0], [0, 0, 0]], Head: [[0, 0, 0], [0, -15, 0], [0, 0, 0]] } },
    Bow: { t: 2.4, k: { UpperTorso: [[0, 0, 0], [55, 0, 0], [55, 0, 0], [0, 0, 0]], Head: [[0, 0, 0], [20, 0, 0], [20, 0, 0], [0, 0, 0]],
      RightUpperArm: [[0, 0, 0], [-40, 0, -10], [-40, 0, -10], [0, 0, 0]], RightLowerArm: [[0, 0, 0], [-90, 0, 0], [-90, 0, 0], [0, 0, 0]] } },
    Shrug: { t: 1.6, k: { LeftUpperArm: [[0, 0, 10], [-20, 0, 35], [0, 0, 10]], RightUpperArm: [[0, 0, -10], [-20, 0, -35], [0, 0, -10]],
      LeftLowerArm: [[-20, 0, 0], [-90, -30, 0], [-20, 0, 0]], RightLowerArm: [[-20, 0, 0], [-90, 30, 0], [-20, 0, 0]], Head: [[0, 0, 0], [0, 0, 18], [0, 0, 0]] } },
    Jacks: { t: 0.9, k: { LeftUpperArm: [[0, 0, 10], [0, 0, 170], [0, 0, 10]], RightUpperArm: [[0, 0, -10], [0, 0, -170], [0, 0, -10]],
      LeftUpperLeg: [[0, 0, 0], [0, 0, 22], [0, 0, 0]], RightUpperLeg: [[0, 0, 0], [0, 0, -22], [0, 0, 0]] }, y: [0, 0.15, 0] },
    Spin: { t: 1.2, k: { LowerTorso: [[0, 0, 0], [0, 120, 0], [0, 240, 0], [0, 360, 0]], LeftUpperArm: [[0, 0, 80], [0, 0, 85], [0, 0, 85], [0, 0, 80]], RightUpperArm: [[0, 0, -80], [0, 0, -85], [0, 0, -85], [0, 0, -80]] } },
    Dab: { t: 1.4, k: { RightUpperArm: [[-130, 0, -60], [-135, 0, -62], [-130, 0, -60]], RightLowerArm: [[0, 0, 0], [0, 0, 0], [0, 0, 0]],
      LeftUpperArm: [[-80, 0, -30], [-82, 0, -32], [-80, 0, -30]], LeftLowerArm: [[-110, 0, 0], [-115, 0, 0], [-110, 0, 0]], Head: [[30, -10, -25], [32, -10, -28], [30, -10, -25]] } },
    Floss: { t: 0.7, k: { LeftUpperArm: [[-20, 0, -15], [20, 0, 20], [-20, 0, -15]], RightUpperArm: [[20, 0, -20], [-20, 0, 15], [20, 0, -20]], LowerTorso: [[0, 0, 10], [0, 0, -10], [0, 0, 10]] } },
    Robot: { t: 1.6, k: { LeftUpperArm: [[-90, 0, 0], [-90, 0, 0], [0, 0, 0], [0, 0, 0], [-90, 0, 0]], LeftLowerArm: [[0, 0, 0], [-90, 0, 0], [-90, 0, 0], [0, 0, 0], [0, 0, 0]],
      RightUpperArm: [[0, 0, 0], [0, 0, 0], [-90, 0, 0], [-90, 0, 0], [0, 0, 0]], RightLowerArm: [[-90, 0, 0], [0, 0, 0], [0, 0, 0], [-90, 0, 0], [-90, 0, 0]], Head: [[0, 30, 0], [0, 30, 0], [0, -30, 0], [0, -30, 0], [0, 30, 0]] }, step: true },
    Sit: { t: 3, k: { LeftUpperLeg: [[-90, 0, 5], [-90, 0, 5]], RightUpperLeg: [[-90, 0, -5], [-90, 0, -5]], LeftLowerLeg: [[90, 0, 0], [90, 0, 0]], RightLowerLeg: [[90, 0, 0], [90, 0, 0]],
      LeftUpperArm: [[-45, 0, 5], [-45, 0, 5]], RightUpperArm: [[-45, 0, -5], [-45, 0, -5]], Head: [[0, 0, 0], [-5, 15, 0]] }, y: [-0.4, -0.4] },
    Laugh: { t: 0.5, k: { UpperTorso: [[-10, 0, 0], [-20, 0, 0], [-10, 0, 0]], Head: [[-20, 0, 0], [-30, 0, 0], [-20, 0, 0]],
      LeftUpperArm: [[-30, 0, 15], [-30, 0, 15], [-30, 0, 15]], RightUpperArm: [[-30, 0, -15], [-30, 0, -15], [-30, 0, -15]], LeftLowerArm: [[-80, 0, -40], [-80, 0, -40], [-80, 0, -40]], RightLowerArm: [[-80, 0, 40], [-80, 0, 40], [-80, 0, 40]] } },
    Facepalm: { t: 2, k: { RightUpperArm: [[-60, 0, -15], [-62, 0, -15], [-60, 0, -15]], RightLowerArm: [[-120, 0, 30], [-125, 0, 30], [-120, 0, 30]], Head: [[25, 0, 0], [25, 10, 0], [25, -10, 0]], UpperTorso: [[10, 0, 0], [10, 0, 0], [10, 0, 0]] } },
    Think: { t: 2.4, k: { RightUpperArm: [[-30, 0, -10], [-30, 0, -10], [-30, 0, -10]], RightLowerArm: [[-140, 0, 20], [-140, 0, 20], [-140, 0, 20]], LeftUpperArm: [[-30, 0, 10], [-30, 0, 10], [-30, 0, 10]], LeftLowerArm: [[-90, 0, -50], [-90, 0, -50], [-90, 0, -50]], Head: [[-10, 0, 12], [-15, 0, 18], [-10, 0, 12]] } },
    Guitar: { t: 0.45, k: { LeftUpperArm: [[-55, 0, 45], [-55, 0, 45], [-55, 0, 45]], LeftLowerArm: [[-30, 0, 0], [-30, 0, 0], [-30, 0, 0]], RightUpperArm: [[-40, 0, -10], [-25, 0, -15], [-40, 0, -10]], RightLowerArm: [[-90, 0, 40], [-60, 0, 40], [-90, 0, 40]],
      Head: [[20, 0, 0], [-10, 0, 0], [20, 0, 0]], LeftUpperLeg: [[-10, 0, 8], [-10, 0, 8], [-10, 0, 8]] } },
    Kick: { t: 1.2, k: { RightUpperLeg: [[0, 0, 0], [-40, 0, 0], [-95, 0, 0], [0, 0, 0]], RightLowerLeg: [[0, 0, 0], [80, 0, 0], [0, 0, 0], [0, 0, 0]], LeftUpperArm: [[-60, 0, 20], [-60, 0, 20], [-60, 0, 20], [-60, 0, 20]], LeftLowerArm: [[-100, 0, 0], [-100, 0, 0], [-100, 0, 0], [-100, 0, 0]],
      RightUpperArm: [[-60, 0, -20], [-40, 0, -50], [-40, 0, -50], [-60, 0, -20]], RightLowerArm: [[-100, 0, 0], [-60, 0, 0], [-60, 0, 0], [-100, 0, 0]], UpperTorso: [[0, 0, 0], [-10, 0, 0], [-15, 0, 0], [0, 0, 0]] } },
    Victory: { t: 0.6, k: { LeftUpperArm: [[-150, 0, 30], [-175, 0, 20], [-150, 0, 30]], RightUpperArm: [[-150, 0, -30], [-175, 0, -20], [-150, 0, -30]], LeftLowerArm: [[-40, 0, 0], [-5, 0, 0], [-40, 0, 0]], RightLowerArm: [[-40, 0, 0], [-5, 0, 0], [-40, 0, 0]], Head: [[-20, 0, 0], [-25, 0, 0], [-20, 0, 0]] }, y: [0, 0.06, 0] },
    Chicken: { t: 0.5, k: { LeftUpperArm: [[0, 0, 20], [0, 0, 55], [0, 0, 20]], RightUpperArm: [[0, 0, -20], [0, 0, -55], [0, 0, -20]], LeftLowerArm: [[0, 0, -130], [0, 0, -130], [0, 0, -130]], RightLowerArm: [[0, 0, 130], [0, 0, 130], [0, 0, 130]],
      Head: [[10, 0, 0], [-15, 0, 0], [10, 0, 0]], LeftUpperLeg: [[-20, 0, 0], [0, 0, 0], [-20, 0, 0]], LeftLowerLeg: [[40, 0, 0], [0, 0, 0], [40, 0, 0]] }, y: [-0.05, 0, -0.05] },
    Disco: { t: 1, k: { RightUpperArm: [[-160, 0, -40], [-20, 0, 40], [-160, 0, -40]], LeftUpperArm: [[0, 0, 20], [0, 0, 20], [0, 0, 20]], LeftLowerArm: [[-60, 0, 0], [-60, 0, 0], [-60, 0, 0]],
      LowerTorso: [[0, 0, 8], [0, 0, -8], [0, 0, 8]], Head: [[0, 0, -10], [0, 0, 10], [0, 0, -10]] } },
    Yawn: { t: 3, k: { LeftUpperArm: [[0, 0, 0], [-170, 0, 20], [-170, 0, 20], [0, 0, 0]], RightUpperArm: [[0, 0, 0], [-170, 0, -20], [-170, 0, -20], [0, 0, 0]], LeftLowerArm: [[0, 0, 0], [-40, 0, 0], [-40, 0, 0], [0, 0, 0]], RightLowerArm: [[0, 0, 0], [-40, 0, 0], [-40, 0, 0], [0, 0, 0]],
      Head: [[0, 0, 0], [-30, 0, 0], [-30, 0, 0], [15, 0, 8]], UpperTorso: [[0, 0, 0], [-12, 0, 0], [-12, 0, 0], [5, 0, 0]] } },
  };
  void L; void R; void mir;
  for (const [name, d] of Object.entries(defs)) {
    const tracks = [];
    for (const [bone, keys] of Object.entries(d.k)) {
      const n = keys.length, times = keys.map((_, i) => i / (n - 1) * d.t), vals = [];
      keys.forEach(([x, y, z]) => { Q.setFromEuler(E.set(x * D, y * D, z * D, 'YXZ')); vals.push(Q.x, Q.y, Q.z, Q.w); });
      tracks.push(new THREE.QuaternionKeyframeTrack(bone + '.quaternion', times, vals, d.step ? THREE.InterpolateDiscrete : THREE.InterpolateLinear));
    }
    if (d.y) {
      const n = d.y.length, times = d.y.map((_, i) => i / (n - 1) * d.t), vals = [];
      d.y.forEach(y => vals.push(0, 0.770 + y, 0));
      tracks.push(new THREE.VectorKeyframeTrack('LowerTorso.position', times, vals));
    }
    this.clips[name] = new THREE.AnimationClip(name, d.t, tracks);
  }
};
