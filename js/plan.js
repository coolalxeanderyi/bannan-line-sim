// 車站樓層規劃：把官方剖面圖量到的樓層、樓梯、電扶梯、電梯、出口，排成可以走的立體平面。
// 型式：E 島式月台＋下方大廳、I 島式月台＋上方大廳、K 上下疊式島式（與他線同月台轉乘）、SK 上下疊式單側月台、
//       SO 側式月台＋天橋、SD 側式月台＋下方大廳、SU 地下側式月台＋上方大廳。U 為地下島式兩層，見 layout.js。
// 剖面圖沒有橫向尺寸，走道寬度與樓高為推定。
import { EXITS } from './exits.js';
import { PLAT as PL, EDGE, PX, TRACK_X, OPEN_X, CARS, CAR_LEN } from './data.js';

export const LANES = { // k：1 上行、-1 下行、0 樓梯
  B: [{ x: -1.62, w: 1, k: -1 }, { x: 0, w: 2, k: 0 }, { x: 1.62, w: 1, k: 1 }], C: [{ x: -1.27, w: 1, k: -1 }, { x: 0, w: 1.3, k: 0 }, { x: 1.27, w: 1, k: 1 }],
  E: [{ x: -.62, w: 1, k: -1 }, { x: .62, w: 1, k: 1 }], S: [{ x: 0, w: 2.5, k: 0 }], D: [{ x: -.62, w: 1.2, k: 0 }, { x: .66, w: 1, k: 1 }],
};
export const LHW = { B: 2.35, C: 2, E: 1.32, S: 1.42, D: 1.4 };
const SLOPE = 1.875;
const Z = f => (.5 - f) * 2 * (PL - 3);

export const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), uq = a => [...new Set(a.map(v => +v.toFixed(3)))].sort((p, q) => p - q);
export const inside = (R, x, z) => R.some(r => x >= r[0] && x <= r[1] && z >= r[2] && z <= r[3]);
// 多個矩形的聯集扣掉開口，切成不重疊的長條
export function cells(rects, holes = []) {
  const all = [...rects, ...holes], xs = uq(all.flatMap(r => [r[0], r[1]])), zs = uq(all.flatMap(r => [r[2], r[3]])), out = [];
  for (let i = 1; i < xs.length; i++) { let s = null; for (let j = 1; j <= zs.length; j++) { const x = (xs[i] + xs[i - 1]) / 2, z = (zs[j] + zs[j - 1]) / 2, ok = j < zs.length && inside(rects, x, z) && !inside(holes, x, z); if (ok && s == null) s = zs[j - 1]; if (!ok && s != null) { out.push([xs[i - 1], xs[i], s, zs[j - 1]]); s = null; } } }
  return out;
}
// 聯集的外框：ax 為法線軸，sg 為朝外方向
export function outline(rects) {
  const xs = uq(rects.flatMap(r => [r[0], r[1]])), zs = uq(rects.flatMap(r => [r[2], r[3]])), out = [], C = (i, j) => i > 0 && j > 0 && i < xs.length && j < zs.length && inside(rects, (xs[i] + xs[i - 1]) / 2, (zs[j] + zs[j - 1]) / 2);
  const run = (ax, P, Q, f) => P.forEach((p, i) => { let s = null, g = 0; for (let j = 1; j <= Q.length; j++) { const a = f(i, j), c = f(i + 1, j), sg = a === c ? 0 : a ? 1 : -1; if (s != null && sg !== g) { out.push({ ax, p, a: s, b: Q[j - 1], sg: g }); s = null; } if (sg && s == null) { s = Q[j - 1]; g = sg; } } });
  run('x', xs, zs, C); run('z', zs, xs, (i, j) => C(j, i)); return out;
}

