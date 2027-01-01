// 車廂內裝。依板南線 C321 型車內照片與北捷 2026 年車廂空間優化說明建模：
// 第 2–5 節拆除車門中央立柱、減少部分座椅並加裝橫向扶桿；第 1、6 節保留中央立柱；第 3、4 節相鄰處為親子友善區。
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { Batch, box, canvasTex, fit, roundRect, badge, FONT, EN, person } from './kit.js';
import { CAR, CAR_LEN, CARS, CAR_HW, CAB_L, DOOR_Z, FLOOR_Y as Y0, STATIONS, TRANSFERS, RUBBER, DRIVERLESS, joined, terminal, LINE_COLOR, LINE_TEXT, LINE_ZH, LINE, DARK_TEXT } from './data.js';

const H2 = (CAR_LEN - .5) / 2, WALL = CAR_HW - .06, dW = WALL - 1.54, ND = DOOR_Z.length, HEAVY = CAR_LEN > 20, EAVE = Y0 + 2.2, SILL = Y0 + .85, WTOP = Y0 + 1.72, DTOP = Y0 + 1.92, RX = .72 + dW * .55, RY = Y0 + 1.9;
export const PASS = .6; // 貫通道半寬
const isOpt = i => CAR === 'C321' && i > 0 && i < CARS - 1;

// 座椅：每段車門間為「縱向 2 席＋背對背橫向 4 席＋縱向 2 席」；優化車廂各段拿掉一組縱向座椅
// 回傳車廂座標 {x,z,ry,pri}，ry 為乘客面向（0 = 朝 -z）
const cache = {};
function layout(i) {
  if (cache[i]) return cache[i];
  const seats = [], rails = [], cab = i === 0 ? -1 : i === CARS - 1 ? 1 : 0;
  const long = (s, c, pri) => { for (const k of [-.24, .24]) seats.push({ x: s * 1.27, z: c + k, ry: s > 0 ? Math.PI / 2 : -Math.PI / 2, pri, wall: true }); };
  if (!HEAVY) { // 中運量：座椅靠牆、面向車內。BT 每節 20 席；YL 門邊為博愛座，車端一側為行李區
    const row = (s, c, n, pri) => { for (let k = 0; k < n; k++) seats.push({ x: s * (WALL - .27), z: c + (k - (n - 1) / 2) * .48, ry: s > 0 ? Math.PI / 2 : -Math.PI / 2, pri: pri(k), wall: true, alt: k % 2 }); };
    for (const s of [-1, 1]) {
      for (let b = 0; b < ND - 1; b++) { const n = 6; row(s, (DOOR_Z[b] + DOOR_Z[b + 1]) / 2, n, k => RUBBER ? false : k === (s > 0 ? 0 : n - 1)); }
      for (const q of [-1, 1]) { const c = q * (DOOR_Z[ND - 1] + H2 + .5) / 2; if (q === cab && !RUBBER) { rails.push([s, c - q * .3]); continue; } if (!RUBBER && s * q > 0) rails.push([s, c, 1]); else row(s, c - (q === cab ? q * .15 : 0), 2, () => true); }
    }
    return cache[i] = { seats, rails, cab };
  }
  for (let b = 0; b < 3; b++) for (const s of [-1, 1]) {
    const c = (DOOR_Z[b] + DOOR_Z[b + 1]) / 2, pri = b !== 1;
    for (const e of [-1, 1]) {
      const zc = c + e * 1.58, gone = isOpt(i) && e === (s > 0 ? 1 : -1) * (b % 2 ? -1 : 1);
      if (gone) rails.push([s, zc]); else long(s, zc, pri && e === (b ? 1 : -1));
      for (const x of [.79, 1.26]) seats.push({ x: s * x, z: c + e * .3, ry: e > 0 ? Math.PI : 0, pri: false });
    }
  }
  for (const q of [-1, 1]) { if (q === cab) continue; const kid = CAR === 'C321' && ((i === 2 && q > 0) || (i === 3 && q < 0)); for (const s of [-1, 1]) if (kid) rails.push([s, q * 10.35]); else long(s, q * 10.32, true); }
  return cache[i] = { seats, rails, cab };
}
export const seatsOf = i => layout(i).seats;
export function canStand(i, x, z) {
  const a = Math.abs(x); if (Math.abs(z) > H2 - .35) return a < PASS - .28 && joined(i, Math.sign(z));
  if (a < .47 || (a < 1.36 + dW && DOOR_Z.some(d => Math.abs(d - z) < .72))) return true;
  return layout(i).seats.every(s => Math.abs(s.z - z) > (s.wall ? .4 : .5) || (s.wall ? a < .84 + dW : a < .49)) && a < 1.2 + dW;
}

