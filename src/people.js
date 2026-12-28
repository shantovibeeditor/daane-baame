// The five players. The heads are wrapped with the user's own pictures (tools/heads.py makes public/c and heads.json);
// the bodies are built here from smooth shapes on a small skeleton, so jumping, landing, stumbling and sitting are real joint moves.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import HEADS from './heads.json';
import { MARK } from './config.js';
/** Sizes are measured from the pictures: body width, depth and height, leg and arm thickness (lr, ar), how far apart (la, sx), head size (hs). */
export const LOOKS = [
  { id: 'apa', wide: 1.14, deep: 1.12, lr: .105, la: .115, ar: .088, sx: .262, hs: 1.13, n: 'আপা', cut: 'sari', ear: .235 },
  { id: 'khamba', wide: 1.16, deep: 1.14, lr: .118, la: .114, ar: .092, sx: .292, hs: 1.02, n: 'খাম্বা', cut: 'suit', cuff: '#f5f5f7', watch: '#c3c8cf', ear: .272, rim: '#85858c' },
  { id: 'songbidhan', wide: 1.16, deep: 1.14, lr: .118, la: .114, ar: .092, sx: .292, hs: 1.02, n: 'সংবিধান', cut: 'suit', cuff: '#f5f5f7', watch: '#c3c8cf', ear: .268, rim: '#85858c' },
  { id: 'nana', wide: .93, deep: .98, lr: .1, la: .102, ar: .083, sx: .238, hs: .82, n: 'নানা', cut: 'panjabi', cuff: '#e6e2e6', watch: '#c3c8cf', ear: .268, rim: '#85858c' },
  { id: 'pm', wide: .9, deep: .88, up: 1.2, leg: 1.2, lr: .092, la: .1, ar: .074, sx: .236, al: .245, hs: .66, n: 'Next PM', cut: 'suit', cuff: '#e4e8f8', ear: .222 },
];
export const FACE = LOOKS.map((_, i) => `./c/f${i + 1}.webp${MARK}`);
const D = Math.PI / 180, TW = 1024, TH = 512, FULL = TH + 160, BODY = TH / (TH + 192); // the pictures hold extra strips: closed eyes and sad mouth under the face, trousers under the clothes
const OWN = .76, LIT = .27, own = (m, c = '#fff') => { m.toneMapped = false; m.color.set(c).multiplyScalar(LIT); m.emissive.set(c); m.emissiveIntensity = OWN; m.emissiveMap = m.map; m.needsUpdate = true; return m; };
const mats = new Map(), mat = (c, r = .78, extra) => { const k = c + r + (extra ? JSON.stringify(extra) : ''); if (!mats.has(k)) mats.set(k, own(new THREE.MeshStandardMaterial({ roughness: r, ...extra }), c)); return mats.get(k); };
const geo = new Map(), g = (k, f) => { if (!geo.has(k)) geo.set(k, f()); return geo.get(k); };
const caps = (r, l) => g(`c${r},${l}`, () => new THREE.CapsuleGeometry(r, l, 6, 16)), ball = r => g(`s${r}`, () => new THREE.SphereGeometry(r, 24, 18)), ring = (r, t) => g(`r${r},${t}`, () => new THREE.TorusGeometry(r, t, 8, 26));
const add = (to, geom, m, x = 0, y = 0, z = 0, s) => { const o = new THREE.Mesh(geom, m); o.position.set(x, y, z); if (s) o.scale.set(...s); o.castShadow = true; o.receiveShadow = true; to.add(o); return o; };
const joint = (to, x, y, z) => { const o = new THREE.Group(); o.position.set(x, y, z); to.add(o); return o; };

