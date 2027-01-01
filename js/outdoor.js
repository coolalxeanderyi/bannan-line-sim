// 戶外路段：高架橋、平面路堤、隧道引道、地面、街道、建物與樹木、天空。建物為依里程產生的示意街景，不是實際建物。
import * as THREE from 'three';
import { box, canvasTex } from './kit.js';
import { STATIONS, RUBBER, LID } from './data.js';

const rnd = seed => { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const D = new THREE.Object3D(), V = new THREE.Vector3();
let X;
function mats(M) {
  if (X) return X; const std = o => new THREE.MeshStandardMaterial({ roughness: .95, ...o }), rep = (t) => t;
  const ground = canvasTex(256, 256, g => { g.fillStyle = '#7f8a6c'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 6000; i++) { g.fillStyle = ['#6f7c5b', '#8d967b', '#88907c', '#75806a'][i % 4]; g.fillRect(Math.random() * 256, Math.random() * 256, 3, 3); } }, [18, 18]);
  const facade = (base, win, rows = 8, cols = 8, balcony) => { const t = canvasTex(512, 512, g => { g.fillStyle = base; g.fillRect(0, 0, 512, 512); const w = 512 / cols, h = 512 / rows; for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { g.fillStyle = `rgba(0,0,0,${Math.random() * .08})`; g.fillRect(i * w, j * h, w, h); g.fillStyle = Math.random() < .12 ? '#e9dfb8' : win; g.fillRect(i * w + w * .18, j * h + h * .22, w * .64, h * .5); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(i * w + w * .18, j * h + h * .22, w * .64, 3); if (balcony) { g.fillStyle = '#d8d4cb'; g.fillRect(i * w + w * .1, j * h + h * .66, w * .8, h * .16); g.fillStyle = 'rgba(0,0,0,.3)'; for (let k = 0; k < 6; k++) g.fillRect(i * w + w * (.12 + k * .13), j * h + h * .4, 2, h * .28); } g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(i * w, (j + 1) * h - 4, w, 4); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  X = {
    ground: std({ map: ground, side: THREE.DoubleSide }), road: std({ color: '#4c4f52' }), mark: std({ color: '#d9d9d2' }), water: new THREE.MeshStandardMaterial({ color: '#6f8d97', roughness: .18, metalness: .25 }), deck: std({ color: '#b3b1ab', side: THREE.DoubleSide }), wall: std({ color: '#a19e97', side: THREE.DoubleSide }), ballast: std({ color: '#7d7a75', side: THREE.DoubleSide }), run: std({ color: '#c3c1bb', side: THREE.DoubleSide }), hill: std({ color: '#4f6b45' }), leaf: std({ color: '#4c7040' }), leaf2: std({ color: '#5d8249' }), trunk: std({ color: '#6a5442' }), roof: std({ color: '#8c8e8d' }),
    build: [['#cfc8bb', '#5f7380', 8, 8, 1], ['#b9a898', '#54656f', 8, 7, 1], ['#dcd9d2', '#4d6472', 9, 8, 0], ['#a9b2b6', '#3e5767', 10, 10, 0], ['#c4b39c', '#5a6870', 8, 6, 1], ['#93a5ae', '#35505f', 12, 12, 0]].map(a => std({ map: facade(...a), roughness: .8 })),
  };
  return X;
}
// 沿線環境：L 為里程增加方向的左側，R 為右側
export function region(s, line) {
  const S = line.stationS, at = c => { const i = STATIONS.findIndex(x => x.code === c); return i < 0 ? null : S[i]; };
  if (LID === 'R') { const a = at('R25'), b = at('R26'); if (s > a + 100) return { L: 'river', R: s > b - 300 ? 'hill' : 'low' }; if (s > at('R22') + 200) return { L: 'low', R: 'low' }; }
  if (LID === 'BR') { if (s < at('BR05')) return { L: 'hill', R: 'hill' }; if (s > at('BR17') && s < at('BR19')) return { L: 'low', R: 'city' }; }
  if (LID === 'G2') return { L: 'river', R: 'city' };
  return { L: 'city', R: 'city' };
}
// 車站半長：大廳可能比月台長，造景要避開整個站體
const REACH = [], reach = i => REACH[i] ??= Math.max(STATIONS[i].plan.half2, ...(STATIONS[i].plan.F || []).flatMap(f => f.R.flatMap(r => [-r[2], r[3]])));
export function openChunk(M, line, s0, s1) {
  const x = mats(M), g = new THREE.Group(), o = line.point(s0).clone(), n = Math.max(1, Math.round((s1 - s0) / 5)), fr = []; g.position.copy(o); const T = [1, -1];
  for (let i = 0; i <= n; i++) { const s = s0 + (s1 - s0) * i / n, t = line.tangent(s), h = Math.hypot(t.x, t.z), a = line.rel(s, 1), b = line.rel(s, -1); fr.push({ s, p: line.point(s).clone().sub(o), rx: -t.z / h, rz: t.x / h, t: { 1: a, '-1': b }, g: line.ground(s), k: line.kind(s), lo: Math.min(a[0], b[0]), hi: Math.max(a[0], b[0]) }); }
  // 每一幀各自決定斷面
  const sweep = (mat, f, world) => { const pos = [], uv = [], idx = []; let m = 0; fr.forEach(q => { const pts = f(q); m = pts.length; pts.forEach(([a, y], j) => { const px = q.p.x + q.rx * a, pz = q.p.z + q.rz * a; pos.push(px, q.p.y + y, pz); uv.push(world ? (px + o.x) : q.s / 3, world ? (pz + o.z) : j * .5); }); }); for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + 1, c = a + m, d = b + m; idx.push(a, b, c, b, d, c); } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); G.setIndex(idx); G.computeVertexNormals(); const N = G.attributes.normal; const u = new THREE.Mesh(G, mat); u.receiveShadow = true; g.add(u); return u; };
  const same = Math.abs(fr[0].t[1][0] - fr[0].t[-1][0]) < .5 && Math.abs(fr[0].t[1][1] - fr[0].t[-1][1]) < .5, dirs = same ? [1] : T;
  for (const d of dirs) {
    const X0 = q => q.t[d][0], Y0 = q => q.t[d][1], side = q => same ? 0 : Math.sign(q.t[d][0] - q.t[-d][0]) || d, up = q => q.g < -2.4 || q.t[d][1] > 1;
    sweep(x.ballast, q => [[X0(q) - 2.05, Y0(q) - .2], [X0(q) + 2.05, Y0(q) - .2]]);
    // 箱梁（高架）或路基
    sweep(x.deck, q => { const X = X0(q), y = Y0(q), h = up(q) ? 1.9 : .5, w = up(q) ? .75 : 2.05; return [[X + 2.05, y - .2], [X + 2.05, y - .5], [X + w + .5, y - .9 * h], [X + w, y - h], [X - w, y - h], [X - w - .5, y - .9 * h], [X - 2.05, y - .5], [X - 2.05, y - .2]]; });
    // 外側護欄；雙線分開時內側也有
    for (const e of [-1, 1]) sweep(x.deck, q => { const S = side(q), gap = Math.abs(q.t[1][0] - q.t[-1][0]) > 5.2 || Math.abs(q.t[1][1] - q.t[-1][1]) > 1, on = S === 0 || S === e || gap, h = q.g > -.2 ? .1 : on ? .95 : -.25, X = X0(q) + e * 2.05, y = Y0(q); return [[X - e * .12, y - .2], [X - e * .12, y + h], [X + e * .06, y + h], [X + e * .06, y - .3]]; });
    const rail = (a, w, h, y, m) => sweep(m, q => [[X0(q) + a - w / 2, Y0(q) + y], [X0(q) + a - w / 2, Y0(q) + y + h], [X0(q) + a + w / 2, Y0(q) + y + h], [X0(q) + a + w / 2, Y0(q) + y]]);
    if (RUBBER) { for (const e of [-1, 1]) { rail(e * .82, .42, .14, -.2, x.run); rail(e * 1.2, .1, .2, 0, M.rail2); } rail(0, .16, .1, -.2, M.dark2); } else { for (const e of [-1, 1]) rail(e * .7525, .075, .2, -.2, M.rail2); rail(d * 1.45 * (same ? 1 : Math.sign(X0(fr[0])) * d || 1), .14, .22, -.1, M.yellow); }
  }
  // 地面與引道擋土牆
  const lo = q => q.lo - 2.5, hi = q => q.hi + 2.5, c = q => Math.min(q.g, -.32), mid = fr[n >> 1], reg = region(mid.s, line), high = mid.g < -4;
  const edge = (q, side) => side === 'river' ? 26 : 240;
  sweep(x.ground, q => [[hi(q), q.g], [hi(q) + edge(q, reg.R) + 1, q.g]], 1); sweep(x.ground, q => [[lo(q) - edge(q, reg.L) - 1, q.g], [lo(q), q.g]], 1); sweep(x.ground, q => [[lo(q), c(q)], [hi(q), c(q)]], 1);
  if (reg.L === 'river') sweep(x.water, q => [[lo(q) - 330, q.g - .7], [lo(q) - 24, q.g - .7]], 1);
  if (fr.some(q => q.g > c(q) + .02)) for (const e of [-1, 1]) sweep(x.wall, q => { const a = e > 0 ? hi(q) : lo(q); const w = q.g > c(q) + .02 ? .9 : 0; return [[a, c(q)], [a, q.g + w], [a + e * .3, q.g + w], [a + e * .3, q.g]]; });
  const road = high && LID !== 'R2' && reg.L !== 'river'; if (road) { for (const e of [-1, 1]) { sweep(x.road, q => { const a = e > 0 ? hi(q) - 1.4 : lo(q) + 1.4; return e > 0 ? [[a, q.g + .05], [a + 10.5, q.g + .05]] : [[a - 10.5, q.g + .05], [a, q.g + .05]]; }); for (const w of [3.6, 7.1]) sweep(x.mark, q => { const a = (e > 0 ? hi(q) - 1.4 : lo(q) + 1.4) + e * w; return [[a - .07, q.g + .08], [a + .07, q.g + .08]]; }); sweep(x.run, q => { const a = (e > 0 ? hi(q) - 1.4 : lo(q) + 1.4) + e * 10.5; return e > 0 ? [[a, q.g + .05], [a, q.g + .2], [a + 3, q.g + .2]] : [[a - 3, q.g + .2], [a, q.g + .2], [a, q.g + .05]]; }); } }
  const inst = (geo, mat, list, sh) => { if (!list.length) return; const m = new THREE.InstancedMesh(geo, mat, list.length); m.frustumCulled = false; list.forEach(([px, py, pz, ry, sx, sy, sz], i) => { D.position.set(px, py, pz); D.rotation.set(0, ry, 0); D.scale.set(sx, sy, sz); D.updateMatrix(); m.setMatrixAt(i, D.matrix); }); m.computeBoundingSphere(); m.frustumCulled = true; g.add(m); return m; };
  const G = openChunk.G ??= Object.fromEntries(Object.entries({ box: new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), pier: new THREE.CylinderGeometry(1, 1, 1, 14).translate(0, .5, 0), sleeper: box(2.3, .1, .28), leaf: new THREE.IcosahedronGeometry(1, 1), trunk: new THREE.CylinderGeometry(.12, .16, 1, 6).translate(0, .5, 0) }).map(([k, v]) => (v.shared = true, [k, v])));
  const at = (s, a, y) => { line.at(s, a, y, V).sub(o); const t = line.tangent(s); return [V.x, V.y, V.z, Math.atan2(-t.x, -t.z)]; };
  // 軌枕與橋墩
  if (!RUBBER) { const l = []; for (let s = Math.ceil(s0 / 1.25) * 1.25; s < s1; s += 1.25) for (const d of dirs) { const r = line.rel(s, d); l.push([...at(s, r[0], r[1] - .17), 1, 1, 1]); } inst(G.sleeper, M.concrete, l); }
  const piers = [], caps = []; for (let s = Math.ceil(s0 / 30) * 30; s < s1; s += 30) { const q = line.ground(s), a = line.rel(s, 1), b = line.rel(s, -1), dy = Math.abs(a[1] - b[1]); if (q > -3.4) continue; const col = (X, y, r = .95) => { const p = at(s, X, q - 1); piers.push([...p, r, y - q + 1, r]); }; if (dy > 1) { const X = Math.max(a[0], b[0]) + 3.1, y = Math.max(a[1], b[1]) - 1.9; col(X, y + .4, .85); for (const t of [a, b]) caps.push([...at(s, (X + t[0]) / 2 - .5, t[1] - 2.7), Math.abs(X - t[0]) + 2.6, .9, 1.7]); } else if (Math.abs(a[0] - b[0]) > 8) { col(a[0], -1.9); col(b[0], -1.9); } else { col((a[0] + b[0]) / 2, -2.4); caps.push([...at(s, (a[0] + b[0]) / 2, -2.9), Math.abs(a[0] - b[0]) + 2.6, 1.05, 1.9]); } }
  inst(G.pier, x.deck, piers); inst(G.box, x.deck, caps);
  // 街廓：避開路線本身
  const R = rnd(Math.round(s0) * 7919 + LID.charCodeAt(0) * 131 + LID.length), B = x.build.map(() => []), roofs = [], leaf = [], leaf2 = [], trunk = [], hills = [], near = []; for (let s = Math.max(0, mid.s - 900); s < mid.s + 900; s += 15) near.push(line.point(s).clone());
  const clear = (p, r) => { const wx = p[0] + o.x, wz = p[2] + o.z; return near.every(q => (q.x - wx) ** 2 + (q.z - wz) ** 2 > r * r); }, stn = (s, k = 8) => line.stationS.some((q, i) => Math.abs(q - s) < reach(i) + k);
  const tree = (s, a, k = 1) => { if (stn(s) && Math.abs(a) < 34) return; const y = line.ground(s), p = at(s, a, y); if (!clear(p, 6)) return; const h = (2.4 + R() * 1.6) * k, r = (1.5 + R() * 1.1) * k; trunk.push([...p, 1.4 * k, h, 1.4 * k]); (R() < .5 ? leaf : leaf2).push([p[0], p[1] + h + r * .55, p[2], R() * 6, r, r * (.9 + R() * .4), r]); };
  for (const [e, kind] of [[-1, reg.L], [1, reg.R]]) {
    const b0 = (road ? 14 : 7); if (road || kind !== 'hill') for (let s = s0 + 4; s < s1; s += 9 + R() * 5) if (!stn(s)) tree(s, (e > 0 ? mid.hi : mid.lo) + e * (road ? 13.3 : 7.5 + R() * 3), road ? .85 : 1);
    if (kind === 'city' || kind === 'low') for (const row of [0, 1, 2]) for (let s = s0 + 6 + R() * 5; s < s1 - 6;) { const w = 11 + R() * 16, dp = 12 + R() * 10, low = kind === 'low'; if (!(low && R() < .55)) { const a = (e > 0 ? mid.hi : mid.lo) + e * (b0 + 5 + dp / 2 + row * 32 + R() * 3), y = line.ground(s) - .5, H = low ? 5 + R() * 9 : (row ? 14 : 11) + R() * R() * (row ? 46 : 30), p = at(s + w / 2, a, y); if (clear(p, Math.hypot(w, dp) / 2 + 8 + (stn(s) ? 12 : 0))) { const k = R() * B.length | 0; B[k].push([...p, dp, H, w]); if (R() < .7) roofs.push([p[0], p[1] + H, p[2], p[3], dp * .4, 2.6, w * .35]); } } s += w + 1.5 + R() * (low ? 16 : 5); }
    if (kind === 'hill') { for (let k = 0; k < 10; k++) { const s = s0 + R() * (s1 - s0), a = (e > 0 ? mid.hi : mid.lo) + e * (55 + R() * 120), r = 30 + R() * 34, p = at(s, a, line.ground(s) - 6); if (clear(p, r + 9)) hills.push([...p, r, r * (.45 + R() * .35), r]); } for (let k = 0; k < 34; k++) tree(s0 + R() * (s1 - s0), (e > 0 ? mid.hi : mid.lo) + e * (9 + R() * 40), 1.1 + R() * .7); if (R() < .6) { const s = s0 + 20 + R() * 50, p = at(s, (e > 0 ? mid.hi : mid.lo) + e * 34, line.ground(s) - .5); if (clear(p, 22)) B[0].push([...p, 14, 14 + R() * 16, 22]); } }
    if (kind === 'river') for (let k = 0; k < 40; k++) tree(s0 + R() * (s1 - s0), mid.lo - 9 - R() * 13, .75);
  }
  B.forEach((l, i) => { if (!l.length) return; for (const q of l) { /* 窗格依實際尺寸重複，分組以減少材質 */ } const m = inst(G.box, x.build[i], l); m.castShadow = false; }); inst(G.box, x.roof, roofs); inst(G.leaf, x.leaf, leaf); inst(G.leaf, x.leaf2, leaf2); inst(G.trunk, x.trunk, trunk); inst(G.leaf, x.hill, hills);
  return g;
}
// 隧道口：混凝土門框與上方土丘
export function portal(M, line, s, dirOut) {
  const x = mats(M), g = new THREE.Group(), a = line.rel(s, 1), b = line.rel(s, -1), lo = Math.min(a[0], b[0]) - 2.9, hi = Math.max(a[0], b[0]) + 2.9, t = line.tangent(s); line.point(s, g.position); g.rotation.y = Math.atan2(-t.x, -t.z);
  const sh = new THREE.Shape(); sh.moveTo(lo - 16, -1); sh.lineTo(hi + 16, -1); sh.lineTo(hi + 16, 7.6); sh.lineTo(lo - 16, 7.6); for (const q of Math.abs(a[0] - b[0]) < .5 ? [a] : [a, b]) { const h = new THREE.Path(); h.absarc(q[0], 2.05, 2.62, 0, 7); sh.holes.push(h); } const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: .5, bevelEnabled: false, curveSegments: 24 }), x.wall); m.position.z = -.25; g.add(m);
  const w = hi - lo + 480, top = new THREE.Mesh(new THREE.BoxGeometry(w, 1, 170), x.ground); { const u = top.geometry.attributes.uv; for (let i = 8; i < 16; i++) u.setXY(i, u.getX(i) * w, u.getY(i) * 170); } top.position.set((lo + hi) / 2, 6.35, dirOut * 85.3); g.add(top); return g;
}
// 天空：漸層、雲與遠山
export function makeSky() {
  const t = canvasTex(2048, 512, (g, w, h) => {
    const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#5f9bd0'); l.addColorStop(.34, '#9cc3e0'); l.addColorStop(.5, '#d3e2ea'); l.addColorStop(.52, '#c9d6db'); l.addColorStop(1, '#aab7ae'); g.fillStyle = l; g.fillRect(0, 0, w, h); const R = rnd(42);
    for (let i = 0; i < 46; i++) { const cx = R() * w, cy = h * (.1 + R() * .32), s = 20 + R() * 46; for (let k = 0; k < 14; k++) { const x = cx + (R() - .5) * s * 5, y = cy + (R() - .5) * s * .55, r = s * (.35 + R() * .5), G = g.createRadialGradient(x, y, 0, x, y, r); G.addColorStop(0, 'rgba(255,255,255,.2)'); G.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = G; g.fillRect(x - r, y - r, r * 2, r * 2); } }
    for (const [c, a, b] of [['#a3b9c4', 34, 3], ['#8ba69f', 22, 7]]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, h * .53); for (let x = 0; x <= w; x += 8) { const u = x / w * Math.PI * 2; g.lineTo(x, h * .51 - a * (.55 + .3 * Math.sin(u * b) + .22 * Math.sin(u * b * 2 + 1) + .1 * Math.sin(u * b * 5))); } g.lineTo(w, h * .53); g.fill(); }
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(800, 40, 20), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false })); m.renderOrder = -10; m.frustumCulled = false; return m;
}