// ── 貼紙、廣告與標示圖集 ─────────────────────────────
const ADS = [['#0f6d72', '#ffe08a', '週末搭捷運', '去淡水看夕陽'], ['#d9523a', '#fff1dc', '巷口麵店', '湯頭熬了一整夜'], ['#2f4a8f', '#bfe0ff', '禮讓座位', '讓善意多坐一站'], ['#3b7d3f', '#f4f0c4', '綠色通勤月', '少開一天車'], ['#7a3f86', '#ffd9ee', '城市音樂節', '河岸草地　免費入場'], ['#e7a51d', '#2b1b05', '晨光咖啡', '第二杯半價'], ['#1b2a3a', '#7fe0d0', '夜間圖書館', '開到晚上十點'], ['#c43b62', '#fff', '捐血一袋', '救人一命']];
const CELL = {}; let atlas;
function makeAtlas() {
  const t = canvasTex(2048, 1024, g => {
    g.fillStyle = '#e9e4d4'; g.fillRect(0, 0, 2048, 1024); g.textBaseline = 'middle';
    const cell = (k, x, y, w, h, f) => { CELL[k] = [x, y, w, h]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); f(w, h); g.restore(); };
    ADS.forEach(([bg, fg, a, b], i) => cell('ad' + i, (i % 4) * 512, (i >> 2) * 144, 512, 140, (w, h) => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h); g.globalAlpha = .22; g.fillStyle = fg; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(w * (.62 + k * .1), h * (.2 + (k * 37 % 60) / 70), 26 + k * 13, 0, 7); g.fill(); } g.globalAlpha = 1;
      g.fillStyle = fg; g.textAlign = 'left'; fit(g, a, 26, 54, 300, 56); fit(g, b, 28, 106, 330, 28, 'normal');
    }));
    ADS.slice(0, 4).forEach((_, i) => cell('po' + i, i * 260, 290, 256, 370, (w, h) => { const [bg, fg, a, b] = ADS[(i * 3 + 2) % 8]; g.fillStyle = '#f7f7f5'; g.fillRect(0, 0, w, h); g.fillStyle = bg; g.fillRect(10, 10, w - 20, h - 20); g.fillStyle = fg; g.globalAlpha = .25; g.beginPath(); g.arc(w * .65, h * .62, 96, 0, 7); g.fill(); g.globalAlpha = 1; g.textAlign = 'center'; fit(g, a, w / 2, 80, w - 40, 48); fit(g, b, w / 2, 140, w - 40, 24, 'normal'); }));
    cell('ext', 1044, 290, 130, 300, (w, h) => { g.fillStyle = '#d21f26'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `bold 40px ${FONT}`; ['滅', '火', '器'].forEach((c, i) => g.fillText(c, 34, 40 + i * 46)); g.fillRect(74, 40, 30, 86); g.fillRect(82, 22, 14, 22); g.fillRect(62, 22, 26, 8); g.font = `bold 13px ${EN}`; g.fillText('Fire Extinguisher', w / 2, 182); g.beginPath(); g.moveTo(w / 2, 284); g.lineTo(w / 2 - 30, 248); g.lineTo(w / 2 - 11, 248); g.lineTo(w / 2 - 11, 204); g.lineTo(w / 2 + 11, 204); g.lineTo(w / 2 + 11, 248); g.lineTo(w / 2 + 30, 248); g.fill(); });
    cell('pri', 1184, 290, 300, 300, (w, h) => { g.fillStyle = '#1c4fa3'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `bold 60px ${FONT}`; g.fillText('博愛座', w / 2, 56); g.font = `bold 26px ${EN}`; g.fillText('Priority Seat', w / 2, 106); for (let k = 0; k < 4; k++) { const x = 48 + k * 68; g.beginPath(); g.arc(x, 164, 13, 0, 7); g.fill(); g.fillRect(x - 13, 182, 26, 44); g.fillRect(x - 13, 226, 10, 30); g.fillRect(x + 3, 226, 10, 30); } g.fillRect(82, 200, 4, 56); });
    cell('door', 1494, 290, 540, 80, (w, h) => { g.fillStyle = '#f2c011'; g.fillRect(0, 0, w, h); g.fillStyle = '#222'; g.textAlign = 'left'; fit(g, '小心月台間隙', 66, 28, 190, 30); g.font = `15px ${EN}`; g.fillText('Mind the platform gap', 68, 58); g.textAlign = 'right'; fit(g, '關門時勿進出', w - 66, 28, 190, 30); g.font = `15px ${EN}`; g.fillText('Stay clear of closing doors', w - 68, 58); g.lineWidth = 5; g.strokeStyle = '#222'; for (const x of [32, w - 32]) { g.strokeRect(x - 21, 18, 42, 44); g.beginPath(); g.arc(x, 31, 6, 0, 7); g.fill(); g.fillRect(x - 5, 38, 10, 18); } g.fillStyle = '#d3221f'; g.beginPath(); g.moveTo(w / 2 - 17, 24); g.lineTo(w / 2 + 17, 24); g.lineTo(w / 2, 58); g.fill(); });
    cell('floor', 1494, 380, 540, 90, (w, h) => { g.fillStyle = '#e9a92b'; g.fillRect(0, 0, w, h); g.fillStyle = '#5b2412'; g.textAlign = 'center'; fit(g, '先下後上　請往車廂內移動', w / 2, 34, w - 170, 30); g.font = `bold 16px ${EN}`; g.fillText('Let passengers off first', w / 2, 66); g.lineWidth = 9; g.strokeStyle = '#5b2412'; for (const x of [44, w - 44]) { g.beginPath(); g.moveTo(x, 72); g.lineTo(x, 22); g.moveTo(x - 18, 40); g.lineTo(x, 20); g.lineTo(x + 18, 40); g.stroke(); } });
    cell('no', 1494, 480, 90, 300, (w) => { [['禁止飲食', 'No Food'], ['禁止吸菸', 'No Smoking'], ['緊急對講', 'Intercom']].forEach(([a, b], i) => { const y = i * 100; g.fillStyle = '#fff'; g.fillRect(4, y + 3, w - 8, 94); g.strokeStyle = i < 2 ? '#d3221f' : '#1c4fa3'; g.lineWidth = 6; g.beginPath(); g.arc(w / 2, y + 36, 22, 0, 7); g.stroke(); if (i < 2) { g.beginPath(); g.moveTo(w / 2 - 15, y + 21); g.lineTo(w / 2 + 15, y + 51); g.stroke(); } else { g.fillStyle = '#1c4fa3'; g.fillRect(w / 2 - 6, y + 22, 12, 28); } g.fillStyle = '#222'; g.textAlign = 'center'; fit(g, a, w / 2, y + 73, w - 12, 18); g.font = `11px ${EN}`; g.fillText(b, w / 2, y + 88); }); });
    cell('kid', 1594, 480, 440, 300, (w, h) => { g.fillStyle = '#f59bb7'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.beginPath(); g.arc(120, 190, 78, 0, 7); g.fill(); g.strokeStyle = '#8b2147'; g.lineWidth = 10; g.beginPath(); g.arc(112, 172, 44, Math.PI * .95, Math.PI * 1.95); g.lineTo(156, 172); g.lineTo(66, 172); g.moveTo(152, 172); g.lineTo(184, 130); g.moveTo(80, 176); g.lineTo(136, 216); g.moveTo(144, 176); g.lineTo(88, 216); g.stroke(); g.fillStyle = '#8b2147'; for (const x of [84, 140]) { g.beginPath(); g.arc(x, 226, 11, 0, 7); g.fill(); } g.textAlign = 'center'; fit(g, '親子友善區', w / 2, 56, w - 40, 60); fit(g, '嬰兒車停放空間', 318, 170, 210, 30); g.font = `bold 19px ${EN}`; g.fillText('Stroller Area', 318, 212); });
    cell('map', 1044, 600, 440, 420, (w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = LINE_COLOR; g.fillRect(0, 0, w, 52); g.fillStyle = LINE_TEXT; g.textAlign = 'left'; g.font = `bold 28px ${FONT}`; g.fillText(LINE_ZH + '路線圖', 18, 28); const N = STATIONS.length, C = N > 24 ? 14 : 12, st = 336 / C; STATIONS.forEach((s, i) => { const col = i < C ? 0 : 1, y = 78 + (i % C) * st, x = 34 + col * 214; g.strokeStyle = LINE_COLOR; g.lineWidth = 7; if (i % C < C - 1 && i < N - 1) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + st); g.stroke(); } g.fillStyle = '#fff'; g.lineWidth = 3; g.strokeStyle = '#111'; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#111'; fit(g, s.zh, x + 16, y, 108, 19); s.transfers.forEach((k, j) => { g.fillStyle = TRANSFERS[k].color; g.fillRect(x + 128 + j * 15, y - 7, 12, 14); }); }); });
    for (let i = 0; i < CARS; i++) cell('no' + i, 1494 + i * 88, 790, 84, 84, (w, h) => { g.fillStyle = LINE_COLOR; g.fillRect(0, 0, w, h); g.fillStyle = LINE_TEXT; g.textAlign = 'center'; g.font = `bold 15px ${FONT}`; g.fillText('車廂 Car', w / 2, 16); g.font = `bold 52px ${EN}`; g.fillText(i + 1, w / 2, 54); });
  });
  t.anisotropy = 16; return new THREE.MeshStandardMaterial({ map: t, roughness: .45, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -36 });
}
// 圖集平面：法線預設 +z
function decal(k, w, h) { const g = new THREE.PlaneGeometry(w, h), [x, y, a, b] = CELL[k], uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, (x + 1 + uv.getX(i) * (a - 2)) / 2048, 1 - (y + b - 1 - uv.getY(i) * (b - 2)) / 1024); return g; }

