import * as THREE from 'three';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { LINE_COLOR, TRANSFERS, CAR, DARK_TEXT } from './data.js';

export const FONT = '"Noto Sans TC","PingFang TC","Microsoft JhengHei","WenQuanYi Zen Hei",sans-serif';
export const EN = 'Arial,Helvetica,sans-serif';

export function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / repeat[0], 1 / repeat[1]); }
  t.g = g; return t;
}
function noise(g, w, h, n, a) { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},${Math.random() * a})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }

// 方塊，UV 以公尺為單位，材質可直接用真實尺寸重複
export function box(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, S = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < 24; i++) { const [a, b] = S[i >> 2]; uv.setXY(i, uv.getX(i) * a, uv.getY(i) * b); }
  return g;
}
// 依材質合併的幾何批次
export class Batch {
  constructor() { this.m = new Map(); }
  add(mat, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    if (rx || ry || rz) geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
    geo.translate(x, y, z);
    if (!this.m.has(mat)) this.m.set(mat, []);
    this.m.get(mat).push(geo.index ? geo.toNonIndexed() : geo); return this;
  }
  box(mat, w, h, d, x, y, z, rx, ry, rz) { return this.add(mat, box(w, h, d), x, y, z, rx, ry, rz); }
  // 只有頂面的地面標線：很長的薄盒側面正對鏡頭時深度會算不準而透出牆面
  line(mat, w, d, x, y, z) { return this.add(mat, new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), x, y, z); }
  cyl(mat, r, h, x, y, z, rx, ry, rz, seg = 10) { return this.add(mat, new THREE.CylinderGeometry(r, r, h, seg), x, y, z, rx, ry, rz); }
  build(group = new THREE.Group()) {
    for (const [mat, l] of this.m) {
      const color = l.some(g => g.attributes.color);
      if (color !== true) for (const g of l) for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      const mesh = new THREE.Mesh(mergeGeometries(l), mat); mesh.renderOrder = mat.transparent ? 2 : 0; group.add(mesh);
    }
    return group;
  }
}
export function dispose(o) {
  o.traverse(m => { if (m.geometry && !m.geometry.shared) m.geometry.dispose(); const t = m.material; if (t?.own) { t.map?.dispose(); t.dispose(); } if (m.isInstancedMesh) m.dispose(); });
}
export const own = m => (m.own = true, m);

const std = (color, rough = .7, metal = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...o });
const glow = (color, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) });

