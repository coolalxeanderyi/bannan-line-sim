// 各站格局。樓梯、電扶梯、電梯、出口與設備的前後位置，量自臺北捷運公司「車站剖面相關位置圖」
// （web.metro.taipei/img/ALL/stationprofile），存於 js/lines/。數值為沿月台的比例：0 = 站號小的一端，1 = 站號大的一端。
// 剖面圖不含橫向位置與電扶梯台數，這兩項為推定。
// st：[型式, 月台端, 穿堂端]，B = 樓梯加兩側電扶梯，C = 樓梯加單側電扶梯（板橋站照片），相鄰兩座一上一下，E = 電扶梯，S = 樓梯；pay：閘門位置，null 表示該端沒有出口
import { STATIONS, PLAT, STATION_HALF, TRACK_X } from './data.js';
import { plan, outline } from './plan.js';
import { EXITS } from './exits.js';
import { findPass, walkTo, acrossTo } from './passage.js';
export const RUN = 9, LEN = 142, END = 73;
const Z = f => (.5 - f) * LEN;
const LANE = { B: [{ x: -1.62, w: 1, k: -1 }, { x: 0, w: 2, k: 0 }, { x: 1.62, w: 1, k: 1 }], C: [{ x: -.7, w: 2.1, k: 0 }, { x: 1.12, w: 1, k: 1 }], E: [{ x: -.62, w: 1, k: -1 }, { x: .62, w: 1, k: 1 }], S: [{ x: 0, w: 2.5, k: 0 }] }; // k：1 上行、-1 下行、0 樓梯
export const HW = { B: 2.35, C: 1.85, E: 1.32, S: 1.42 }, OPEN = 5.2;
const seek = (s, o) => { s.across = acrossTo(s.code); s.to = s.across ? null : walkTo(s.code); if (s.to) { s.pass = findPass(o); if (!s.pass) console.warn('找不到轉乘通道位置', s.code); } };
for (const s of STATIONS) {
  if (s.ty !== 'U') { // 其他站型由 plan.js 規劃
    s.plan = plan(s); const env = { K: 'T', SU: 'T' }[s.ty] || (s.ty === 'SK' ? (s.code[0] === 'Y' ? 'B' : 'T') : s.ty === 'I' ? (s.code === 'BR16' ? 'B' : 'T') : s.ty === 'SO' && /^R2[3-7]/.test(s.code) ? 'G' : 'B');
    s.plan.env = env; s.plan.half2 = s.ty === 'SK' ? PLAT + 26 : STATION_HALF; if (env === 'T') s.plan.gy = null; { const P = s.plan, O = P.F.map(f => outline(f.R)), T = [...new Set([P.T[1], P.T[-1]])]; seek(s, { F: P.F, E: P.E, K: P.K, V: P.V, G: P.G, T, edges: f => P.F[f].wall === 'none' ? [] : O[f], floors: P.F.map(f => f.i) }); } continue;
  }
  s.plan = { ty: 'U', env: 'T', half2: STATION_HALF, gy: null, T: { 1: { x: TRACK_X, y: 0, px: -1 }, '-1': { x: -TRACK_X, y: 0, px: 1 } } };
  const r = s.raw.r, L = s.lay = { info: r.info, wc: Z(r.wc), lock: Z(r.lock), aed: Z(r.aed), water: Z(r.water), lift: Z(r.lift), est: r.est };
  L.stairs = r.st.map(t => { const [, a, h] = t.split('.'), zf = Z(+('.' + a)), q = Math.sign(Z(+('.' + h)) - zf); return { t: t[0], zf, zh: zf + q * RUN, q, hw: HW[t[0]], lanes: LANE[t[0]] }; });
  [...L.stairs].filter(q => q.t === 'C').sort((a, b) => a.zf - b.zf).forEach((q, i) => { if (i % 2) q.lanes = q.lanes.map(l => ({ ...l, k: -l.k })); }); // 單側電扶梯的樓梯：相鄰兩座一上一下
  { const o = [...L.stairs].sort((a, b) => a.zf - b.zf); for (let k = 0; k < 4; k++) for (let i = 1; i < o.length; i++) { const a = o[i - 1], b = o[i], gap = Math.min(b.zf, b.zh) - Math.max(a.zf, a.zh); if (gap < 2.99) { const m = (3 - gap) / 2; a.zf -= m; a.zh -= m; b.zf += m; b.zh += m; } } } // 兩座樓梯之間至少留 3 m
  L.info = r.info.map(Z);
  L.gates = r.pay.map((f, i) => f == null ? null : { z: Z(f), out: i ? -1 : 1 }).filter(Boolean); // out：付費區外側的方向
  L.paid = [r.pay[1] == null ? -END : Z(r.pay[1]), r.pay[0] == null ? END : Z(r.pay[0])];
  // 穿堂層樓板開口：一般站僅樓梯口，挑高站連通兩座相對的樓梯
  const used = new Set((r.open || []).flat());
  L.holes = L.stairs.filter((_, i) => !used.has(i)).map(q => ({ a: Math.min(q.zf, q.zh), b: Math.max(q.zf, q.zh), hw: q.hw, st: [q] }));
  for (const [i, j] of r.open || []) { const A = L.stairs[i], B = L.stairs[j]; L.holes.push({ a: Math.min(A.zh, B.zh), b: Math.max(A.zh, B.zh), hw: OPEN, open: true, st: [A, B] }); }
  if (s.look.at && !r.open) { // 挑高中庭：樓板開口由樓梯下端往外延伸，遇到電梯、閘門或另一座樓梯為止
    const Q = [...L.stairs].sort((a, b) => a.zf - b.zf), done = new Set(), out = [];
    for (const t of Q) { if (done.has(t)) continue; done.add(t); const d = -t.q, past = z => (z - t.zf) * d > .5; let lim = d * 64, mate = null;
      for (const [z, m] of [[L.lift, 3.4], ...L.gates.map(g => [g.z, 5.5])]) if (past(z)) { const v = z - d * m; if ((lim - v) * d > 0) lim = v; }
      for (const u of Q) if (u !== t && past((u.zf + u.zh) / 2)) { const face = u.q === d, n = face ? u.zf : u.zh, v = face ? n : n - d * 4.5; if ((lim - v) * d > 0) { lim = v; mate = face && !done.has(u) ? u : null; } }
      const far = mate ? mate.zh : lim, ok = (far - t.zf) * d > 3; if (mate && ok) done.add(mate); const e = ok ? far : t.zf; out.push({ a: Math.min(t.zh, e), b: Math.max(t.zh, e), hw: ok ? OPEN : t.hw, open: ok, st: ok && mate ? [t, mate] : [t] }); }
    L.holes = out;
  }
  L.holes.sort((x, y) => x.a - y.a);
  { const room = d => Math.min(...[...L.stairs.flatMap(k => [k.zf, k.zh]), ...L.holes.flatMap(h => [h.a, h.b]), ...L.gates.map(k => k.z), d * 71].map(z => (z - L.lift) * d).filter(v => v > 0)); L.liftQ = room(1) >= room(-1) ? 1 : -1; } // 電梯門開向較寬敞的一側
  const X = EXITS[s.code] || {}, acc = X.acc?.split(' '); let side = 1; L.exits = Object.entries(r.ex).map(([no, f]) => { const z = Z(f), end = f < .02 ? 1 : f > .98 ? -1 : 0; return { no, zh: X.nm?.[no] || s.raw.nm?.[no] || s.raw.lb?.[r.pay[1] != null && f > r.pay[1] ? 1 : 0] || '', el: acc ? acc.includes(no) : r.el.map(String).includes(no), z, end, f }; }).sort((a, b) => a.f - b.f);
  // 出口在哪一側依官方座標；沒有資料的左右交錯。同側太近就移到另一側
  for (const e of L.exits) if (!e.end) { const near = d => L.exits.some(q => q !== e && q.side === d && Math.abs(q.z - e.z) < 4); e.side = X.sd?.[e.no] || side; if (near(e.side) && !near(-e.side)) e.side *= -1; side = -e.side; }
  { const F = [{ y: 5.9, k: 'hall', R: [[-9.64, 9.64, -END, END]] }];
    seek(s, { F, E: L.exits.filter(e => !e.end).map(e => ({ f: 0, ax: 'x', sg: e.side, x: e.side * 9.64, z: e.z })), K: L.holes.map(h => ({ lo: -1, hi: 0, x: 0, hw: h.hw, a: h.a, b: h.b })), V: [{ fs: [0], x: 0, z: L.lift }], G: L.gates.map(g => ({ f: 0, z: g.z, x0: -9.7, x1: 9.7, out: g.out })), T: [], edges: () => [-1, 1].map(sg => ({ ax: 'x', p: sg * 9.64, a: -END, b: END, sg })), floors: [0] }); }
  s.exits = { lo: L.exits.filter(e => r.pay[0] != null && e.f < r.pay[0]), hi: L.exits.filter(e => r.pay[1] != null && e.f > r.pay[1]) };
}
// 月台或穿堂層某點是否淨空（r 為半徑）
export const clearP = (L, z, r = 1) => Math.abs(z - L.lift) > 1.3 + r && L.stairs.every(q => z < Math.min(q.zf, q.zh) - r || z > Math.max(q.zf, q.zh) + r);
export const clearC = (L, z, r = 1) => Math.abs(z - L.lift) > 1.3 + r && L.holes.every(h => z < h.a - r || z > h.b + r) && L.gates.every(g => Math.abs(z - g.z) > 1 + r);
export const holeAt = (L, z, r = 0) => L.holes.find(h => z > h.a - r && z < h.b + r);
export const laneAt = (q, x) => q.lanes.reduce((a, l) => Math.abs(l.x - x) < Math.abs(a.x - x) ? l : a);
