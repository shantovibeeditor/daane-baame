// Everything you see: the courtyard at night, the six taped boxes, the things that block them, the players and the camera behind your own player.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Person } from './people.js';
import { hop, BOXES } from './rules.js';

const IN = 1.7, OUT = 2.36, MID = .72, FAR = 3.05, STEP = Math.PI * 2 / BOXES, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ease = t => t * t * (3 - 2 * t);
const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647, near = (a, b) => b + Math.round((a - b) / (Math.PI * 2)) * Math.PI * 2;

/** Uneven flat stones like an old courtyard, as a picture that repeats without a seam. Returns colour and height. */
function stones(size = 512, n = 9) {
  const r = rng(77), pts = []; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) pts.push([(x + .5 + (r() - .5) * .78) / n, (y + .5 + (r() - .5) * .78) / n, r(), r()]);
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = size; return c; }, A = mk(), B = mk(), a = A.getContext('2d'), b = B.getContext('2d'), ia = a.createImageData(size, size), ib = b.createImageData(size, size), tones = [[205, 176, 146], [190, 160, 132], [214, 189, 162], [196, 158, 136], [180, 152, 128]];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, cx = Math.floor(u * n), cy = Math.floor(v * n); let d1 = 9, d2 = 9, w = null;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const gx = cx + i, gy = cy + j, p = pts[((gy + n) % n) * n + (gx + n) % n], px = p[0] + (gx < 0 ? -1 : gx >= n ? 1 : 0), py = p[1] + (gy < 0 ? -1 : gy >= n ? 1 : 0), d = Math.hypot(u - px, v - py); if (d < d1) { d2 = d1; d1 = d; w = p; } else if (d < d2) d2 = d; }
    const e = Math.min(1, (d2 - d1) * n * 5.5), g = (r() - .5) * 13, t = tones[Math.floor(w[2] * 5)], l = .9 + w[3] * .16, k = (y * size + x) * 4, m = e < .5 ? .62 + e * .5 : .87 + (e - .5) * .26;
    for (let c = 0; c < 3; c++) ia.data[k + c] = t[c] * l * m + g; ia.data[k + 3] = 255; const h = Math.min(255, 90 + e * 135 + g * 1.6); ib.data[k] = ib.data[k + 1] = ib.data[k + 2] = h; ib.data[k + 3] = 255;
  }
  a.putImageData(ia, 0, 0); b.putImageData(ib, 0, 0); return [A, B].map((c, i) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 4); t.anisotropy = 8; if (!i) t.colorSpace = THREE.SRGBColorSpace; return t; });
}

