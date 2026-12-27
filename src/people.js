// The five players. Built from smooth shapes on a small skeleton, so jumping, landing, stumbling and sitting are real joint moves.
import * as THREE from 'three';
export const LOOKS = [
  { id: 'bhai', n: 'ভাইয়া', dot: '#3f9b5f', skin: '#c68a5e', top: '#3f8f5a', cut: 'hoodie', legs: '#23283a', shoe: '#f2efe8', hair: 'short', beard: 1 },
  { id: 'apu', n: 'আপু', dot: '#f2b01e', skin: '#d79d70', top: '#f0a91b', cut: 'kurti', trim: '#c2255c', legs: '#c2255c', shoe: '#7a2c1a', hair: 'long' },
  { id: 'chacha', n: 'চাচা', dot: '#3b7ddd', skin: '#b97c51', top: '#f4f1e8', cut: 'tee', lungi: '#2f6fd0', trim: '#d8322f', shoe: '#5a3a25', hair: 'short', grey: 1, mous: 1, belly: 1 },
  { id: 'khala', n: 'খালা', dot: '#a14fd1', skin: '#cc9166', top: '#7b3fb5', cut: 'sari', trim: '#f4c63d', legs: '#7b3fb5', shoe: '#5a2b16', hair: 'bun', glass: 1 },
  { id: 'pichchi', n: 'পিচ্চি', dot: '#e8503a', skin: '#d39a6d', top: '#e8503a', cut: 'tee', legs: '#2f4a7a', short: 1, shoe: '#ffffff', hair: 'cap', trim: '#1f6fe0', small: 1 },
];
const mats = new Map(), mat = (c, r = .78, extra) => { const k = c + r + (extra ? JSON.stringify(extra) : ''); if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: r, ...extra })); return mats.get(k); };
const geo = new Map(), g = (k, f) => { if (!geo.has(k)) geo.set(k, f()); return geo.get(k); };
const caps = (r, l) => g(`c${r},${l}`, () => new THREE.CapsuleGeometry(r, l, 6, 14)), ball = r => g(`s${r}`, () => new THREE.SphereGeometry(r, 24, 18)), lathe = (k, pts) => g('l' + k, () => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 28));
const add = (to, geom, m, x = 0, y = 0, z = 0, s) => { const o = new THREE.Mesh(geom, m); o.position.set(x, y, z); if (s) o.scale.set(...s); o.castShadow = true; o.receiveShadow = true; to.add(o); return o; };
const joint = (to, x, y, z) => { const o = new THREE.Group(); o.position.set(x, y, z); to.add(o); return o; };

function lungiCloth(c) {
  const k = document.createElement('canvas'); k.width = k.height = 64; const x = k.getContext('2d'); x.fillStyle = c; x.fillRect(0, 0, 64, 64); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(0, 26, 64, 6); x.fillRect(26, 0, 6, 64); x.fillStyle = 'rgba(10,20,60,.35)'; x.fillRect(0, 6, 64, 9); x.fillRect(6, 0, 9, 64);
  const t = new THREE.CanvasTexture(k); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(7, 3); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshStandardMaterial({ map: t, roughness: .85, side: THREE.DoubleSide });
}
const TH = .3, SH = .29; // upper and lower leg

