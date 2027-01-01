// 轉乘通道：付費區牆上的開口接一段 Z 字形走道，走過中點就換到另一條線的車站。
// 走道繞中點旋轉 180° 與自己重合，兩站各做一份，在中點互換時畫面不變。通道位置、長度與走向為推定。
import * as THREE from 'three';
import { LID, PLAT, LINES, TRANSFERS, CAR_HW } from './data.js';
import { canvasTex, own, fit, EN } from './kit.js';
import { wallTex, floorTex, bright } from './surface.js';

// 有通道的轉乘站；月台同層平行轉乘的四站直接走到對面月台。R22、G03 為支線起點
const WALK = 'BL07 Y16,BL08 Y17,BL12 R10,BL14 O07,BL15 BR10,BL23 BR24,R05 BR09,R11 G14,R13 O11,G04 Y07,G15 O08,G16 BR11,O02 Y11,O17 Y18'.split(',').map(s => s.split(' '));
const ACROSS = 'R07 O06,R08 G10,G09 O05,G12 BL11'.split(',').map(s => s.split(' ')), lidOf = c => c.replace(/\d+\w?$/, '');
const mate = (list, c) => { for (const [a, b] of list) { if (a === c) return b; if (b === c) return a; } };
// 本站可走到的他線：{ lid, code }
export const walkTo = c => { const m = mate(WALK, c); return c === 'R22' ? { lid: LID === 'R2' ? 'R' : 'R2', code: c } : c === 'G03' ? { lid: LID === 'G2' ? 'G' : 'G2', code: c } : m ? { lid: lidOf(m), code: m } : null; };
export const acrossTo = c => { const m = mate(ACROSS, c); return m ? { lid: lidOf(m), code: m } : null; };
const NAME = { BL07: '板橋', Y16: '板橋', BL08: '新埔', Y17: '新埔民生', BL12: '台北車站', R10: '台北車站', BL14: '忠孝新生', O07: '忠孝新生', BL15: '忠孝復興', BR10: '忠孝復興', BL23: '南港展覽館', BR24: '南港展覽館', R05: '大安', BR09: '大安', R11: '中山', G14: '中山', R13: '民權西路', O11: '民權西路', G04: '大坪林', Y07: '大坪林', G15: '松江南京', O08: '松江南京', G16: '南京復興', BR11: '南京復興', O02: '景安', Y11: '景安', O17: '頭前庄', Y18: '頭前庄', R22: '北投', G03: '七張' };
const info = (lid, code) => { const t = TRANSFERS[lid] || LINES[lid]; return { code, zh: t.zh.replace(/（.*/, ''), en: t.en, color: t.color, dark: /^(O2?|Y|R2|G2)$/.test(lid), st: NAME[code] }; };

// 局部座標：u 由牆面向外、v 為其左手邊。A 進站端、B 中段、C 另一站
export const W = 4.2, H = 2.75, D = 14, L = 9.1, V = 13.9, MID = (V - W / 2) / 2;
const A = [0, L, -W / 2, W / 2], B = [L - W, L, -W / 2, V], C = [L - W, D, V - W, V], RS = [A, B, C], R0 = .32;
const WALKABLE = [[-.7, L - R0, -W / 2 + R0, W / 2 - R0], [L - W + R0, L - R0, -W / 2 + R0, V - R0], [L - W + R0, D - R0, V - W + R0, V - R0]], isIn = (R, u, v) => R.some(r => u >= r[0] && u <= r[1] && v >= r[2] && v <= r[3]);
export const frame = (ax, sg) => ax === 'x' ? { nx: sg, nz: 0, vx: 0, vz: sg } : { nx: 0, nz: sg, vx: -sg, vz: 0 };

