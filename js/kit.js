import * as THREE from 'three';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { LINE_COLOR, TRANSFERS } from './data.js';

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
  const M = {
    steel: std('#d9dde0', .32, .55), white: std('#eef0f0', .45), blue: std(LINE_COLOR, .4), black: std('#14171a', .35), dark: std('#2b2f33', .8),
    roof: std('#a7adb2', .6, .3), under: std('#33363a', .9, .1), rubber: std('#1b1b1c', .9),
    interior: std('#e9ebe8', .55), ceiling: std('#f4f5f3', .8), trainFloor: std('#ffffff', .6, 0, { map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#c9c8c0'; g.fillRect(0, 0, w, h); noise(g, w, h, 9000, .16); }, [1.4, 1.4]) }),
    seat: std('#74bfa8', .45), priority: std('#23479c', .5), pole: std('#d5dadd', .2, .85), handle: std('#f2f2ee', .5), yellow: std('#f0b800', .6),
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
    orange: std('#d98a1f', .6), line: std('#f4f4f0', .6), cap: std('#1f86cf', .3), capRed: glow('#ff5a48', 1.1), sticker: std('#f3c21a', .5), ext: std('#c23127', .4), frame: std('#15181a', .4), voidc: std('#26282a', .95, 0, { envMapIntensity: .2 }), blueLed: glow('#2f6bff', 1.3), warm: glow('#ffe2a8', 1.6),
    bandc: std('#8a7466', .5), flap: new THREE.MeshStandardMaterial({ color: '#3f9be0', roughness: .15, transparent: true, opacity: .55, depthWrite: false, side: THREE.DoubleSide }), green2: std('#3f8f5a', .5), shutter: std('#9ea4a7', .4, .6),
    desk: std('#4a5359', .85, 0, { envMapIntensity: .5 }), wood: std('#8d6a49', .6), skin: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }),
  };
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
export function badge(g, code, x, y, s, color = LINE_COLOR) {
  g.save(); g.fillStyle = color; roundRect(g, x - s / 2, y - s / 2, s, s, s * .2); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `bold ${s * .36}px ${EN}`; g.fillText(code.replace(/\d+/, ''), x, y - s * .2); g.font = `bold ${s * .46}px ${EN}`; g.fillText(code.replace(/\D+/, ''), x, y + s * .22); g.restore();
}
export function chips(g, list, x, y, s) { for (const k of list) { const t = TRANSFERS[k]; g.font = `bold ${s}px ${FONT}`; const w = g.measureText(t.zh).width + s; g.fillStyle = t.color; roundRect(g, x, y - s * .75, w, s * 1.5, s * .3); g.fill(); g.fillStyle = k === 'Y' || k === 'O' ? '#222' : '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(t.zh, x + s / 2, y); x += w + s * .5; } }

// 人物：頂點色低面數模型
const PAL = { skin: ['#e8bd98', '#d9a77e', '#f0cbaa'], hair: ['#1d1816', '#2c201a', '#4a4543'], top: ['#3f5f86', '#c9c5bb', '#7e3b3b', '#49604b', '#2c2f36', '#b98a4c', '#8a7aa5', '#e2e4e6', '#4e8b8f'], leg: ['#24272e', '#3b4a63', '#6b6355', '#1b1b1d'] };
const pick = a => a[Math.random() * a.length | 0];
export function person(sit) {
  const l = [], skin = pick(PAL.skin), top = pick(PAL.top), leg = pick(PAL.leg), hair = pick(PAL.hair), k = .92 + Math.random() * .14;
  const add = (g, c, x, y, z, rx = 0, rz = 0) => { g = g.toNonIndexed(); g.rotateX(rx); g.rotateZ(rz); g.translate(x, y, z); g.scale(k, k, k); const n = g.attributes.position.count, col = new Float32Array(n * 3), q = new THREE.Color(c); for (let i = 0; i < n; i++) q.toArray(col, i * 3); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); l.push(g); };
  const cap = (r, h) => new THREE.CapsuleGeometry(r, h, 3, 8), b = sit ? -.36 : 0; // 面向 -z
  for (const s of [-1, 1]) {
    if (sit) { add(cap(.075, .36), leg, s * .1, .5, -.2, Math.PI / 2); add(cap(.06, .34), leg, s * .1, .25, -.42); add(box(.09, .07, .24), '#222', s * .1, .035, -.47); add(cap(.045, .3), top, s * .24, .82, -.08, .7); }
    else { add(cap(.078, .68), leg, s * .1, .44, 0); add(box(.1, .08, .26), '#222', s * .1, .04, -.04); add(cap(.048, .46), top, s * .25, 1.1, 0, 0, s * .07); add(new THREE.SphereGeometry(.05, 6, 5), skin, s * .275, .8, 0); }
  }
  const t = cap(.165, .32); t.scale(1.1, 1, .7); add(t, top, 0, 1.13 + b, 0);
  add(new THREE.CylinderGeometry(.05, .055, .12, 8), skin, 0, 1.45 + b, 0);
  const h = new THREE.SphereGeometry(.11, 12, 9); h.scale(.92, 1.18, 1); add(h, skin, 0, 1.6 + b, -.01);
  const hr = new THREE.SphereGeometry(.122, 12, 7, 0, 7, 0, Math.random() < .5 ? 1.5 : 1.9); hr.scale(1, 1.15, 1.05); add(hr, hair, 0, 1.615 + b, .015, .35);
  if (!sit && Math.random() < .5) add(box(.28, .4, .14), pick(PAL.top), 0, 1.13, .19);
  if (Math.random() < .5) add(box(.075, .15, .012), '#0d1420', .1, 1.1 + b, -.3, -.6);
  return mergeGeometries(l);
}