class Actor {
  constructor(stage, info, seat) { this.stage = stage; this.id = info.id; this.man = new Person(info.look); this.g = this.man.root; stage.scene.add(this.g); this.ang = 0; this.r = IN; this.at = { box: 0, out: false }; this.q = []; this.mood = 0; this.moodT = 0; this.off = 0; this.air = 0; this.lift = 0; this.seat = seat; this.shade = stage.blob(); this.place(); this.beat = Math.random() * 6; }
  put(box, out, now) { this.at = { box, out }; const cur = this.q[this.q.length - 1] || this.h || { a: this.ang, r: this.r }, a = near(cur.a, box * STEP), r = out ? OUT : IN; if (now) { this.ang = a; this.r = r; this.q = []; this.h = null; } else if (Math.abs(a - cur.a) > .05 || Math.abs(r - cur.r) > .05) this.q.push({ a, r, high: .34 }); }
  jump(m, blocked) {
    const last = this.q[this.q.length - 1] || this.h, a0 = last ? last.a : this.ang, was = this.at.box, to = hop(this.at, m, blocked), side = m === 'L' || m === 'R'; let n = 0; if (side) { n = (to.box - was + BOXES) % BOXES || BOXES; if (m === 'R') n = n - BOXES || -BOXES; }
    const r = side ? (to.out ? OUT : IN) : m === 'O' ? (this.at.out ? FAR : OUT) : this.at.out ? IN : MID; this.at = to; this.q.push({ a: a0 + n * STEP, r, high: .42 + (Math.abs(n) > 1 ? .3 : 0), side: side ? Math.sign(n) : 0, fast: this.q.length > 0 });
  }
  bounce() { if (!this.h && !this.q.length) this.q.push({ a: this.ang, r: this.r, high: .16 }); }
  feel(mood, secs) { this.mood = mood; this.moodT = secs; }
  place() { if (this.bench) return; const c = Math.cos(this.ang), s = Math.sin(this.ang); this.g.position.set(c * this.r, this.lift, s * this.r); this.g.rotation.y = Math.atan2(-c, -s); }
  tick(dt, t) {
    if (this.moodT > 0 && (this.moodT -= dt) <= 0) this.mood = 0; let q;
    if (!this.h && this.q.length) { const n = this.q.shift(); this.h = { ...n, a0: this.ang, r0: this.r, t: 0, d: n.high < .2 ? .24 : n.high > .6 ? .44 : .36 }; this.stage.onHop?.(this); }
    if (this.h) {
      const h = this.h; h.t = Math.min(1, h.t + dt / h.d * (this.q.length ? 1.6 : 1)); const k = ease(h.t); this.ang = h.a0 + (h.a - h.a0) * k; this.r = h.r0 + (h.r - h.r0) * k; const up = 4 * h.t * (1 - h.t); this.lift = up * h.high;
      q = { c: .1 + .35 * (1 - up), kL: .75 * up, kR: .55 * up, ol: .5 + up * 1.1, or: .5 + up * 1.1, fl: .3, fr: .3, el: .5, er: .5, tilt: (h.side || 0) * up * .16, toe: up * .8, sp: .16, sw: up }; if (h.t >= 1) { this.h = null; this.lift = 0; this.squash = 1; this.stage.land(this); }
    } else {
      this.squash = Math.max(0, (this.squash || 0) - dt * 5); const b = Math.sin(t * 2.6 + this.beat);
      q = { c: .2 + b * .025 + this.squash * .42, fl: .42 + b * .05, fr: .42 - b * .05, ol: .3 + this.squash * .4, or: .3 + this.squash * .4, el: 1.1, er: 1.1, bend: .1, side: Math.sin(t * 1.3 + this.beat) * .03, look: Math.sin(t * .7 + this.beat) * .22 };
      if (this.mood === 'oops') { const w = Math.sin(t * 17); q = { c: .34, ol: 1.25 + w * .55, or: 1.25 - w * .55, fl: .2, fr: .2, el: .3, er: .3, tilt: Math.sin(t * 9) * .17, lean: .2 * Math.sin(t * 7), smile: -1, sp: .2 }; }
      if (this.mood === 'sad') q = { c: .22, fl: 2.5, fr: 2.5, ol: .28, or: .28, el: 2.1, er: 2.1, nod: .42, bend: .25, smile: -1 };
      if (this.mood === 'cheer') { const j = Math.abs(Math.sin(t * 7.5 + this.beat)); this.lift = this.bench ? 0 : j * .2; q = { c: .12 + (1 - j) * .28, ol: 2.5 + Math.sin(t * 14) * .2, or: 2.5 - Math.sin(t * 14) * .2, fl: 0, fr: 0, el: .25, er: .25, smile: 1.6, twist: Math.sin(t * 3.7) * .3 }; } else this.lift = 0;
    }
    if (this.bench) { this.walk(dt); if (this.bench.done) q = this.mood === 'cheer' ? { sit: 1, c: 0, ol: 2.3 + Math.sin(t * 13) * .3, or: 2.3 - Math.sin(t * 13) * .3, el: .3, er: .3, smile: 1.5 } : { sit: 1, c: 0, fl: .75, fr: .75, ol: .16, or: .16, el: .75, er: .75, bend: .16, look: Math.sin(t * .8 + this.beat) * .4, nod: .06, smile: .5 }; }
    this.man.pose(q, dt, this.h ? 26 : 15); this.place(); const y = this.g.position.y; this.shade.position.set(this.g.position.x, .012, this.g.position.z); this.shade.scale.setScalar(this.bench?.done ? .001 : 1 - Math.min(.45, y * .7)); this.shade.material.opacity = .5 - Math.min(.32, y * .5);
  }
  /** Out: hop away to the bench and watch from there. */
  leaveRing() { const s = this.stage.benchSeat(this.seat), from = this.g.position.clone(); from.y = 0; this.bench = { from, to: s.pos, ry: s.ry, t: 0, r0: this.g.rotation.y, done: false }; this.q = []; this.h = null; }
  walk(dt) { const b = this.bench; if (b.done) return; b.t = Math.min(1, b.t + dt / 1.25); const p = b.from.clone().lerp(b.to, b.t), n = 4, f = b.t * n % 1; p.y = b.t < 1 ? 4 * f * (1 - f) * .32 + b.to.y * Math.max(0, b.t * 4 - 3) : b.to.y; this.g.position.copy(p); const dir = Math.atan2(b.to.x - b.from.x, b.to.z - b.from.z), want = b.t > .85 ? b.ry : dir; this.g.rotation.y += Math.atan2(Math.sin(want - this.g.rotation.y), Math.cos(want - this.g.rotation.y)) * Math.min(1, dt * 14); if (b.t >= 1) { b.done = true; this.g.rotation.y = b.ry; } }
  drop() { this.stage.scene.remove(this.g, this.shade); }
}