// ── 幾何工具 ─────────────────────────────────────────
const rr = (s, x, y, w, h, r) => { s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };
export const winRing = (w, h, t = .035, d = .09) => { const s = rr(new THREE.Shape(), -w / 2 - .005, -h / 2 - .005, w + .01, h + .01, .13); s.holes.push(rr(new THREE.Path(), -w / 2 + t, -h / 2 + t, w - t * 2, h - t * 2, .1)); const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 5 }); g.translate(0, 0, -d / 2); return g; };
export const winPanel = (w, h, list) => { const s = new THREE.Shape(); s.moveTo(-w / 2, -h / 2); s.lineTo(w / 2, -h / 2); s.lineTo(w / 2, h / 2); s.lineTo(-w / 2, h / 2); for (const [x, ww, hh, y = 0] of list) s.holes.push(rr(new THREE.Path(), x - ww / 2, y - hh / 2, ww, hh, .125)); return new THREE.ShapeGeometry(s, 5); };
const tube = (pts, r = .017, n = 20, closed = false, t = .5) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), closed, 'catmullrom', t), n, r, 8, closed);
let seatG, ringG, strapG;
function seatGeo() { // 一體成形玻璃纖維椅殼，面向 -z
  const s = new THREE.Shape(); s.moveTo(-.25, .415); s.quadraticCurveTo(-.235, .45, -.19, .45); s.quadraticCurveTo(.02, .415, .12, .43); s.quadraticCurveTo(.165, .445, .18, .52); s.lineTo(.245, .84); s.quadraticCurveTo(.255, .875, .285, .87); s.lineTo(.3, .855); s.lineTo(.285, .4); s.lineTo(-.2, .385); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: .425, bevelEnabled: true, bevelThickness: .022, bevelSize: .014, bevelSegments: 2, curveSegments: 5 }); g.translate(0, 0, -.2125); g.rotateY(-Math.PI / 2); return g;
}