export function makeMaterials() {
  const speck = (base, sz, line) => canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h); noise(g, w, h, 6000, .1);
    g.strokeStyle = line; g.lineWidth = 2; g.strokeRect(0, 0, w, h);
  }, [sz, sz]);
  const T = { BT: { body: '#e9ebea', band: '#2b5fa5', seat: '#2f66b5', handle: '#f2f2ee', wall: '#e4e6e4' }, YL: { body: '#f3f3ef', band: '#f4c914', seat: '#f6c81c', handle: '#f3c21a', wall: '#eeeeea' } }[CAR] || { body: '#d9dde0', band: '#0070bd', seat: '#4fc3c8', handle: '#f2f2ee', wall: '#e9e2cf' }, alu = T.body === '#d9dde0';
  const M = {
    body: std(T.body, alu ? .32 : .38, alu ? .55 : .08), band: std(T.band, .4), seat2: std('#dd9a10', .25),
    steel: std('#d9dde0', .32, .55), white: std('#eef0f0', .45), blue: std(LINE_COLOR, .4), black: std('#14171a', .35), dark: std('#2b2f33', .8),
    roof: std('#a7adb2', .6, .3), under: std('#33363a', .9, .1), rubber: std('#1b1b1c', .9),
    interior: std('#e9ebe8', .55), ceiling: std('#f4f5f3', .8), trainFloor: std('#b9b9b5', .26, 0, { map: canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#cfd0cb'; g.fillRect(0, 0, w, h); noise(g, w, h, 9000, .06); for (let i = 0; i < 1500; i++) { g.fillStyle = ['#6f7472', '#8f938f', '#a9aca6', '#e9eae5'][i % 4]; g.save(); g.translate(Math.random() * w, Math.random() * h); g.rotate(Math.random() * 3); g.fillRect(0, 0, 3 + Math.random() * 6, 1.4); g.restore(); } }, [1.2, 1.2]) }),
    cream: std(T.wall, .4, 0, { side: THREE.DoubleSide }), kick: std('#7d817f', .4, .5), teal: std('#2f8f97', .5), trim: std({ BT: '#9aa3a8', YL: '#e9bd14' }[CAR] || '#2f8f97', .5), web: std('#6b5746', .8), bellow: std('#4a4d50', .85),
    tint: new THREE.MeshStandardMaterial({ color: '#1d2a2e', roughness: .06, metalness: .1, transparent: true, opacity: .42, depthWrite: false, side: THREE.DoubleSide }),
    rib: std('#ffffff', .55, 0, { map: canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#e4ddc8'; g.fillRect(0, 0, w, h); for (const y of [16, 80]) for (const x of [8, 92, 176]) { g.fillStyle = '#b5ae99'; roundRect(g, x, y, 72, 30, 14); g.fill(); g.fillStyle = '#d5cdb7'; roundRect(g, x + 2, y + 9, 68, 21, 10); g.fill(); } }, [.84, .22]) }),
    seat: std(T.seat, .2), priority: std('#1b2766', .2), pole: std('#d5dadd', .2, .85), handle: std(T.handle, .5), yellow: std('#f0b800', .6),
    glass: new THREE.MeshStandardMaterial({ color: '#5d7480', roughness: .08, metalness: .1, transparent: true, opacity: .24, depthWrite: false, side: THREE.DoubleSide }),
    shield: new THREE.MeshStandardMaterial({ color: '#0c1318', roughness: .06, metalness: .3, transparent: true, opacity: .5, depthWrite: false }),
    psdGlass: new THREE.MeshStandardMaterial({ color: '#b6d0d6', roughness: .1, transparent: true, opacity: .2, depthWrite: false, side: THREE.DoubleSide }),
    lamp: glow('#fffdf4', 1.15), head: glow('#fffef2', 1.6), tail: glow('#ff2418', 1.3), green: glow('#35ff7a'), amber: glow('#ffb52e'), red: glow('#ff3a2c'),
    floor: std('#ffffff', .28, 0, { map: speck('#b9b6ae', .6, 'rgba(70,66,60,.55)') }),
    concourse: std('#ffffff', .25, 0, { map: speck('#cbc7be', .6, 'rgba(90,84,78,.45)') }),
    tactile: std('#ffffff', .7, 0, { map: canvasTex(64, 64, (g) => { g.fillStyle = '#b5b0a8'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#e6e3dc'; for (let i = 8; i < 64; i += 16) for (let j = 8; j < 64; j += 16) { g.beginPath(); g.arc(i, j, 4, 0, 7); g.fill(); } }, [.3, .3]) }),
    slat: std('#ffffff', .6, .2, { map: canvasTex(128, 128, (g) => { g.fillStyle = '#d4d6d4'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#8f9493'; for (let i = 0; i < 128; i += 32) g.fillRect(i, 0, 4, 128); }, [.8, .8]) }),
    concrete: std('#ffffff', .95, 0, { map: canvasTex(256, 256, (g) => { g.fillStyle = '#8b8985'; g.fillRect(0, 0, 256, 256); noise(g, 256, 256, 9000, .12); }, [3, 3]) }),
    rail: std('#a9a5a0', .3, .85), slab: std('#77746f', .95), escal: std('#8d9499', .35, .7), step: std('#ffffff', .7, .3, { map: canvasTex(64, 64, (g) => { g.fillStyle = '#5a6064'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#363b3e'; for (let i = 0; i < 64; i += 8) g.fillRect(i, 0, 3, 64); g.fillStyle = '#e0b020'; g.fillRect(0, 0, 64, 4); }, [.5, .4]) }),
    orange: std('#d98a1f', .6), line: std('#f4f4f0', .6), cap: std(LINE_COLOR === '#0070bd' ? '#1f86cf' : LINE_COLOR, .3), capRed: glow('#ff5a48', 1.1), sticker: std('#f3c21a', .5), ext: std('#c23127', .4), frame: std('#15181a', .4), voidc: std('#26282a', .95, 0, { envMapIntensity: .2 }), blueLed: glow('#2f6bff', 1.3), warm: glow('#ffe2a8', 1.6),
    leaf: new THREE.MeshStandardMaterial({ color: '#b9c6cc', roughness: .2, metalness: .6, transparent: true, opacity: .72 }), bandc: std('#8a7466', .5), flap: new THREE.MeshStandardMaterial({ color: '#3f9be0', roughness: .15, transparent: true, opacity: .55, depthWrite: false, side: THREE.DoubleSide }), green2: std('#3f8f5a', .5), shutter: std('#9ea4a7', .4, .6),
    desk: std('#4a5359', .85, 0, { envMapIntensity: .5 }), wood: std('#8d6a49', .6), skin: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }),
  };
  // 貼在牆面、地面上的薄件往鏡頭方向偏移幾個深度單位，遠看也不會與底面交錯閃爍；數字大的在上層
  const LAYER = { step: 1, voidc: -1, concrete: -1, slab: -1, white: 1, concourse: 1, dark: 2, bandc: 2, tactile: 2, steel: 3, escal: 3, orange: 3, frame: 4, blue: 4, cap: 5, yellow: 5, line: 5 };
  for (const [k, n] of Object.entries(LAYER)) Object.assign(M[k], { polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -4 * n });
  // 隧道環片，每 10 公尺一盞燈
  const seg = canvasTex(1024, 512, (g, w, h) => {
    g.fillStyle = '#6d6b68'; g.fillRect(0, 0, w, h); noise(g, w, h, 26000, .14);
    for (let i = 0; i < 9; i++) { const x = i * w / 9; g.fillStyle = 'rgba(20,20,20,.7)'; g.fillRect(x, 0, 3, h); g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(x + 3, 0, 2, h); for (let j = 0; j < 6; j++) { g.fillStyle = 'rgba(20,20,20,.55)'; g.fillRect(x, (j + (i % 2) * .5) * h / 6, w / 9, 2); g.beginPath(); g.fillStyle = 'rgba(25,25,25,.6)'; g.arc(x + w / 18, (j + .25 + (i % 2) * .5) * h / 6, 4, 0, 7); g.fill(); } }
    g.fillStyle = 'rgba(20,18,16,.35)'; for (let i = 0; i < 40; i++) g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 5, 30 + Math.random() * 120);
  });
  seg.wrapS = seg.wrapT = THREE.RepeatWrapping;
  const em = canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = '#040404'; g.fillRect(0, 0, w, h);
    const r = g.createRadialGradient(w / 2, h * .22, 2, w / 2, h * .3, w * .34); r.addColorStop(0, '#e8dcc0'); r.addColorStop(.25, '#6e6450'); r.addColorStop(1, 'rgba(4,4,4,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h);
  });
  em.wrapS = em.wrapT = THREE.RepeatWrapping;
  M.tunnel = new THREE.MeshStandardMaterial({ map: seg, color: '#77736e', emissiveMap: em, emissive: '#ffffff', emissiveIntensity: .42, roughness: 1, side: THREE.DoubleSide, envMapIntensity: .12 });
  for (const k of ['slab']) M[k].envMapIntensity = .15;
  return M;
}

export function roundRect(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
export function fit(g, text, x, y, max, size, weight = 'bold', fam = FONT) { do { g.font = `${weight} ${size}px ${fam}`; size -= 2; } while (g.measureText(text).width > max && size > 8); g.fillText(text, x, y); }
const BADGE_DARK = ['#f8b61c', '#fedb00', '#cfdb00', '#f08ba0'].includes(LINE_COLOR);
export function badge(g, code, x, y, s, color = LINE_COLOR) {
  g.save(); g.fillStyle = color; roundRect(g, x - s / 2, y - s / 2, s, s, s * .2); g.fill(); g.fillStyle = color === LINE_COLOR && BADGE_DARK ? '#1c1c1c' : '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `bold ${s * .36}px ${EN}`; g.fillText(code.replace(/\d+/, ''), x, y - s * .2); g.font = `bold ${s * .46}px ${EN}`; g.fillText(code.replace(/\D+/, ''), x, y + s * .22); g.restore();
}
export function chips(g, list, x, y, s) { for (const k of list) { const t = TRANSFERS[k]; g.font = `bold ${s}px ${FONT}`; const w = g.measureText(t.zh).width + s; g.fillStyle = t.color; roundRect(g, x, y - s * .75, w, s * 1.5, s * .3); g.fill(); g.fillStyle = DARK_TEXT.has(k) ? '#222' : '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(t.zh, x + s / 2, y); x += w + s * .5; } }

// 人物：頂點色低面數模型
const PAL = { skin: ['#e8bd98', '#d9a77e', '#f0cbaa'], hair: ['#1d1816', '#2c201a', '#4a4543'], top: ['#3f5f86', '#c9c5bb', '#7e3b3b', '#49604b', '#2c2f36', '#b98a4c', '#8a7aa5', '#e2e4e6', '#4e8b8f'], leg: ['#24272e', '#3b4a63', '#6b6355', '#1b1b1d'] };
const pick = a => a[Math.random() * a.length | 0];
// pose：stand 站立、phone 滑手機、strap 拉吊環、sit 坐著；面向 -z
export function person(pose = 'stand') {
  if (pose === true) pose = 'sit'; if (!pose) pose = Math.random() < .35 ? 'phone' : 'stand';
  const l = [], R = Math.random, sit = pose === 'sit', skin = pick(PAL.skin), top = pick(PAL.top), leg = pick(PAL.leg), hair = pick(PAL.hair), k = .92 + R() * .12, long = R() < .45, skirt = long && R() < .35, sleeve = R() < .4, b = sit ? -.37 : 0;
  const add = (g, c, x, y, z, rx = 0, rz = 0) => { g = g.index ? g.toNonIndexed() : g; if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); g.translate(x, y, z); g.scale(k, k, k); const n = g.attributes.position.count, col = new Float32Array(n * 3), q = new THREE.Color(c); for (let i = 0; i < n; i++) q.toArray(col, i * 3); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); l.push(g); };
  const ball = (r, c, x, y, z, sx = 1, sy = 1, sz = 1, s = 10) => { const g = new THREE.SphereGeometry(r, s, s * .7 | 0); g.scale(sx, sy, sz); add(g, c, x, y, z); };
  const bone = (r0, r1, c, a, d) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...d), v = B.clone().sub(A), g = new THREE.CylinderGeometry(r1, r0, v.length(), 9, 1).toNonIndexed(); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize())); const m = A.add(B).multiplyScalar(.5); add(g, c, m.x, m.y, m.z); ball(r1 * .99, c, ...d, 1, 1, 1, 8); };
  const legC = skirt ? skin : leg;
  for (const s of [-1, 1]) { // 腿與鞋
    if (sit) { bone(.082, .07, leg, [s * .09, .53, .02], [s * .1, .51, -.4]); bone(.066, .048, legC, [s * .1, .5, -.4], [s * .1, .1, -.43]); add(box(.085, .07, .23), pick(['#1c1c1e', '#e8e6e0', '#5a3b28']), s * .1, .035, -.48); }
    else { bone(.08, .064, leg, [s * .085, .9, .01], [s * .09, .48, -.01]); bone(.062, .046, legC, [s * .09, .48, -.01], [s * .095, .08, .02]); add(box(.085, .07, .24), pick(['#1c1c1e', '#e8e6e0', '#5a3b28']), s * .095, .035, -.03); }
  }
  if (skirt && !sit) add(new THREE.CylinderGeometry(.14, .22, .42, 12), leg, 0, .74, 0);
  { const g = new THREE.LatheGeometry([[.001, .84], [.15, .85], [.16, .95], [.148, 1.06], [.165, 1.2], [.185, 1.33], [.178, 1.4], [.13, 1.45], [.05, 1.48]].map(p => new THREE.Vector2(...p)), 16); g.scale(1, 1, .64); add(g, top, 0, b, 0); }
  const arm = (s, el, ha) => { const sh = [s * .19, 1.38 + b, 0]; bone(.05, .042, top, sh, el); bone(.038, .03, sleeve ? skin : top, el, ha); ball(.036, skin, ...ha, .9, 1.2, .9, 8); };
  const down = s => arm(s, [s * .235, 1.1, .01], [s * .225, .85, -.05]);
  if (pose === 'phone' || (sit && R() < .6)) { arm(-1, [-.22, 1.12 + b, -.06], [-.06, 1.13 + b, -.27]); R() < .5 ? arm(1, [.22, 1.12 + b, -.06], [.06, 1.13 + b, -.27]) : sit ? arm(1, [.22, 1.12 + b, -.03], [.1, .97 + b, -.25]) : down(1); add(box(.074, .148, .01), '#10151c', 0, 1.18 + b, -.3, -.5); add(box(.066, .134, .002), '#9cc7ef', 0, 1.184 + b, -.292, -.5); }
  else if (sit) for (const s of [-1, 1]) arm(s, [s * .225, 1.12 + b, -.02], [s * .08, .99 + b, -.26]);
  else if (pose === 'strap') { const s = R() < .5 ? 1 : -1; arm(s, [s * .24, 1.55, -.12], [s * .14, 1.74, -.17]); down(-s); }
  else for (const s of [-1, 1]) down(s);
  // 頭部
  const y = 1.625 + b; add(new THREE.CylinderGeometry(.045, .052, .12, 10), skin, 0, 1.49 + b, .005); ball(.1, skin, 0, y, -.005, .88, 1.2, 1, 16);
  for (const s of [-1, 1]) { ball(.02, skin, s * .088, y - .01, .01, .5, 1, .8, 6); ball(.0095, '#1a1310', s * .034, y + .012, -.094, 1.2, .9, .5, 6); add(box(.032, .006, .006), hair, s * .034, y + .036, -.097); }
  const mask = R() < .4; if (mask) { ball(.074, pick(['#e8eef2', '#9fc6de', '#23262b']), 0, y - .045, -.045, .92, .72, .86, 12); } else { ball(.014, skin, 0, y - .012, -.106, .8, 1.3, .9, 6); add(box(.036, .007, .006), '#a3564c', 0, y - .055, -.094); }
  if (R() < .3) for (const s of [-1, 1]) { const t = new THREE.TorusGeometry(.021, .0026, 4, 14); add(t, '#1a1a1c', s * .034, y + .01, -.104); }
  { const g = new THREE.SphereGeometry(.112, 16, 10, 0, 7, 0, 1.45); g.scale(.92, 1.13, 1.02); add(g, hair, 0, y + .012, .012, .34); if (long) { ball(.105, hair, 0, y - .05, .045, .95, 1.5, .62, 12); if (R() < .4) ball(.045, hair, 0, y + .06, .13); } else ball(.1, hair, 0, y - .005, .032, .93, .9, .85, 12); }
  if (!sit && R() < .45) { const c = pick(['#23272e', '#54616e', '#7c3b36', '#2f4d46']); add(box(.27, .4, .13), c, 0, 1.18, .17); add(box(.2, .17, .05), c, 0, 1.08, .25); for (const s of [-1, 1]) add(box(.035, .34, .012), c, s * .11, 1.27, -.115); } else if (sit && R() < .4) add(box(.28, .2, .1), pick(['#23272e', '#8b6a48', '#c9c5bb']), 0, .67, -.2);
  for (const g of l) for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(n)) g.deleteAttribute(n);
  return mergeGeometries(l);
}