export class Stage {
  constructor(canvas) {
    const R = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.12;
    const S = this.scene = new THREE.Scene(); S.background = new THREE.Color('#1a1422'); S.fog = new THREE.Fog('#1a1422', 13, 24); const pm = new THREE.PMREMGenerator(R); S.environment = pm.fromScene(new RoomEnvironment(), .04).texture; S.environmentIntensity = .34; this.cam = new THREE.PerspectiveCamera(46, 1, .1, 60);
    this.actors = new Map(); this.blocked = []; this.props = []; this.rings = []; this.time = 0; this.look = V(); this.camAng = .6; this.zoom = 0; this.build(); this.size(); addEventListener('resize', () => this.size()); this.mode = 'show';
  }
  size() { const w = innerWidth, h = innerHeight; this.r.setPixelRatio(Math.min(devicePixelRatio || 1, this.most || 2)); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); const half = Math.tan(this.cam.fov * Math.PI / 360) * Math.min(1, this.cam.aspect * 1.02); this.dist = Math.max(7.4, 2.5 / half); this.wide = w > h; }
  build() {
    const S = this.scene, r = rng(5), [col, bump] = stones(), floor = new THREE.Mesh(new THREE.CircleGeometry(9, 64), new THREE.MeshStandardMaterial({ map: col, bumpMap: bump, bumpScale: 2.2, roughness: .86 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; S.add(floor);
    const sun = new THREE.DirectionalLight('#ffdcae', 2.5); sun.position.set(4.5, 7.5, 2.5); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); Object.assign(sun.shadow.camera, { left: -5.6, right: 5.6, top: 5.6, bottom: -5.6, near: 1, far: 18 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .025; sun.shadow.radius = 4; S.add(sun, new THREE.HemisphereLight('#8fa0ff', '#6b4630', .75)); const rim = new THREE.DirectionalLight('#6f8cff', .7); rim.position.set(-5, 4, -5); S.add(rim);
    // blue tape boxes, put down by hand so not perfectly straight
    this.tape = []; for (let i = 0; i < BOXES; i++) { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: '#2f78ff', roughness: .55, emissive: '#1a55e0', emissiveIntensity: .45 }), s = .34; for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(s * 2 + (r() - .3) * .08, .006, .05), m), a = k * Math.PI / 2; b.position.set(Math.sin(a) * s, .006 + k * .0008, Math.cos(a) * s); b.rotation.y = a + (r() - .5) * .05; b.receiveShadow = true; g.add(b); } const a = i * STEP; g.position.set(Math.cos(a) * IN, 0, Math.sin(a) * IN); g.rotation.y = -a + (r() - .5) * .07; g.userData.m = m; S.add(g); this.tape.push(g); }
    // round brick wall with plants, a lamp string and the bench
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(6.6, 6.6, 1.5, 64, 1, true), new THREE.MeshStandardMaterial({ map: this.bricks(), roughness: .92, side: THREE.BackSide })); wall.position.y = .75; wall.receiveShadow = true; S.add(wall); const lid = new THREE.Mesh(new THREE.TorusGeometry(6.6, .11, 8, 80), new THREE.MeshStandardMaterial({ color: '#cbb197', roughness: .8 })); lid.rotation.x = Math.PI / 2; lid.position.y = 1.52; S.add(lid);
    const leaf = new THREE.IcosahedronGeometry(.13, 0), flat = new THREE.MeshStandardMaterial({ roughness: .75, flatShading: true }), N = 1500, bush = new THREE.InstancedMesh(leaf, flat, N), o = new THREE.Object3D(), c = new THREE.Color(), greens = ['#2f6b35', '#3c7f3c', '#26552f', '#56913f'], blooms = ['#c0268a', '#e23aa0', '#a32bbd', '#f0b429'], spots = [.35, 1.25, 2.2, 3.05, 4.0, 4.75, 5.6];
    for (let i = 0; i < N; i++) { const k = i % spots.length, a = spots[k] + (r() + r() - 1) * .4, h = r(), rad = 6.42 - Math.abs(r() + r() - 1) * .5 - (1 - h) * .1; o.position.set(Math.cos(a) * rad, .25 + h * 1.75, Math.sin(a) * rad); o.rotation.set(r() * 6, r() * 6, 0); const s = .55 + r() * .9; o.scale.set(s, s * .55, s); o.updateMatrix(); bush.setMatrixAt(i, o.matrix); bush.setColorAt(i, c.set(r() < .26 ? blooms[k % 4] : greens[Math.floor(r() * 4)])); } S.add(bush);
    const pots = new THREE.InstancedMesh(new THREE.LatheGeometry([[0, 0], [.17, 0], [.24, .3], [.27, .3], [.27, .37], [.22, .37], [.2, .3]].map(p => new THREE.Vector2(...p)), 20), new THREE.MeshStandardMaterial({ color: '#b4562f', roughness: .8 }), 14); for (let i = 0; i < 14; i++) { const a = spots[i % 7] + (i < 7 ? -.13 : .12), s = .9 + r() * .5; o.position.set(Math.cos(a) * 5.85, 0, Math.sin(a) * 5.85); o.rotation.set(0, 0, 0); o.scale.setScalar(s); o.updateMatrix(); pots.setMatrixAt(i, o.matrix); } pots.castShadow = true; pots.receiveShadow = true; S.add(pots);
    const fall = new THREE.InstancedMesh(new THREE.CircleGeometry(.045, 5), new THREE.MeshStandardMaterial({ roughness: .8, side: THREE.DoubleSide }), 170); for (let i = 0; i < 170; i++) { const a = r() * 6.28, d = 1 + Math.sqrt(r()) * 5; o.position.set(Math.cos(a) * d, .012, Math.sin(a) * d); o.rotation.set(-Math.PI / 2 + (r() - .5) * .5, 0, r() * 6); const s = .6 + r() * .9; o.scale.set(s, s * 1.5, 1); o.updateMatrix(); fall.setMatrixAt(i, o.matrix); fall.setColorAt(i, c.set(r() < .7 ? '#e3b22c' : '#c83a8e')); } fall.receiveShadow = true; S.add(fall);
    const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(.055, 12, 10), new THREE.MeshBasicMaterial({ color: '#ffd68a', toneMapped: false }), 48), pts = []; for (let i = 0; i <= 96; i++) { const a = i / 96 * Math.PI * 2, y = 2.35 - Math.abs(Math.sin(a * 4)) * -.0 - .32 * Math.sin((i % 12) / 12 * Math.PI); pts.push(V(Math.cos(a) * 6.3, y, Math.sin(a) * 6.3)); if (i < 96 && i % 2 === 0) { o.position.copy(pts[i]).y -= .07; o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); bulbs.setMatrixAt(i / 2, o.matrix); } } S.add(bulbs, new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 190, .012, 5), new THREE.MeshBasicMaterial({ color: '#2a2024' })));
    this.benchA = -Math.PI / 2 + .25; const wood = new THREE.MeshStandardMaterial({ color: '#8a5a35', roughness: .75 }), bg = new THREE.Group(); for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(3.3, .05, .12), wood); p.position.set(0, .44, -.21 + i * .14); bg.add(p); } for (const x of [-1.45, 0, 1.45]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.1, .42, .5), wood); p.position.set(x, .21, 0); bg.add(p); } bg.children.forEach(p => { p.castShadow = p.receiveShadow = true; }); bg.position.set(Math.cos(this.benchA) * 5.1, 0, Math.sin(this.benchA) * 5.1); bg.rotation.y = Math.atan2(-Math.cos(this.benchA), -Math.sin(this.benchA)); S.add(bg); this.benchG = bg; bg.updateMatrixWorld();
    const k = document.createElement('canvas'); k.width = k.height = 64; const x = k.getContext('2d'), gr = x.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(0,0,0,.95)'); gr.addColorStop(.5, 'rgba(0,0,0,.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); this.blobT = new THREE.CanvasTexture(k);
    this.mark = new THREE.Mesh(new THREE.RingGeometry(.43, .5, 40), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .85, depthWrite: false })); this.mark.rotation.x = -Math.PI / 2; this.mark.position.y = .016; this.mark.visible = false; S.add(this.mark);
  }
  bricks() { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'), r = rng(9); x.fillStyle = '#8d7a6a'; x.fillRect(0, 0, 256, 128); for (let j = 0; j < 8; j++) for (let i = -1; i < 8; i++) { x.fillStyle = `hsl(${14 + r() * 10} ${34 + r() * 12}% ${38 + r() * 12}%)`; x.fillRect(i * 32 + (j % 2 ? 16 : 0) + 1, j * 16 + 1, 30, 14); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(20, 1.2); t.colorSpace = THREE.SRGBColorSpace; return t; }
  blob() { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.blobT, transparent: true, opacity: .5, depthWrite: false })); m.rotation.x = -Math.PI / 2; this.scene.add(m); return m; }
  benchSeat(i) { const p = V(-1.32 + i * .66, 0, .03).applyMatrix4(this.benchG.matrixWorld); p.y = -.1; return { pos: p, ry: this.benchG.rotation.y }; }
  /** What stands in a closed box: a site helmet, a bucket or a cooking pot. */
  prop(i) {
    const g = new THREE.Group(), m = (c, rough, metal = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal, side: THREE.DoubleSide }), put = (geom, mt, y = 0) => { const o = new THREE.Mesh(geom, mt); o.position.y = y; o.castShadow = o.receiveShadow = true; g.add(o); return o; }, L = p => new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), 32);
    if (i % 3 === 0) { const y = m('#f6cf1c', .35); put(new THREE.SphereGeometry(.25, 30, 16, 0, Math.PI * 2, 0, Math.PI / 2), y, .05).scale.set(1, 1.08, 1.15); put(new THREE.CylinderGeometry(.31, .32, .03, 32), y, .045).scale.z = 1.2; put(new THREE.TorusGeometry(.25, .025, 8, 24, Math.PI), y, .06).rotation.y = Math.PI / 2; }
    else if (i % 3 === 1) { put(L([[0, .02], [.2, .02], [.27, .42], [.295, .42], [.295, .45], [.255, .45], [.19, .05]]), m('#d9342b', .4)); const h = put(new THREE.TorusGeometry(.27, .012, 6, 24, Math.PI), m('#dddddd', .3, .8), .43); h.rotation.x = -1.2; }
    else { put(L([[0, .01], [.2, .02], [.3, .13], [.3, .22], [.22, .33], [.22, .36], [.31, .38], [.31, .4], [.2, .38], [.19, .33]]), m('#cfd3d8', .28, .85)); put(L([[0, .47], [.03, .46], [.03, .43], [.24, .4], [.24, .385]]), m('#b9bec5', .3, .85)); }
    return g;
  }
  block(list, quick) {
    this.blocked = list.slice(); const old = this.props; this.props = list.map(b => { const o = old.find(p => p.box === b && !p.gone); if (o) return o; const kinds = old.filter(p => !p.gone).map(p => p.k), k = [0, 1, 2].find(x => !kinds.includes(x) && !list.some(y => old.find(p => p.box === y && p.k === x))) ?? b % 3, g = this.prop(this.pk = ((this.pk ?? -1) + 1) % 3); g.position.set(Math.cos(b * STEP) * IN, 0, Math.sin(b * STEP) * IN); g.rotation.y = b * 1.3; this.scene.add(g); return { box: b, g, k, t: quick ? 1 : 0 }; });
    for (const o of old) if (!this.props.includes(o)) this.scene.remove(o.g); this.tape.forEach((t, i) => t.userData.m.color.set(list.includes(i) ? '#7c8597' : '#2f78ff'));
  }
  /** Puts a match on the stage. st is Match.state(), people is the room list. */
  begin(st, people, meId) { for (const a of this.actors.values()) a.drop(); this.actors.clear(); this.meId = meId; this.rings.forEach(r => this.scene.remove(r.m)); this.rings = []; let i = 0; for (const [id, box, , alive] of st.p) { const info = people.find(p => p.id === id); if (!info) continue; const a = new Actor(this, info, i++); this.actors.set(id, a); a.put(box ?? 0, !!st.out, true); a.place(); if (!alive) { a.leaveRing(); a.bench.t = .999; } } this.block(st.bl, true); this.mode = this.actors.has(meId) && !this.actors.get(meId).bench ? 'me' : 'show'; const me = this.actors.get(meId); if (me) this.camAng = near(me.ang, this.camAng); }
  hop(id, m) { this.actors.get(id)?.jump(m, this.blocked); }
  bounce(id) { this.actors.get(id)?.bounce(); }
  remove(id) { this.actors.get(id)?.drop(); this.actors.delete(id); }
  /** The call is over: mistakes stumble first, then everybody goes to the right place. */
  settle(st, bad) { const slow = new Set(bad.map(b => b.id)), n = ++this.turn || (this.turn = 1); for (const b of bad) { const a = this.actors.get(b.id); a?.feel('oops', b.card === 'red' ? 1.1 : .95); } const seats = () => { if (n !== this.turn) return; for (const [id, box, , alive] of st.p) { const a = this.actors.get(id); if (!a || a.bench) continue; if (!alive) { a.leaveRing(); if (id === this.meId) this.mode = 'show'; } else a.put(box, !!st.out); } this.block(st.bl); }; if (slow.size) { for (const [id, box, , alive] of st.p) if (!slow.has(id) && alive && st.bl.join() === this.blocked.join()) this.actors.get(id)?.put(box, !!st.out); setTimeout(seats, 1000); } else seats(); }
  cheer(id) { for (const [k, a] of this.actors) a.feel(k === id ? 'cheer' : a.bench ? 'cheer' : 'sad', 9); this.star = id; this.mode = 'win'; }
  land(a) { const m = new THREE.Mesh(this.ringG ||= new THREE.RingGeometry(.3, .36, 32), new THREE.MeshBasicMaterial({ color: a.id === this.meId ? '#ffffff' : '#d9c3a5', transparent: true, opacity: .7, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(a.g.position.x, .02, a.g.position.z); this.scene.add(m); this.rings.push({ m, t: 0 }); this.onLand?.(a); }
  /** Screen place just above somebody's head, for the name label. */
  above(id, v = this._v ||= V()) { const a = this.actors.get(id); if (!a) return null; v.copy(a.g.position); v.y += (a.man.look.small ? 1.42 : 1.66) - (a.bench?.done ? .1 : 0); v.project(this.cam); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, on: v.z < 1 }; }
  /** Weak phones: draw fewer dots, then leave out the shadows, until it runs smoothly. */
  ease(ms) { this.slow = (this.slow ?? 14) * .97 + ms * .03; this.since = (this.since || 0) + 1; if (this.slow < 24 || this.since < 90) return; this.since = 0; const pr = this.r.getPixelRatio(); if (pr > 1.05) this.most = Math.max(1, pr * .75); else if (this.r.shadowMap.enabled) { this.r.shadowMap.enabled = false; this.scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); } else return; this.size(); this.slow = 14; }
  frame(dt) {
    this.time += dt; const t = this.time, me = this.actors.get(this.meId); for (const a of this.actors.values()) a.tick(dt, t);
    for (const p of this.props) if (p.t < 1) { p.t = Math.min(1, p.t + dt * 2.6); p.g.position.y = (1 - p.t) ** 2 * 3 * (p.t < 1 ? 1 : 0); } for (const r of this.rings) { r.t += dt * 3; r.m.scale.setScalar(1 + r.t * 1.1); r.m.material.opacity = .7 * (1 - r.t); } this.rings = this.rings.filter(r => r.t < 1 || (this.scene.remove(r.m), r.m.material.dispose(), false));
    const k = 1 - Math.exp(-dt * 7.5); let D = this.dist, tilt = .83, aim = V(0, .45, 0); this.mark.visible = false;
    if (this.mode === 'me' && me) { this.camAng += (me.ang - this.camAng) * k; aim = V(Math.cos(this.camAng) * .28, .4, Math.sin(this.camAng) * .28); this.mark.visible = true; this.mark.position.x = me.shade.position.x; this.mark.position.z = me.shade.position.z; this.mark.scale.setScalar(1 + Math.sin(t * 4) * .03); }
    else if (this.mode === 'win' && this.actors.get(this.star)) { const w = this.actors.get(this.star); const goal = near(this.camA2 ?? this.camAng, w.ang + Math.PI + Math.sin(t * .5) * .35); this.camA2 = (this.camA2 ?? this.camAng) + (goal - (this.camA2 ?? this.camAng)) * (1 - Math.exp(-dt * 2.2)); this.camAng = this.camA2; aim = w.g.position.clone(); aim.y = .75; D = 4.6; tilt = .3; }
    else { this.camAng += dt * .1; tilt = .62; }
    if (this.mode !== 'win') this.camA2 = null; this.D = (this.D ?? D) + (D - (this.D ?? D)) * k * .6; this.tilt = (this.tilt ?? tilt) + (tilt - (this.tilt ?? tilt)) * k * .6; this.look.lerp(aim, this.mode === 'me' ? k : k * .6);
    const f = Math.cos(this.tilt) * this.D, base = this.mode === 'win' ? this.look : V(); this.cam.position.set(base.x + Math.cos(this.camAng) * f, .4 + Math.sin(this.tilt) * this.D, base.z + Math.sin(this.camAng) * f); this.cam.lookAt(this.look); this.r.render(this.scene, this.cam);
  }
}