// 行李區裡的行李箱
const p2 = (M, b, x, z) => { for (const [e, h, m] of [[-.25, .56, M.teal], [.22, .46, M.priority]]) { b.box(m, .24, h, .38, x, Y0 + h / 2 + .04, z + e); b.box(M.frame, .02, .3, .2, x, Y0 + h + .14, z + e); } };

// ── 單節車廂內裝（車廂座標，i 為車廂序號） ───────────
export function buildInterior(M, i) {
  const b = new Batch(), { seats, rails, cab } = layout(i), opt = isOpt(i), D = atlas ??= makeAtlas(), dec = (k, w, h, x, y, z, ry = 0, rx = 0) => { const g = decal(k, w, h); if (rx) g.rotateX(rx); b.add(D, g, x, y, z, 0, ry); };
  const zA = cab < 0 ? -H2 + CAB_L : -H2, zB = cab > 0 ? H2 - CAB_L : H2, zl = zB - zA, zc = (zA + zB) / 2;
  b.box(M.trainFloor, WALL * 2 + .04, .08, zl, 0, Y0 - .04, zc);
  // 天花板：中央肋條送風板、兩側青綠燈槽、外側燈盒
  b.box(M.cream, WALL * 2 + .02, .05, zl, 0, EAVE + .03, zc); b.box(M.rib, .84, .03, zl - .1, 0, EAVE - .005, zc);
  for (const s of [-1, 1]) {
    b.box(M.trim, .1, .05, zl - .1, s * .475, EAVE - .012, zc); b.box(M.dark, .018, .052, zl - .1, s * .475, EAVE - .014, zc);
    for (let z = zA + 1; z < zB - .6; z += 1.62) { b.box(M.cream, .34, .035, 1.4, s * (.76 + dW * .5), EAVE - .01, z); b.box(M.lamp, .27, .02, 1.3, s * (.76 + dW * .5), EAVE - .024, z); }
    // 弧形側頂與廣告
    const cove = new THREE.PlaneGeometry(zl, .5, 1, 4), ps = cove.attributes.position; for (let k = 0; k < ps.count; k++) { const u = (ps.getY(k) + .25) / .5; ps.setXYZ(k, ps.getX(k), WTOP + .05 + u * (EAVE - WTOP - .04), -.42 * u ** 1.9); } cove.computeVertexNormals(); cove.rotateY(-s * Math.PI / 2); b.add(M.cream, cove, s * (WALL + .005), 0, zc);
    for (let k = 0; k < ND - 1; k++) { const c = (DOOR_Z[k] + DOOR_Z[k + 1]) / 2; for (const e of [-1, 0, 1]) { const g = decal('ad' + (k * 3 + e + 1 + i + (s > 0 ? 4 : 0) + 8) % 8, 1.13, .31), q = g.attributes.position; for (let v = 0; v < 4; v++) q.setZ(v, 0); b.add(D, g.rotateX(.62), s * (WALL - .118), WTOP + .27, c + e * 1.17, 0, -s * Math.PI / 2); } }
  }
  // 側牆：連續車窗、門邊立柱、車門上方飾板
  for (const s of [-1, 1]) {
    const ry = -s * Math.PI / 2, put = (k, w, h, y, z, off = .006, rx = 0) => dec(k, w, h, s * (WALL - .015 - off), y, z, ry, rx);
    const wall = (z0, z1, win) => {
      const w = z1 - z0, z = (z0 + z1) / 2; b.box(M.cream, .03, SILL - Y0, w, s * WALL, (SILL + Y0) / 2, z); b.box(M.kick, .036, .13, w, s * WALL, Y0 + .065, z); b.box(M.cream, .03, .1, w, s * WALL, WTOP + .05, z);
      if (!win) { b.box(M.cream, .03, WTOP - SILL, w, s * WALL, (WTOP + SILL) / 2, z); return; }
      const ww = (w - .78) / 2, hh = WTOP - SILL - .06, L = [[-(ww / 2 + .14), ww, hh], [ww / 2 + .14, ww, hh]]; b.add(M.cream, winPanel(w, WTOP - SILL, L), s * (WALL - .015), (WTOP + SILL) / 2, z, 0, ry);
      for (const [x] of L) b.add(M.black, winRing(ww, hh, .03, .1), s * (WALL + .02), (WTOP + SILL) / 2, z + x, 0, ry);
    };
    const e = [-H2, ...DOOR_Z.flatMap(z => [z - .7, z + .7]), H2]; if (cab < 0) e[0] = zA; if (cab > 0) e[ND * 2 + 1] = zB;
    for (let k = 0; k < ND * 2 + 2; k += 2) if (e[k + 1] - e[k] > .05) wall(e[k], e[k + 1], (k > 0 && k < ND * 2) || (!HEAVY && e[k + 1] - e[k] > 1.5));
    DOOR_Z.forEach((z, k) => {
      b.box(M.cream, .2, .36, 1.74, s * (WALL - .085), DTOP + .15, z); b.box(M.cream, .16, .06, 1.74, s * (WALL - .1), DTOP - .02, z, 0, 0, -s * .5);
      for (const q of [-1, 1]) { b.box(M.cream, .1, DTOP - Y0, .1, s * (WALL - .035), (DTOP + Y0) / 2, z + q * .765); b.box(M.kick, .106, .13, .106, s * (WALL - .035), Y0 + .065, z + q * .765); b.cyl(M.pole, .013, .62, s * (WALL - .11), Y0 + 1.2, z + q * .765); }
      b.add(D, decal('door', 1.36, .13), s * (WALL - .005), DTOP - .06, z, 0, ry); b.box(M.kick, .14, .012, 1.4, s * (WALL - .04), Y0 + .004, z);
      { const g = decal('floor', 1.3, .2); g.rotateX(-Math.PI / 2); b.add(D, g, s * (1.32 + dW), Y0 + .004, z, 0, s < 0 ? Math.PI / 2 : -Math.PI / 2); }
      b.box(M.dark, .03, .012, .34, s * (WALL - .195), DTOP + .3, z + .6);
      for (const q of [-1, 1]) { // 門邊深色擋板與彎曲立柱
        const zz = z + q * .83; if (Math.abs(zz) > H2 - .3) continue; const last = (k === 0 && q < 0) || (k === ND - 1 && q > 0); if (last && HEAVY && ((q < 0 && cab < 0) || (q > 0 && cab > 0))) continue;
        b.box(M.tint, .56, 1.22, .014, s * (1.22 + dW), Y0 + 1.02, zz); b.add(M.pole, tube([[s * (.92 + dW), Y0, zz], [s * (.92 + dW), Y0 + .6, zz], [s * (.92 + dW), Y0 + 1.45, zz], [s * (.9 + dW), Y0 + 1.68, zz], [s * (.77 + dW * .8), Y0 + 1.82, zz], [s * RX, RY, zz], [s * RX, EAVE, zz]], .018, 26)); b.cyl(M.pole, .026, .05, s * (.92 + dW), Y0 + .025, zz); b.cyl(M.pole, .028, .1, s * RX, EAVE - .05, zz);
        for (const y of [.5, 1.0, 1.55]) { b.box(M.black, .12, .045, .045, s * (.955 + dW), Y0 + y, zz); }
        for (const y of [.5, 1.55]) b.box(M.black, .05, .045, .04, s * (1.5 + dW), Y0 + y, zz);
        if (!last) put('no', .1, .33, Y0 + 1.35, z + q * 1.0, .001);
      }
    });
    // 門邊海報與博愛座標示
    for (let k = 0; k < ND - 1; k++) for (const q of [-1, 1]) { const z = (q < 0 ? DOOR_Z[k] + 1.06 : DOOR_Z[k + 1] - 1.06); if ((k + (q > 0) + i) % 2) put('po' + (k + i + (q > 0)) % 4, .2, .29, Y0 + 1.32, z - q * .0, .002); }
    for (const S of new Set(seats.filter(t => t.pri && Math.sign(t.x) === s).map(t => Math.round((t.z + (t.z > 0 ? 0 : 0)) * 100) / 100))) if (seats.some(t => t.pri && Math.sign(t.x) === s && Math.abs(t.z - S - .48) < .02)) put('pri', .2, .2, SILL - .12 + (Math.abs(S) > DOOR_Z[ND - 1] + .8 || !HEAVY ? .62 : 0), S + .24, .003);
  }
  // 拉環橫桿：車窗段與車門段連續，門邊改黃色吊帶並調低 6 公分
  ringG ??= tube([[0, .062, 0], [.045, .02, 0], [.068, -.045, 0], [0, -.066, 0], [-.068, -.045, 0], [-.045, .02, 0]], .0095, 18, true); strapG ??= box(.026, .13, .006);
  const strap = (x, z, y, yel, ry = 0) => { const h = yel ? .19 : .13, g = strapG.clone(); g.scale(1, h / .13, 1); b.add(yel ? M.yellow : M.web, g, x, y - h / 2, z, 0, ry); b.box(M.handle, .034, .04, .02, x, y - h - .01, z); b.add(M.handle, ringG.clone(), x, y - h - .085, z, 0, ry); };
  for (const s of [-1, 1]) {
    for (let k = 0; k < ND - 1; k++) { const a = DOOR_Z[k] + .83, c = DOOR_Z[k + 1] - .83; b.cyl(M.pole, .017, c - a, s * RX, RY, (a + c) / 2, Math.PI / 2); for (const u of [.33, .67]) { const z = a + (c - a) * u; b.cyl(M.pole, .016, EAVE - RY, s * RX, (EAVE + RY) / 2, z); b.cyl(M.pole, .03, .09, s * RX, EAVE - .045, z); } const n = 11; for (let j = 0; j < n; j++) strap(s * RX, a + .22 + (c - a - .44) * j / (n - 1), RY - .015, j === 0 || j === n - 1 || j === 1); }
    for (const q of [-1, 1]) if (q !== cab) { const a = DOOR_Z[ND - 1] + .83, c = H2 - .25; b.cyl(M.pole, .017, c - a, s * RX, RY, q * (a + c) / 2, Math.PI / 2); for (let j = 0; j < 3; j++) if (a + .3 + j * .45 < c) strap(s * RX, q * (a + .3 + j * .45), RY - .015, j === 0); }
  }
  DOOR_Z.forEach((z, k) => {
    if (!opt) { b.cyl(M.pole, .019, EAVE - Y0, 0, (EAVE + Y0) / 2, z, 0, 0, 0, 14); b.cyl(M.pole, .03, .06, 0, Y0 + .03, z, 0, 0, 0, 14); b.box(M.pole, .1, .1, .1, 0, EAVE - .03, z); }
    // 橫向扶桿：中間兩門為環形（2 支），兩端車門各 1 支，共 6 支
    const loop = opt && (k === 1 || k === 2), y = RY - .02;
    if (loop) b.add(M.pole, tube([[-.62, y, z - .36], [0, y, z - .36], [.62, y, z - .36], [.74, y, z - .24], [.74, y, z + .24], [.62, y, z + .36], [0, y, z + .36], [-.62, y, z + .36], [-.74, y, z + .24], [-.74, y, z - .24]], .017, 72, true, .4)); else b.cyl(M.pole, .017, RX * 2, 0, y, z, 0, 0, Math.PI / 2);
    for (const q of loop ? [-.36, .36] : [0]) { for (const x of [-.5, .5]) { b.cyl(M.pole, .016, EAVE - y, x, (EAVE + y) / 2, z + q); b.cyl(M.pole, .03, .08, x, EAVE - .04, z + q); } for (const x of loop ? [-.2, .2] : [-.3, .3]) strap(x, z + q, y - .015, false, Math.PI / 2); }
  });
  // 座椅與底座
  seatG ??= seatGeo(); for (const s of seats) { b.add(s.pri ? M.priority : CAR === 'YL' && s.alt ? M.seat2 : M.seat, seatG.clone(), s.x, Y0, s.z, 0, s.ry); const g = box(.47, .27, .4); g.translate(0, .255, .06); b.add(M.cream, g, s.x, Y0, s.z, 0, s.ry); const k = box(.475, .12, .405); k.translate(0, .06, .06); b.add(M.kick, k, s.x, Y0, s.z, 0, s.ry); }
  // 沒有座椅處的牆面扶手；YL 車端為行李架
  for (const [s, z, bag] of rails) {
    const w = s * WALL; b.add(M.pole, tube([[w - s * .02, Y0 + .86, z - .55], [w - s * .12, Y0 + .86, z - .5], [w - s * .12, Y0 + .86, z], [w - s * .12, Y0 + .86, z + .5], [w - s * .02, Y0 + .86, z + .55]], .016, 26));
    if (bag) { for (const h of [.32, .62]) b.cyl(M.pole, .014, 1.1, w - s * .3, Y0 + h, z, Math.PI / 2); for (const e of [-.55, .55]) { b.cyl(M.pole, .016, .64, w - s * .3, Y0 + .32, z + e); b.cyl(M.pole, .014, .3, w - s * .15, Y0 + .62, z + e, 0, 0, Math.PI / 2); } p2(M, b, w - s * .17, z); }
    if (CAR === 'C321' && Math.abs(z) > 9.7) { dec('kid', .72, .49, s * (WALL - .02), Y0 + 1.3, z, -s * Math.PI / 2); const g = decal('kid', 1, .68); g.rotateX(-Math.PI / 2); b.add(D, g, s * .95, Y0 + .005, z, 0, -s * Math.PI / 2); }
  }
  // 滅火器：靠門擋板旁
  for (const [s, z] of (HEAVY ? [[-1, DOOR_Z[1] + .93], [1, DOOR_Z[2] - .93]] : [[-1, DOOR_Z[0] + .91], [1, DOOR_Z[ND - 1] - .91]])) { b.cyl(M.ext, .075, .4, s * (1.44 + dW), Y0 + .36, z, 0, 0, 0, 16); b.add(M.ext, new THREE.SphereGeometry(.075, 14, 6, 0, 7, 0, 1.57), s * (1.44 + dW), Y0 + .56, z); b.cyl(M.black, .022, .08, s * (1.44 + dW), Y0 + .65, z); b.box(M.black, .1, .02, .03, s * (1.42 + dW), Y0 + .69, z); for (const q of [-1, 1]) dec('ext', .15, .345, s * (1.13 + dW), Y0 + 1.36, z + (s < 0 ? -.1 : .1) + q * .009, q > 0 ? 0 : Math.PI); }
  // 端牆與貫通道：不鏽鋼門框、風琴摺篷、搭接踏板
  for (const q of [-1, 1]) {
    if (q === cab) continue; const z = q * (H2 - .06), w = WALL + .01 - PASS, ry = q > 0 ? Math.PI : 0, open = joined(i, q);
    for (const s of [-1, 1]) { b.box(M.cream, w, 2.2, .07, s * (PASS + w / 2), Y0 + 1.1, z); b.box(M.kick, w, .13, .076, s * (PASS + w / 2), Y0 + .065, z); b.box(M.steel, .05, 2.02, .13, s * PASS, Y0 + 1.01, z); b.cyl(M.pole, .014, .7, s * (PASS + .1), Y0 + 1.15, z - q * .07); dec(s * q > 0 ? 'map' : 'po' + i % 4, s * q > 0 ? .5 : .34, s * q > 0 ? .48 : .5, s * (PASS + w * .55), Y0 + 1.45, z - q * .042, ry); }
    b.box(M.cream, PASS * 2, .2, .07, 0, Y0 + 2.1, z); b.box(M.steel, PASS * 2 + .1, .05, .13, 0, Y0 + 2.0, z); dec('no' + i, .17, .17, 0, Y0 + 2.115, z - q * .042, ry);
    if (!open) { b.box(M.cream, PASS * 2, 2.0, .05, 0, Y0 + 1, z); b.box(M.kick, PASS * 2, .13, .056, 0, Y0 + .065, z); b.box(M.tint, .62, .8, .056, 0, Y0 + 1.35, z); b.box(M.pole, .03, .5, .07, .4, Y0 + 1.05, z); continue; } // 組間端門，不開放通行
    for (let k = 0; k < 4; k++) { const zz = q * (H2 + .01 + k * .066), o = k % 2 ? .05 : 0; for (const s of [-1, 1]) b.box(M.bellow, .06, 2.06, .056, s * (PASS + .06 + o), Y0 + 1.0, zz); b.box(M.bellow, PASS * 2 + .24, .06, .056, 0, Y0 + 2.02 + o, zz); }
    b.box(M.escal, PASS * 2, .02, .5, 0, Y0 + .002 + (q > 0 ? .008 : 0), q * (H2 + .04)); b.box(M.yellow, PASS * 2, .006, .03, 0, Y0 + .014, q * (H2 - .2));
  }
  return b.build();
}