export class Person {
  constructor(look) {
    const L = this.look = LOOKS[look] || LOOKS[0], skin = mat(L.skin, .62), top = mat(L.top), leg = mat(L.legs || L.skin), root = this.root = new THREE.Group(), body = this.body = joint(root, 0, .64, 0);
    const wide = L.belly ? 1.14 : L.cut === 'sari' || L.cut === 'kurti' ? .92 : 1;
    const chest = this.chest = joint(body, 0, 0, 0), torso = lathe('torso', [[0, -.06], [.15, -.05], [.185, .02], [.18, .14], [.195, .27], [.19, .36], [.14, .44], [.07, .48], [0, .49]]); add(chest, torso, top, 0, 0, 0, [wide, 1, .76 * (L.belly ? 1.25 : 1)]);
    add(chest, caps(.062, .05), skin, 0, .5, 0);
    if (L.cut === 'hoodie') { add(chest, g('hood', () => new THREE.TorusGeometry(.115, .052, 10, 22)), top, 0, .455, -.03, [1.05, 1.1, .9]).rotation.x = 1.25; add(chest, g('pocket', () => new THREE.CapsuleGeometry(.05, .14, 4, 10)), mat('#357a4c'), 0, .1, .125, [1, 1, .45]).rotation.z = Math.PI / 2; }
    if (L.cut === 'kurti') { add(body, lathe('kurti', [[.17, .1], [.19, 0], [.24, -.2], [.27, -.34], [.255, -.34], [.2, -.1]]), mat(L.top, .8, { side: THREE.DoubleSide }), 0, 0, 0, [1, 1, .8]); const o = mat(L.trim, .7); add(chest, g('orna', () => new THREE.TorusGeometry(.15, .034, 8, 24, Math.PI * 1.1)), o, 0, .4, .0, [1.1, 1, 1]).rotation.set(1.9, 0, -.15); add(chest, caps(.035, .34), o, .1, .2, -.15, [1.3, 1, .6]).rotation.z = .06; }
    if (L.cut === 'sari') { add(body, lathe('sari', [[.17, .12], [.2, 0], [.22, -.25], [.25, -.55], [.235, -.55], [.17, -.1]]), mat(L.top, .7, { side: THREE.DoubleSide }), 0, 0, 0, [1, 1, .84]); add(body, g('border', () => new THREE.TorusGeometry(.246, .016, 6, 30)), mat(L.trim, .5), 0, -.53, 0, [1, .84, 1.6]).rotation.x = Math.PI / 2; add(chest, g('anchal', () => new THREE.TorusGeometry(.235, .04, 8, 30)), mat(L.trim, .55), 0, .22, 0, [.86, 1.12, 1.5]).rotation.set(.1, 0, .72); add(chest, caps(.07, .42), mat('#8d4bc8', .7), .1, .12, -.16, [1.1, 1, .35]); }
    if (L.lungi) { add(body, lathe('lungi', [[.18, .1], [.205, 0], [.225, -.25], [.235, -.44], [.22, -.44], [.17, -.1]]), lungiCloth(L.lungi), 0, 0, 0, [1.1, 1, .95]); add(body, ball(.045), mat(L.lungi), .02, .07, .19); add(chest, g('gamcha', () => new THREE.TorusGeometry(.125, .036, 8, 22)), mat(L.trim, .85), 0, .44, 0, [1.15, 1.1, .8]).rotation.x = 1.35; add(chest, caps(.036, .22), mat(L.trim, .85), .11, .29, .14, [1.2, 1, .6]); }
    // head
    const head = this.head = joint(chest, 0, .57, 0), hair = mat(L.grey ? '#8d8a86' : '#17120f', .6), H = L.small ? 1.1 : 1; head.scale.setScalar(H); add(head, ball(.2), skin, 0, .15, 0, [.93, 1.06, .96]); for (const s of [-1, 1]) add(head, ball(.042), skin, s * .188, .13, -.005, [.6, 1, .9]);
    add(head, ball(.03), skin, 0, .115, .192, [.9, .9, 1]); const eye = mat('#1a1210', .25); this.eyes = [-1, 1].map(s => add(head, ball(.024), eye, s * .072, .165, .172, [.85, 1.25, .6])); for (const s of [-1, 1]) add(head, caps(.011, .05), hair, s * .074, .222, .178, [1, 1, .7]).rotation.z = Math.PI / 2 - s * .13;
    this.mouth = add(head, g('mouth', () => new THREE.TorusGeometry(.043, .0095, 6, 14, Math.PI)), mat('#6d2a22', .6), 0, .072, .178); this.mouth.rotation.z = Math.PI;
    const dome = (r, a) => g(`d${r},${a}`, () => new THREE.SphereGeometry(r, 26, 16, 0, Math.PI * 2, 0, a));
    if (L.hair === 'short') { add(head, dome(.212, 1.72), hair, 0, .16, -.016, [.97, 1.04, 1]).rotation.x = -.6; }
    if (L.hair === 'long' || L.hair === 'bun') { add(head, dome(.217, 1.82), hair, 0, .158, -.016, [.98, 1.05, 1.02]).rotation.x = -.66; if (L.hair === 'bun') add(head, ball(.085), hair, 0, .2, -.235); else { this.tail = joint(head, 0, .12, -.19); add(this.tail, caps(.062, .26), hair, 0, -.15, 0, [1.25, 1, .8]); add(this.tail, ball(.05), mat(L.trim), 0, -.02, -.01); } }
    if (L.hair === 'cap') { add(head, dome(.206, 1.75), hair, 0, .15, -.012).rotation.x = -.68; const c = mat(L.trim, .65); add(head, dome(.222, 1.35), c, 0, .175, -.008, [.97, .96, 1]).rotation.x = -.12; add(head, g('brim', () => new THREE.CylinderGeometry(.13, .13, .018, 24, 1, false, -Math.PI / 2, Math.PI)), c, 0, .225, .165, [1.1, 1, 1.05]).rotation.x = .16; }
    if (L.beard) add(head, g('beard', () => new THREE.SphereGeometry(.2, 22, 12, .1, Math.PI - .2, 1.95, 1.2)), hair, 0, .148, .008, [.95, 1.08, .99]); if (L.mous) add(head, caps(.018, .075), hair, 0, .095, .192, [1, 1, .7]).rotation.z = Math.PI / 2;
    if (L.beard) this.mouth.position.z = .196;
    if (L.glass) { const f = mat('#2b2230', .3); for (const s of [-1, 1]) add(head, g('lens', () => new THREE.TorusGeometry(.046, .008, 8, 20)), f, s * .074, .163, .19); add(head, caps(.007, .03), f, 0, .165, .196).rotation.z = Math.PI / 2; }
    // arms and legs: [upper joint, lower joint]
    const long = L.cut === 'hoodie'; this.arm = [1, -1].map(s => { const a = joint(chest, s * .2 * wide, .4, 0); add(a, ball(.07), top); add(a, caps(.056, .15), top, 0, -.1, 0); const e = joint(a, 0, -.215, 0); add(e, caps(.046, .14), long ? top : skin, 0, -.085, 0); if (L.hair === 'long' || L.cut === 'sari') add(e, g('bangle', () => new THREE.TorusGeometry(.05, .011, 6, 18)), mat('#f4c63d', .3, { metalness: .6 }), 0, -.15, 0).rotation.x = Math.PI / 2; add(e, ball(.056), skin, 0, -.215, 0, [.9, 1.12, .8]); return [a, e]; });
    const bare = L.lungi || L.short; this.leg = [1, -1].map(s => { const a = joint(body, s * .092, -.02, 0); add(a, caps(.078, .17), L.lungi ? skin : leg, 0, -.13, 0); const e = joint(a, 0, -TH, 0); add(e, caps(.058, .18), bare ? skin : leg, 0, -.12, 0); const f = joint(e, 0, -SH, 0); add(f, caps(.055, .09), mat(L.shoe, .6), 0, .025, .045, [1.05, 1, .8]).rotation.x = Math.PI / 2; return [a, e, f]; });
    if (L.small) root.scale.setScalar(.84); this.p = {}; this.t = Math.random() * 9;
  }
  /** Moves every joint towards a pose. Numbers left out go back to rest. */
  pose(q, dt, speed = 14) {
    const k = 1 - Math.exp(-dt * speed), P = this.p, v = (n, d = 0) => P[n] = (P[n] ?? d) + ((q[n] ?? d) - (P[n] ?? d)) * k;
    const c = v('c', .12), sit = v('sit'), a = c * 1.15; this.body.position.y = .045 + Math.cos(a) * (TH + SH) + .02 - sit * .02; this.body.rotation.set(v('lean', .06), v('twist'), v('tilt')); this.chest.rotation.set(v('bend', .08) + c * .22, 0, v('side'));
    this.head.rotation.set(v('nod') - c * .15, v('look'), v('hx'));
    this.arm.forEach(([u, e], i) => { const s = i ? -1 : 1, n = i ? 'r' : 'l'; u.rotation.set(-v('f' + n, .25), 0, s * v('o' + n, .22)); e.rotation.set(-v('e' + n, .55), 0, 0); });
    this.leg.forEach(([u, e, f], i) => { const s = i ? -1 : 1, n = i ? 'R' : 'L', x = v('k' + n), sp = v('sp', .07); const b = Math.max(a + x, sit * 1.5), l = Math.max((a + x) * 2, sit * 1.5); u.rotation.set(-b, 0, s * sp); e.rotation.x = l; f.rotation.x = Math.min(0, b - l) * (sit > .5 ? 0 : 1) - v('toe') * .7; });
    if (this.tail) this.tail.rotation.x = .12 + v('sw') * .9;
    this.t += dt; const bl = this.t % 3.4; for (const y of this.eyes) y.scale.y = bl < .11 ? .2 : 1.25;
    const m = v('smile', 1); this.mouth.rotation.z = m > 0 ? Math.PI : 0; this.mouth.position.y = m > 0 ? .085 : .055; this.mouth.scale.set(1, Math.max(.25, Math.abs(m)), 1);
  }
}
