import { STATIONS, GEO, TRACK_X, OPEN_X, TRAIN_LEN, CAR_LEN, LID, RUBBER } from './data.js';
import * as THREE from 'three';

const STEP = 2, TAIL = 700, lerp = (a, b, t) => a + (b - a) * t, ss = t => (t = Math.max(0, Math.min(1, t)), t * t * (3 - 2 * t));

// 路線中心線：取自 OpenStreetMap 的軌道，平滑後在各站拉直。s 為里程；軌道的左右偏移、高低與隧道／高架別隨里程變化。
export class Line {
  constructor() {
    // 1. 等距取樣並平滑
    const P = []; for (let i = 0; i < GEO.p.length; i += 2) P.push([GEO.p[i], -GEO.p[i + 1]]);
    const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const at = (Q, SS, s) => { let a = 0, b = SS.length - 1; if (s <= 0) return Q[0]; if (s >= SS[b]) return Q[b]; while (b - a > 1) { const m = (a + b) >> 1; SS[m] <= s ? a = m : b = m; } const t = (s - SS[a]) / (SS[b] - SS[a] || 1); return [lerp(Q[a][0], Q[b][0], t), lerp(Q[a][1], Q[b][1], t)]; };
    const D = 5, len = S.at(-1); let q = []; for (let s = 0; s <= len; s += D) q.push(at(P, S, s)); q.push(P.at(-1));
    for (let k = 0; k < 14; k++) q = q.map((p, i) => i < 2 || i > q.length - 3 ? p : [0, 1].map(j => (q[i - 2][j] + q[i - 1][j] * 2 + p[j] * 2 + q[i + 1][j] * 2 + q[i + 2][j]) / 8));
    // 兩端延伸尾軌
    const ext = (a, b, n) => { const d = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; return Array.from({ length: n }, (_, k) => [a[0] + (a[0] - b[0]) / d * D * (k + 1), a[1] + (a[1] - b[1]) / d * D * (k + 1)]); };
    const n0 = TAIL / D; q = [...ext(q[0], q[8], n0).reverse(), ...q, ...ext(q.at(-1), q.at(-9), n0)];
    // 2. 各站拉直：以站心與前後方向為準，站外 90 m 內漸變
    const st = GEO.s.map(s => n0 + s / D), half = STATIONS.map(s => s.plan.half2 + 6), src = q.map(p => [...p]);
    st.forEach((c, i) => {
      const H = half[i], g = k => { const f = Math.max(0, Math.min(src.length - 1.001, k)), a = Math.floor(f); return [lerp(src[a][0], src[a + 1][0], f - a), lerp(src[a][1], src[a + 1][1], f - a)]; };
      const o = g(c), a = g(c - H / D), b = g(c + H / D), l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], m = [(o[0] * 2 + a[0] + b[0]) / 4, (o[1] * 2 + a[1] + b[1]) / 4];
      const room = Math.min(90, ...[i - 1, i + 1].filter(j => st[j] != null).map(j => (Math.abs(st[j] - c) * D - H - half[j]) / 2 - 2));
      for (let k = Math.ceil(c - (H + room) / D); k <= c + (H + room) / D; k++) { if (!q[k]) continue; const d = (k - c) * D, w = 1 - ss((Math.abs(d) - H) / room); q[k] = [lerp(q[k][0], m[0] + t[0] * d, w), lerp(q[k][1], m[1] + t[1] * d, w)]; }
    });
    // 3. 依新曲線重算里程，2 m 一點
    const T = [0]; for (let i = 1; i < q.length; i++) T.push(T[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]));
    const sOf = k => { const a = Math.min(T.length - 2, Math.floor(k)); return lerp(T[a], T[a + 1], k - a); };
    this.length = T.at(-1); this.stationS = st.map(sOf); const N = this.N = Math.floor(this.length / STEP) + 1; this.xz = new Float64Array(N * 2);
    for (let i = 0; i < N; i++) { const p = at(q, T, i * STEP); this.xz[2 * i] = p[0]; this.xz[2 * i + 1] = p[1]; }
    // 4. 隧道 T、高架 B、平面 G：站區依站型，其餘依圖資；太短的片段併入前段
    const kd = this.kd = new Array(Math.ceil(this.length / 10) + 1);
    for (let i = 0, j = 0; i < kd.length; i++) { let k = 0; const s = i * 10; while (k < T.length - 2 && T[k + 1] < s) k++; const o = (k - n0) * D; while (j < S.length - 2 && S[j + 1] < o) j++; kd[i] = GEO.k[Math.min(GEO.k.length - 1, j)]; }
    STATIONS.forEach((x, i) => { const s = this.stationS[i], h = x.plan.half2 + 20; for (let k = Math.max(0, Math.floor((s - h) / 10)); k <= (s + h) / 10; k++) kd[k] = x.plan.env; if (i === 0) for (let k = 0; k * 10 < s; k++) kd[k] = x.plan.env; if (i === STATIONS.length - 1) for (let k = Math.floor(s / 10); k < kd.length; k++) kd[k] = x.plan.env; });
    for (let i = 0; i < kd.length;) { let j = i; while (j < kd.length && kd[j] === kd[i]) j++; if ((j - i) < 7 && i > 0 && !STATIONS.some((x, k) => Math.abs(this.stationS[k] - (i + j) * 5) < 120)) for (let k = i; k < j; k++) kd[k] = kd[i - 1]; i = j; }
    this.outdoor = kd.some(k => k !== 'T'); this.buildGround(); this.buildLimits();
  }
  kind(s) { return this.kd[Math.max(0, Math.min(this.kd.length - 1, Math.floor(s / 10)))]; }
  // 地面高度：隧道上方、平面、高架下方
  buildGround() {
    const k = this.kd, n = k.length, g = new Float32Array(n), dist = new Float32Array(n).fill(1e4); for (let i = 1; i < n; i++) dist[i] = k[i] === 'T' ? 0 : Math.min(dist[i - 1] + 10, 1e4); for (let i = n - 2; i >= 0; i--) if (k[i] !== 'T') dist[i] = Math.min(dist[i], dist[i + 1] + 10);
    for (let i = 0; i < n; i++) g[i] = k[i] === 'T' ? 6.6 : Math.max(k[i] === 'G' && dist[i] > 60 ? -.45 : -9, 6.6 - dist[i] * .065);
    const h = g.slice(); for (let i = 0; i < n; i++) { if (k[i] === 'T') continue; let a = 0, c = 0; for (let j = i - 8; j <= i + 8; j++) if (k[j] && k[j] !== 'T') { a += h[j]; c++; } g[i] = a / c; }
    STATIONS.forEach((x, i) => { if (x.plan.gy == null) return; const s = this.stationS[i], H = x.plan.half2 + 25; for (let j = Math.max(0, Math.floor((s - H - 100) / 10)); j <= (s + H + 100) / 10 && j < n; j++) if (k[j] !== 'T') { const w = 1 - ss((Math.abs(j * 10 - s) - H) / 90); g[j] = lerp(g[j], x.plan.gy, w); } });
    this.gd = g;
    // 雙線間距：隧道口處收窄，高架段並行
    const dt = new Float32Array(n).fill(1e4); for (let i = 1; i < n; i++) dt[i] = k[i] === 'T' ? Math.min(1e4, dt[i - 1] + 10) : 0; if (k[0] !== 'T') dt[0] = 0; for (let i = n - 2; i >= 0; i--) if (k[i] === 'T') dt[i] = Math.min(dt[i], dt[i + 1] + 10);
    this.hf = dt.map((d, i) => k[i] === 'T' ? lerp(3.2, TRACK_X, ss((d - 20) / 170)) : lerp(3.2, OPEN_X, ss((dist[i] - 20) / 110)));
  }
  ground(s) { const f = Math.max(0, Math.min(this.gd.length - 1.001, s / 10)), i = Math.floor(f); return this.kd[i] !== this.kd[i + 1] ? this.gd[Math.round(f)] : lerp(this.gd[i], this.gd[i + 1], f - i); }
  half(s) { const f = Math.max(0, Math.min(this.hf.length - 1.001, s / 10)), i = Math.floor(f); return lerp(this.hf[i], this.hf[i + 1], f - i); }
  seg(s) { const S = this.stationS; let a = 0, b = S.length - 1; if (s <= S[0]) return -1; if (s >= S[b]) return b; while (b - a > 1) { const m = (a + b) >> 1; S[m] <= s ? a = m : b = m; } return a; }
  // 軌道相對中心線的右向偏移與高度
  rel(s, dir) {
    const i = this.seg(s), S = this.stationS, X = j => STATIONS[j].plan.T[dir];
    if (i < 0) return [X(0).x, X(0).y]; if (i >= S.length - 1) { const t = X(S.length - 1); return [t.x, t.y]; }
    const a = S[i] + STATIONS[i].plan.half2, b = S[i + 1] - STATIONS[i + 1].plan.half2, A = X(i), B = X(i + 1); if (s <= a) return [A.x, A.y]; if (s >= b) return [B.x, B.y];
    const L = b - a, l = Math.min(150, L * .3), mid = dir * this.half(s), x = s - a < L / 2 ? lerp(A.x, mid, ss((s - a) / l)) : lerp(B.x, mid, ss((b - s) / l));
    const h = Math.min(240, L * .5 - l * .7), y = s - a < L / 2 ? A.y * (1 - ss((s - a - l * .7) / h)) : B.y * (1 - ss((b - s - l * .7) / h)); return [x, y];
  }
  height(s) {
    const i = this.seg(s), S = this.stationS; if (i < 0 || i >= S.length - 1) return 0; const a = S[i] + STATIONS[i].plan.half2 + 10, b = S[i + 1] - STATIONS[i + 1].plan.half2 - 10; if (s <= a || s >= b || this.sag(i) === false) return 0;
    return -Math.min(12, (b - a) * .01) * Math.sin(Math.PI * (s - a) / (b - a)) ** 2;
  }
  sag(i) { this.sg ??= []; return this.sg[i] ??= (() => { for (let s = this.stationS[i]; s < this.stationS[i + 1]; s += 10) if (this.kind(s) !== 'T') return false; return true; })(); }
  point(s, out = new THREE.Vector3()) {
    const f = Math.min(Math.max(s / STEP, 0), this.N - 1.001), i = Math.floor(f), t = f - i, a = this.xz;
    return out.set(lerp(a[2 * i], a[2 * i + 2], t), this.height(s), lerp(a[2 * i + 1], a[2 * i + 3], t));
  }
  tangent(s, out = new THREE.Vector3()) { const q = this.point(s - 2); return this.point(s + 2, out).sub(q).normalize(); }
  // 中心線往右 x、往上 y 的點
  at(s, x, y, out = new THREE.Vector3()) { const t = this.tangent(s); this.point(s, out); const k = x / Math.hypot(t.x, t.z); out.x -= t.z * k; out.z += t.x * k; out.y += y; return out; }
  track(s, dir, out) { const [x, y] = this.rel(s, dir); return this.at(s, x, y, out); }
  // 靠站時月台在列車的哪一側：-1 左、1 右
  side(i, dir) { return STATIONS[i].plan.T[dir].px * dir; }
  buildLimits() {
    const top = RUBBER || LID === 'Y' ? 70 : 80, n = Math.ceil(this.length / 10) + 1, raw = new Float32Array(n).fill(top), lo = LID[1] === '2' && LID !== 'O2' ? 25 : 35;
    for (let i = 3; i < n - 3; i++) { const a = this.tangent(i * 10 - 15), b = this.tangent(i * 10 + 15), ang = Math.acos(Math.min(1, a.x * b.x + a.z * b.z + a.y * b.y)), R = ang > 1e-4 ? 30 / ang : 1e6; raw[i] = Math.min(top, Math.max(lo, Math.floor(3.6 * Math.sqrt(R) / 5) * 5)); }
    for (const s of this.stationS) for (let i = Math.floor((s - 75) / 10); i <= (s + 75) / 10; i++) raw[i] = Math.min(raw[i], 65);
    const w = Math.ceil(TRAIN_LEN / 20); this.limits = raw.map((_, i) => { let m = 80; for (let j = Math.max(0, i - w); j <= Math.min(n - 1, i + w); j++) m = Math.min(m, raw[j]); return m; });
  }
  limit(s) { return this.limits[Math.min(this.limits.length - 1, Math.max(0, Math.round(s / 10)))]; }
  nearest(s) { let b = 0; this.stationS.forEach((q, i) => { if (Math.abs(q - s) < Math.abs(this.stationS[b] - s)) b = i; }); return b; }
  // 列車車頭停車點（以行進方向座標 u = dir*s 表示）
  stopU(i, dir) { return dir * this.stationS[i] + TRAIN_LEN / 2; }
}