// ── 乘客 ─────────────────────────────────────────────
export function makeCrowd(i, k) {
  const sit = [], stand = [], taken = new Set(), { seats, cab } = layout(i), put = (l, g, ry, x, z) => { g.rotateY(ry); g.translate(x, Y0, z); l.push(g); }, R = Math.random, spots = [];
  seats.forEach((s, j) => { if (R() < (s.pri ? k * .55 : k)) { taken.add(j); put(sit, person('sit'), s.ry, s.x, s.z); } });
  for (const z of DOOR_Z) for (const s of [-1, 1]) if (R() < k * .8) { const q = R() < .5 ? -1 : 1; spots.push(z + q * .5); put(stand, person(R() < .6 ? 'phone' : 'stand'), -s * Math.PI / 2 + (R() - .5) * .8, s * (1.12 + dW), z + q * .5); }
  for (let b = 0, side = R() < .5 ? -1 : 1; b < ND - 1; b++) for (const u of HEAVY ? [1.1, 2.1, 3.3] : [.5, 1.6, 2.7]) if (R() < k * .75) { side *= -1; const z = DOOR_Z[b] + .83 + u; put(stand, person('strap'), side > 0 ? -Math.PI / 2 : Math.PI / 2, side * (.58 + dW * .8), z); }
  if (!sit.length) put(sit, person('sit'), seats[0].ry, seats[0].x, seats[0].z), taken.add(0); if (!stand.length) put(stand, person('phone'), 0, 1.12 + dW, DOOR_Z[1] + .5);
  return { sit: mergeGeometries(sit), stand: mergeGeometries(stand), taken };
}