/* ---------- surfaces ---------- */
/** Half width, front depth and back depth of a shape at one height. rows = [height, width, front, back], going up. */
function at(rows, y) { let i = 1; while (i < rows.length - 1 && rows[i][0] < y) i++; const p = rows[i - 1], q = rows[i], k = Math.max(0, Math.min(1, (y - p[0]) / (q[0] - p[0] || 1))); return [1, 2, 3].map(n => p[n] + (q[n] - p[n]) * k); }
/** A closed or open surface round the vertical axis. Angle 0 is the front, plus goes to the viewer's right; u runs round, v goes up. */
function shell(rows, { t0 = -180, t1 = 180, nt = 48, nose, uv, grow = 0 } = {}) {
  const P = [], U = [], I = [], n = rows.length, y0 = rows[0][0], y1 = rows[n - 1][0];
  rows.forEach(([y, w, f, b], i) => { for (let j = 0; j <= nt; j++) { const deg = t0 + (t1 - t0) * j / nt, t = deg * D, c = Math.cos(t), x = (w + grow) * Math.sin(t); let z = ((c > 0 ? f : b) + grow) * c; if (nose && c > 0) z += nose[1] * Math.exp(-((x / nose[2]) ** 2) - ((y - nose[0]) / nose[3]) ** 2); P.push(x, y, z); U.push(...(uv ? uv(deg, y) : [deg / 360 + .5, (y - y0) / (y1 - y0)])); if (i < n - 1 && j < nt) { const a = i * (nt + 1) + j, u = a + nt + 1; I.push(a, a + 1, u, a + 1, u + 1, u); } } });
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); G.setIndex(I); G.computeVertexNormals();
  if (t1 - t0 === 360) { const N = G.attributes.normal, v = new THREE.Vector3(), w = new THREE.Vector3(); for (let i = 0; i < n; i++) { const a = i * (nt + 1), b = a + nt; v.fromBufferAttribute(N, a).add(w.fromBufferAttribute(N, b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); } } return G;
}
/** Closed eyes and the sad mouth: a small piece of the same skin that lies over the face. */
function patch(h, [a, c, b, d, x, y]) { const R = h.rows, y0 = R[0][0], y1 = R.at(-1)[0], n = 14, rows = [...Array(n + 1)].map((_, i) => { const v = y1 - (d + (c - d) * i / n) / TH * (y1 - y0); return [v, ...at(R, v)]; }), deg = p => p / TW * 360 - 180; return shell(rows, { t0: deg(a), t1: deg(b), nt: 22, nose: h.nose, grow: .003, uv: (t, v) => [(x + (t / 360 + .5) * TW - a) / TW, 1 - (y + (y1 - v) / (y1 - y0) * TH - c) / FULL] }); }
const loads = [], wrap = (file, colour, extra) => { const m = own(new THREE.MeshStandardMaterial({ roughness: .75, ...extra }), colour); loads.push(() => new Promise(ok => new THREE.TextureLoader().load(`./c/${file}.webp${MARK}`, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; m.map = t; own(m); ok(); }, undefined, ok))); return m; }, skins = HEADS.map((h, i) => wrap(i + 1, h.skin)), clothes = HEADS.map((h, i) => wrap('b' + (i + 1), h.colour.legs, { side: THREE.DoubleSide }));
let all, done = false; export const ready = () => all ||= Promise.all(loads.map(f => f())).then(() => { done = true; });

/* ---------- the cloth over the hair, painted on a canvas ---------- */
const cloths = new Map();
/** paint(ctx, X, Y): X turns an angle and Y a height into a place on the canvas, as somebody in front of the player sees it. */
function cloth(key, y0, y1, paint, W = 1024, H = 512) { if (!cloths.has(key)) { const k = document.createElement('canvas'); k.width = W; k.height = H; const c = k.getContext('2d'); paint(c, a => (a / 360 + .5) * W, y => (y1 - y) / (y1 - y0) * H, W, H); const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.wrapS = t.wrapT = THREE.RepeatWrapping; cloths.set(key, own(new THREE.MeshStandardMaterial({ map: t, roughness: .86, side: THREE.DoubleSide }))); } return cloths.get(key); }
function flowers(c, W, H, col, n, size, seed = 1) { let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; c.fillStyle = col; for (let i = 0; i < n; i++) { const x = r() * W, y = r() * H, a = r() * 6, k = size * (.7 + r() * .6); for (let p = 0; p < 5; p++) { c.beginPath(); c.ellipse(x + Math.cos(a + p * 1.257) * k, y + Math.sin(a + p * 1.257) * k, k * .75, k * .42, a + p * 1.257, 0, 7); c.fill(); } } }
const shade = (hex, k) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();
const scarf = () => cloth('scarf', 0, 1, (c, X, Y, W, H) => { c.fillStyle = '#f7a25c'; c.fillRect(0, 0, W, H); flowers(c, W, H, 'rgba(255,214,170,.6)', 44, 14, 3); }, 512, 512);

