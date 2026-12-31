import * as THREE from 'three';
import { Batch, box, canvasTex, dispose, own, badge, chips, fit, roundRect, FONT, EN, person } from './kit.js';
import { STATIONS, TRACK_X, STATION_HALF as SH, FLOOR_Y as FY, LINE_COLOR, CARS, CAR_LEN, DOOR_Z, terminal, TRANSFERS } from './data.js';

export const CY = 5.9;                    // 穿堂層地面高度
export const PX = 4.98;                   // 月台邊緣
export const STAIR = { z0: 14, z1: 23, x: 2.35 };
export const GATE_Z = 36, END_Z = 50;
export const DOORS_Z = []; for (let i = 0; i < CARS; i++) for (const z of DOOR_Z) DOORS_Z.push(z + (i - (CARS - 1) / 2) * CAR_LEN);
const WX = 9.7, TR = 2.75, TCY = 2.05;

function sign(w, h, px, draw) { const t = canvasTex(Math.round(w * px), Math.round(h * px), draw); return new THREE.Mesh(new THREE.PlaneGeometry(w, h), own(new THREE.MeshBasicMaterial({ map: t, color: '#e8e8e8' }))); }

// 天花板、牆面、地坪貼圖
function ceilTex([kind, c]) {
  const sz = { linear: .9, panel: 1.35, gloss: 1.35, grid: 1.2, coffer: 2.4, tri: 2.4 }[kind];
  return canvasTex(512, 512, g => {
    g.fillStyle = c; g.fillRect(0, 0, 512, 512); g.strokeStyle = 'rgba(15,15,15,.75)'; g.lineWidth = 5;
    if (kind === 'linear') { for (let i = 0; i < 512; i += 64) { g.fillStyle = 'rgba(10,12,14,.72)'; g.fillRect(i, 0, 20, 512); } }
    else if (kind === 'grid') { g.fillStyle = 'rgba(20,18,15,.5)'; g.fillRect(70, 70, 372, 372); g.strokeRect(0, 0, 512, 512); g.lineWidth = 3; for (let i = 100; i < 440; i += 34) { g.beginPath(); g.moveTo(i, 70); g.lineTo(i, 442); g.moveTo(70, i); g.lineTo(442, i); g.stroke(); } }
    else if (kind === 'coffer') { g.lineWidth = 26; g.strokeStyle = 'rgba(40,36,32,.8)'; g.strokeRect(0, 0, 512, 512); g.lineWidth = 5; g.strokeRect(60, 60, 392, 392); }
    else if (kind === 'tri') { for (const [f, p] of [['#3f7fb5', [0, 0, 256, 0, 0, 256]], ['#9fbdd2', [512, 512, 256, 512, 512, 256]], ['#5e97c4', [256, 256, 512, 256, 256, 512]]]) { g.fillStyle = f; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[2], p[3]); g.lineTo(p[4], p[5]); g.fill(); } g.strokeRect(0, 0, 256, 256); g.strokeRect(256, 256, 256, 256); }
    else g.strokeRect(0, 0, 512, 512);
  }, [sz, sz]);
}
function wallTex(L) { // 6.4 m × 2.7 m
  return canvasTex(1024, 432, (g, w, h) => {
    g.fillStyle = L.wall; g.fillRect(0, 0, w, h); const n = 4, r = 2, cw = w / n, rh = h / r;
    for (let i = 0; i < n; i++) for (let j = 0; j < r; j++) { g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},${Math.random() * .07})`; g.fillRect(i * cw, j * rh, cw, rh); if (L.pat === 'check' && (i * 3 + j) % 4 === 1) { g.fillStyle = L.alt; g.fillRect(i * cw, j * rh, cw, rh); } }
    if (L.pat === 'stripe') { g.fillStyle = L.alt; g.fillRect(0, 26, w, 62); }
    if (L.pat === 'mural') { for (let i = 0; i < 170; i++) { g.fillStyle = `rgba(255,${230 + Math.random() * 25},${190 + Math.random() * 60},${.4 + Math.random() * .6})`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h * .8, 1 + Math.random() * 3.5, 0, 7); g.fill(); } for (let i = 0; i < 26; i++) { const x = Math.random() * w, H = 50 + Math.random() * 130; g.fillStyle = `hsl(${215 + Math.random() * 25},45%,${14 + Math.random() * 14}%)`; g.fillRect(x, h - H, 46, H); g.fillStyle = '#ffd98a'; for (let k = 0; k < 7; k++) g.fillRect(x + 6 + Math.random() * 32, h - H + 8 + Math.random() * (H - 16), 5, 7); } }
    g.strokeStyle = 'rgba(12,12,12,.6)'; g.lineWidth = 3; if (L.pat !== 'mural') for (let i = 0; i < n; i++) for (let j = 0; j < r; j++) g.strokeRect(i * cw, j * rh, cw, rh); else for (let i = 0; i < n; i++) g.strokeRect(i * cw, -4, cw, h + 8);
  }, [6.4, 2.7]);
}
function floorTex(c) { return canvasTex(512, 512, (g, w) => { g.fillStyle = c; g.fillRect(0, 0, w, w); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},${Math.random() * .09})`; g.fillRect(i * 128, j * 128, 128, 128); } for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '30,26,22' : '255,255,255'},.09)`; g.fillRect(Math.random() * w, Math.random() * w, 2, 2); } g.strokeStyle = 'rgba(60,54,48,.55)'; g.lineWidth = 3; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) g.strokeRect(i * 128, j * 128, 128, 128); }, [1.6, 1.6]); }
const POSTERS = [['#e8582c', '#ffd36b', '慢慢走', '請緊握扶手'], ['#1c7c8c', '#c8f0e4', '禮讓座位', '讓愛流動'], ['#5b3f98', '#f3c7ea', '城市的光', '下一站遇見'], ['#28703f', '#e9f3b0', '低碳生活', '搭捷運最環保'], ['#c03a57', '#ffe1d6', '先下後上', '排隊候車']];

export class Station {
  constructor(M, line, i) {
    this.M = M; this.i = i; const S = this.S = STATIONS[i], L = S.look, g = this.group = new THREE.Group(), b = new Batch();
    const s = line.stationS[i], t = line.tangent(s); line.point(s, g.position);
    g.rotation.y = Math.atan2(-t.x, -t.z);
    const mat = o => own(new THREE.MeshStandardMaterial(o));
    const theme = mat({ map: wallTex(L), roughness: .42, metalness: .05 }), ceil = mat({ map: ceilTex(L.ceil), roughness: L.ceil[0] === 'gloss' ? .22 : .7, metalness: L.ceil[0] === 'gloss' ? .5 : 0 });
    const floor = mat({ map: floorTex(L.floor), roughness: .3 }), colM = mat({ color: L.col[1], roughness: L.col[0] === 'steel' ? .25 : .5, metalness: L.col[0] === 'steel' ? .7 : 0 });
    const inner = L.col[0] === 'steel' ? colM : mat({ color: L.col[1] === '#ccc' ? '#d5d8d8' : L.col[1], roughness: .45 }), full = L.full;
    this.full = full;
    // ── 月台與軌道 ──
    b.box(floor, PX * 2 - 1.9, .2, 144, 0, FY - .1, 0);
    for (const d of [-1, 1]) {
      b.box(M.concourse, .42, .2, 144, d * (PX - .21), FY - .1, 0); b.box(M.tactile, .38, .2, 144, d * (PX - .61), FY - .098, 0); b.box(floor, .16, .2, 144, d * (PX - .88), FY - .1, 0);
      b.box(M.orange, .05, .006, 141, d * (PX - .87), FY + .002, 0); b.box(M.concrete, .15, FY, 144, d * (PX - .1), FY / 2 - .1, 0);
      b.box(theme, .12, 2.7, SH * 2, d * WX, 2.35, 0); b.box(M.voidc, .14, 1.4, SH * 2, d * WX, .3, 0); b.box(M.voidc, .16, 1.2, SH * 2, d * WX, 4.3, 0);
      b.box(M.slab, 4.7, .3, SH * 2, d * 7.35, -.35, 0);
      for (const q of [-1, 1]) b.box(M.rail, .07, .16, SH * 2, d * TRACK_X + q * .7525, -.08, 0);
      b.box(M.yellow, .12, .1, SH * 2, d * (TRACK_X + 1.45), .12, 0);
      for (const y of [.55, .8, 1.02]) b.box(M.frame, .05, .05, SH * 2, d * (WX - .12), y, 0);
      for (let z = -SH + 1; z < SH; z += 1.4) b.box(M.concrete, 2.3, .1, .28, d * TRACK_X, -.17, z);
      // 月台門固定段：銀色門柱、黑框玻璃、藍色頂蓋
      const gx = d * (PX - .14), H = full ? 2.2 : 1.3;
      for (let k = 0; k <= DOORS_Z.length; k++) {
        const a = k ? DOORS_Z[k - 1] + .85 : -71, c = k < DOORS_Z.length ? DOORS_Z[k] - .85 : 71, w = c - a, z = (a + c) / 2, half = w / 2;
        b.box(M.steel, .16, .34, w, gx, FY + .17, z); b.box(M.psdGlass, .03, H - .5, w - .5, gx, FY + .34 + (H - .5) / 2, z);
        for (const y of [.37, H - .13]) b.box(M.frame, .07, .07, w - .3, gx, FY + y, z);
        for (const q of [0, -1, 1]) b.box(M.frame, .07, H - .4, .06, gx, FY + .34 + (H - .5) / 2, z + q * (half - .33));
        for (const e of [a + .13, c - .13]) { b.box(M.steel, .22, H - .05, .26, gx, FY + (H - .05) / 2, e); }
        if (!full) { b.box(M.cap, .25, .09, w, gx, FY + H, z); for (const e of [a + .13, c - .13]) b.box(M.cap, .27, .13, .3, gx, FY + H + .02, e); }
      }
      if (full) { b.box(M.steel, .3, 1, 144, gx, FY + 2.68, 0); b.box(M.cap, .31, .1, 144, gx, FY + 2.24, 0); }
      // 候車線
      for (const z of DOORS_Z) for (const q of [-1, 1]) { b.box(M.line, 1.7, .005, .07, d * (PX - 1.95), FY + .003, z + q * .95); b.box(M.line, 1.15, .005, .07, d * (PX - 1.68), FY + .003, z + q * 1.55); }
      // 軌道側燈箱
      for (let z = -54; z <= 54; z += 18) if (!full && L.pat !== 'mural') b.box(M.steel, .14, 1.62, 2.9, d * (WX - .06), 2.65, z + 4.5);
    }
    b.box(M.slab, PX * 2 + .2, .3, SH * 2, 0, -.35, 0);
    // ── 天花板與樓板 ──
    const { z0, z1, x } = STAIR, ox = L.atrium ? 5.2 : x, inz = L.atrium ? 0 : z0;
    const slab = (m, y, th, a, c, x0, x1) => { if (c > a) b.box(m, x1 - x0, th, c - a, (x0 + x1) / 2, y, (a + c) / 2); };
    for (const [m, y, th] of [[ceil, 4.42, .06], [floor, CY - .1, .2]]) {
      const w = m === ceil ? 4.55 : WX; // 月台天花板止於指標帶，軌道上方為深色
      slab(m, y, th, -SH, -z1, -w, w); slab(m, y, th, z1, SH, -w, w); slab(m, y, th, -inz, inz, -w, w);
      for (const q of [-1, 1]) for (const e of [-1, 1]) if (w > ox) slab(m, y, th, q > 0 ? inz : -z1, q > 0 ? z1 : -inz, e > 0 ? ox : -w, e > 0 ? w : -ox);
    }
    for (const d of [-1, 1]) {
      b.box(M.voidc, 5.2, .1, SH * 2, d * 7.25, 4.6, 0); b.box(M.voidc, .1, .9, SH * 2, d * 4.72, 4.1, 0);
      b.box(M.lamp, .1, .07, 142, d * 4.86, 3.58, 0); b.box(M.steel, .2, .05, 144, d * 4.8, 3.64, 0);
      if (L.atrium) { b.box(M.white, .08, 1.5, z1 * 2, d * 5.18, 5.1, 0); for (const y of [.55, 1]) b.box(M.pole, .06, .06, z1 * 2, d * 5.18, CY + y, 0); b.box(M.psdGlass, .03, .9, z1 * 2, d * 5.18, CY + .5, 0); b.box(theme, .1, 3.1, 104, d * (WX - .1), CY + 1.5, 0); }
      for (let z = -68; z <= 68; z += 4) { if (Math.abs(z) < z1 + 1 && (L.atrium || (Math.abs(z) > z0 - 1 && false))) continue; if (L.ceil[0] === 'linear') b.box(M.lamp, .14, .05, 2.6, d * 3.4, 4.37, z); else b.box(M.lamp, .62, .05, 1.25, d * 3.4, 4.38, z); }
      for (let z = -48; z <= 48; z += 4) b.box(M.lamp, .3, .05, 2.4, d * 4.6, 8.92, z);
    }
    // ── 柱、座椅、消防設備 ──
    for (const q of [-1, 1]) for (let z = 32; z <= 68; z += 9) {
      if (L.col[0] === 'round') { b.cyl(colM, .48, 3.3, 0, FY + 1.65, q * z, 0, 0, 0, 28); b.cyl(M.cap, .487, .5, 0, FY + 2.2, q * z, 0, 0, 0, 28); b.cyl(M.dark, .5, .12, 0, FY + .06, q * z, 0, 0, 0, 28); }
      else if (L.col[0] !== 'none') { b.box(colM, .8, 3.3, .8, 0, FY + 1.65, q * z); b.box(M.dark, .82, .12, .82, 0, FY + .06, q * z); }
      if (z === 41) { b.box(M.ext, .5, .3, .28, .15, FY + .15, q * (z + .62)); for (const e of [0, .24]) b.cyl(M.ext, .07, .42, .03 + e, FY + .5, q * (z + .62)); }
      if (z < 66) for (const e of [-1, 1]) { b.box(M.escal, .42, .05, 2, e * .32, FY + .45, q * (z + 4.5)); for (const f of [-.8, .8]) b.box(M.dark, .4, .43, .06, e * .32, FY + .22, q * (z + 4.5 + f)); }
    }
    for (const q of [-1, 1]) { b.box(inner, PX * 2 - .5, 3.4, .3, 0, FY + 1.6, q * 72.2); b.box(M.dark, 1.8, 2.2, .06, -1.5 * q, FY + 1.1, q * 72.02); b.box(M.ext, .5, .7, .1, 1.3, FY + 1.3, q * 72.02); for (const d of [-1, 1]) { b.box(M.steel, .06, 1.2, .9, d * (PX - .14), FY + .6, q * 71.5); b.box(M.ext, .07, .16, .8, d * (PX - .15), FY + 1.02, q * 71.5); } }
    // ── 樓梯與電扶梯 ──
    const run = z1 - z0, rise = CY - FY, n = 28;
    for (const q of [-1, 1]) {
      for (let k = 0; k < n; k++) { const h = rise * (k + 1) / n, z = q * (z0 + (k + .5) * run / n); b.box(M.concrete, 2.1, .3, run / n + .02, 0, FY + h - .15, z); for (const e of [-1, 1]) b.box(M.step, .98, .3, run / n + .02, e * 1.62, FY + h - .15, z); }
      const ang = Math.atan2(rise, run), len = Math.hypot(rise, run), zc = q * (z0 + z1) / 2, yc = (FY + CY) / 2;
      for (const e of [-2.28, -1.07, 1.07, 2.28]) { b.box(M.escal, .12, .75, len, e, yc + .35, zc, -q * ang); b.box(M.rubber, .09, .07, len + .3, e, yc + .92, zc, -q * ang); }
      const tri = new THREE.Shape(); tri.moveTo(q * z0, FY); tri.lineTo(q * z1, FY); tri.lineTo(q * z1, CY - .15);
      for (const e of [-1, 1]) { const m = new THREE.ShapeGeometry(tri); m.rotateY(-Math.PI / 2); const m2 = m.clone(); m2.index.array.reverse(); m2.computeVertexNormals(); b.add(inner, m, e * 2.34, 0, 0); b.add(inner, m2, e * 2.35, 0, 0); }
      b.box(inner, 4.7, CY - FY - .15, .1, 0, (FY + CY) / 2, q * z1);
      for (const e of [-1, 1]) { b.box(M.psdGlass, .04, 1, run, e * 2.42, CY + .5, zc); b.box(M.pole, .06, .06, run, e * 2.42, CY + 1.03, zc); }
      if (!L.atrium) { b.box(M.psdGlass, 4.84, 1, .04, 0, CY + .5, q * (z0 - .05)); b.box(M.pole, 4.84, .06, .06, 0, CY + 1.03, q * (z0 - .05)); }
      else for (const e of [-1, 1]) { b.box(M.psdGlass, 2.75, 1, .04, e * 3.8, CY + .5, q * z1); b.box(M.pole, 2.75, .06, .06, e * 3.8, CY + 1.03, q * z1); b.box(M.white, 2.8, .7, .08, e * 3.8, CY - .5, q * z1); }
    }
    // 電梯
    const eh = L.atrium ? 3 : CY - FY + 2.6; b.box(M.psdGlass, 2, eh, 2, 0, FY + eh / 2, 0); for (const e of [-1, 1]) for (const q of [-1, 1]) b.box(M.steel, .14, eh, .14, e, FY + eh / 2, q); b.box(M.steel, 1.7, 2.2, 1.7, 0, FY + 1.1, 0);
    // ── 穿堂層 ──
    b.box(ceil, WX * 2, .06, 104, 0, 8.98, 0);
    for (const d of [-1, 1]) { b.box(inner, .12, 3.2, 104, d * (WX - .05), CY + 1.5, 0); b.box(M.blue, .13, .3, 104, d * (WX - .052), CY + 2.5, 0); b.box(inner, WX * 2, 3.2, .12, 0, CY + 1.5, d * (END_Z + 1)); }
    for (const q of [-1, 1]) {
      this.gates(b, q * GATE_Z);
      for (let k = 0; k < 4; k++) { b.box(M.steel, 1, 1.9, .6, -5 + k * 1.25, CY + .95, q * 50.4); b.box(M.blue, 1.02, .3, .62, -5 + k * 1.25, CY + 1.75, q * 50.4); b.box(M.green, .5, .35, .02, -5 + k * 1.25, CY + 1.35, q * 50.09); }
      b.box(M.steel, 3, 1.1, 2.4, 7.9, CY + .55, q * GATE_Z); b.box(M.psdGlass, 3, 1.4, 2.4, 7.9, CY + 1.8, q * GATE_Z); b.box(M.blue, 3.05, .3, 2.45, 7.9, CY + 2.6, q * GATE_Z);
      for (const [xx, t] of [[4.5, 1], [6.9, 2]]) { const e = sign(1.6, .5, 160, (c, w, h) => { c.fillStyle = '#e8b400'; c.fillRect(0, 0, w, h); c.fillStyle = '#111'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `bold 44px ${FONT}`; c.fillText('出口 Exit ' + (t + (q > 0 ? 0 : 2)), w / 2, h / 2, w - 10); }); e.position.set(xx, CY + 2.4, q * 50.88); if (q > 0) e.rotation.y = Math.PI; g.add(e); }
    }
    // 端牆（含隧道口）
    for (const q of [-1, 1]) {
      const w = new THREE.Shape(); w.moveTo(-WX, -1.4); w.lineTo(WX, -1.4); w.lineTo(WX, 4.6); w.lineTo(-WX, 4.6);
      for (const d of [-1, 1]) { const h = new THREE.Path(); h.absarc(d * TRACK_X, TCY, TR - .1, 0, Math.PI * 2); w.holes.push(h); }
      const G = new THREE.ShapeGeometry(w, 24); if (q > 0) G.rotateY(Math.PI); b.add(M.voidc, G, 0, 0, q * SH);
    }
    for (const d of [-1, 1]) { b.box(M.amber, .5, .5, .05, d * (TRACK_X + 2.4), 2.6, -d * 70.6); b.box(M.black, .1, .5, .08, d * (TRACK_X + 2.4), 2.6, -d * 70.6); }
    b.build(g);
    this.signs(g);
    // ── 月台門扇：銀色下板、黑框玻璃、黃色警語 ──
    this.leaf = {}; const P = Station;
    P.leafs ??= [0, 1].map(f => { const H = f ? 2.12 : 1.24, q = new Batch(); q.box(M.steel, .06, .42, .84, 0, .23, 0).box(M.sticker, .066, .2, .82, 0, f ? 1.9 : H - .12, 0); for (const e of [-1, 1]) q.box(M.frame, .062, H - .04, .05, 0, H / 2 + .02, e * .395); q.box(M.frame, .062, .05, .84, 0, H, 0).box(M.psdGlass, .02, H - .5, .76, 0, .44 + (H - .5) / 2, 0); const o = q.build(); o.traverse(m => m.geometry && (m.geometry.shared = true)); return o; });
    for (const d of [-1, 1]) { this.leaf[d] = P.leafs[full ? 1 : 0].children.map(c => { const m = new THREE.InstancedMesh(c.geometry, c.material, 48); m.frustumCulled = false; m.renderOrder = c.renderOrder; g.add(m); return m; }); this.setDoor(d, 0); }
    this.people(g);
    g.updateMatrixWorld(true);
  }
  setDoor(d, k) {
    if (this['k' + d] === k) return; this['k' + d] = k; const M4 = new THREE.Matrix4(), e = k * k * (3 - 2 * k);
    DOORS_Z.forEach((z, i) => { for (const q of [0, 1]) { M4.makeTranslation(d * (PX - .14), FY, z + (q ? 1 : -1) * (.42 + e * .82)); for (const m of this.leaf[d]) m.setMatrixAt(i * 2 + q, M4); } }); for (const m of this.leaf[d]) m.instanceMatrix.needsUpdate = true;
  }
  gates(b, z) {
    const M = this.M;
    for (let k = 0; k <= 7; k++) { const x = -8.4 + k * 2; b.box(M.steel, .3, 1, 1.7, x, CY + .5, z); b.box(M.black, .26, .02, .5, x, CY + 1.01, z - .5); b.box(M.black, .26, .02, .5, x, CY + 1.01, z + .5); b.box(M.green, .14, .14, .02, x, CY + .75, z + .86); b.box(M.green, .14, .14, .02, x, CY + .75, z - .86); if (k < 7) for (const e of [-1, 1]) b.box(M.psdGlass, .6, .7, .04, x + 1 + e * .53, CY + .65, z); }
  }
  signs(g) {
    const S = this.S, put = (m, x, y, z, ry) => { m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m; };
    // 月台上緣的藍色指標帶：行進方向、終點與本站站名
    const L = S.look;
    for (const d of [-1, 1]) {
      const T = terminal(d), last = T.i === this.i, bw = 23.5;
      const band = sign(bw, .62, 88, (c, w, h) => {
        c.fillStyle = '#0a4ea2'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.textBaseline = 'middle';
        for (const k of [0, 1]) { const x0 = k * w / 2;
          c.textAlign = 'left'; c.strokeStyle = '#fff'; c.lineWidth = 3;
          if (!last) { c.font = `bold 40px ${EN}`; c.fillText('←', x0 + 60, h / 2); c.font = `bold 21px ${FONT}`; const tw = Math.max(c.measureText(T.zh).width, 96) + 26; c.beginPath(); c.roundRect(x0 + 116, 5, tw, h - 10, 9); c.stroke(); c.textAlign = 'center'; c.fillText(T.zh, x0 + 116 + tw / 2, 20); fit(c, T.en, x0 + 116 + tw / 2, 41, tw - 10, 13, 'bold', EN); }
          else { c.font = `bold 24px ${FONT}`; c.fillText('終點站　本月台不提供搭乘', x0 + 60, h / 2); }
          const sx = x0 + w * .3; c.textAlign = 'center'; c.lineWidth = 2; c.beginPath(); c.roundRect(sx - 20, 8, 38, h - 16, 7); c.stroke(); c.font = `bold 14px ${EN}`; c.fillText('BL', sx - 1, 19); c.fillText(S.code.slice(2), sx - 1, 36); c.textAlign = 'left'; c.font = `bold 27px ${FONT}`; c.fillText(S.zh, sx + 30, 19); fit(c, S.en.toUpperCase(), sx + 30, 41, 250, 12, 'bold', EN);
        }
      });
      const bx = L.full ? PX - .32 : 4.66, by = L.full ? FY + 2.72 : 4.0;
      for (let k = 0; k < 6; k++) put(k ? new THREE.Mesh(band.geometry, band.material) : band, d * bx, by, (k - 2.5) * bw, -d * Math.PI / 2);
      // 門柱上的車廂編號
      const cg = new THREE.PlaneGeometry(.25, .25); for (let k = 0; k < 6; k++) { const m = sign(.25, .25, 512, (c, w) => { c.fillStyle = '#0a5fb4'; c.fillRect(0, 0, w, w); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `bold 34px ${FONT}`; c.fillText('車廂', 42, 46); c.font = `22px ${EN}`; c.fillText('Car', 42, 86); c.font = `bold 84px ${EN}`; c.fillText(k + 1, 96, 68); }); m.geometry.dispose(); m.geometry = cg; const H = L.full ? 1.95 : 1.1; for (const [j, z] of DOORS_Z.slice(k * 4, k * 4 + 4).entries()) put(j ? new THREE.Mesh(cg, m.material) : m, d * (PX - .255), FY + H, z + .98, -d * Math.PI / 2); }
    }
    // 軌道側站名與燈箱
    const plate = sign(2.1, .62, 256, (c, w, h) => { c.fillStyle = '#f4f4f0'; c.fillRect(0, 0, w, h); c.fillStyle = LINE_COLOR; c.fillRect(0, h - 20, w, 20); badge(c, S.code, 56, 66, 78); c.fillStyle = '#16202a'; c.textAlign = 'center'; c.textBaseline = 'middle'; fit(c, S.zh, w / 2 + 40, 52, w - 140, 62); fit(c, S.en, w / 2 + 40, 108, w - 130, 24, 'bold', EN); });
    const ads = POSTERS.map(([a, b, t1, t2]) => sign(2.7, 1.45, 128, (c, w, h) => { const G = c.createLinearGradient(0, 0, w, h); G.addColorStop(0, a); G.addColorStop(1, b); c.fillStyle = G; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,.22)'; for (let k = 0; k < 6; k++) { c.beginPath(); c.arc(w * (.55 + k * .09), h * (.8 - k * .1), 30 + k * 8, 0, 7); c.fill(); } c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.font = `bold 58px ${FONT}`; c.fillText(t1, 22, h * .38); c.font = `28px ${FONT}`; c.fillText(t2, 24, h * .7); }));
    for (const d of [-1, 1]) { let k = d > 0 ? 0 : 2; for (let z = -54; z <= 54; z += 18) { put(new THREE.Mesh(plate.geometry, plate.material), d * (WX - .08), 2.75, z - 4, -d * Math.PI / 2); if (!L.full && L.pat !== 'mural') { const m = ads[k++ % 5]; put(new THREE.Mesh(m.geometry, m.material), d * (WX - .14), 2.65, z + 4.5, -d * Math.PI / 2); } } }
    // 月台懸吊指標：出口與轉乘
    const hang = sign(3, .46, 220, (c, w, h) => { c.fillStyle = '#121517'; c.fillRect(0, 0, w, h); c.textBaseline = 'middle'; c.fillStyle = '#ffcf1f'; c.font = `bold 46px ${EN}`; c.fillText('↑', 18, h / 2); c.font = `bold 40px ${FONT}`; c.fillText('出口', 66, 38); c.font = `bold 22px ${EN}`; c.fillText('Exit', 66, 76); let q = 190; for (const k of S.transfers) { const t = TRANSFERS[k]; c.fillStyle = t.color; roundRect(c, q, 22, 54, 54, 8); c.fill(); c.fillStyle = 'OY'.includes(k) ? '#222' : '#fff'; c.textAlign = 'center'; c.font = `bold ${k.length > 1 ? 22 : 34}px ${EN}`; c.fillText(k, q + 27, 50); c.textAlign = 'left'; c.fillStyle = '#fff'; c.font = `bold 23px ${FONT}`; c.fillText(t.zh, q + 62, 50, 110); q += 72 + Math.min(110, c.measureText(t.zh).width); } if (!S.transfers.length) { c.fillStyle = '#fff'; c.font = `bold 34px ${FONT}`; c.fillText(S.zh + '站', 200, 38); c.font = `20px ${EN}`; c.fillText(S.en, 200, 76); } });
    for (const d of [-1, 1]) for (const z of [-50, -29, 29, 50]) { put(new THREE.Mesh(hang.geometry, hang.material), d * 2.8, FY + 2.7, z + .02, 0); put(new THREE.Mesh(hang.geometry, hang.material), d * 2.8, FY + 2.7, z - .02, Math.PI); }
    for (const d of [-1, 1]) {
      // 列車到站顯示器
      const p = canvasTex(512, 288, () => {}), mat = own(new THREE.MeshBasicMaterial({ map: p, toneMapped: false })), geo = new THREE.PlaneGeometry(1.15, .65);
      (this.pids ??= {})[d] = p; for (const z of [-40, 9, -9, 40]) for (const r of [0, Math.PI]) put(new THREE.Mesh(geo, mat), d * 3.85, FY + 2.62, z + (r ? -.02 : .02), r);
      this.setPids(d, null);
    }
    // 穿堂層指標與路線圖
    const c1 = sign(5, .6, 200, (c, w, h) => { c.fillStyle = '#1b2126'; c.fillRect(0, 0, w, h); badge(c, S.code, 70, h / 2, 96); c.fillStyle = '#fff'; c.textAlign = 'left'; c.textBaseline = 'middle'; fit(c, S.zh + '站', 140, 44, 300, 50); fit(c, S.en, 140, 92, 330, 26, 'normal', EN); c.font = `bold 40px ${FONT}`; c.fillText('板南線月台 ↓', 520, 44); c.font = `24px ${EN}`; c.fillText('Bannan Line Platforms', 520, 92); });
    let f = true; for (const q of [-1, 1]) for (const z of [GATE_Z, 25]) { put(f ? c1 : new THREE.Mesh(c1.geometry, c1.material), 0, CY + 2.5, q * (z + 1), q > 0 ? 0 : Math.PI); f = false; }
    if (S.transfers.length) { const t = sign(5, .4, 200, (c, w, h) => { c.fillStyle = '#1b2126'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = `bold 36px ${FONT}`; c.textBaseline = 'middle'; c.fillText('轉乘', 20, h / 2); chips(c, S.transfers, 110, h / 2, 34); }); put(t, 0, CY + 1.95, 26, 0); put(new THREE.Mesh(t.geometry, t.material), 0, CY + 1.95, -26, Math.PI); const u = new THREE.Mesh(t.geometry, t.material); u.scale.setScalar(.7); put(u, 0, FY + 2.6, 28, Math.PI); }
    const map = sign(7, 1.5, 200, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = LINE_COLOR; c.fillRect(0, 0, w, 44); c.fillStyle = '#fff'; c.font = `bold 28px ${FONT}`; c.textBaseline = 'middle'; c.fillText('板南線 Bannan Line', 20, 23); c.fillStyle = LINE_COLOR; c.fillRect(40, 220, w - 80, 10); STATIONS.forEach((s, k) => { const x = 50 + k * (w - 100) / 22; c.fillStyle = s === S ? '#e3002c' : '#fff'; c.strokeStyle = '#223'; c.lineWidth = 4; c.beginPath(); c.arc(x, 225, s === S ? 14 : 9, 0, 7); c.fill(); c.stroke(); c.fillStyle = s === S ? '#e3002c' : '#223'; c.textAlign = 'center'; fit(c, s.zh, x, k % 2 ? 180 : 262, 110, 24); s.transfers.forEach((q, j) => { c.fillStyle = TRANSFERS[q].color; c.fillRect(x - 28 + j * 15, k % 2 ? 148 : 280, 12, 12); }); }); });
    put(map, -(WX - .13), CY + 1.6, 44, Math.PI / 2); put(new THREE.Mesh(map.geometry, map.material), WX - .13, CY + 1.6, -44, -Math.PI / 2);
  }
  setPids(d, sec, note) {
    const key = sec == null ? note || '-' : sec > 60 ? Math.ceil(sec / 60) + '分' : sec > 20 ? '1分' : '進站中'; if (this['p' + d] === key) return; this['p' + d] = key;
    const t = this.pids[d], g = t.g, T = terminal(d); g.fillStyle = '#0c2036'; g.fillRect(0, 0, 512, 288); g.fillStyle = LINE_COLOR; g.fillRect(0, 0, 512, 66); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = `bold 34px ${FONT}`; g.fillText('板南線', 18, 34); g.textAlign = 'right'; g.fillText(this.S.zh, 494, 34);
    g.textAlign = 'center'; if (T.i === this.i) { fit(g, '本月台列車為終點站', 256, 170, 480, 44); } else { fit(g, '往 ' + T.zh, 256, 120, 480, 46); g.fillStyle = key === '進站中' ? '#ffcf3a' : '#7ff0a6'; fit(g, key, 256, 215, 480, 80); } t.needsUpdate = true;
  }
  // 候車乘客：門開時走入車廂，列車離站後補上
  people(g) {
    Station.bodies ??= Array.from({ length: 8 }, () => { const p = person(false); p.shared = true; return p; });
    this.npc = [];
    for (const d of [-1, 1]) if (terminal(d).i !== this.i) for (let k = 0; k < 24; k++) { if (Math.random() < .35) continue; const m = new THREE.Mesh(Station.bodies[Math.random() * 8 | 0], this.M.skin), o = { m, d, door: DOORS_Z[k], hx: d * (PX - 1.25 - Math.random() * .8), hz: DOORS_Z[k] + (Math.random() < .5 ? -1 : 1) * (1.05 + Math.random() * .25), delay: 2 + Math.random() * 5, t: 0, gone: 0 }; m.position.set(o.hx, FY, o.hz); m.rotation.y = -d * Math.PI / 2; g.add(m); this.npc.push(o); }
    for (let k = 0; k < 7; k++) { const m = new THREE.Mesh(Station.bodies[k], this.M.skin), o = { m, walk: true, z: this.S.look.atrium ? (k % 2 ? 29 : -29) : (Math.random() - .5) * 60, dz: Math.random() < .5 ? 1 : -1, x: (k % 2 ? 1 : -1) * (3.4 + Math.random() * 3) }; m.position.set(o.x, CY, o.z); g.add(m); this.npc.push(o); }
  }
  update(dt, doors) {
    for (const o of this.npc) {
      const p = o.m.position;
      if (o.walk) { o.z += o.dz * dt * 1.1; if (Math.abs(o.z) > 33) o.dz = -Math.sign(o.z); else if (this.S.look.atrium && Math.abs(o.z) < 25) o.dz = Math.sign(o.z); p.z = o.z; o.m.rotation.y = o.dz > 0 ? Math.PI : 0; p.y = CY + Math.abs(Math.sin(o.z * 4)) * .025; continue; }
      const open = doors[o.d] || 0;
      if (o.gone > 0) { o.gone -= dt; if (o.gone <= 0 && !open) { o.m.visible = true; o.t = 0; p.set(o.hx, FY, o.hz); } else if (o.gone <= 0) o.gone = 5; continue; }
      if (open > .9) o.t += dt; else if (open === 0) o.t = 0;
      if (o.t > o.delay || (o.t > 0 && Math.abs(p.x) > PX - .5)) {
        const tz = o.door, inDoor = Math.abs(p.z - tz) < .35, tx = inDoor ? o.d * (PX + 1.3) : o.hx, dx = tx - p.x, dz = tz - p.z, l = Math.hypot(dx, dz) || 1, v = Math.min(l, 1.2 * dt);
        p.x += dx / l * v; p.z += dz / l * v; o.m.rotation.y = Math.atan2(-dx, -dz); p.y = FY + Math.abs(Math.sin(o.t * 6)) * .02;
        if (Math.abs(p.x) > PX + 1.1) { o.m.visible = false; o.gone = 45 + Math.random() * 25; }
      }
    }
  }
  dispose() { this.group.removeFromParent(); dispose(this.group); }
}

// 沿軌道掃掠的隧道區塊
function tunnelChunk(M, line, s0, s1, dir) {
  const g = new THREE.Group(), o = line.track(s0, dir), n = Math.max(1, Math.round((s1 - s0) / 5)); g.position.copy(o);
  const fr = []; for (let i = 0; i <= n; i++) { const s = s0 + (s1 - s0) * i / n, t = line.tangent(s), p = line.track(s, dir).sub(o), h = Math.hypot(t.x, t.z); fr.push([p, -t.z / h * dir, t.x / h * dir, s]); }
  const sweep = (mat, pts, vs, closed) => {
    const pos = [], uv = [], idx = [], m = pts.length;
    fr.forEach(([p, rx, rz, s]) => pts.forEach(([x, y], j) => { pos.push(p.x + rx * x, p.y + y, p.z + rz * x); uv.push(s / 10, vs ? vs[j] : j / m); }));
    for (let i = 0; i < n; i++) for (let j = 0; j < m - (closed ? 0 : 1); j++) { const a = i * m + j, b = i * m + (j + 1) % m, c = a + m, d = b + m; idx.push(a, b, c, b, d, c); }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); G.setIndex(idx); G.computeVertexNormals(); g.add(new THREE.Mesh(G, mat));
  };
  const ring = [], v = [], A = 2.62; for (let i = 0; i <= 22; i++) { const a = -A + 2 * A * i / 22; ring.push([Math.sin(a) * TR, TCY + Math.cos(a) * TR]); v.push(i / 22); }
  sweep(M.tunnel, ring, v);
  sweep(M.slab2, [[-1.7, -.2], [1.7, -.2]]);
  const rect = (x, y, w, h) => [[x - w / 2, y], [x - w / 2, y + h], [x + w / 2, y + h], [x + w / 2, y]];
  for (const q of [-1, 1]) sweep(M.rail2, rect(q * .7525, -.2, .075, .2));
  sweep(M.dark2, rect(1.5, -.1, .16, .26)); sweep(M.slab2, rect(-2.35, -.3, .7, 1.3)); sweep(M.dark2, rect(2.5, 1.7, .1, .35)); sweep(M.pole2, rect(-2.55, 1.95, .05, .05));
  const lamps = [], sl = []; for (let s = Math.ceil((s0 - 5) / 10) * 10 + 5; s < s1; s += 10) lamps.push(s); for (let s = Math.ceil(s0 / 1.25) * 1.25; s < s1; s += 1.25) sl.push(s);
  const inst = (geo, mat, list, x, y) => { if (!list.length) return; const m = new THREE.InstancedMesh(geo, mat, list.length), d = new THREE.Object3D(); m.frustumCulled = false; list.forEach((s, i) => { const t = line.tangent(s), p = line.track(s, dir).sub(o), h = Math.hypot(t.x, t.z); d.position.set(p.x - t.z / h * dir * x, p.y + y, p.z + t.x / h * dir * x); d.rotation.y = Math.atan2(-t.x, -t.z); d.updateMatrix(); m.setMatrixAt(i, d.matrix); }); g.add(m); };
  tunnelChunk.lamp ??= Object.assign(box(.08, .1, 1.2), { shared: true }); tunnelChunk.sl ??= Object.assign(box(2.3, .1, .28), { shared: true });
  inst(tunnelChunk.lamp, M.lamp, lamps, -2.33, 3.3); inst(tunnelChunk.sl, M.concrete2, sl, 0, -.18);
  return g;
}

export class World {
  constructor(scene, M, line) {
    Object.assign(this, { scene, M, line, stations: new Map(), chunks: new Map() });
    for (const k of ['slab', 'rail', 'dark', 'pole', 'concrete']) { M[k + '2'] = M[k].clone(); M[k + '2'].envMapIntensity = .08; M[k + '2'].side = THREE.DoubleSide; M[k + '2'].color.multiplyScalar(.6); }
    this.defs = []; const S = line.stationS, cut = [40, ...S.flatMap(s => [s - SH, s + SH]), line.length - 40];
    for (let i = 0; i < cut.length; i += 2) { const n = Math.max(1, Math.round((cut[i + 1] - cut[i]) / 100)); for (let k = 0; k < n; k++) this.defs.push([cut[i] + (cut[i + 1] - cut[i]) * k / n, cut[i] + (cut[i + 1] - cut[i]) * (k + 1) / n]); }
  }
  station(i) { let s = this.stations.get(i); if (!s) { s = new Station(this.M, this.line, i); this.stations.set(i, s); this.scene.add(s.group); } return s; }
  // 只保留附近的車站與隧道；每次最多產生少量，避免卡頓
  update(s, dir, all) {
    let budget = all ? 1e9 : 1;
    this.line.stationS.forEach((q, i) => { const d = Math.abs(q - s); if (d < 520 && !this.stations.has(i) && budget > 0) { this.station(i); budget--; } else if (d > 720 && this.stations.has(i)) { this.stations.get(i).dispose(); this.stations.delete(i); } });
    this.defs.forEach(([a, b], i) => { const d = Math.max(a - s, s - b, 0); for (const k of [1, -1]) { const key = i * k + k * 1000, near = Math.min(...this.line.stationS.map(q => Math.max(a - q, q - b))) < 200; const R = k === dir ? 480 : near ? 330 : -1; const c = this.chunks.get(key); if (d < R && !c && budget > 0) { const g = tunnelChunk(this.M, this.line, a, b, k); this.chunks.set(key, g); this.scene.add(g); budget--; } else if (c && d > R + 120) { c.removeFromParent(); dispose(c); this.chunks.delete(key); } } });
  }
}