// 找得到的最佳開口。F：樓層，E 出口、K 樓梯、V 電梯、G 閘門，T 軌道；want：希望的前後位置
export function findPass({ F, E, K, V: Lf, G, T, edges, floors }) {
  let best = null; const hit = (a, b, m) => a[0] < b[1] + m && a[1] > b[0] - m && a[2] < b[3] + m && a[3] > b[2] - m;
  for (const f of floors) for (const e of edges(f)) {
    const fr = frame(e.ax, e.sg), y = F[f].y, X = e.ax === 'x', plat = F[f].k === 'plat'; if (plat && X && T.some(t => Math.abs(t.y - (y - 1.1)) < .5 && (t.x - e.p) * e.sg > -.3 && (t.x - e.p) * e.sg < 9)) continue;
    for (let c = e.a + W / 2 + .4; c <= e.b - W / 2 - .4; c += .4) {
      const px = X ? e.p : c, pz = X ? c : e.p, ix = px - fr.nx * 1.5, iz = pz - fr.nz * 1.5, rect = ([u0, u1, v0, v1]) => { const xs = [u0, u1].flatMap(u => [v0, v1].map(v => px + fr.nx * u + fr.vx * v)), zs = [u0, u1].flatMap(u => [v0, v1].map(v => pz + fr.nz * u + fr.vz * v)); return [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]; };
      if (G.some(g => g.f === f && ix > g.x0 - .1 && ix < g.x1 + .1 && (iz - g.z) * g.out > -(X ? W / 2 + 1.6 : 3))) continue; // 付費區內
      const mouth = rect([-2.4, 0, -W / 2, W / 2]), foot = RS.map(rect); if (K.some(k => (k.lo === f || k.hi === f) && hit(mouth, [k.x - k.hw, k.x + k.hw, k.a - 1.6, k.b + 1.6], .2)) || Lf.some(v => v.fs.includes(f) && hit(mouth, [v.x - 1.1, v.x + 1.1, v.z - 2.3, v.z + 2.3], .1))) continue;
      const out = foot.map((r, i) => i ? r : rect([.3, L, -W / 2, W / 2])); let bad = false;
      for (const q of F) if (Math.abs(q.y - y) < 3.6) for (const r of q.R) if (out.some(o => hit(o, r, .1))) bad = true;
      for (const x of E) { const d = [12.6, 1.6], r = x.ax === 'x' ? [Math.min(x.x, x.x + x.sg * d[0]), Math.max(x.x, x.x + x.sg * d[0]), x.z - d[1], x.z + d[1]] : [x.x - d[1], x.x + d[1], Math.min(x.z, x.z + x.sg * d[0]), Math.max(x.z, x.z + x.sg * d[0])]; if (Math.abs(F[x.f].y - y) < 5 && foot.some(o => hit(o, r, .3))) bad = true; }
      for (const t of T) if (y < t.y + 4.6 && y + 3.1 > t.y - 1.5 && out.some(o => o[0] < t.x + 2.6 && o[1] > t.x - 2.6)) bad = true;
      for (const k of K) if (k.lo >= 0 && F[k.lo].y < y + 2.8 && F[k.hi].y > y - .5 && out.some(o => hit(o, [k.x - k.hw, k.x + k.hw, k.a - .4, k.b + .4], .3))) bad = true;
      for (const v of Lf) if (v.fs.some(i => Math.abs(F[i].y - y) < 3) && out.some(o => hit(o, [v.x - 1.1, v.x + 1.1, v.z - 1.1, v.z + 1.1], .3))) bad = true;
      if (bad) continue; const s = Math.abs(pz) + (X ? 0 : 30) + (plat ? 60 : 0) + (F[f].k === 'mid' ? 8 : 0); if (!best || s < best.s) best = { s, f, ax: e.ax, sg: e.sg, x: px, z: pz, y, t: c, p: e.p, foot, ...fr };
    }
  }
  return best;
}
export const toUV = (q, x, z) => [(x - q.x) * q.nx + (z - q.z) * q.nz, (x - q.x) * q.vx + (z - q.z) * q.vz];
export const toXZ = (q, u, v) => [q.x + q.nx * u + q.vx * v, q.z + q.nz * u + q.vz * v];
// 走動：true 可走、false 擋住、null 不在通道範圍；走過中點時回報 'xfer'
export function passWalk(q, p, x, z, ev) {
  const [u, v] = toUV(q, x, z), [u0, v0] = toUV(q, p.x, p.z), was = isIn(WALKABLE, u0, v0);
  if (!isIn(WALKABLE, u, v) || (!was && u0 > .3)) return was && u0 > .05 ? false : null;
  if (v > MID) { ev('xfer', q); return false; } return true;
}
// 通過中點後在另一站的位置與方向
export const mirror = (q, p, yaw) => { const [u, v] = toUV(q, p.x, p.z), dx = -Math.sin(yaw), dz = -Math.cos(yaw); return { u: D - u, v: 2 * MID - v, du: -(dx * q.nx + dz * q.nz), dv: -(dx * q.vx + dz * q.vz) }; };
export const unmirror = (q, m) => { const [x, z] = toXZ(q, m.u, Math.min(m.v, MID - .02)), dx = q.nx * m.du + q.vx * m.dv, dz = q.nz * m.du + q.vz * m.dv; return { x, z, yaw: Math.atan2(-dx, -dz) }; };