const JACKET = [[-.2, .02, .02, .02], [-.198, .272, .205, .205], [-.1, .264, .2, .2], [0, .25, .19, .192], [.1, .243, .186, .188], [.2, .244, .186, .19], [.29, .24, .18, .184], [.35, .222, .166, .172], [.4, .188, .146, .152], [.44, .146, .122, .128], [.475, .1, .096, .1], [.5, .07, .075, .075]];
const KURTA = JACKET.slice(3), SARI = KURTA, RISE = .045, part = (y0, y1) => (a, y) => [a / 360 + .5, 1 - (y1 - y) / (y1 - y0) * BODY];
const THIGH = .3, SHIN = .29; // upper and lower leg

const hand = () => g('hand', () => { const l = [], put = (G, x, y, z, rx = 0, rz = 0, k = [1, 1, 1]) => l.push(G.clone().applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)), new THREE.Vector3(...k)))); put(new THREE.SphereGeometry(.085, 20, 14), 0, -.075, 0, 0, 0, [.62, 1.02, .95]); const f = new THREE.CapsuleGeometry(.0265, .055, 5, 10); [[.052, -.14, .2], [.018, -.158, .06], [-.018, -.156, -.06], [-.052, -.138, -.2]].forEach(([z, y, a]) => put(f, .006, y, z, -a, .12)); put(f, .008, -.07, .088, -.85, 0, [1.05, .9, 1.05]); return mergeGeometries(l); });

