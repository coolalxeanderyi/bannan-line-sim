import { STATIONS, TRACK_X, TRAIN_LEN } from './data.js';
import * as THREE from 'three';

const STEP = 2, TAIL = 700, HALF = 85;

// 路線中心線：每站前後為直線，站間以貝茲曲線相接，兩端各有尾軌。
export class Line {
  constructor() {
    const lat0 = 25.03, lon0 = 121.52, k = 111320;
    const P = STATIONS.map(s => new THREE.Vector2((s.lon - lon0) * k * Math.cos(lat0 * Math.PI / 180), -(s.lat - lat0) * 110850));
    const n = P.length;
    const dirs = P.map((p, i) => {
      const a = i ? p.clone().sub(P[i - 1]).normalize() : null, b = i < n - 1 ? P[i + 1].clone().sub(p).normalize() : null;
      return a && b ? a.add(b).normalize() : (a || b);
    });
    const raw = [P[0].clone().addScaledVector(dirs[0], -TAIL)];
    const mark = [];
    for (let i = 0; i < n; i++) {
      raw.push(P[i].clone().addScaledVector(dirs[i], -HALF));
      mark.push(raw.length); raw.push(P[i].clone());
      const a = P[i].clone().addScaledVector(dirs[i], HALF); raw.push(a);
      if (i < n - 1) {
        const d = P[i + 1].clone().addScaledVector(dirs[i + 1], -HALF), h = a.distanceTo(d) * 0.36;
        const b = a.clone().addScaledVector(dirs[i], h), c = d.clone().addScaledVector(dirs[i + 1], -h);
        for (let j = 1; j < 400; j++) {
          const t = j / 400, u = 1 - t;
          raw.push(new THREE.Vector2(
            u * u * u * a.x + 3 * u * u * t * b.x + 3 * u * t * t * c.x + t * t * t * d.x,
            u * u * u * a.y + 3 * u * u * t * b.y + 3 * u * t * t * c.y + t * t * t * d.y));
        }
      }
    }
    raw.push(P[n - 1].clone().addScaledVector(dirs[n - 1], TAIL));
    const S = [0];
    for (let i = 1; i < raw.length; i++) S.push(S[i - 1] + raw[i].distanceTo(raw[i - 1]));
    this.length = S[S.length - 1];
    this.stationS = mark.map(m => S[m]);
    const N = Math.floor(this.length / STEP) + 1;
    this.xz = new Float64Array(N * 2); this.N = N;
    for (let i = 0, j = 0; i < N; i++) {
      const s = i * STEP;
      while (j < S.length - 2 && S[j + 1] < s) j++;
      const t = (s - S[j]) / (S[j + 1] - S[j]);
      this.xz[2 * i] = raw[j].x + (raw[j + 1].x - raw[j].x) * t;
      this.xz[2 * i + 1] = raw[j].y + (raw[j + 1].y - raw[j].y) * t;
    }
    this.buildLimits();
  }
  height(s) {
    const S = this.stationS;
    if (s <= S[0] || s >= S[S.length - 1]) return 0;
    let i = 0; while (S[i + 1] < s) i++;
    const a = S[i] + HALF, b = S[i + 1] - HALF;
    if (s <= a || s >= b) return 0;
    return -Math.min(14, (b - a) * 0.01) * Math.sin(Math.PI * (s - a) / (b - a)) ** 2;
  }
  point(s, out = new THREE.Vector3()) {
    const f = Math.min(Math.max(s / STEP, 0), this.N - 1.001), i = Math.floor(f), t = f - i, a = this.xz;
    return out.set(a[2 * i] + (a[2 * i + 2] - a[2 * i]) * t, this.height(s), a[2 * i + 1] + (a[2 * i + 3] - a[2 * i + 1]) * t);
  }
  tangent(s, out = new THREE.Vector3()) {
    const q = this.point(s - 2);
    return this.point(s + 2, out).sub(q).normalize();
  }
  // 指定方向的軌道上的點
  track(s, dir, out = new THREE.Vector3()) {
    const t = this.tangent(s); this.point(s, out);
    const k = TRACK_X * dir / Math.hypot(t.x, t.z);
    out.x += -t.z * k; out.z += t.x * k;
    return out;
  }
  buildLimits() {
    const n = Math.ceil(this.length / 10) + 1, raw = new Float32Array(n).fill(80);
    for (let i = 3; i < n - 3; i++) {
      const a = this.tangent(i * 10 - 15), b = this.tangent(i * 10 + 15);
      const ang = Math.acos(Math.min(1, a.x * b.x + a.z * b.z + a.y * b.y));
      const R = ang > 1e-4 ? 30 / ang : 1e6;
      raw[i] = Math.min(80, Math.max(35, Math.floor(3.6 * Math.sqrt(1.0 * R) / 5) * 5));
    }
    for (const s of this.stationS) for (let i = Math.floor((s - 75) / 10); i <= (s + 75) / 10; i++) raw[i] = Math.min(raw[i], 65);
    this.limits = raw.map((_, i) => { let m = 80; for (let j = Math.max(0, i - 7); j <= Math.min(n - 1, i + 7); j++) m = Math.min(m, raw[j]); return m; });
  }
  limit(s) { return this.limits[Math.min(this.limits.length - 1, Math.max(0, Math.round(s / 10)))]; }
  nearest(s) { let b = 0; this.stationS.forEach((q, i) => { if (Math.abs(q - s) < Math.abs(this.stationS[b] - s)) b = i; }); return b; }
  // 列車車頭停車點（以行進方向座標 u = dir*s 表示）
  stopU(i, dir) { return dir * this.stationS[i] + TRAIN_LEN / 2; }
}
