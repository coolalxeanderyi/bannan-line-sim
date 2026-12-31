// 車站細部設備：電扶梯、樓梯、逃生門、消防、標示、天花設備、穿堂層閘門與出口通道
import * as THREE from 'three';
import { box, canvasTex, fit, badge, roundRect, FONT, EN, Batch } from './kit.js';
import { STATIONS, TRACK_X, STATION_HALF as SH, FLOOR_Y as FY, LINE_COLOR, TRANSFERS } from './data.js';

import { END, RUN, HW, OPEN, clearP, clearC, holeAt } from './layout.js';
const CY = 5.9, PX = 4.98, WX = 9.7;
const cache = new Map();
// 共用標示貼圖：同一種標示全站只用一個 InstancedMesh
function decal(key, w, h, px, draw, o = {}) {
  if (!cache.has(key)) {
    const map = canvasTex(Math.round(w * px), Math.round(h * px), draw), geo = new THREE.PlaneGeometry(w, h); geo.shared = true;
    const mat = o.glow ? new THREE.MeshBasicMaterial({ map, toneMapped: false }) : new THREE.MeshStandardMaterial({ map, roughness: .5, transparent: !!o.alpha, depthWrite: !o.alpha, polygonOffset: !!o.alpha, polygonOffsetFactor: -2 });
    cache.set(key, { geo, mat });
  }
  return cache.get(key);
}
const D = new THREE.Object3D(); D.rotation.order = 'YXZ';
function place(g, dc, list) { if (!list.length) return; const m = new THREE.InstancedMesh(dc.geo, dc.mat, list.length); list.forEach(([x, y, z, ry = 0, rx = 0, s = 1], i) => { D.position.set(x, y, z); D.rotation.set(rx, ry, 0); D.scale.setScalar(s); D.updateMatrix(); m.setMatrixAt(i, D.matrix); }); m.frustumCulled = false; m.renderOrder = dc.mat.transparent ? 1 : 0; g.add(m); return m; }
const center = (c) => { c.textAlign = 'center'; c.textBaseline = 'middle'; };
const runMan = (c, x, y, s, col) => { c.save(); c.translate(x, y); c.scale(s, s); c.strokeStyle = c.fillStyle = col; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.arc(6, -26, 6, 0, 7); c.fill(); c.beginPath(); c.moveTo(2, -16); c.lineTo(-4, 2); c.lineTo(8, 10); c.lineTo(4, 26); c.moveTo(-4, 2); c.lineTo(-12, 14); c.lineTo(-24, 14); c.moveTo(1, -13); c.lineTo(14, -8); c.lineTo(20, -16); c.moveTo(1, -13); c.lineTo(-13, -12); c.lineTo(-18, -2); c.stroke(); c.restore(); };
const extPic = (c, x, y, s) => { c.fillStyle = '#fff'; c.fillRect(x - .16 * s, y - .3 * s, .32 * s, .75 * s); c.fillRect(x - .06 * s, y - .45 * s, .12 * s, .15 * s); c.fillRect(x - .06 * s, y - .45 * s, .3 * s, .07 * s); };