const signTex = (a, b, arrow) => canvasTex(860, 96, (c, w, h) => { c.fillStyle = '#15191c'; c.fillRect(0, 0, w, h); c.fillStyle = b.color; c.fillRect(0, h - 10, w, 10); c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillStyle = '#f5c51d'; c.font = `bold 50px ${EN}`; c.fillText(arrow, 20, 44); { const [, l, n] = b.code.match(/^(\D+)(\d+)/); c.fillStyle = b.color; c.beginPath(); c.roundRect(95, 10, 66, 66, 12); c.fill(); c.fillStyle = b.dark ? '#1c1c1c' : '#fff'; c.textAlign = 'center'; c.font = `bold 24px ${EN}`; c.fillText(l, 128, 28); c.font = `bold 32px ${EN}`; c.fillText(n, 128, 56); c.textAlign = 'left'; } c.fillStyle = '#fff'; fit(c, `轉乘 ${b.zh}`, 186, 30, 420, 38); fit(c, `Transfer to ${b.en}`, 186, 66, 420, 20, 'normal', EN); c.textAlign = 'right'; fit(c, b.st, w - 22, 30, 210, 30); });
const hash = s => [...s].reduce((a, c) => a + c.charCodeAt(0), 0) % 4;
// 建模；put(標示名稱, x, y, z, ry) 放共用海報
export function buildPass(M, g, b, p, q, code, to, put) {
  const me = info(LID === 'O2' ? 'O' : LID, code), it = info(to.lid, to.code), y = q.y, mat = o => own(new THREE.MeshStandardMaterial(o)), X = q.ax === 'x';
  const wall = bright(mat({ map: wallTex({ wall: '#dcdad2', pat: 'panel' }, 2.75), roughness: .45 }), .16), floor = mat({ map: floorTex(['#c9c5ba']), roughness: .35, color: '#cfcfcf' }), ceil = mat({ color: '#e4e5e2', roughness: .8 }), stripe = { a: mat({ color: me.color, roughness: .45, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -12 }), b: mat({ color: it.color, roughness: .45, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -12 }) };
  const at = (mt, du, h, dv, u, yy, v, B2 = b) => { const [x, z] = toXZ(q, u, v); B2.box(mt, X ? du : dv, h, X ? dv : du, x, y + yy, z); }, face = (nu, nv) => Math.atan2(q.nx * nu + q.vx * nv, q.nz * nu + q.vz * nv);
  const slabs = [[0, L, -W / 2, W / 2], [L - W, L, W / 2, V - W], [L - W, D, V - W, V]]; // 不重疊的三段
  for (const [u0, u1, v0, v1] of slabs) { const u = (u0 + u1) / 2, v = (v0 + v1) / 2; at(floor, u1 - u0, .22, v1 - v0, u, -.11, v); at(ceil, u1 - u0, .08, v1 - v0, u, H + .04, v); at(M.voidc, u1 - u0 + .28, .14, v1 - v0 + .28, u, H + .16, v); at(M.voidc, u1 - u0 + .28, .12, v1 - v0 + .28, u, -.29, v); }
  // 牆：內側面在走道邊界上；踢腳與路線色帶前半段為本站、後半段為另一站
  const seg = (along, u0, u1, v0, v1, su, sv) => { const len = along === 'u' ? u1 - u0 : v1 - v0, u = (u0 + u1) / 2, v = (v0 + v1) / 2, T = (mt, t, h, off, yy) => along === 'u' ? at(mt, len, h, t, u, yy, v + sv * off) : at(mt, t, h, len, u + su * off, yy, v); T(wall, .14, H + .1, .07, (H + .1) / 2); T(M.dark, .02, .15, -.008, .075); T(v < MID ? stripe.a : stripe.b, .02, .22, -.008, 2.35); };
  const half = (u, v0, v1, su) => { for (const [a, c] of [[v0, Math.min(v1, MID)], [Math.max(v0, MID), v1]]) if (c - a > .01) seg('v', u, u, a, c, su, 0); };
  seg('u', .07, L, -W / 2, -W / 2, 0, -1); seg('u', .07, L - W, W / 2, W / 2, 0, 1); half(L, -W / 2, V - W, 1); half(L - W, W / 2, V, -1); seg('u', L, D, V - W, V - W, 0, -1); seg('u', L - W, D, V, V, 0, 1); seg('v', D, D, V - W, V, 1, 0);
  // 燈具、導盲帶
  const cu = L - W / 2; for (const [u, v, k] of [[1.6, 0, 0], [4.2, 0, 0], [cu, 0, 0], [cu, 3.1, 1], [cu, MID, 1], [cu, 2 * MID - 3.1, 1], [cu, 2 * MID, 0], [D - 4.2, 2 * MID, 0], [D - 1.6, 2 * MID, 0]]) k ? at(M.lamp, .3, .05, 1.7, u, H - .012, v) : at(M.lamp, 1.7, .05, .3, u, H - .012, v);
  at(M.tactile, cu - .15, .008, .3, (cu - .15) / 2, .004, 0); at(M.tactile, .3, .008, 2 * MID + .3, cu, .004, MID); at(M.tactile, D - cu - .15, .008, .3, (D + cu + .15) / 2, .004, 2 * MID);
  for (const e of [-1, 1]) at(M.steel, .24, H, .1, .02, H / 2, e * W / 2); at(M.steel, .24, .12, W + .1, .02, H + .02, 0);
  // 指標：中點兩面各指向前方的路線，入口上方指向通道
  const board = (tex, w, h, u, yy, v, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), own(new THREE.MeshBasicMaterial({ map: tex, color: '#e8e8e8', polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -36 }))), [x, z] = toXZ(q, u, v); m.position.set(x, y + yy, z); m.rotation.y = ry; g.add(m); };
  at(M.frame, 3.24, .4, .05, cu, 2.42, MID); board(signTex(me, it, '↑'), 3.2, .36, cu, 2.42, MID - .035, face(0, -1)); board(signTex(it, me, '↑'), 3.2, .36, cu, 2.42, MID + .035, face(0, 1)); for (const e of [-1.2, 1.2]) at(M.dark, .03, .16, .03, cu + e, H - .06, MID);
  at(M.frame, .05, .44, 3.66, -.09, H - .32, 0); board(signTex(me, it, '↑'), 3.6, .4, -.125, H - .32, 0, face(-1, 0));
  // 海報：與另一站的那一份對稱
  const ad = (k, u, v, nu, nv) => { const [x, z] = toXZ(q, u, v); put('ad' + k, x, y + 1.35, z, face(nu, nv)); }; ad(hash(code), L - .03, .2, -1, 0); ad(hash(to.code), L - W + .03, 2 * MID - .2, 1, 0); ad((hash(code) + 2) % 4, L - .03, 3.4, -1, 0); ad((hash(to.code) + 2) % 4, L - W + .03, 2 * MID - 3.4, 1, 0);
  // 走道裡站立的照明：不受外面日夜影響
  for (const [u, v] of [[cu, 0], [cu, 2 * MID]]) { const [x, z] = toXZ(q, u, v); p.cyl(M.steel, .2, .75, x + q.nx * 1.7 * (v ? -1 : 1) - q.vx * (v ? -1 : 1) * 1.7, y + .375, z + q.nz * 1.7 * (v ? -1 : 1) - q.vz * (v ? -1 : 1) * 1.7, 0, 0, 0, 20); }
}