// 同一直行上的樓梯與電梯彼此推開，至少留 gap 公尺
function spread(items, lim, gap = 2.6) {
  items.sort((a, b) => a.c - b.c);
  for (let k = 0; k < 60; k++) {
    for (let i = 1; i < items.length; i++) { const a = items[i - 1], b = items[i], o = a.c + a.h + gap - (b.c - b.h); if (o > 0) { a.c -= o / 2; b.c += o / 2; } }
    const n = items.length; if (n) { const a = items[0], b = items[n - 1]; if (a.c - a.h < -lim) a.c = a.h - lim; if (b.c + b.h > lim) b.c = lim - b.h; }
  }
}
export function plan(S) {
  const R = S.raw, ty = S.ty, P = { ty, F: [], K: [], V: [], G: [], E: [], T: {}, D: [], eq: [], lb: R.lb || ['', ''] }, q0 = S.i % 2 ? 1 : -1;
  const floor = (y, k, name, rects, h, wall) => P.F.push({ i: P.F.length, y, k, name, R: rects, h, wall }) - 1;
  const link = (t, x, lo, hi, c, q) => { const rise = P.F[hi].y - P.F[lo].y, run = rise * SLOPE; return { t, x, lo, hi, c, q, rise, run, h: run / 2, hw: LHW[t], lanes: LANES[t] }; };
  const place = list => list.forEach(l => { if (l.t) { l.zl = l.c - l.q * l.run / 2; l.zh = l.c + l.q * l.run / 2; l.a = Math.min(l.zl, l.zh); l.b = Math.max(l.zl, l.zh); P.K.push(l); } else P.V.push({ x: l.x, z: l.c, fs: l.fs }); });
  const lift = (x, fs, c) => ({ x, fs, c, h: 1.35 });
  // 樓梯方向：依圖面上下端位置，垂直畫法的則朝月台端部上行
  const dirOf = (ft, fb, up = 1) => Math.abs(ft - fb) > .02 ? Math.sign(Z(ft) - Z(fb)) : (Z(ft) >= 0 ? 1 : -1) * up;
  const names = R.ex || [];
  // 出口：分配到非付費區的牆面，v：1 往上、-1 往下、0 平面
  const XI = EXITS[S.code] || {}, acc = XI.acc?.split(' ');
  const exits = (f, [x0, x1, z0, z1], list, v, label, endSg) => {
    const slot = [], ze = endSg > 0 ? z1 : z0, D = z1 - z0, n = Math.max(1, Math.floor((D - .6) / 3.8)), w = x1 - x0, m = Math.max(1, Math.floor((w - .8) / 4));
    for (let i = 0; i < n; i++) { const z = ze - endSg * (2.3 + i * 3.8); slot.push(['x', 1, z], ['x', -1, z]); }
    for (let i = 0; i < m; i++) slot.push(['z', endSg, (x0 + x1) / 2 + (i - (m - 1) / 2) * 4]);
    const L = list.length ? list : [''], use = L.length <= 2 && m >= 1 ? [slot[slot.length - m], slot[0], slot[1]] : slot;
    const free = [...use]; L.slice(0, use.length).forEach((no, i) => { const sd = list.length > 1 && XI.sd?.[no], j = Math.max(0, free.findIndex(u => !sd || (u[0] === 'x' && u[1] === sd) || (u[0] === 'z' && x1 - x0 > 9 && free.length < 2))), [ax, sg, t] = free.splice(j, 1)[0]; P.E.push({ f, no, zh: XI.nm?.[no] || R.nm?.[no] || label, ax, sg, x: ax === 'x' ? (sg > 0 ? x1 : x0) : t, z: ax === 'x' ? t : ze, v, el: acc ? acc.includes(no || '0') : i === 0 }); });
  };
  const gate = (f, z, x0, x1, out) => P.G.push({ f, z, x0, x1, out });
  // 大廳兩端的閘門與出口：le、he 為低、高站號端的出口
  const hallEnds = (f, x0, x1, v) => {
    const rects = P.F[f].R, its = [...P.K.filter(k => k.lo === f || k.hi === f).map(k => [k.a, k.b]), ...P.V.filter(u => u.fs.includes(f)).map(u => [u.z - 1.3, u.z + 1.3])];
    const mid = 0, lo = names.filter(e => Z(e[1]) >= mid), hi = names.filter(e => Z(e[1]) < mid); let any = false;
    for (const [sg, list, lab] of [[1, lo, P.lb[0]], [-1, hi, P.lb[1]]]) {
      if (!list.length && (any || names.length)) continue; any = true;
      const ends = its.map(i => sg > 0 ? i[1] : -i[0]), edge = Math.max(...ends, 0), end = Math.max(...rects.map(r => sg > 0 ? r[3] : -r[2]));
      const zg = Math.min(edge + 4.5, end - 9), r = rects.find(r => (sg > 0 ? r[3] : -r[2]) === end);
      gate(f, sg * zg, r[0], r[1], sg); const z = [sg * (zg + 1.5), sg * end].sort((a, b) => a - b);
      exits(f, [r[0], r[1], z[0], z[1]], list.map(e => e[0]), v, lab, sg);
    }
  };
  const eqs = (f, zf = Z) => { for (const [k, l] of Object.entries(R.eq || {})) l.slice(0, 3).forEach(v => P.eq.push([k, f, zf(v)])); if (!R.eq?.lock?.length) P.eq.push(['lock', f, zf(.15)]); };
  const track = (d, x, y, px) => P.T[d] = { x, y, px };
  const uniq = a => a.filter((v, i) => a.findIndex(u => u.t === v.t && Math.abs(u.c - v.c) < .5 && u.x === v.x && u.lo === v.lo && u.hi === v.hi && !!u.fs === !!v.fs) === i);

  if (ty === 'E') { // ── 島式月台、大廳在下 ──
    const y = 1.1 - 6.2, hb = (R.hb?.length ? R.hb : [[0, 1]]).map(([a, b]) => { const u = (.5 - b) * 2 * (PL + 2), v = (.5 - a) * 2 * (PL + 2); return [-10.5, 10.5, u, v]; });
    floor(y, 'hall', '大廳層', hb, 3.9, 'theme'); floor(1.1, 'plat', '月台層', [[-PX, PX, -PL, PL]], 3.6, 'none');
    const L = uniq([...R.lk.filter(q => q[3] === 0 && q[4] === 1).map(q => link(q[0] === 'C' ? 'B' : q[0], 0, 0, 1, (Z(q[1]) + Z(q[2])) / 2, dirOf(q[1], q[2], -1))), ...R.lf.filter(v => v[1] === 0).map(v => lift(0, [0, 1], Z(v[0])))]);
    spread(L, PL - 7); place(L); track(1, TRACK_X, 0, -1); track(-1, -TRACK_X, 0, 1);
    for (const r of hb) { // 每段大廳各有自己的閘門
      const its = [...P.K.map(k => [k.a, k.b]), ...P.V.map(u => [u.z - 1.3, u.z + 1.3])].filter(i => i[1] > r[2] - 2 && i[0] < r[3] + 2); if (!its.length) continue;
      r[2] = Math.min(r[2], Math.min(...its.map(i => i[0])) - 3); r[3] = Math.max(r[3], Math.max(...its.map(i => i[1])) + 3);
    }
    for (let i = 1; i < hb.length; i++) { hb.sort((a, b) => a[2] - b[2]); if (hb[i][2] < hb[i - 1][3]) { hb[i - 1][3] = hb[i][3]; hb.splice(i--, 1); } } // 相連的合併
    for (const r of hb) {
      const inR = z => z >= r[2] - 3 && z <= r[3] + 3, its = [...P.K.map(k => [k.a, k.b]), ...P.V.map(u => [u.z - 1.3, u.z + 1.3])].filter(i => inR(i[0])), here = names.filter(e => inR(Z(e[1])) || hb.length === 1), lo = here.filter(e => Z(e[1]) >= (r[2] + r[3]) / 2), hi = here.filter(e => !lo.includes(e)); if (!here.length) lo.push(['', 0]); // 圖面未標出口編號的獨立大廳
      for (const [sg, list, lab] of [[1, lo, P.lb[0]], [-1, hi, P.lb[1]]]) {
        if (!list.length) continue; const edge = Math.max(...its.map(i => sg > 0 ? i[1] : -i[0]));
        if ((sg > 0 ? r[3] : -r[2]) < edge + 12) { if (sg > 0) r[3] = edge + 13; else r[2] = -edge - 13; }
        const end = sg > 0 ? r[3] : -r[2], zg = edge + 4; gate(0, sg * zg, r[0], r[1], sg); const z = [sg * (zg + 1.5), sg * end].sort((a, b) => a - b); exits(0, [r[0], r[1], ...z], list.map(e => e[0]), 0, lab, sg);
      }
    }
    eqs(0); P.gy = y - .1;
  } else if (ty === 'I' || ty === 'K') { // ── 島式、大廳在上（K：兩層月台）──
    const lv = { BR13: [4, 3, 2], BR14: [2, 1], BR16: [1, 0], Y07: [3, 1], O52: [3, 2, 1] }[S.code] || [4, 2, 1], K = ty === 'K', W = K ? 9.4 : 9;
    lv.forEach((l, i) => { const top = i === lv.length - 1, y = K ? [1.1, 7.5, 12.4][i] : 1.1 + i * (S.code === 'Y07' ? 9 : 4.8); if (!top && (i === 0 || K)) floor(y, 'plat', K ? (i ? '上層月台' : '下層月台') : '月台層', [[-PX, PX, -PL, PL]], 3.32, 'none'); else if (!top) floor(y, 'mid', '夾層', [[-7, 7, -PL + 2, PL - 2]], 3, 'theme'); else floor(y, 'hall', '穿堂層', [[-W, W, -PL - 1, PL + 1]], 3.1, 'theme'); });
    const at = l => lv.indexOf(l), xs = K ? [1.6, -1.6] : [0, 0];
    const L = uniq([...R.lk.filter(q => at(q[3]) >= 0 && at(q[4]) >= 0).map(q => { const hall = q[3] === lv[lv.length - 1], t = K ? (q[0] === 'S' ? 'S' : q[0] === 'E' ? 'E' : 'D') : q[0]; return link(t === 'S' && K ? 'S' : t, hall ? xs[0] : xs[1], at(q[4]), at(q[3]), (Z(q[1]) + Z(q[2])) / 2, dirOf(q[1], q[2])); }), ...R.lf.filter(v => at(v[1]) >= 0 && (at(v[2]) >= 0)).map(v => lift(0, lv.map((_, i) => i).filter(i => i >= at(v[2]) && i <= at(v[1])), Z(v[0])))]);
    if (!L.some(l => l.fs)) L.push(lift(0, lv.map((_, i) => i), 0));
    if (K || lv.length === 3) { // 兩直行各自排開，電梯同時佔用兩行
      const A = L.filter(l => l.fs || (K ? l.x > 0 : l.hi === 2)), B = L.filter(l => l.fs || (K ? l.x < 0 : l.hi === 1)); if (!K) for (const l of L) if (l.t) l.x = l.hi === 2 ? 1.9 : -1.9; if (!K) for (const l of L) if (l.t) { l.t = l.t === 'E' ? 'E' : 'D'; l.hw = LHW[l.t]; l.lanes = LANES[l.t]; }
      for (let k = 0; k < 6; k++) { spread(A, PL - 6); spread(B, PL - 6); }
    } else spread(L, PL - 6);
    place(L); if (K) { track(1, TRACK_X, 0, -1); track(-1, TRACK_X, 0, -1); P.T[S.code === 'O13' ? -1 : 1].y = 6.4; P.other = R.tr[0]; } else { track(1, TRACK_X, 0, -1); track(-1, -TRACK_X, 0, 1); }
    const top = P.F.length - 1, r = P.F[top].R[0], ext = Math.max(...P.K.filter(k => k.hi === top).map(k => Math.max(-k.a, k.b)), 0); if (r[3] < ext + 13) { r[3] = ext + 13; r[2] = -r[3]; }
    hallEnds(top, -W, W, S.code === 'BR16' ? -1 : 1); eqs(top); P.gy = S.code === 'BR16' ? -8 : null;
  } else if (ty === 'SK') { // ── 上下疊式單側月台 ──
    const x1 = 3.2 - EDGE, x0 = -9, up = 1.1 + 6.4, st = PL + 24, sx = Math.min(x1, .9), C = S.code, strip = { O03: 1, O13: 1, Y13: 0, Y14: 0 }[C]; let H, hall;
    if (C[0] === 'Y' && C === 'Y12') hall = floor(1.1 - 5.4, 'hall', '大廳層', [[-9.5, 7, -PL - 2, PL + 2]], 3.2, 'theme');
    const b = floor(1.1, 'plat', '下層月台', [[x0, x1, -PL, PL]], 3.32, 'back'), u = floor(up, 'plat', '上層月台', [[x0, x1, -PL, PL]], 3.4, 'back');
    if (C === 'O02' || C === 'BL06') hall = floor(up + 4.9, 'hall', '大廳層', [[-10, 6, -PL - 1, PL + 1]], 3.1, 'theme');
    const pass = C === 'O13' ? floor(up + 4.9, 'mid', '連通道層', [[x0, sx, PL + 1, st + 8]], 3, 'theme') : -1;
    const A = { O02: { 3: hall, 4: u, 5: b }, BL06: { 1: hall, 2: u, 3: b }, O03: { 1: u, 2: b }, O13: { 1: pass, 2: u, 4: b }, Y12: { 0: u, 1: b, 2: hall }, Y13: { 0: u, 1: b }, Y14: { 0: u, 1: b } }[C], ok = q => A[q[3]] != null && A[q[4]] != null && q[3] !== q[4];
    const L = uniq([...R.lk.filter(q => ok(q) && !(C === 'O13' && q[3] === 1)).map(q => { const lo = A[q[4]], hi = A[q[3]]; return link(q[0] === 'E' ? 'E' : q[0] === 'S' ? 'S' : 'C', lo === b && hi === u ? -6 : -2.1, lo, hi, clamp((Z(q[1]) + Z(q[2])) / 2, 14 - PL, PL - 14), dirOf(q[1], q[2])); })]);
    const fs = [hall, b, u].filter(v => v != null).sort((p, q) => P.F[p].y - P.F[q].y); L.push(lift(-7.2, fs, Z(R.lf.find(v => ok([0, 0, 0, v[1], v[2]]))?.[0] ?? .5)));
    const col = x => L.filter(l => l.fs || l.x === x); for (let k = 0; k < 6; k++) { spread(col(-6), PL - 6); spread(col(-2.1), PL - 6); } place(L);
    const T = 3.2; track(1, T, 0, -1); track(-1, T, 0, -1); P.T[C === 'O13' || C[0] === 'Y' ? -1 : 1].y = 6.4;
    if (strip != null) {
      H = strip ? u : b; P.F[H].R.push([x0, sx, PL, st]); P.F[H].strip = PL; gate(H, PL + 5, x0, sx, 1);
      if (C === 'O13') { const l = link('B', -4, H, pass, PL + 16.5, 1); place([l]); const lf = lift(-7.6, [H, pass], PL + 9.5); place([lf]); exits(pass, [x0, sx, l.zh + 1, st + 8], [], 1, '文化南北路', 1); } else exits(H, [x0, sx, PL + 7, st], [], strip ? 1 : -1, P.lb[0], 1);
      eqs(H, f => PL + 8 + f * 14);
    } else { hallEnds(hall, 0, 0, C === 'Y12' ? 0 : 1); eqs(hall); }
    P.gy = C[0] === 'Y' ? (C === 'Y12' ? -4.4 : -8) : null;
  } else { // ── 側式月台 ──
    const under = ty === 'SU', single = S.code === 'G03A', tx = under ? 4 : OPEN_X, e0 = tx + EDGE, W = 6.4, e1 = e0 + W, lx = e1 - 2.45, sides = single ? [-1] : [1, -1], pl = R.pl[0];
    const sd = R.sd || [], pick = (d, up) => sd.filter(q => q[1] === d && (up ? q[5] === pl && q[4] < pl : q[4] === pl && q[5] > pl)), rects = d => d > 0 ? [e0, e1] : [-e1, -e0], lim = PL - 8;
    track(1, tx, 0, 1); track(-1, -tx, 0, -1); if (single) { track(1, -tx, 0, -1); track(-1, -tx, 0, -1); }
    const lfAt = (d, f) => (R.sl || []).find(v => v[0] === d && v[1] > .06 && v[1] < .94)?.[1] ?? f, zs = f => Z(clamp(f, .16, .84));
    const plat = y => floor(y, 'plat', '月台層', sides.map(d => [...rects(d), -PL, PL]), 3.5, 'back');
    if (ty === 'SD') {
      const y = 1.1 - 5.7, h = floor(y, 'hall', '大廳層', [[-e1 - 1, e1 + 1, -PL, PL]], 3.1, 'theme'), p = plat(1.1); let mx = 0;
      for (const d of sides) { const q = pick(d, false)[0], c = zs(q && q[2] > .06 && q[2] < .94 ? q[2] : .42 + d * .06), L = [link('C', d * lx, h, p, clamp(c, -lim, 4), 1), lift(d * lx, [h, p], clamp(zs(lfAt(d, .6)), -lim, 4))]; spread(L, lim - 4); place(L); mx = Math.max(mx, ...L.map(l => l.c + l.h)); }
      const r = P.F[h].R[0]; r[3] = Math.max(PL, mx + 19); r[2] = Math.min(...P.K.map(k => k.a), ...P.V.map(v => v.z)) - 5; gate(h, mx + 4, r[0], r[1], 1); const v = R.nf.length > 2 ? -1 : 0; exits(h, [r[0], r[1], mx + 5.5, r[3]], names.map(e => e[0]), v, P.lb[0], 1); eqs(h, f => r[2] + 3 + f * (r[3] - r[2] - 6)); P.gy = v ? -9.4 : y - .1;
    } else if (ty === 'SO') {
      const p = plat(1.1), st = PL + 25, gd = CARS === 6 && S.raw.c[0] === 'R'; let zb = 0;
      P.F[p].strip = PL; const hs = (R.hs || [1]).filter(d => sides.includes(d));
      for (const d of hs) { const [a, b] = rects(d); P.F[p].R.push(d > 0 ? [a + .7, b + 3, PL, st] : [a - 3, b - .7, PL, st]); }
      if (!single) {
        const y = 6.1, fz = clamp(zs(sd.find(q => q[2] > .06 && q[2] < .94)?.[2] ?? .5), -lim + 14, lim - 14); zb = q0 * Math.min(Math.abs(fz), PL * .3);
        const B = floor(y, 'bridge', '天橋層', [[-e1, e1, zb - 1.9, zb + 1.9]], 3, 'glass');
        for (const d of sides) { const L = [link('C', d * lx, p, B, zb - 2 - 4.7, 1), lift(d * lx, [p, B], zb + 3.6)]; place(L); P.F[B].R.push(d > 0 ? [e1 - 4.7, e1, zb - 4, zb + 6.6] : [-e1, -e1 + 4.7, zb - 4, zb + 6.6]); }
      }
      const ex = names.map(e => e[0]), v = gd ? 0 : -1;
      hs.forEach((d, i) => { const r = P.F[p].R[sides.length + i]; gate(p, PL + 5, r[0], r[1], 1); const mine = hs.length === 1 ? ex : ex.filter((_, k) => k < Math.ceil(ex.length / 2) === (d === (R.lh || -1))); exits(p, [r[0], r[1], PL + 7, st], mine, v, P.lb[d === (R.lh || -1) ? 0 : 1], 1); });
      eqs(p, f => PL + 8 + f * 15); P.gy = gd ? -.4 : -8; P.single = single;
    } else { // SU
      const two = S.code === 'G02' || S.code === 'G03', hl = pl - 1, pa = two ? floor(-3.9, 'mid', '通道層', [[-e1, e1, -PL + 6, PL - 6]], 2.8, 'theme') : -1, p = plat(1.1), h = floor(5.9, 'hall', '大廳層', two ? sides.map(d => d > 0 ? [2, e1 + 1, -PL, PL] : [-e1 - 1, -2, -PL, PL]) : [[-e1 - 1, e1 + 1, -PL - 1, PL + 1]], 3.1, 'theme');
      for (const d of sides) {
        const L = sd.filter(q => q[1] === d && ((q[4] === hl && q[5] === pl) || (two && q[4] === pl && q[5] === pl + 2))).map(q => { const up = q[5] === pl; return link(q[0] === 'E' ? 'E' : 'C', d * lx, up ? p : pa, up ? h : p, zs((q[2] + q[3]) / 2), dirOf(q[2], q[3])); });
        if (!L.some(l => l.hi === h)) L.push(link('C', d * lx, p, h, -10, 1)); L.push(lift(d * lx, two ? [pa, p, h] : [p, h], zs(lfAt(d, .5)))); spread(L, PL - 7); place(L);
      }
      if (two) { const ex = names.map(e => e[0]); sides.forEach(d => { const r = P.F[h].R[d > 0 ? 0 : 1], left = d === R.lh, its = P.K.filter(k => k.hi === h && k.x * d > 0).map(k => k.b).concat(P.V.filter(v => v.x * d > 0).map(v => v.z + 1.3)), zg = Math.min(Math.max(...its) + 4, PL - 11); r[2] = Math.min(...P.K.filter(k => k.hi === h && k.x * d > 0).map(k => k.a), ...P.V.map(v => v.z)) - 6; gate(h, zg, r[0], r[1], 1); exits(h, [r[0], r[1], zg + 1.5, r[3]], [ex[left ? 0 : 1]], 1, P.lb[left ? 0 : 1], 1); }); }
      else hallEnds(h, 0, 0, 1);
      eqs(h); P.gy = under ? null : -8;
    }
  }
  // 同一組樓層只有單向電扶梯時，相鄰兩座一上一下
  const grp = {}; for (const k of P.K) (grp[[k.lo, k.hi]] ??= []).push(k);
  for (const l of Object.values(grp)) l.filter(k => k.t === 'D').sort((a, b) => a.c - b.c).forEach((k, i) => { if (i % 2) k.lanes = k.lanes.map(q => ({ ...q, k: -q.k })); });
  // 月台門所在邊緣：每個方向一條，K 型另一側為他線
  for (const d of [1, -1]) { const t = P.T[d]; const f = P.F.find(q => q.k === 'plat' && Math.abs(q.y - (t.y + 1.1)) < .1); P.D.push({ d, f: f.i, x: t.x + t.px * EDGE, y: f.y, px: t.px }); }
  if (P.single) P.D = [P.D.find(q => q.d === -1)]; // 單線：兩個方向共用同一座月台
  const g = P.G[0]; P.start = { f: g.f, x: (g.x0 + g.x1) / 2 + 1, z: g.z + g.out * 5, yaw: g.out > 0 ? 0 : Math.PI };
  P.half = Math.max(...P.F.flatMap(f => f.R.flatMap(r => [r[3], -r[2]]))) + 1;
  return P;
}