export const dec = {
  exitGreen: () => decal('exitGreen', .9, .34, 256, (c, w, h) => { c.fillStyle = '#e9fff0'; c.fillRect(0, 0, w, h); c.fillStyle = '#0a9a4a'; c.fillRect(0, 0, w * .5, h); runMan(c, w * .25, h * .5, 1.05, '#fff'); c.fillStyle = '#0a9a4a'; center(c); c.font = `bold 32px ${FONT}`; c.fillText('緊急出口', w * .75, h * .36); c.font = `bold 21px ${EN}`; c.fillText('EXIT', w * .75, h * .72); }, { glow: 1 }),
  gapL: () => decal('gapL', .78, .19, 420, (c, w, h) => { c.fillStyle = '#f5c51d'; c.fillRect(0, 0, w, h); c.fillStyle = '#191919'; c.textBaseline = 'middle'; c.font = `bold 34px ${FONT}`; c.fillText('小心月台間隙', 14, h * .36); c.font = `bold 17px ${EN}`; c.fillText('Mind the platform gap', 14, h * .76); c.strokeStyle = '#191919'; c.lineWidth = 4; c.strokeRect(w - 76, 10, 62, h - 20); c.save(); c.beginPath(); c.arc(w - 48, 26, 6, 0, 7); c.fill(); c.lineWidth = 6; c.beginPath(); c.moveTo(w - 48, 32); c.lineTo(w - 48, 50); c.lineTo(w - 60, 68); c.moveTo(w - 48, 50); c.lineTo(w - 34, 64); c.moveTo(w - 58, 40); c.lineTo(w - 38, 40); c.stroke(); c.restore(); }),
  gapR: () => decal('gapR', .78, .19, 420, (c, w, h) => { c.fillStyle = '#f5c51d'; c.fillRect(0, 0, w, h); c.fillStyle = '#191919'; c.textBaseline = 'middle'; c.font = `bold 31px ${FONT}`; c.fillText('關門時勿強行進出', 62, h * .36, w - 72); c.font = `bold 15px ${EN}`; c.fillText('Please stay clear of closing doors', 62, h * .76, w - 72); c.strokeStyle = '#c4231b'; c.lineWidth = 6; c.beginPath(); c.arc(32, h / 2, 21, 0, 7); c.moveTo(17, h / 2 - 15); c.lineTo(47, h / 2 + 15); c.stroke(); }),
  noEntry: () => decal('noEntry', .8, .22, 380, (c, w, h) => { c.fillStyle = '#c4231b'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.beginPath(); c.arc(40, h / 2, 25, 0, 7); c.fill(); c.fillStyle = '#c4231b'; c.fillRect(23, h / 2 - 5, 34, 10); c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.font = `bold 30px ${FONT}`; c.fillText('非緊急勿開啟', 78, h * .36, w - 88); c.font = `bold 17px ${EN}`; c.fillText('No entry. Emergency use only', 78, h * .74, w - 88); }),
  arrow: () => decal('arrow', .16, .16, 400, (c, w) => { c.clearRect(0, 0, w, w); c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(w / 2, w / 2, w * .42, 0, 7); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(w * .68, w * .3); c.lineTo(w * .68, w * .7); c.lineTo(w * .32, w * .5); c.fill(); }, { alpha: 1 }),
  psdMap: () => decal('psdMap', 1.9, .36, 420, (c, w, h) => { c.fillStyle = '#fbfcfd'; c.fillRect(0, 0, w, h); c.fillStyle = LINE_COLOR; c.fillRect(24, h - 34, w - 48, 9); STATIONS.forEach((s, i) => { const x = 36 + i * (w - 72) / 22; c.fillStyle = '#fff'; c.strokeStyle = LINE_COLOR; c.lineWidth = 3; c.beginPath(); c.arc(x, h - 30, 7, 0, 7); c.fill(); c.stroke(); c.save(); c.translate(x + 2, h - 44); c.rotate(-.96); c.textAlign = 'left'; c.fillStyle = '#1a2733'; c.font = `bold 17px ${FONT}`; c.fillText(s.zh, 0, 0); c.font = `9px ${EN}`; c.fillText(s.en, 0, 10, 110); c.restore(); s.transfers.forEach((k, j) => { c.fillStyle = TRANSFERS[k].color; c.fillRect(x - 4, h - 20 + j * 4, 9, 3); }); }); }),
  liftFloor: () => decal('liftFloor', .55, .32, 300, (c, w, h) => { c.fillStyle = '#1787c9'; roundRect(c, 0, 0, w, h, 10); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 5; c.strokeRect(12, 14, 58, h - 28); c.fillStyle = '#fff'; for (const x of [28, 42, 56]) { c.beginPath(); c.arc(x, 34, 5, 0, 7); c.fill(); c.fillRect(x - 4, 41, 8, 24); } c.beginPath(); c.moveTo(w - 46, h - 22); c.lineTo(w - 20, h / 2); c.lineTo(w - 46, 22); c.lineTo(w - 46, h / 2 - 10); c.lineTo(84, h / 2 - 10); c.lineTo(84, h / 2 + 10); c.lineTo(w - 46, h / 2 + 10); c.fill(); }, { alpha: 1 }),
  priority: () => decal('priority', 1.3, .5, 240, (c, w, h) => { c.fillStyle = '#ef8fa6'; roundRect(c, 0, 0, w, h, 14); c.fill(); c.fillStyle = '#fff'; center(c); c.font = `bold 40px ${FONT}`; c.fillText('孕婦・親子優先候車區', w / 2, h * .38, w - 24); c.font = `bold 15px ${EN}`; c.fillText('Priority area for expectant mothers & families', w / 2, h * .74, w - 24); }, { alpha: 1 }),
  extLabel: () => decal('extLabel', .3, .11, 500, (c, w, h) => { c.fillStyle = '#c4231b'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; center(c); c.font = `bold 38px ${FONT}`; c.fillText('滅火器', w / 2, h / 2); }),
  hydrant: () => decal('hydrant', .75, 1.1, 230, (c, w, h) => { c.fillStyle = '#c4281f'; c.fillRect(0, 0, w, h); c.strokeStyle = '#7d1610'; c.lineWidth = 4; c.strokeRect(6, 6, w - 12, h - 12); c.fillStyle = '#fff'; center(c); c.font = `bold 44px ${FONT}`; c.fillText('消防栓', w / 2, h * .42); c.font = `18px ${EN}`; c.fillText('FIRE HYDRANT', w / 2, h * .54); c.fillStyle = '#701510'; c.fillRect(w - 26, h * .5, 10, 34); c.fillStyle = '#ffdfd8'; c.beginPath(); c.arc(w / 2, h * .16, 17, 0, 7); c.fill(); }),
  alarm: () => decal('alarm', .3, .38, 400, (c, w, h) => { c.fillStyle = '#cb2a20'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; center(c); c.fillRect(16, 46, w - 32, 54); c.fillStyle = '#cb2a20'; c.beginPath(); c.arc(w / 2, 73, 19, 0, 7); c.fill(); c.fillStyle = '#fff'; c.font = `bold 21px ${FONT}`; c.fillText('緊急停車', w / 2, 24); c.font = `bold 14px ${EN}`; c.fillText('EMERGENCY', w / 2, 118); c.fillText('STOP', w / 2, 134); }),
  aed: () => decal('aed', .42, .5, 300, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#d3272a'; c.fillRect(0, 0, w, 44); c.fillStyle = '#fff'; center(c); c.font = `bold 34px ${EN}`; c.fillText('AED', w / 2, 24); c.fillStyle = '#d3272a'; c.beginPath(); c.arc(w / 2 - 16, 88, 18, 0, 7); c.arc(w / 2 + 16, 88, 18, 0, 7); c.fill(); c.beginPath(); c.moveTo(w / 2 - 33, 95); c.lineTo(w / 2, 134); c.lineTo(w / 2 + 33, 95); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(w / 2 + 5, 72); c.lineTo(w / 2 - 11, 98); c.lineTo(w / 2, 98); c.lineTo(w / 2 - 6, 120); c.lineTo(w / 2 + 12, 91); c.lineTo(w / 2 + 1, 91); c.fill(); }),
  noFood: () => decal('noFood', .44, .56, 300, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.strokeStyle = '#c4231b'; c.fillStyle = '#222'; c.fillRect(38, 52, 22, 42); c.beginPath(); c.arc(84, 72, 16, 0, 7); c.fill(); c.lineWidth = 9; c.beginPath(); c.arc(w / 2, 70, 48, 0, 7); c.moveTo(w / 2 - 34, 36); c.lineTo(w / 2 + 34, 104); c.stroke(); center(c); c.font = `bold 21px ${FONT}`; c.fillText('禁止飲食', w / 2, 136); c.font = `11px ${EN}`; c.fillText('No eating or drinking', w / 2, 156, w - 6); }),
  door: () => decal('door', 1.8, 2.2, 200, (c, w, h) => { c.fillStyle = '#5c3634'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2c1817'; c.lineWidth = 6; c.strokeRect(3, 3, w - 6, h - 6); c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w / 2, h); c.stroke(); for (const x of [0, w / 2]) { c.fillStyle = '#a9adb0'; c.fillRect(x + 20, h * .54, w / 2 - 40, 11); c.fillRect(x + 8, h - 40, w / 2 - 16, 34); c.fillRect(x + (x ? 14 : w / 2 - 84), 14, 70, 14); c.fillStyle = '#e9e4da'; c.fillRect(x + 48, h * .32, 84, 34); c.fillStyle = '#333'; center(c); c.font = `bold 15px ${FONT}`; c.fillText('緊急逃生門', x + 90, h * .32 + 17); } }),
  staff: () => decal('staff', 1, 2.1, 200, (c, w, h) => { c.fillStyle = '#8f969a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#4d5356'; c.lineWidth = 6; c.strokeRect(3, 3, w - 6, h - 6); c.fillStyle = '#d6dadc'; c.fillRect(w - 38, h * .5, 20, 44); c.fillRect(8, h - 40, w - 16, 32); c.fillStyle = '#fff'; c.fillRect(46, 90, w - 92, 40); c.fillStyle = '#b3241c'; center(c); c.font = `bold 20px ${FONT}`; c.fillText('非公勿入', w / 2, 104); c.font = `10px ${EN}`; c.fillText('STAFF ONLY', w / 2, 122); }),
  tvm: () => decal('tvm', 1, 1.86, 260, (c, w, h) => { c.fillStyle = '#c9ced1'; c.fillRect(0, 0, w, h); c.fillStyle = '#0a5fb4'; c.fillRect(0, 0, w, 74); c.fillStyle = '#fff'; center(c); c.font = `bold 33px ${FONT}`; c.fillText('售票・加值', w / 2, 28); c.font = `17px ${EN}`; c.fillText('Tickets / Add Value', w / 2, 56); c.fillStyle = '#0d1b26'; c.fillRect(22, 92, w - 44, 152); c.fillStyle = '#1d79c9'; c.fillRect(30, 100, w - 60, 30); c.fillStyle = '#fff'; c.font = `bold 17px ${FONT}`; c.fillText('請選擇票價', w / 2, 116); [20, 25, 30, 35, 40, 45, 50, 55].forEach((v, i) => { c.fillStyle = '#e9f1f7'; c.fillRect(34 + i % 4 * 49, 140 + (i >> 2) * 50, 42, 40); c.fillStyle = '#123'; c.font = `bold 19px ${EN}`; c.fillText(v, 55 + i % 4 * 49, 161 + (i >> 2) * 50); }); c.fillStyle = '#23292d'; c.fillRect(26, 268, 74, 12); c.fillRect(26, 300, 50, 26); c.fillRect(150, 268, 84, 60); c.fillStyle = '#35c06a'; c.fillRect(158, 276, 68, 10); c.fillStyle = '#1a1f22'; c.fillRect(56, 366, w - 112, 58); c.fillStyle = '#8b9296'; c.fillRect(0, h - 26, w, 26); }),
  gateTop: () => decal('gateTop', .26, .42, 400, (c, w, h) => { c.fillStyle = '#11161a'; c.fillRect(0, 0, w, h); c.fillStyle = '#0c67be'; roundRect(c, 10, 8, w - 20, 84, 10); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 5; for (const r of [12, 22, 32]) { c.beginPath(); c.arc(w / 2 - 16, 50, r, -.8, .8); c.stroke(); } c.fillStyle = '#7ff0a6'; c.fillRect(10, 104, w - 20, 50); c.fillStyle = '#062'; center(c); c.font = `bold 18px ${FONT}`; c.fillText('請刷卡', w / 2, 130); }, { glow: 1 }),
  gateGo: () => decal('gateGo', .18, .18, 400, (c, w) => { c.fillStyle = '#07140b'; c.fillRect(0, 0, w, w); c.fillStyle = '#3dff86'; c.beginPath(); c.moveTo(w * .5, w * .14); c.lineTo(w * .84, w * .5); c.lineTo(w * .62, w * .5); c.lineTo(w * .62, w * .86); c.lineTo(w * .38, w * .86); c.lineTo(w * .38, w * .5); c.lineTo(w * .16, w * .5); c.fill(); }, { glow: 1 }),
  info: () => decal('info', 2.6, .3, 200, (c, w, h) => { c.fillStyle = '#0a5fb4'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; center(c); c.font = `bold 34px ${FONT}`; c.fillText('ⓘ 詢問處　Information', w / 2, h / 2); }, { glow: 1 }),
  locker: () => decal('locker', 3, 1.9, 130, (c, w, h) => { c.fillStyle = '#e4e2da'; c.fillRect(0, 0, w, h); c.fillStyle = '#e08a1e'; c.fillRect(0, 0, w, 34); c.fillStyle = '#fff'; center(c); c.font = `bold 23px ${FONT}`; c.fillText('置物櫃 Lockers', w / 2, 18); for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { c.strokeStyle = '#77736a'; c.lineWidth = 3; c.strokeRect(6 + i * 48, 42 + j * 50, 42, 44); c.fillStyle = (i * 7 + j * 3) % 5 ? '#39b96a' : '#d23b30'; c.fillRect(36 + i * 48, 50 + j * 50, 6, 6); c.fillStyle = '#555'; c.font = `12px ${EN}`; c.fillText(i * 4 + j + 1, 20 + i * 48, 56 + j * 50); } }),
  vent: () => decal('vent', 1.1, .4, 200, (c, w, h) => { c.fillStyle = '#c7cacb'; c.fillRect(0, 0, w, h); c.fillStyle = '#26292b'; for (let i = 0; i < 6; i++) c.fillRect(10, 8 + i * 12, w - 20, 7); }),
  lift: () => decal('lift', 2, .32, 240, (c, w, h) => { c.fillStyle = '#0a5fb4'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; center(c); c.font = `bold 38px ${FONT}`; c.fillText('電梯', w * .33, h / 2); c.font = `bold 26px ${EN}`; c.fillText('Elevator', w * .67, h / 2); }, { glow: 1 }),
  escGo: () => decal('escGo', .2, .2, 300, (c, w) => { c.fillStyle = '#0c7a3c'; c.fillRect(0, 0, w, w); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(w * .5, w * .15); c.lineTo(w * .82, w * .5); c.lineTo(w * .6, w * .5); c.lineTo(w * .6, w * .85); c.lineTo(w * .4, w * .85); c.lineTo(w * .4, w * .5); c.lineTo(w * .18, w * .5); c.fill(); }, { glow: 1 }),
  escStop: () => decal('escStop', .2, .2, 300, (c, w) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, w); c.fillStyle = '#c4231b'; c.beginPath(); c.arc(w / 2, w / 2, w * .42, 0, 7); c.fill(); c.fillStyle = '#fff'; c.fillRect(w * .22, w * .42, w * .56, w * .16); }, { glow: 1 }),
  wc: () => decal('wc', 1.6, .34, 240, (c, w, h) => { c.fillStyle = '#0a5fb4'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; center(c); c.font = `bold 38px ${FONT}`; c.fillText('廁所', w * .3, h / 2); c.font = `bold 26px ${EN}`; c.fillText('Restroom', w * .68, h / 2); }, { glow: 1 }),
  water: () => decal('water', .5, .22, 300, (c, w, h) => { c.fillStyle = '#0a5fb4'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; center(c); c.font = `bold 34px ${FONT}`; c.fillText('飲水機', w / 2, h / 2); }),
  staff2: () => decal('staff2', 1, 2.1, 120, (c, w, h) => { c.fillStyle = '#2b3338'; c.fillRect(0, 0, w, h); c.fillStyle = '#d9dee1'; c.fillRect(10, 10, w - 20, h - 10); c.fillStyle = '#0a5fb4'; center(c); c.font = `bold 40px ${FONT}`; c.fillText('廁', w / 2, 80); }),
  escSafe: () => decal('escSafe', .5, .36, 340, (c, w, h) => { c.fillStyle = '#f5c51d'; c.fillRect(0, 0, w, h); c.fillStyle = '#181818'; center(c); c.font = `bold 26px ${FONT}`; c.fillText('緊握扶手', w / 2, 34); c.fillText('站穩踏階', w / 2, 66); c.font = `bold 13px ${EN}`; c.fillText('Hold the handrail', w / 2, 100); }),
};
// 電扶梯扶手：上下平段加斜段，端部圓弧
function railGeo(up) {
  const run = RUN, rise = CY - FY, p = [[-.75, .25], [-.98, .4], [-1.06, .62], [-.98, .84], [-.75, .98], [.1, .98], [run + .1, rise + .98], [run + .75, rise + .98], [run + .98, rise + .84], [run + 1.06, rise + .62], [run + .98, rise + .4], [run + .75, rise + .25]];
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(([z, y]) => new THREE.Vector3(0, y, z)), false, 'catmullrom', .12), 60, .042, 7, false);
}
// 列車進站或車門關閉中時閃紅燈
export function blinkWarn(st, dt) { st.wt = ((st.wt || 0) + dt) % 1; for (const d of [-1, 1]) st.warn?.[d].color.set(st.alert?.[d] && st.wt < .5 ? '#ff2a1e' : '#4a1512'); }
export function moveEscalators(st, dt) {
  const e = st.esc; if (!e) return; e.t = (e.t + dt * .5 / .4) % 1; const rise = CY - FY; let i = 0;
  for (const { q, zf, x, k: dir } of e.list) for (let k = 0; k < e.n; k++) { const u = (dir > 0 ? k + e.t : k + 1 - e.t) * .4 - .6; D.position.set(x, FY + Math.min(rise, Math.max(0, u / RUN * rise)) - .14, zf + q * u); D.rotation.set(0, q > 0 ? 0 : Math.PI, 0); D.scale.setScalar(u > RUN + .6 ? 0 : 1); D.updateMatrix(); e.a.setMatrixAt(i, D.matrix); e.b.setMatrixAt(i++, D.matrix); }
  e.a.instanceMatrix.needsUpdate = e.b.instanceMatrix.needsUpdate = true;
}
// 電梯：y 為車廂地板高度，lv 為停靠樓層，door 0–1；call 由 main.js 設定
export function moveLift(st, dt) {
  const f = st.lift; if (!f) return; const ty = f.to === 'platform' ? FY : CY;
  if (f.lv !== f.to) { if (f.door > 0) f.door = Math.max(0, f.door - dt / 1.6); else { const d = ty - f.y, v = Math.min(1, .25 + Math.min(Math.abs(d), Math.abs(CY - FY) - Math.abs(d)) * 1.2); f.y += Math.sign(d) * Math.min(Math.abs(d), v * dt); if (Math.abs(f.y - ty) < .002) { f.y = ty; f.lv = f.to; f.ding = true; } } }
  else f.door = Math.max(0, Math.min(1, f.door + (f.open ? dt : -dt) / 1.6));
  f.cab.position.y = f.y; const e = f.door * f.door * (3 - 2 * f.door); let i = 0;
  for (const lv of [FY, CY]) for (const q of [-1, 1]) for (const s of [-1, 1]) { const o = (lv === FY) === (f.lv === 'platform') ? e : 0; D.position.set(s * (.27 + o * .5), lv + 1.05, st.S.lay.lift + q * .97); D.rotation.set(0, 0, 0); D.scale.setScalar(1); D.updateMatrix(); f.leaf.setMatrixAt(i++, D.matrix); }
  f.leaf.instanceMatrix.needsUpdate = true;
}
const stepGeo = Object.assign(box(.92, .28, .4), { shared: true }), edgeGeo = (() => { const b = [box(.92, .012, .035), box(.035, .012, .4), box(.035, .012, .4)]; b[0].translate(0, .142, -.18); b[1].translate(-.44, .142, 0); b[2].translate(.44, .142, 0); const B = new Batch(); b.forEach(g => B.add('x', g)); const m = B.build().children[0].geometry; m.shared = true; return m; })();