// ── 車門上方 48 吋液晶到站顯示器 ─────────────────────
// side：1 為右側牆（面向螢幕時列車往左開）、-1 為左側牆（往右開）
const CW = 1440, CH = 236;
export class Lcd {
  constructor() { this.t = {}; for (const s of [-1, 1]) this.t[s] = canvasTex(CW, CH, () => {}); this.k = ''; this.c = 0; this.page = 0; }
  draw(st, force) { // st：{dir,target,from,f(0–1 區間進度),dwell,door,time}
    const page = st.dwell || st.near ? 'arr' : Math.floor(st.clock / 9) % 3 === 2 ? 'next' : 'map', blink = Math.floor(st.clock * 2) % 2, key = [page, st.target, st.dir, Math.round(st.f * 60), blink, st.time, st.dwell].join(); if (key === this.k && !force) return; this.k = key;
    for (const s of [-1, 1]) { const t = this.t[s], g = t.g; this[page](g, st, s, blink); this.side(g, st); t.needsUpdate = true; }
  }
  bg(g, c = '#17457c') { const l = g.createLinearGradient(0, 0, 0, CH); l.addColorStop(0, c); l.addColorStop(1, '#0c2c55'); g.fillStyle = l; g.fillRect(0, 0, CW, CH); g.textBaseline = 'middle'; }
  side(g, st) { const T = terminal(st.dir), x = CW - 300; g.fillStyle = '#0a0d11'; g.fillRect(x, 0, 300, CH); g.textAlign = 'center'; g.strokeStyle = '#4d86c4'; g.lineWidth = 4; roundRect(g, x + 26, 16, 170, 72, 12); g.stroke(); g.fillStyle = '#e9f4ff'; g.font = `bold 54px ${EN}`; g.fillText(st.time, x + 111, 54); g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = `24px ${FONT}`; g.fillText('往', x + 18, 128); badge(g, T.code, x + 74, 132, 44); fit(g, T.zh, x + 104, 126, 182, 38); fit(g, 'To ' + T.en, x + 18, 176, 268, 22, 'normal', EN); g.fillStyle = '#8fb3d6'; g.font = `18px ${EN}`; fit(g, LINE.en + ' ' + LINE_ZH, x + 18, 210, 268, 18, 'normal'); }
  map(g, st, s, blink) {
    this.bg(g); const W = CW - 300, n = STATIONS.length, ord = j => st.dir > 0 ? j : n - 1 - j, fwd = s < 0, X = j => fwd ? 30 + j * (W - 140) / (n - 1) : W - 110 - j * (W - 140) / (n - 1), Yy = 176, J = ord(st.target), pos = st.dwell ? J : J - 1 + st.f;
    g.lineCap = 'round'; g.lineWidth = 12; g.strokeStyle = '#5d7795'; g.beginPath(); g.moveTo(X(0), Yy); g.lineTo(X(Math.max(0, pos)), Yy); g.stroke(); g.strokeStyle = '#3fa9f5'; g.beginPath(); g.moveTo(X(Math.max(0, pos)), Yy); g.lineTo(X(n - 1), Yy); g.stroke();
    for (let j = 0; j < n; j++) { const S = STATIONS[ord(j)], x = X(j), past = j < J, on = j === J; g.fillStyle = on ? (blink ? '#ff4d3d' : '#ffb3aa') : past ? '#8497ad' : '#fff'; g.strokeStyle = '#0c2c55'; g.lineWidth = 3; roundRect(g, x - 17, Yy - 17, 34, 34, 7); g.fill(); g.stroke(); g.fillStyle = on ? '#fff' : past ? '#dfe7ef' : '#0b5fa8'; g.textAlign = 'center'; g.font = `bold 11px ${EN}`; g.fillText(S.code.replace(/\d.*/, ''), x, Yy - 8); g.font = `bold 16px ${EN}`; g.fillText(S.code.replace(/^\D+/, ''), x, Yy + 6);
      g.save(); g.translate(x - 6, Yy - 26); g.rotate(-.96); g.textAlign = 'left'; g.fillStyle = on ? '#ffe14a' : past ? '#8ea3ba' : '#fff'; fit(g, S.zh, 0, 0, 148, on ? 30 : 24); g.restore();
      S.transfers.slice(0, 4).forEach((k, q) => { g.fillStyle = TRANSFERS[k].color; g.globalAlpha = past ? .45 : 1; g.fillRect(x - 17 + q * 9, Yy + 24, 8, 12); g.globalAlpha = 1; }); }
    if (!st.dwell) { const x = X(pos), d = fwd ? 1 : -1; g.fillStyle = '#ffe14a'; g.strokeStyle = '#3b2f00'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + d * 17, Yy); g.lineTo(x - d * 11, Yy - 15); g.lineTo(x - d * 11, Yy + 15); g.closePath(); g.fill(); g.stroke(); }
  }
  next(g, st) { this.bg(g); const S = STATIONS[st.target]; g.textAlign = 'left'; g.fillStyle = '#9fd0ff'; g.font = `bold 34px ${FONT}`; g.fillText('下一站', 40, 62); g.font = `24px ${EN}`; g.fillText('Next Station', 40, 104); badge(g, S.code, 270, CH / 2, 128); g.fillStyle = '#fff'; fit(g, S.zh, 360, 88, 480, 104); fit(g, S.en, 362, 178, 480, 40, 'normal', EN); this.trans(g, S, 870); }
  arr(g, st, s, blink) { this.bg(g, '#0d5c46'); const S = STATIONS[st.target], open = s === st.side; g.fillStyle = '#fff'; badge(g, S.code, 90, CH / 2, 120); g.textAlign = 'left'; g.fillStyle = '#fff'; fit(g, S.zh, 176, 84, 420, 96); fit(g, S.en, 178, 172, 420, 36, 'normal', EN); g.fillStyle = open ? (blink ? '#6dff9d' : '#2bbf66') : '#7c8a92'; roundRect(g, 640, 34, 210, 168, 16); g.fill(); g.fillStyle = '#062018'; g.textAlign = 'center'; g.font = `bold 38px ${FONT}`; g.fillText(open ? '本側開門' : '對側開門', 745, 92); g.font = `bold 21px ${EN}`; g.fillText(open ? 'Doors open here' : 'Other side opens', 745, 146); this.trans(g, S, 880); }
  trans(g, S, x) { if (!S.transfers.length) return; g.textAlign = 'left'; g.fillStyle = '#cfe6fb'; g.font = `bold 26px ${FONT}`; g.fillText('轉乘', x, 40); S.transfers.slice(0, 4).forEach((k, i) => { const t = TRANSFERS[k], y = 82 + i * 40; g.fillStyle = t.color; roundRect(g, x, y - 16, 34, 32, 6); g.fill(); g.fillStyle = '#fff'; fit(g, t.zh, x + 44, y, 200, 27); }); }
  dispose() { for (const s of [-1, 1]) this.t[s].dispose(); }
}
export const LCD_GEO = () => { const g = new THREE.PlaneGeometry(1.36, .223); g.shared = true; return g; };
export const LCD_AT = { x: WALL - .19, y: DTOP + .165 };
