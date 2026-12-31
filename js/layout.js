// 各站格局。樓梯、電扶梯、電梯、出口與設備的前後位置，量自臺北捷運公司「車站剖面相關位置圖」
// （web.metro.taipei/img/ALL/stationprofile）。數值為沿月台的比例：0 = 頂埔端，1 = 南港展覽館端。
// 剖面圖不含橫向位置與電扶梯台數，這兩項為推定。
// st：[型式, 月台端, 穿堂端]，B = 樓梯加兩側電扶梯，C = 樓梯加單側電扶梯（板橋站照片），E = 電扶梯，S = 樓梯；pay：閘門位置，null 表示該端沒有出口
import { STATIONS } from './data.js';
export const RUN = 9, LEN = 142, END = 73;
const R = {
  BL01: { st: ['B.138.192', 'S.306.265', 'E.423.476', 'E.652.600'], lift: .363, pay: [.115, .70], ex: { 2: 0, 1: .05, 3: .76, 4: .9 }, el: [1, 3, 4], info: [.135, .73], wc: .77, lock: .78, aed: .66, water: .82 },
  BL02: { st: ['E.431.359', 'S.476.532', 'S.617.561', 'E.663.735'], lift: .301, pay: [.25, .80], ex: { 2: .052, 1: .144, 3: .90, 4: 1 }, el: [1, 2], info: [.268], wc: .204, lock: .18, aed: .36, water: .19, open: [[0, 1], [2, 3]] },
  BL03: { st: ['B.393.321', 'B.663.590'], lift: .504, pay: [.27, .86], ex: { 2: .05, 1: .21, 3: .935 }, el: [1], info: [.25], wc: .61, lock: .09, aed: .44, water: .17 },
  BL04: { st: ['B.125.208', 'E.352.435'], lift: .275, pay: [null, .55], ex: { 1: .668, 2: .75, 3: .903 }, el: [2], info: [.52], wc: .15, lock: .8, aed: .465, water: .5 },
  BL05: { st: ['E.450.364', 'B.680.594'], lift: .52, pay: [.31, null], ex: { 2: .07, 1: .16, 3: .25 }, el: [3], info: [.33], wc: .62, lock: .2, aed: .38, water: .13 },
  BL06: { st: ['B.604.540', 'B.640.704'], lift: .435, pay: [.39, .755], ex: { 1: .33, 3: .80, 2: .89 }, el: [1], info: [.504], wc: .41, lock: .92, aed: .58, water: .46 },
  BL07: { st: ['C.195.260', 'C.397.330', 'C.462.527', 'C.715.650'], lift: .589, pay: [.165, .755], ex: { 1: .06, 2: .12, 3: .81, '3A': .88 }, el: [3], info: [.65], wc: .93, lock: .7, aed: .536, water: .68 },
  BL08: { st: ['E.424.352', 'S.515.577', 'B.625.692'], lift: .822, pay: [.305, .855], ex: { 2: .05, 1: .13, 3: .23, 4: .90, 5: .97 }, el: [4, 5], info: [.84], wc: .78, lock: .57, aed: .72, water: .8, open: [[0, 1]] },
  BL09: { st: ['E.515.440', 'S.558.614', 'S.690.633', 'E.738.815'], lift: .386, pay: [.335, .86], ex: { 3: .03, 2: .14, 1: .21, 4: .28, 6: .92, 5: 1 }, el: [3], info: [.36], wc: .30, lock: .10, aed: .625, water: .32, open: [[0, 1], [2, 3]] },
  BL10: { st: ['E.366.440', 'B.660.587', 'S.795.855'], lift: .525, pay: [.33, .895], ex: { 1: .12, 2: .2, 3: .965 }, el: [1, 2], info: [.31], wc: .40, lock: .17, aed: .354, water: .15 },
  BL11: { st: ['E.130.197', 'B.285.352', 'E.692.625', 'E.866.798'], lift: .50, pay: [.105, .89], ex: { 2: 0, 3: .035, 1: .075, 4: .92, 6: .955, 5: 1 }, el: [4, 6], info: [.56], wc: .45, lock: .84, aed: .40, water: .73 },
  BL12: { st: ['B.400.336', 'B.600.664'], lift: .51, pay: [.24, .76], ex: { M4: .06, M5: .13, M6: .2, M3: .81, M7: .88, M8: .95 }, el: ['M4', 'M6', 'M8'], info: [.27, .73], wc: .35, lock: .1, aed: .45, water: .4, est: 1 },
  BL13: { st: ['E.525.450', 'S.555.610', 'S.683.628', 'E.712.780'], lift: .227, pay: [.19, .82], ex: { 2: .02, 1: .08, 3: .15, 4: .86, 5: .92, 6: .98 }, el: [3], info: [.21], wc: .05, lock: .18, aed: .27, water: .12 },
  BL14: { st: ['E.368.302', 'S.450.388', 'S.545.609', 'E.627.692'], lift: .497, pay: [.265, .725], ex: { 1: .05, 2: .11, 5: .21, 7: .77, 6: .82, 4: .88, 3: .96 }, el: [2, 3], info: [.24, .75], wc: .02, lock: .79, aed: .345, water: .14 },
  BL15: { st: ['B.536.468', 'E.623.556', 'B.690.756'], lift: .276, pay: [.235, .79], ex: { 1: .03, 2: .12, 5: .83, 3: .90, 4: .97 }, el: [2], info: [.21, .775], wc: .36, lock: .08, aed: .58, water: .25 },
  BL16: { st: ['E.255.182', 'S.285.342', 'S.414.357', 'B.442.512'], lift: .585, pay: [.145, .66], ex: { 8: 0, 6: .035, 7: .07, 5: .105, 1: .72, 4: .78, 2: .87, 3: .95 }, el: [2], info: [.64], wc: .83, lock: .13, aed: .54, water: .69 },
  BL17: { st: ['E.278.205', 'S.331.388', 'S.460.403', 'B.507.580'], lift: .626, pay: [.16, .675], ex: { 1: .02, 2: .08, 3: .73, 4: .80, 5: .93 }, el: [4, 5], info: [.70], wc: .98, lock: .12, aed: .58, water: .82 },
  BL18: { st: ['B.475.402', 'B.657.730'], lift: .337, pay: [.295, .78], ex: { 2: .06, 1: .16, 3: .90, 4: 1 }, el: [2], info: [.265, .80], wc: .20, lock: .67, aed: .75, water: .22, open: [[0, 1]] },
  BL19: { st: ['E.309.237', 'S.364.420', 'S.492.436', 'B.548.620'], lift: .677, pay: [.195, .72], ex: { 1: .05, 2: .13, 3: .775, 4: .84, 5: .94 }, el: [5], info: [.74], wc: .88, lock: .81, aed: .60, water: .80 },
  BL20: { st: ['E.309.237', 'S.340.397', 'S.469.412', 'B.500.572'], lift: .625, pay: [.195, .685], ex: { 2: .05, 1: .14, 4: .78, 3: .88 }, el: [3], info: [.66], wc: .83, lock: .17, aed: .53, water: .73 },
  BL21: { st: ['B.235.300', 'E.745.680'], lift: .52, pay: [.175, .80], ex: { 1: .02, 2: .12, 3: .88, 4: .97 }, el: [4], info: [.2, .75], wc: .49, lock: .36, aed: .69, water: .85 },
  BL22: { st: ['E.240.308', 'S.375.435', 'E.800.732'], lift: .644, pay: [.205, .835], ex: { 1: .05, '1A': .15, '2A': .88, 2: .96 }, el: [2], info: [.76], wc: .42, lock: .92, aed: .415, water: .78 },
  BL23: { st: ['B.150.215', 'E.278.345', 'S.660.602', 'E.840.775'], lift: .495, pay: [.12, .865], ex: { 5: 0, 1: .03, 2: .06, '2A': .09, 6: .895, 3: .925, 4: .955, 7: 1 }, el: [1, '2A', 5], info: [.247], wc: .37, lock: .165, aed: .30, water: .9 },
};
const Z = f => (.5 - f) * LEN;
const LANE = { B: [{ x: -1.62, w: 1, k: -1 }, { x: 0, w: 2, k: 0 }, { x: 1.62, w: 1, k: 1 }], C: [{ x: -.7, w: 2.1, k: 0 }, { x: 1.12, w: 1, k: 1 }], E: [{ x: -.62, w: 1, k: -1 }, { x: .62, w: 1, k: 1 }], S: [{ x: 0, w: 2.5, k: 0 }] }; // k：1 上行、-1 下行、0 樓梯
export const HW = { B: 2.35, C: 1.85, E: 1.32, S: 1.42 }, OPEN = 5.2;
for (const s of STATIONS) {
  const r = R[s.code], L = s.lay = { info: r.info, wc: Z(r.wc), lock: Z(r.lock), aed: Z(r.aed), water: Z(r.water), lift: Z(r.lift), est: r.est };
  L.stairs = r.st.map(t => { const [, a, h] = t.split('.'), zf = Z(+('.' + a)), q = Math.sign(Z(+('.' + h)) - zf); return { t: t[0], zf, zh: zf + q * RUN, q, hw: HW[t[0]], lanes: LANE[t[0]] }; });
  { const o = [...L.stairs].sort((a, b) => a.zf - b.zf); for (let k = 0; k < 4; k++) for (let i = 1; i < o.length; i++) { const a = o[i - 1], b = o[i], gap = Math.min(b.zf, b.zh) - Math.max(a.zf, a.zh); if (gap < 2.99) { const m = (3 - gap) / 2; a.zf -= m; a.zh -= m; b.zf += m; b.zh += m; } } } // 兩座樓梯之間至少留 3 m
  L.info = r.info.map(Z);
  L.gates = r.pay.map((f, i) => f == null ? null : { z: Z(f), out: i ? -1 : 1 }).filter(Boolean); // out：付費區外側的方向
  L.paid = [r.pay[1] == null ? -END : Z(r.pay[1]), r.pay[0] == null ? END : Z(r.pay[0])];
  // 穿堂層樓板開口：一般站僅樓梯口，挑高站連通兩座相對的樓梯
  const used = new Set((r.open || []).flat());
  L.holes = L.stairs.filter((_, i) => !used.has(i)).map(q => ({ a: Math.min(q.zf, q.zh), b: Math.max(q.zf, q.zh), hw: q.hw, st: [q] }));
  for (const [i, j] of r.open || []) { const A = L.stairs[i], B = L.stairs[j]; L.holes.push({ a: Math.min(A.zh, B.zh), b: Math.max(A.zh, B.zh), hw: OPEN, open: true, st: [A, B] }); }
  L.holes.sort((x, y) => x.a - y.a);
  { const room = d => Math.min(...[...L.stairs.flatMap(k => [k.zf, k.zh]), ...L.holes.flatMap(h => [h.a, h.b]), ...L.gates.map(k => k.z), d * 71].map(z => (z - L.lift) * d).filter(v => v > 0)); L.liftQ = room(1) >= room(-1) ? 1 : -1; } // 電梯門開向較寬敞的一側
  const name = Object.fromEntries([...s.exits.lo, ...s.exits.hi].map(e => [e.no, e.zh])), first = L.stairs[0].zf;
  let side = 1; L.exits = Object.entries(r.ex).map(([no, f]) => { const z = Z(f), end = f < .02 ? 1 : f > .98 ? -1 : 0; return { no, zh: name[no] || '', el: r.el.map(String).includes(no), z, end, f }; }).sort((a, b) => a.f - b.f);
  for (const e of L.exits) if (!e.end) { e.side = side; side *= -1; }
  s.exits = { lo: L.exits.filter(e => r.pay[0] != null && e.f < r.pay[0]), hi: L.exits.filter(e => r.pay[1] != null && e.f > r.pay[1]) };
}
// 月台或穿堂層某點是否淨空（r 為半徑）
export const clearP = (L, z, r = 1) => Math.abs(z - L.lift) > 1.3 + r && L.stairs.every(q => z < Math.min(q.zf, q.zh) - r || z > Math.max(q.zf, q.zh) + r);
export const clearC = (L, z, r = 1) => Math.abs(z - L.lift) > 1.3 + r && L.holes.every(h => z < h.a - r || z > h.b + r) && L.gates.every(g => Math.abs(z - g.z) > 1 + r);
export const holeAt = (L, z, r = 0) => L.holes.find(h => z > h.a - r && z < h.b + r);
export const laneAt = (q, x) => q.lanes.reduce((a, l) => Math.abs(l.x - x) < Math.abs(a.x - x) ? l : a);