// b：一般構造，p：會投影的設備
export function addDetails(st, b, p, g, { inner, floor, ceil, colM, theme }) {
  const M = st.M, S = st.S, L = S.look, run = RUN, Y = S.lay, rise = CY - FY, full = L.full, lists = {}, put = (k, ...a) => (lists[k] ??= []).push(a);
  st.blocks = []; // [樓層, x0, x1, z0, z1]
  const block = (lv, x, z, w, d) => st.blocks.push([lv, x - w / 2, x + w / 2, z - d / 2, z + d / 2]);

  const maps = [], routes = [];
  const rings = (x, y, z, r) => [1.2, 1.75, 2.3].forEach((h, k) => b.add(k % 2 ? M.green2 : M.steel, new THREE.TorusGeometry(r + .13, .025, 6, 30), x, y + h, z, Math.PI / 2)); // 板橋站柱身圈環
  // ── 樓梯與電扶梯：依各站官方剖面圖的位置與型式 ──
  const ang = Math.atan2(rise, run), len = Math.hypot(rise, run), n = 28, escs = [];
  Y.stairs.forEach((t, si) => {
    const { q, zf, hw } = t, at = u => zf + q * u, zc = at(run / 2), yc = (FY + CY) / 2;
    for (const { x: lx, w, k: kind } of t.lanes) {
      if (!kind) { // 樓梯
        for (let k = 0; k < n; k++) { const h = rise * (k + 1) / n, z = at((k + .5) * run / n); b.box(floor, w + .02, .3, run / n + .02, lx, FY + h - .15, z); b.box(M.frame, w, .008, .05, lx, FY + h + .003, z - q * (run / n / 2 - .03)); b.box(M.yellow, w, .009, .014, lx, FY + h + .004, z - q * (run / n / 2 - .065)); }
        for (const e of [-1, 0, 1]) { const x = lx + e * (w / 2 - .02); p.cyl(M.pole, .024, len + .3, x, yc + .95, zc, Math.PI / 2 - q * ang, 0, 0, 8); p.cyl(M.pole, .018, len, x, yc + .68, zc, Math.PI / 2 - q * ang, 0, 0, 8); for (let k = 0; k <= 5; k++) p.cyl(M.pole, .02, .95, x, FY + rise * k / 5 + .5, at(run * k / 5), 0, 0, 0, 8); }
        continue;
      }
      escs.push({ q, zf, x: lx, k: kind });
      for (const e of [-.55, .55]) {
        const x = lx + e, r = railGeo(); if (q < 0) r.rotateY(Math.PI); p.add(M.rubber, r, x, FY, zf);
        b.box(M.escal, .1, .42, len, x, yc + .12, zc, -q * ang); b.box(M.psdGlass, .02, .52, len, x, yc + .62, zc, -q * ang); b.box(M.pole, .05, .035, len, x, yc + .36, zc, -q * ang);
        for (const [y, u] of [[FY, -.4], [CY, run + .4]]) { b.box(M.escal, .1, .36, .9, x, y + .18, at(u)); b.box(M.psdGlass, .02, .55, .8, x, y + .62, at(u)); }
      }
      for (const [y, u, v, ok] of [[FY, -1.1, -.58, kind > 0], [CY, run + 1.1, run + .58, kind < 0]]) { b.box(M.steel, 1, .02, 1.1, lx, y + .012, at(u)); b.box(M.yellow, .95, .008, .06, lx, y + .026, at(v)); b.box(ok ? M.green : M.red, .12, .06, .05, lx - .55, y + .33, at(u < 0 ? -.86 : run + .86)); put(ok ? 'escGo' : 'escStop', lx - .55, y + .6, at(u < 0 ? -.9 : run + .9), (u < 0) === (q > 0) ? Math.PI : 0); }
      const sx = lx + .72 * Math.sign(lx); put('escSafe', sx, FY + 1.15, at(-1.12), q > 0 ? Math.PI : 0); b.box(M.steel, .03, 1, .03, sx, FY + .5, at(-1.09));
    }
    // 側牆與背面
    const tri = new THREE.Shape(); tri.moveTo(at(0), FY); tri.lineTo(at(run), FY); tri.lineTo(at(run), CY - .15);
    for (const e of [-1, 1]) { const m = new THREE.ShapeGeometry(tri); m.rotateY(-Math.PI / 2); const m2 = m.clone(); m2.index.array.reverse(); m2.computeVertexNormals(); b.add(inner, m, e * (hw - .01), 0, 0); b.add(inner, m2, e * hw, 0, 0); b.box(M.dark, .04, .14, run, e * (hw + .01), FY + .07, zc); b.box(M.steel, .05, .1, len, e * (hw + .01), yc - .12, zc, -q * ang); }
    const zb = at(run); b.box(inner, hw * 2, rise - .15, .1, 0, yc, zb); b.box(M.dark, hw * 2 + .02, .14, .13, 0, FY + .07, zb);
    const zf2 = zb + q * .08, ry = q > 0 ? 0 : Math.PI;
    if (hw > 2) { for (const x of [-1.35, .15]) p.box(M.steel, 1.36, 1.66, .07, x * q, FY + 1.5, zb + q * .06); maps.push([-1.35 * q, FY + 1.5, zb + q * .1, ry]); routes.push([.15 * q, FY + 1.5, zb + q * .1, ry]); put('hydrant', q * 1.75, FY + 1, zf2 + q * .01, ry); b.box(M.ext, .8, 1.15, .05, q * 1.75, FY + 1, zb + q * .055); }
    else { p.box(M.steel, 1.36, 1.66, .07, 0, FY + 1.5, zb + q * .06); (si % 2 ? routes : maps).push([0, FY + 1.5, zb + q * .1, ry]); }
    for (const e of [-1, 1]) { b.box(M.steel, .06, 1.7, 1.26, e * (hw + .02), FY + 1.35, at(run - 1.1)); put('ad' + (st.i + si + (e > 0 ? 1 : 3)) % 4, e * (hw + .06), FY + 1.35, at(run - 1.1), e * Math.PI / 2); }
    b.box(M.tactile, hw * 2 - .3, .008, .6, 0, FY + .004, at(-1.95)); if (t.lanes.some(l => !l.k)) b.box(M.tactile, 2, .008, .6, 0, CY + .004, at(run + .9));
  });
  for (const q of [-1, 1]) {
    // ── 月台端部：逃生門、警報、端門 ──
    const ez = q * 72.03; put('door', -1.6 * q, FY + 1.1, ez - q * .02, q > 0 ? Math.PI : 0); b.box(M.dark, 2, 2.34, .05, -1.6 * q, FY + 1.17, ez + q * .01); put('exitGreen', -1.6 * q, FY + 2.52, ez - q * .06, q > 0 ? Math.PI : 0); b.box(M.steel, .94, .38, .05, -1.6 * q, FY + 2.52, ez - q * .02);
    put('hydrant', 1.3, FY + 1.1, ez - q * .05, q > 0 ? Math.PI : 0); p.box(M.ext, .8, 1.15, .1, 1.3, FY + 1.1, ez + q * .02); put('alarm', 2.3, FY + 1.45, ez - q * .05, q > 0 ? Math.PI : 0); b.box(M.ext, .32, .4, .1, 2.3, FY + 1.45, ez + q * .02); b.box(M.dark, PX * 2 - .5, .14, .04, 0, FY + .07, ez - q * .005);
    for (const d of [-1, 1]) { b.box(M.steel, .1, 1.25, .95, d * (PX - .14), FY + .62, q * 71.5); b.box(M.frame, .12, .7, .7, d * (PX - .14), FY + .72, q * 71.5); put('noEntry', d * (PX - .215), FY + 1.05, q * 71.5, -d * Math.PI / 2); }
  }
  // 電扶梯踏階
  const N = Math.ceil((run + 1.2) / .4); st.esc = { n: N, t: 0, list: escs, a: new THREE.InstancedMesh(stepGeo, M.step, N * escs.length), b: new THREE.InstancedMesh(edgeGeo, M.yellow, N * escs.length) }; for (const m of [st.esc.a, st.esc.b]) { m.frustumCulled = false; g.add(m); } moveEscalators(st, 0);
  // 懸吊指標位置：每座樓梯月台端前方
  st.hangZ = Y.stairs.map(t => t.zf - t.q * 3);

  // ── 柱與座椅、滅火器 ──
  let k = -1; for (let z = -67.5; z <= 68; z += 9) {
    if (!clearP(Y, z, 3.2) || holeAt(Y, z, 1)?.open) continue; k++; const Z = z, q = 1, c = L.col[0];
    if (c === 'round') { p.cyl(colM, .48, 3.3, 0, FY + 1.65, Z, 0, 0, 0, 32); b.cyl(M.dark, .5, .14, 0, FY + .07, Z, 0, 0, 0, 32); for (const y of [1.1, 2.3]) b.cyl(M.frame, .482, .012, 0, FY + y, Z, 0, 0, 0, 32); if (L.rings) rings(0, FY, Z, .48); }
    else if (c !== 'none') { p.box(colM, .8, 3.3, .8, 0, FY + 1.65, Z); b.box(M.dark, .83, .14, .83, 0, FY + .07, Z); for (const y of [1.15, 2.25]) b.box(M.frame, .806, .012, .806, 0, FY + y, Z); for (const ex of [-1, 1]) for (const ez of [-1, 1]) b.box(M.steel, .035, 3.2, .035, ex * .395, FY + 1.7, Z + ez * .395); }
    if (c !== 'none') { block('platform', 0, Z, 1, 1); for (const d of [-1, 1]) { const o = c === 'round' ? .49 : .41; put('colNo', d * o, FY + 1.75, Z, d * Math.PI / 2); if (k % 5 === 1) put('noFood', d * (o + .005), FY + 1.13, Z, d * Math.PI / 2); if (k % 5 === 2) { put('alarm', d * (o + .06), FY + 1.35, Z, d * Math.PI / 2); b.box(M.ext, .1, .4, .32, d * (o - .0), FY + 1.35, Z); } } }
    if (k % 4 === 1 || k % 4 === 3) { const ze = Z + q * .72; p.box(M.ext, .5, .24, .28, 0, FY + .12, ze); put('extLabel', 0, FY + .13, ze + .145, 0); put('extLabel', 0, FY + .13, ze - .145, Math.PI); for (const e of [-.12, .12]) { p.cyl(M.ext, .075, .42, e, FY + .43, ze, 0, 0, 0, 14); p.cyl(M.sticker, .077, .14, e, FY + .42, ze, 0, 0, 0, 14); p.cyl(M.dark, .03, .09, e, FY + .68, ze, 0, 0, 0, 8); p.box(M.dark, .03, .03, .15, e, FY + .73, ze + .03); } block('platform', 0, ze, .6, .5); }
    if (clearP(Y, z + 4.5, 3.6) && z < 62) { const zb = Z + q * 4.5; for (const e of [-1, 1]) { for (let s = 0; s < 4; s++) { const zz = zb - .84 + s * .56; p.box(M.pole, .4, .025, .5, e * .32, FY + .45, zz); p.box(M.pole, .025, .36, .5, e * .1, FY + .68, zz, 0, 0, e * .16); if (s) p.box(M.escal, .36, .02, .03, e * .32, FY + .66, zz - .28); if (s) p.box(M.escal, .02, .2, .03, e * .48, FY + .56, zz - .28); } b.box(M.dark, .06, .05, 2.2, e * .3, FY + .41, zb); for (const f of [-.8, .8]) { p.box(M.escal, .07, .4, .07, e * .3, FY + .2, zb + f); p.box(M.escal, .42, .03, .1, e * .3, FY + .015, zb + f); } } block('platform', 0, zb, 1.3, 2.5); }
  }
  // ── 電梯：玻璃梯井、可升降車廂、各層門 ──
  const lz = Y.lift, eh = rise + 2.6; for (const e of [-1, 1]) b.box(M.psdGlass, .03, eh, 1.9, e * .98, FY + eh / 2, lz);
  for (const lv of [FY, CY]) { for (const q of [-1, 1]) { b.box(M.psdGlass, 1.9, (lv === FY ? rise : 2.6) - 2.45, .03, 0, lv + 2.45 + ((lv === FY ? rise : 2.6) - 2.45) / 2, lz + q * .98); p.box(M.cap, 2.08, .34, .1, 0, lv + 2.28, lz + q * 1); put('lift', 0, lv + 2.28, lz + q * 1.06, q > 0 ? 0 : Math.PI); b.box(M.steel, .16, .5, .05, 1.12, lv + 1.1, lz + q * 1.0); for (const y of [1.18, 1.04]) b.cyl(M.warm, .03, .03, 1.12, lv + y, lz + q * 1.035, Math.PI / 2); b.box(M.tactile, 1.2, .008, .45, 0, lv + .004, lz + q * 1.6); } for (const e of [-1, 1]) p.box(M.cap, .1, .34, 2.08, e * 1, lv + 2.28, lz); }
  for (const e of [-1, 1]) for (const q of [-1, 1]) p.box(M.cap, .13, eh, .13, e * .97, FY + eh / 2, lz + q * .97);
  { const c = new Batch(), cab = c.box(M.dark, 1.76, .06, 1.76, 0, -.02, 0).box(M.steel, 1.76, .06, 1.76, 0, 2.3, 0).box(M.lamp, 1.1, .03, 1.1, 0, 2.26, 0).box(M.pole, .05, .05, 1.6, -.82, .95, 0).box(M.pole, .05, .05, 1.6, .82, .95, 0).box(M.steel, .04, .7, 1.7, -.86, .4, 0).box(M.steel, .04, .7, 1.7, .86, .4, 0).box(M.black, .03, .5, .22, .85, 1.2, -.55).build(); cab.position.set(0, FY, lz); g.add(cab);
    const leaf = new THREE.InstancedMesh(box(.54, 2.1, .04), M.leaf, 8); leaf.frustumCulled = false; g.add(leaf); st.lift = { cab, leaf, y: FY, lv: 'platform', to: 'platform', door: 0, open: false }; moveLift(st, 0); }

  // ── 月台門：感測燈、方向貼、路線圖 ──
  for (const d of [-1, 1]) for (let k = 0; k <= 24; k++) { const z = -70.5 + k * 5.875; if (k % 2 && k < 24) put('psdMap', d * (PX - .2), FY + (full ? 1.5 : .98), z, -d * Math.PI / 2); if (k < 24 && k % 4 === 1) put('priority', d * (PX - 2.35), FY + .008, z + 2.94, -d * Math.PI / 2, -Math.PI / 2); if (k % 6 === 3) put('liftFloor', d * (PX - 1.5), FY + .008, z, k < 12 ? Math.PI / 2 : -Math.PI / 2, -Math.PI / 2); }
  // 列車進站時閃爍的紅色警示燈
  st.warn = {}; const wg = box(.1, .06, .16); for (const d of [-1, 1]) { const mat = new THREE.MeshBasicMaterial({ color: '#4a1512', toneMapped: false }), w = new THREE.InstancedMesh(wg, mat, 24); for (let k = 0; k < 24; k++) { D.position.set(d * (PX - .14), FY + (full ? 2.33 : 1.4), -67.5625 + k * 5.875 + .98); D.rotation.set(0, 0, 0); D.scale.setScalar(1); D.updateMatrix(); w.setMatrixAt(k, D.matrix); } w.frustumCulled = false; g.add(w); st.warn[d] = mat; }
  // 地坪深色收邊帶
  const band = L.pat === 'mural' || full ? M.dark : M.bandc; for (const d of [-1, 1]) { b.box(band, .22, .004, 144, d * 2.95, FY + .0015, 0); }

  // ── 天花設備 ──
  const open = z => holeAt(Y, z, 1) || Math.abs(z - lz) < 1.6;
  for (let z = -69, k = 0; z <= 69; z += 3, k++) { if (open(z)) continue; for (const d of [-1, 1]) { if (k % 3 === 0) { b.cyl(M.white, .11, .03, d * 1.9, 4.375, z, 0, 0, 0, 18); b.cyl(M.frame, .08, .034, d * 1.9, 4.373, z, 0, 0, 0, 18); } if (k % 3 === 1) { b.cyl(M.pole, .012, .09, d * 1.9, 4.34, z, 0, 0, 0, 6); b.cyl(M.pole, .035, .012, d * 1.9, 4.3, z, 0, 0, 0, 10); } if (k % 3 === 2) put('vent', d * 1.7, 4.385, z, Math.PI / 2, Math.PI / 2); if (k % 6 === 4) { b.cyl(M.white, .06, .05, d * 2.4, 4.36, z, 0, 0, 0, 12); } if (k % 8 === 3) { b.cyl(M.white, .1, .06, d * 4.2, 4.36, z, 0, 0, 0, 16); p.add(M.black, new THREE.SphereGeometry(.085, 14, 8, 0, 7, Math.PI / 2, Math.PI / 2), d * 4.2, 4.34, z); } } }
  for (const q of [-1, 1]) for (const z of [18, 45, 62]) for (const d of [-1, 1]) { if (open(q * z)) continue; put('exitGreen', d * 1.5, FY + 2.75, q * z + .035, 0); put('exitGreen', d * 1.5, FY + 2.75, q * z - .035, Math.PI); b.box(M.steel, .94, .38, .06, d * 1.5, FY + 2.75, q * z); for (const e of [-.3, .3]) b.cyl(M.dark, .012, .4, d * 1.5 + e, FY + 3.12, q * z, 0, 0, 0, 6); }
  // 指標與顯示器外框、吊桿
  for (const d of [-1, 1]) { for (const z of st.hangZ) { b.box(M.frame, 3.06, .52, .03, d * 2.8, FY + 2.7, z); for (const e of [-1.2, 1.2]) b.cyl(M.dark, .014, .42, d * 2.8 + e, FY + 3.12, z, 0, 0, 0, 6); } for (const z of [-60, -34, -9, 9, 34, 60]) { if (holeAt(Y, z)?.open) { b.box(M.dark, .8, .05, .05, d * 4.3, FY + 2.98, z); } p.box(M.frame, 1.23, .73, .034, d * 3.85, FY + 2.62, z); b.box(M.dark, .06, .4, .05, d * 3.85, FY + 3.13, z); } }

  // ── 軌道區：扣件、第三軌護蓋、電纜架、停車標誌、監視螢幕 ──
  const fast = Object.assign(box(.3, .05, .16), {}), cab = []; const F = []; for (const d of [-1, 1]) for (let z = -SH + 1; z < SH; z += 1.4) for (const q of [-1, 1]) F.push([d * TRACK_X + q * .7525, -.1, z]);
  { const m = new THREE.InstancedMesh(fast, M.dark, F.length); F.forEach((v, i) => { D.position.set(...v); D.rotation.set(0, 0, 0); D.scale.setScalar(1); D.updateMatrix(); m.setMatrixAt(i, D.matrix); }); m.frustumCulled = false; g.add(m); }
  for (const d of [-1, 1]) { for (let z = -78; z < 79; z += 4) { b.box(M.steel, .16, .7, .05, d * (WX - .13), .8, z); b.box(M.white, .1, .16, .14, d * (TRACK_X + 1.45), .02, z); } b.box(M.dark, .5, .02, SH * 2, d * TRACK_X, -.19, 0); p.box(M.frame, .1, .5, 1.2, d * (PX - .6), FY + 2.35, -d * 69.5); b.box(M.amber, .3, .3, .03, d * (PX + .1), FY + 1.7, -d * 72.1); }

  // ── 穿堂層 ──
  const wallM = theme, W = 2.9, H = 2.55, inHoleX = z => holeAt(Y, z, .3);
  // 側牆與端牆在出口處留開口
  const wall = (cuts, lo, hi, seg) => { let l = lo; for (const c of [...cuts].sort((x, y) => x - y)) { if (c - W / 2 > l) seg(l, c - W / 2, 0); seg(c - W / 2, c + W / 2, H); l = c + W / 2; } if (hi > l) seg(l, hi, 0); };
  const ends = { 1: Y.exits.filter(e => e.end === 1), '-1': Y.exits.filter(e => e.end === -1) };
  for (const q of [-1, 1]) ends[q].forEach((e, i) => e.x = ends[q].length === 1 ? 0 : (i - (ends[q].length - 1) / 2) * 6);
  for (const d of [-1, 1]) wall(Y.exits.filter(e => e.side === d).map(e => e.z), -END, END, (a, c, y0) => { const z = (a + c) / 2, w = c - a; b.box(wallM, .12, 3.2 - y0, w, d * (WX - .05), CY + y0 + (3.2 - y0) / 2 - .1, z); if (!y0) { b.box(M.blue, .14, .3, w, d * (WX - .052), CY + 2.6, z); b.box(M.dark, .05, .16, w, d * (WX - .13), CY + .08, z); for (let k = a + 1.2; k < c - .5; k += 2.4) b.box(M.frame, .02, 2.4, .015, d * (WX - .115), CY + 1.28, k); } });
  for (const q of [-1, 1]) wall(ends[q].map(e => e.x), -WX, WX, (a, c, y0) => b.box(inner, c - a, 3.2 - y0, .14, (a + c) / 2, CY + y0 + (3.2 - y0) / 2 - .1, q * END));
  const nearExit = (d, z, r) => Y.exits.some(e => e.side === d && Math.abs(e.z - z) < r + W / 2 + .2);
  const taken = { 1: [], '-1': [] }; // 牆邊設備：避開出口、閘門與彼此
  const spot = (z, r, d0 = 1) => { for (let k = 0; k < 60; k++) for (const s of k ? [1, -1] : [1]) for (const d of [d0, -d0]) { const zz = z + s * k * .7; if (Math.abs(zz) > END - r - .3 || nearExit(d, zz, r) || Y.gates.some(g => Math.abs(g.z - zz) < r + 2) || taken[d].some(([t, R]) => Math.abs(t - zz) < r + R + .15)) continue; taken[d].push([zz, r]); return [d, zz]; } return null; };
  const wallAt = (r, f, z, d0) => { const s = spot(z, r, d0); if (s) f(s[0], s[1], -s[0] * Math.PI / 2); };
  // 出口：通道、樓梯與電扶梯
  for (const e of Y.exits) {
    const E = e.end, d = e.side, put3 = (m, w, h, l, lat, y, dep, sl = 0) => E ? b.box(m, w, h, l, e.x + lat, y, E * (END + dep), -E * sl) : b.box(m, l, h, w, d * (WX + dep), y, e.z + lat, 0, 0, d * sl);
    for (const s of [-1, 1]) { put3(inner, .1, 6.5, 11, s * (W / 2 + .05), CY + 3, 5.5); put3(M.steel, .1, H, .24, s * W / 2, CY + H / 2, 0); put3(M.pole, .04, .04, 6.6, s * (W / 2 - .12), CY + 2.2, 6, .49); }
    put3(M.steel, W, .1, .24, 0, CY + H, 0); put3(floor, W, .1, 3.2, 0, CY - .05, 1.6); put3(M.shutter, W - .1, .16, .1, 0, CY + H - .14, .15);
    for (let k = 0; k < 16; k++) { put3(floor, W * .52, .17, .34, -W * .22, CY + .085 + k * .17, 3.2 + k * .32); put3(M.yellow, W * .52, .006, .02, -W * .22, CY + .173 + k * .17, 3.06 + k * .32); put3(M.step, W * .34, .17, .34, W * .3, CY + .085 + k * .17, 3.2 + k * .32); }
    put3(M.escal, .1, .8, 6, W * .1, CY + 1.9, 5.7, .49); put3(M.rubber, .1, .07, 6.2, W * .1, CY + 2.34, 5.7, .49); put3(ceil, W, .06, 3.4, 0, CY + H + .1, 1.7); put3(M.lamp, .9, .04, 2, 0, CY + H + .06, 1.7); put3(M.white, W, .1, 9, 0, CY + 5, 6.6, .49); put3(M.lamp, .3, .06, 7, 0, CY + 4.9, 6.6, .49); put3(M.white, W, 5, .1, 0, CY + 5, 10.8);
    const m = decal(`ex${S.code}${e.no}`, 2.7, .5, 200, (c, w, h) => { c.fillStyle = '#15191c'; c.fillRect(0, 0, w, h); c.fillStyle = '#f5c51d'; roundRect(c, 10, 10, 80, 80, 8); c.fill(); c.fillStyle = '#111'; center(c); c.font = `bold ${e.no.length > 1 ? 36 : 54}px ${EN}`; c.fillText(e.no, 50, 53); c.fillStyle = '#f5c51d'; c.textAlign = 'left'; fit(c, e.zh || '出口', 108, 36, w - 180, 38); c.font = `20px ${EN}`; c.fillText('Exit ' + e.no, 108, 76); if (e.el) { c.fillStyle = '#1787c9'; roundRect(c, w - 62, 24, 50, 50, 6); c.fill(); c.fillStyle = '#fff'; center(c); c.font = `bold 17px ${FONT}`; c.fillText('電梯', w - 37, 50); } }, { glow: 1 });
    place(g, m, [E ? [e.x, CY + H + .3, E * (END - .14), E > 0 ? Math.PI : 0] : [d * (WX - .18), CY + H + .3, e.z, -d * Math.PI / 2]]);
  }
  // 閘門線：一側為詢問處，兩側牆設售票加值機
  for (const { z, out } of Y.gates) {
    for (let k = 0; k <= 7; k++) { const x = -8.4 + k * 2; p.box(M.steel, .3, .86, 1.7, x, CY + .43, z); p.cyl(M.steel, .15, .86, x, CY + .43, z - .85, 0, 0, 0, 16); p.cyl(M.steel, .15, .86, x, CY + .43, z + .85, 0, 0, 0, 16); p.box(M.black, .31, .06, 1.72, x, CY + .89, z); b.box(M.blue, .31, .05, 1.71, x, CY + .74, z); for (const e of [-1, 1]) { put('gateTop', x, CY + .925, z + e * .55, e > 0 ? 0 : Math.PI, -Math.PI / 2); put('gateGo', x, CY + .52, z + e * 1.005, e > 0 ? 0 : Math.PI); } if (k < 7) for (const e of [-1, 1]) { b.box(M.flap, .5, .62, .035, x + 1 + e * .6, CY + .58, z); b.box(M.red, .02, .4, .04, x + 1 + e * .36, CY + .58, z); } }
    p.box(M.white, 2.9, 1.05, 3.2, 8.15, CY + .52, z); b.box(M.blue, 2.94, .12, 3.24, 8.15, CY + .95, z); p.box(M.steel, 3, .06, 3.3, 8.15, CY + 1.08, z); b.box(M.psdGlass, 2.8, 1.35, 3.1, 8.15, CY + 1.78, z);
    const info = Y.info.some(i => Math.abs(i - z) < 16) || Y.gates.length === 1; // 剖面圖標示詢問處的一端才掛牌
    p.box(M.blue, 3, .36, 3.3, 8.15, CY + 2.64, z); for (const ex of [-1.4, 1.4]) for (const ez of [-1.55, 1.55]) b.box(M.steel, .07, 1.5, .07, 8.15 + ex, CY + 1.8, z + ez); if (info) { put('info', 6.64, CY + 2.64, z, -Math.PI / 2); for (const e of [-1, 1]) put('info', 8.15, CY + 2.64, z + e * 1.66, e > 0 ? 0 : Math.PI, 0, .9); } p.box(M.black, .5, .34, .04, 8.3, CY + 1.32, z, 0, .6); p.box(M.dark, .45, .9, .45, 8.4, CY + 1.2, z - .5);
    wallAt(2.95, (d, c) => { for (let k = 0; k < 5; k++) { const zz = c + (k - 2) * 1.15; p.box(M.steel, .7, 1.9, 1.04, d * 9.25, CY + .95, zz); put('tvm', d * 8.89, CY + .95, zz, -d * Math.PI / 2); } block('concourse', d * 9.2, c, 1.1, 5.9); b.box(M.blue, .75, .34, 5.8, d * 9.25, CY + 2.12, c); b.box(M.lamp, .5, .03, 5.6, d * 9.1, CY + 1.935, c); }, z + out * 6, -1);
    wallAt(1.5, (d, c, r) => { maps.push([d * 9.58, CY + 1.6, c - .72, r]); routes.push([d * 9.58, CY + 1.6, c + .72, r]); }, z - out * 4.5, -1);
    wallAt(.7, (d, c) => { for (const [e, m] of [[-.28, M.steel], [.28, M.green2]]) { p.cyl(m, .22, .8, d * 9.2, CY + .4, c + e, 0, 0, 0, 20); b.cyl(M.frame, .15, .02, d * 9.2, CY + .81, c + e, 0, 0, 0, 18); } }, z + out * 4, 1);
    wallAt(.4, (d, c, r) => put('noFood', d * 9.6, CY + 1.6, c, r), z + out * 3, 1);
    const ex = S.exits[out > 0 ? 'lo' : 'hi'], dirS = decal(`dir${S.code}${out}`, 5, .62, 190, (c, w, h) => { c.fillStyle = '#15191c'; c.fillRect(0, 0, w, h); c.fillStyle = '#f5c51d'; c.textBaseline = 'middle'; c.font = `bold 50px ${EN}`; c.fillText('↑', 14, h / 2); let x = 66; const cw = (w - 76) / ex.length; for (const e of ex) { c.fillStyle = '#f5c51d'; roundRect(c, x, 26, 62, 62, 7); c.fill(); c.fillStyle = '#111'; c.textAlign = 'center'; c.font = `bold ${e.no.length > 1 ? 28 : 42}px ${EN}`; c.fillText(e.no, x + 31, 59); c.textAlign = 'left'; c.fillStyle = '#f5c51d'; fit(c, e.zh || '出口', x + 72, 44, cw - 84, 30); c.font = `16px ${EN}`; c.fillText('Exit ' + e.no, x + 72, 78); x += cw; } }, { glow: 1 });
    place(g, dirS, [[0, CY + 2.5, z + out * .965, out > 0 ? Math.PI : 0]]);
    b.box(M.frame, 5.06, .66, .04, 0, CY + 2.5, z + out); for (const e of [-2, 2]) b.cyl(M.dark, .016, .35, e, CY + 2.95, z + out, 0, 0, 0, 6);
  }
  // 剖面圖標示的設備：廁所、置物櫃、AED、飲水機
  wallAt(1.6, (d, c, r) => { put('wc', d * 9.6, CY + 2.35, c, r); for (const e of [-.75, .75]) { put('staff2', d * 9.6, CY + 1.05, c + e, r); } }, Y.wc, 1);
  wallAt(1.6, (d, c, r) => { p.box(M.steel, .6, 1.95, 3.05, d * 9.3, CY + .98, c); put('locker', d * 8.99, CY + .98, c, r); block('concourse', d * 9.2, c, 1, 3.3); }, Y.lock, -1);
  wallAt(.4, (d, c, r) => { put('aed', d * 9.57, CY + 1.5, c, r); p.box(M.white, .1, .54, .46, d * 9.62, CY + 1.5, c); }, Y.aed, 1);
  wallAt(.5, (d, c, r) => { p.box(M.steel, .42, 1.15, .5, d * 9.4, CY + .58, c); b.box(M.blue, .02, .3, .4, d * 9.185, CY + .95, c); put('water', d * 9.6, CY + 1.75, c, r); }, Y.water, -1);
  for (const z of [-50, -18, 18, 50]) { wallAt(.5, (d, c, r) => put('hydrant', d * 9.6, CY + 1, c, r), z, 1); wallAt(.7, (d, c, r) => put('ad' + ((st.i + z / 2) & 3), d * 9.58, CY + 1.45, c, r), z + 5, -1); }
  // 柱：無柱挑高站除外
  if (L.col[0] !== 'none') for (const s of [-1, 1]) for (let z = -64; z <= 64; z += 12.8) { const x = s * 7.6; if (nearExit(s, z, 1.2) || Y.gates.some(q => Math.abs(q.z - z) < 3) || holeAt(Y, z, .5)?.open || taken[s].some(([t, R]) => Math.abs(t - z) < R + 1 && R > 1.4)) continue; if (L.col[0] === 'round') { p.cyl(colM, .4, 3.1, x, CY + 1.55, z, 0, 0, 0, 26); b.cyl(M.dark, .42, .14, x, CY + .07, z, 0, 0, 0, 26); b.cyl(M.blue, .405, .1, x, CY + 2.5, z, 0, 0, 0, 26); if (L.rings) rings(x, CY, z, .42); } else { p.box(colM, .7, 3.1, .7, x, CY + 1.55, z); b.box(M.dark, .73, .14, .73, x, CY + .07, z); b.box(M.blue, .71, .1, .71, x, CY + 2.5, z); } block('concourse', x, z, .9, .9); }
  for (const d of [-1, 1]) for (let zz = -70, k = 0; zz < 71; zz += 3.5, k++) { if (k % 2) { b.cyl(M.white, .12, .03, d * 6.4, 8.94, zz, 0, 0, 0, 18); b.cyl(M.frame, .09, .034, d * 6.4, 8.938, zz, 0, 0, 0, 18); } else put('vent', d * 6.4, 8.945, zz, 0, Math.PI / 2); if (k % 4 === 1) { b.cyl(M.white, .1, .06, d * 3, 8.93, zz, 0, 0, 0, 14); b.add(M.black, new THREE.SphereGeometry(.085, 12, 7, 0, 7, Math.PI / 2, Math.PI / 2), d * 3, 8.91, zz); } }
  // 導盲帶：閘門到最近的樓梯與電梯
  for (const { z, out } of Y.gates) { const t = [...Y.holes.map(h => out > 0 ? h.b : h.a), lz + out * 1.4].sort((x, y) => (x - y) * -out)[0]; b.box(M.tactile, .3, .007, Math.max(.1, Math.abs(z - t) - 2), 0, CY + .0035, (z + t) / 2); }
  const colNo = decal('colNo' + S.code, .34, .62, 260, (c, w, h) => { c.fillStyle = '#0a5fb4'; c.fillRect(0, 0, w, h); badge(c, S.code, w / 2, 38, 54, '#2c86d6'); c.fillStyle = '#fff'; center(c); const t = [...S.zh]; const s = Math.min(30, 88 / t.length); c.font = `bold ${s}px ${FONT}`; t.forEach((ch, i) => c.fillText(ch, w / 2, 76 + s * .5 + i * s)); });
  const map = decal('map' + S.code, 1.28, 1.58, 330, (c, w, h) => { // 車站資訊圖：依本站模型的月台與出口繪製
    c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#0a5fb4'; c.fillRect(0, 0, w, 70); badge(c, S.code, 38, 35, 50, '#2c86d6'); c.fillStyle = '#fff'; c.textBaseline = 'middle'; fit(c, S.zh + '站資訊圖', 74, 26, w - 86, 25); fit(c, S.en + ' Station Map', 74, 52, w - 86, 13, 'normal', EN);
    c.textAlign = 'left'; for (const [y, t] of [[96, '穿堂層 Concourse'], [312, '月台層 Platform']]) { c.fillStyle = '#223'; c.font = `bold 15px ${FONT}`; c.fillText(t, 16, y); }
    const X = z => w / 2 - z / 146 * (w - 40), R = (a, d, y, h, f) => { c.fillStyle = f; const p0 = Math.min(X(a), X(d)); c.fillRect(p0, y, Math.abs(X(a) - X(d)), h); };
    R(-73, 73, 142, 86, '#e8ecef'); R(Y.paid[0], Y.paid[1], 142, 86, '#f6df8b'); for (const q of Y.gates) R(q.z - .8, q.z + .8, 142, 86, '#0a5fb4');
    R(-71, 71, 352, 46, '#f6df8b'); R(-71, 71, 340, 5, '#0a5fb4'); R(-71, 71, 405, 5, '#0a5fb4');
    for (const t of Y.stairs) { R(t.zf, t.zh, 174, 22, '#c33'); R(t.zf, t.zh, 364, 22, '#c33'); } for (const y of [175, 365]) { c.fillStyle = '#1787c9'; c.fillRect(X(lz) - 7, y, 14, 20); }
    for (const e of Y.exits) { const x = Math.max(16, Math.min(w - 16, X(e.z))), y = e.end ? 176 + (e.x || 0) * 5 : e.side > 0 ? 118 : 232; c.fillStyle = '#f5c51d'; c.fillRect(x - 11, y, 22, 20); c.fillStyle = '#111'; c.textAlign = 'center'; c.font = `bold 12px ${EN}`; c.fillText(e.no, x, y + 11); }
    c.textAlign = 'left'; let y = 440; for (const e of Y.exits.slice(0, 8)) { const k = (y - 440) / 19 | 0, X0 = k % 2 ? w / 2 + 4 : 14; c.fillStyle = '#223'; fit(c, `${e.no || '出口'}　${e.zh}`, X0, 440 + (k >> 1) * 19, w / 2 - 20, 13, 'normal'); y += 19; } });
  const route = decal('route', 1.28, 1.58, 330, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#0a5fb4'; c.fillRect(0, 0, w, 52); c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.font = `bold 23px ${FONT}`; c.fillText('板南線 Bannan Line', 14, 27); c.fillStyle = LINE_COLOR; c.fillRect(56, 70, 7, 430); STATIONS.forEach((s, i) => { const y = 72 + i * 19.4; c.fillStyle = '#fff'; c.strokeStyle = '#123'; c.lineWidth = 2.5; c.beginPath(); c.arc(59.5, y, 6, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#123'; c.font = `10px ${EN}`; c.fillText(s.code, 14, y); c.font = `bold 13px ${FONT}`; c.fillText(s.zh, 78, y); c.font = `9.5px ${EN}`; c.fillText(s.en, 160, y); s.transfers.forEach((k, j) => { c.fillStyle = TRANSFERS[k].color; c.fillRect(w - 78 + j * 17, y - 6, 14, 12); }); }); });
  place(g, map, maps); place(g, route, routes); if (lists.colNo) place(g, colNo, lists.colNo); delete lists.colNo;
  [['#1f6f8b', '#bfe6e0', '智慧城市', '從準時開始'], ['#d9782d', '#ffe9b8', '周末小旅行', '一條板南線走透透'], ['#4a4f9a', '#d9c8f0', '安全搭乘', '勿使用手機奔跑'], ['#2f7d4f', '#eaf5c5', '綠色運輸', '每一程都減碳']].forEach(([a, z, t1, t2], i) => { if (lists['ad' + i]) { place(g, decal('ad' + i, 1.16, 1.6, 240, (c, w, h) => { const G = c.createLinearGradient(0, 0, w * .4, h); G.addColorStop(0, a); G.addColorStop(1, z); c.fillStyle = G; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 9; c.beginPath(); for (let k = 0; k < 5; k++) { c.moveTo(0, h * .5 + k * 26); c.bezierCurveTo(w * .4, h * .35 + k * 30, w * .6, h * .8 + k * 14, w, h * .55 + k * 24); } c.stroke(); c.fillStyle = '#fff'; c.font = `bold 46px ${FONT}`; c.fillText(t1, 20, 74); c.font = `23px ${FONT}`; c.fillText(t2, 22, 114, w - 40); }, { glow: 1 }), lists['ad' + i]); delete lists['ad' + i]; } });
  for (const [k, l] of Object.entries(lists)) place(g, dec[k](), l);
}
// 月台門扇上的警語貼紙，隨門移動
export function leafStickers(g, full) { return [0, 1].map(q => { const dc = dec[q ? 'gapR' : 'gapL'](), a = dec.arrow(), m = new THREE.InstancedMesh(dc.geo, dc.mat, 24), n = new THREE.InstancedMesh(a.geo, a.mat, 24); m.frustumCulled = n.frustumCulled = false; n.renderOrder = 3; g.add(m, n); return { m, n, y: full ? 1.9 : 1.12 }; }); }
export function moveStickers(st, d, zs, e) { st.stick?.[d].forEach(({ m, n, y }, q) => { // 站在月台面向列車時，左扇為「小心間隙」
  const s = (q ? 1 : -1) * d; zs.forEach((z, i) => { D.scale.setScalar(1); D.rotation.set(0, -d * Math.PI / 2, 0); D.position.set(d * (PX - .176), FY + y, z + s * (.42 + e * .82)); D.updateMatrix(); m.setMatrixAt(i, D.matrix); D.position.y = FY + .75; D.position.x = d * (PX - .16); if (q) { D.rotation.y += 0; D.scale.x = -1; } D.updateMatrix(); n.setMatrixAt(i, D.matrix); }); m.instanceMatrix.needsUpdate = n.instanceMatrix.needsUpdate = true; }); }