export class Person {
  constructor(look) {
    const i = LOOKS[look] ? look : 0, L = this.look = LOOKS[i], h = HEADS[i], skin = mat(h.skin, .66), root = this.root = new THREE.Group(), body = this.body = joint(root, 0, .64, 0), chest = this.chest = joint(body, 0, 0, 0), sari = L.cut === 'sari', up = L.up || 1, T = THIGH * (L.leg || 1), S = SHIN * (L.leg || 1), size = [L.wide, up, L.deep], C = h.colour; this.legs = T + S;
    const wear = clothes[i], rise = RISE * up, put = (to, key, rows, y0) => add(to, g(key, () => shell(rows, { uv: part(y0, .5) })), wear, 0, rise, 0, size);
    if (L.cut === 'suit') put(chest, 'jacket', JACKET, -.2); if (L.cut === 'panjabi') { put(chest, 'kurta', KURTA, -.42); put(body, 'kurtaskirt', [[-.42, .312, .245, .245], [-.3, .296, .232, .232], [-.15, .272, .211, .211], [0, .25, .19, .192]], -.42); } if (sari) { put(chest, 'sari', SARI, -.645); put(body, 'sariskirt', [[-.645, .28, .23, .235], [-.45, .272, .222, .225], [-.2, .262, .21, .21], [0, .25, .19, .192]], -.645); }
    add(chest, caps(.085, .06), skin, 0, .47 * up, 0); if (L.cuff) add(chest, ring(.09, .016), mat(L.cuff, .8), 0, .515 * up, -.012, [L.wide, L.wide, 1.6]).rotation.x = Math.PI / 2 + .3;
    // head: its joint is the neck, the nose sits .2 above it
    const neck = this.head = joint(chest, 0, .49 * up, 0), head = joint(neck, 0, .2 * L.hs, .012),  y0 = h.rows[0][0], y1 = h.rows.at(-1)[0], face = skins[i]; head.scale.setScalar(L.hs); add(head, g('head' + i, () => shell(h.rows, { nt: 72, nose: h.nose, uv: (a, y) => [a / 360 + .5, 1 - (y1 - y) / (y1 - y0) * TH / FULL] })), face).receiveShadow = false; // no shadow from the veil or an arm over a face
   
    for (const [k, q] of [['sad', h.sad], ['shut', h.shut]]) if (q) { const m = this[k] = add(head, g(k + i, () => patch(h, q)), face); m.castShadow = m.receiveShadow = m.visible = false; }
    for (const s of [-1, 1]) { const e = add(head, ball(.08), skin, s * (L.ear - .012), .022, -.004, [.72, 1.02, .5]); e.rotation.set(0, s * .5, -s * .12); const n = add(head, ball(.05), mat(shade(h.skin, .8), .75), s * (L.ear + .012), .026, .026, [.52, .98, .3]); n.rotation.copy(e.rotation); if (sari) add(head, ball(.021), mat('#fff6ec', .25), s * (L.ear + .012), -.055, .03); }
    const arm = (c, r, y) => { for (const s of [-1, 1]) { const a = new THREE.Vector3(s * .226, y, .13), b = new THREE.Vector3(s * (L.ear + .012), y - .012, -.01), m = add(head, g('temple' + r, () => new THREE.CylinderGeometry(r, r, 1, 8)), mat(c, .35), ...a.clone().add(b).multiplyScalar(.5).toArray(), [1, a.distanceTo(b), 1]); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize()); } }; if (L.rim) arm(L.rim, .0055, .103); if (sari) arm('#17171b', .013, .108);
    if (sari) this.veil(head, chest, h);
    // arms and legs: [upper joint, lower joint]
    const sl = mat(C.sleeve, .86), r = L.ar, al = L.al || .215, tube = (a, b, h) => g(`t${a},${b},${h}`, () => new THREE.CylinderGeometry(a, b, h, 20)), hk = r / .088;
    this.arm = [1, -1].map(s => {
      const a = joint(chest, s * L.sx, (.39 + RISE - r * .3) * up, 0); add(a, ball(r * 1.04), sl); add(a, tube(r, r * .94, al), sl, 0, -al / 2, 0); const e = joint(a, 0, -al, 0); add(e, ball(r * .94), sl); add(e, tube(r * .94, r * .98, al * .62), sl, 0, -al * .31, 0);
      if (L.cuff) add(e, tube(r * .82, r * .84, .05), mat(L.cuff, .8), 0, -al * .62 - .015, 0); else add(e, tube(r * .66, r * .6, .09), mat(C.hand, .66), 0, -al * .62 - .03, 0);
      const wy = -al * .62 - (L.cuff ? .05 : .062), metal = (c, k) => { const m = add(e, ring(r * .66, k), mat(c, .32, { metalness: .5 }), 0, wy, 0); m.rotation.x = Math.PI / 2; m.scale.z = 1.7; }; if (sari) metal('#a4a6ae', .012); else if (s > 0 && L.watch) metal(L.watch, .011); if (s > 0 && (L.watch || sari)) { const d = add(e, tube(.036, .036, .016), mat(L.watch || '#a4a6ae', .3, { metalness: .5 }), r * .74, wy, 0); d.rotation.z = Math.PI / 2; add(e, tube(.029, .029, .019), mat(sari ? '#f4f4f4' : '#27345a', .3), r * .74, wy, 0).rotation.z = Math.PI / 2; }
      add(e, hand(), mat(C.hand, .66), 0, wy + .02, 0, [s * hk * 1.1, hk * 1.12, hk * 1.12]); return [a, e]; });
    const leg = mat(C.legs, .86), k = mat(sari ? C.shoe : '#1d1d20', .34), sole = mat(sari ? '#5a4030' : '#0f0f11', .7), q = L.lr;
    this.leg = [1, -1].map(s => {
      // the trousers of the picture run from the jacket (top) to the shoe; s > 0 is the leg on the viewer's right
      const a = joint(body, s * L.la, -.02, 0), end = S * .9, top = { suit: .16, panjabi: .38, sari: 0 }[L.cut], cut = (y0, y1, r0, r1, off) => g(`leg${i},${s},${off}`, () => shell([[y0, r0, r0, r0], [(y0 + y1) / 2, (r0 + r1) / 2, (r0 + r1) / 2, (r0 + r1) / 2], [y1, r1, r1, r1]], { nt: 24, uv: (d, y) => [(s > 0 ? .5 : 0) + .004 + (d / 360 + .5) * .492, (1 - BODY) * (1 - Math.min(.99, Math.max(.01, (-(y + off) - top) / (T + end - top))))] }));
      add(a, ball(q), leg); add(a, cut(-T, 0, q, q, 0), wear); const e = joint(a, 0, -T, 0); add(e, ball(q * .99), leg); add(e, cut(-end, 0, q * .96, q, -T), wear);
      const f = joint(e, 0, -S, 0), o = joint(f, 0, 0, 0), z = q / .118; o.rotation.y = s * .42; add(o, ball(.1), k, 0, .012, .085, [1.08 * z, .72, 1.5 * z]); add(o, ball(.1), k, 0, .035, -.01, [1 * z, .85, 1.05 * z]); add(o, tube(.1, .1, .026), sole, 0, -.033, .06, [1.06 * z, 1, 1.75 * z]); return [a, e, f]; });
    const total = .065 + this.legs + .49 * up + (.2 + y1) * L.hs, k2 = 1.7 / total; root.scale.setScalar(k2); this.tall = 1.8; if (!done) { root.visible = false; ready().then(() => { root.visible = true; }); } // never a head without its face
    /* sitting: how much higher the hips are than the bench expects */ this.high = (.065 + this.legs) * k2 - .6; this.p = {}; this.t = Math.random() * 9;
  }
  /** The end of the sari over the hair and down the back. */
  veil(head, chest, h) {
    const m = scarf(), uv = (a, y) => [a / 100, y * 1.9], line = mat('#ee7c33', .8), v = (G, i) => new THREE.Vector3().fromBufferAttribute(G.attributes.position, i), nt = 34;
    const hood = g('hood', () => { const r = []; for (let k = 0; k <= 32; k++) { const q = k / 32, y = -.34 + .7645 * Math.sin(q * Math.PI / 2), [w, , b] = at(h.rows, y), low = Math.max(0, .1 - y), top = Math.max(0, (y - .1) / .3245), out = .05 * (1 - top ** 5); r.push([y + .034 * top ** 2, Math.max(w, y < .1 ? .258 : 0) + out + low * .2, .16, Math.max(b, y < .1 ? .27 : 0) + out * .8 + low * .12]); } return shell(r, { t0: 82, t1: 278, nt, uv }); });
    add(head, hood, m); add(head, g('hoodrim', () => { const l = [], e = j => { for (let i = 0; i < 31; i++) l.push(v(hood, (j ? 30 - i : i) * (nt + 1) + j)); }; e(0); e(nt); return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(l), 120, .017, 8); }), line);
    const fall = g('fall', () => shell([[-.3, .455, .2, .36], [-.15, .44, .2, .35], [0, .425, .2, .34], [.15, .405, .2, .33], [.3, .38, .2, .32], [.42, .345, .2, .31], [.5, .3, .2, .29]], { t0: 90, t1: 270, nt: 30, uv })); add(chest, fall, m);
    for (const j of [0, 30]) add(chest, g('fallrim' + j, () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([...Array(7)].map((_, i) => v(fall, i * 31 + j))), 30, .016, 8)), line); add(chest, g('fallhem', () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([...Array(31)].map((_, j) => v(fall, j))), 40, .016, 8)), line);
  }
  /** Moves every joint towards a pose. Numbers left out go back to rest. */
  pose(q, dt, speed = 14) {
    const k = 1 - Math.exp(-dt * speed), P = this.p, v = (n, d = 0) => P[n] = (P[n] ?? d) + ((q[n] ?? d) - (P[n] ?? d)) * k;
    const c = v('c', .12), sit = v('sit'), a = c * 1.15; this.body.position.y = .045 + Math.cos(a) * this.legs + .02 - sit * .02; this.body.rotation.set(v('lean', .06), v('twist'), v('tilt')); this.chest.rotation.set(v('bend', .08) + c * .22, 0, v('side'));
    this.head.rotation.set(v('nod') - c * .15, v('look'), v('hx'));
    this.arm.forEach(([u, e], i) => { const s = i ? -1 : 1, n = i ? 'r' : 'l'; u.rotation.set(-v('f' + n, .25), 0, s * v('o' + n, .22)); e.rotation.set(-v('e' + n, .55), 0, 0); });
    this.leg.forEach(([u, e, f], i) => { const s = i ? -1 : 1, n = i ? 'R' : 'L', x = v('k' + n), sp = v('sp', .07); const b = Math.max(a + x, sit * 1.5), l = Math.max((a + x) * 2, sit * 1.5); u.rotation.set(-b, 0, s * sp); e.rotation.x = l; f.rotation.x = Math.min(0, b - l) * (sit > .5 ? 0 : 1) - v('toe') * .7; });
    this.t += dt; if (this.shut) this.shut.visible = this.t % 3.4 < .12; const m = v('smile', 1); if (this.sad) this.sad.visible = m < .2;
  }
}
