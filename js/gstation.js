// 通用車站：依 plan.js 的樓層平面，產生島式、側式、上下疊式、高架與平面各型車站，並負責站內行走判定。
import * as THREE from 'three';
import { Batch, box, canvasTex, dispose, own, badge, chips, fit, roundRect, FONT, EN, person } from './kit.js';
import { dec, decal, place, railGeo, stepGeo, edgeGeo, exitDecal, routeDecal } from './details.js';
import { Lift } from './lift.js';
import { STATIONS, PLAT as PL, DOORS_Z, CARS, DOOR_Z, LINE_COLOR, LINE_TEXT, LINE_PRE, LINE_ZH, LINE, RUBBER, LID, TRANSFERS, DARK_TEXT, terminal } from './data.js';
import { sign, creamBand } from './world.js';
import { drawBoard, rel, flow, METRO, passItem, lineEn } from './guide.js';
import { clamp, uq, inside, cells, outline } from './plan.js';
import { W as PW, H as PH, buildPass, passWalk } from './passage.js';
import { bright, ceilFiller, lamps, roof, roofY, wallTex, floorTex } from './surface.js';

const D3 = new THREE.Object3D(); D3.rotation.order = 'YXZ';
const EW = 2.9, EH = 2.55;
export class GStation {
  constructor(M, line, i) {
    this.generic = true; this.M = M; this.i = i; const S = this.S = STATIONS[i], L = S.look, P = this.P = S.plan, g = this.group = new THREE.Group(), b = new Batch(), p = new Batch();
    const s = line.stationS[i], t = line.tangent(s); line.point(s, g.position); g.rotation.y = Math.atan2(-t.x, -t.z);
    const mat = o => own(new THREE.MeshStandardMaterial(o)), H0 = L.hall;
    this.out = P.env !== 'T'; this.full = L.full ?? (RUBBER || (LID === 'Y' && !this.out)); this.blocks = []; this.lists = {}; this.maps = []; this.routes = []; this.taken = S.pass && S.pass.ax === 'x' ? [[S.pass.f, S.pass.p, S.pass.t, PW / 2 + .2]] : [];
    const m = this.m = { theme: bright(mat({ map: wallTex(L, 2.9), roughness: .42, metalness: .05 }), .14), hall: bright(mat({ map: wallTex({ wall: H0[0], pat: H0[1], alt: H0[2] }, 3.1), roughness: .42, metalness: .05 }), .16), psd: L.psd ? mat({ color: L.psd, roughness: .4, metalness: .15 }) : M.steel, ring: L.col[2] ? mat({ color: L.col[2], roughness: .5 }) : M.blue, fr: L.fr ? mat({ color: L.fr, roughness: .45, metalness: .2 }) : M.steel, floor: mat({ map: floorTex(L.floor), roughness: .3, color: '#cfcfcf' }), col: mat({ color: L.col[1], roughness: L.col[0] === 'steel' ? .25 : .5, metalness: L.col[0] === 'steel' ? .7 : 0 }) };
    m.inner = L.col[0] === 'steel' ? m.col : mat({ color: L.col[1] === '#ccc' ? '#d5d8d8' : L.col[1], roughness: .45 });
    const cf = {}; this.fill = (f, ...a) => { const F = P.F[f], k = F.k !== 'plat' ? (L.hc ? 'hc' : 'ceil') : L.cu && P.F.some(q => q.k === 'plat' && q.y < F.y) ? 'cu' : 'ceil'; cf[k] ??= ceilFiller(b, L[k], mat); if (a.length) cf[k](...a); return cf[k]; };
    this.mat = mat; this.b = b; this.p = p; this.edges = P.F.map(f => outline(f.R));
    this.other = P.other ? TRANSFERS[P.other] : null;
    this.floors(); this.walls(); P.K.forEach((k, j) => this.link(k, j)); this.lifts = P.V.map(v => this.lift1(v));
    if (S.pass) buildPass(M, g, b, p, S.pass, S.code, S.to, (...a) => this.put(...a)); this.tracks(); this.doorsBuild(); P.G.forEach(q => this.gate(q)); P.E.forEach(e => this.exit(e)); this.furnish(); this.escalators(); this.signs();
    b.build(g); const props = p.build(); props.traverse(o => o.castShadow = o.isMesh); g.add(props);
    for (const [k, l] of Object.entries(this.lists)) place(g, dec[k](), l); place(g, this.mapDecal(), this.maps); place(g, routeDecal(), this.routes);
    this.people(); g.traverse(o => { if (o.isMesh && o.material.isMeshStandardMaterial && !o.material.transparent) o.receiveShadow = true; }); g.updateMatrixWorld(true);
  }
  put(k, ...a) { (this.lists[k] ??= []).push(a); }
  block(f, x, z, w, d) { this.blocks.push([f, x - w / 2, x + w / 2, z - d / 2, z + d / 2]); }
  top(f) { const F = this.P.F[f]; return F.y + F.h; }
  // 天花板或造型屋頂在該點的高度
  over(f, x, z) { const r = this.arched?.[f]?.find(r => x > r[0] && x < r[1] && z > r[2] && z < r[3]); return r ? roofY(this.S.look.roof[0], r[0], r[1], this.top(f), x) + .1 : this.top(f) + .05; }
  // 樓層 f 的樓板開口：樓梯與電梯從下方穿過之處
  holes(f, below = true) { const { K, V, F } = this.P, y = F[f].y, o = []; for (const k of K) { const lo = F[k.lo].y, hi = F[k.hi].y; if (below ? lo < y && hi >= y : lo <= y && hi > y) o.push([k.x - k.hw, k.x + k.hw, k.a, k.b]); } for (const v of V) { const ys = v.fs.map(q => F[q].y), lo = Math.min(...ys), hi = Math.max(...ys); if (below ? lo < y && hi >= y : lo <= y && hi > y) o.push([v.x - 1, v.x + 1, v.z - 1, v.z + 1]); } return o; }
  // 樓層 f 的正上方是否有另一層
  above(f) { const { F } = this.P, y = F[f].y; return F.filter(q => q.y > y + 2 && q.R.some(r => F[f].R.some(s => r[0] < s[1] - .5 && r[1] > s[0] + .5 && r[2] < s[3] - .5 && r[3] > s[2] + .5))).sort((u, v) => u.y - v.y)[0]; }

  floors() {
    const { b, p, M, m, P } = this, L = this.S.look;
    P.F.forEach((F, f) => {
      const up = this.holes(f), dn = this.holes(f, false), y = F.y, plat = F.k === 'plat', U = this.above(f), H = this.top(f), ds = P.D.filter(d => d.f === f), oth = this.other && plat ? [{ x: -ds[0].x, px: 1, oth: 1 }] : [];
      // 地坪：月台邊緣另鋪導盲磚
      for (const [x0, x1, z0, z1] of cells(F.R, up)) { let a = x0, c = x1; for (const d of [...ds, ...oth]) if (z0 >= -PL - .1 && z1 <= PL + .1) { if (d.px < 0 && Math.abs(x1 - d.x) < .01) c = Math.max(a, d.x - .96); if (d.px > 0 && Math.abs(x0 - d.x) < .01) a = Math.min(c, d.x + .96); } if (c - a > .01) b.box(m.floor, c - a, .22, z1 - z0, (a + c) / 2, y - .11, (z0 + z1) / 2); }
      for (const { x, px } of [...ds, ...oth]) { b.box(M.concourse, .42, .22, PL * 2, x + px * .21, y - .11, 0); b.box(M.tactile, .38, .22, PL * 2, x + px * .61, y - .108, 0); b.box(m.floor, .16, .22, PL * 2, x + px * .88, y - .11, 0); b.line(M.orange, .05, PL * 2 - 2, x + px * .87, y + .005, 0); b.box(M.concrete, .15, 1.05, PL * 2, x + px * .1, y - .72, 0); }
      if (this.out && !P.F.some(q => q.y < y - 2)) for (const [x0, x1, z0, z1] of cells(F.R, up)) b.box(M.concrete, x1 - x0, .3, z1 - z0, (x0 + x1) / 2, y - .37, (z0 + z1) / 2);
      // 天花板：上方有樓層時開口對齊樓梯；戶外月台為雨棚
      const canopy = plat && this.out && !U, R = canopy ? F.R.map(r => { const d = ds.filter(q => Math.abs(q.x - (q.px < 0 ? r[1] : r[0])) < .8); let [x0, x1] = r; for (const q of d) if (q.px < 0) x1 = q.x + 1.7; else x0 = q.x - 1.7; return [x0, x1, r[2] - 1, r[3] + 1]; }) : F.R;
      const shaped = plat && this.out && L.roof && L.roof[0] !== 'flat', near = shaped && U ? U.R.map(r => [r[2] - .4, r[3] + .4]) : [], gaps = [...near, ...(shaped ? dn.map(h => [h[2] - .3, h[3] + .3]) : []), ...(shaped && this.S.pass?.y > y + 2 ? [[Math.min(...this.S.pass.foot.map(r => r[2])) - .6, Math.max(...this.S.pass.foot.map(r => r[3])) + .6]] : [])];
      for (const [x0, x1, z0, z1] of cells(shaped ? [] : R, dn)) { this.fill(f, x0, x1, z0, z1, H + .03, (R[0][0] + R[0][1]) / 2); if (!U) b.box(this.out ? M.roof : M.voidc, x1 - x0, .16, z1 - z0, (x0 + x1) / 2, H + .15, (z0 + z1) / 2); }
      const arched = (this.arched ??= [])[f] = [];
      if (shaped) for (const r of F.R.map(r => { const d = ds.filter(q => Math.abs(q.x - (q.px < 0 ? r[1] : r[0])) < .8); let [x0, x1] = r; for (const q of d) if (q.px < 0) x1 = q.x + 1.7; else x0 = q.x - 1.7; return [x0, x1, r[2], r[3]]; })) { // 造型屋頂：與天橋、樓梯開口相接的區段維持平頂
        const cut = gaps.filter(g => g[1] > r[2] && g[0] < r[3]).sort((a, c) => a[0] - c[0]), M2 = []; for (const g of cut) { const l = M2.at(-1); if (l && g[0] < l[1] + 6) l[1] = Math.max(l[1], g[1]); else M2.push([...g]); }
        let z = r[2]; for (const g of [...M2, [r[3], r[3]]]) { const e = Math.min(g[0], r[3]); if (e - z > .5) arched.push([r[0], r[1], z, e]); if (e - z > .5) roof(b, M, this.mat, this.rc ??= {}, L.roof, [r[0], r[1], z, e], H, [z, e].filter(v => v > r[2] + .1 && v < r[3] - .1)); if (g[1] > g[0]) for (const c of cells([[r[0], r[1], Math.max(g[0], r[2]), Math.min(g[1], r[3])]], dn)) { this.fill(f, ...c, H + .03, (r[0] + r[1]) / 2); if (!U) b.box(M.roof, c[1] - c[0], .16, c[3] - c[2], (c[0] + c[1]) / 2, H + .15, (c[2] + c[3]) / 2); } z = Math.max(z, g[1]); }
      }
      if (plat && L.roof?.[2] && L.roof[0] === 'flat') { const tl = this.tl ??= this.mat({ color: L.roof[2], roughness: .45 }); for (const r of R) for (const [x, e] of [[r[0], -1], [r[1], 1]]) for (const [, , z0, z1] of cells([[0, 1, r[2], r[3]]], [...dn, ...(U ? U.R : [])].filter(h => h[0] < x - e * 1.1 + 1.3 && h[1] > x - e * 1.1 - 1.3).map(h => [0, 1, h[2] - .2, h[3] + .2]))) { b.box(tl, 2.6, .12, z1 - z0, x - e * 1.1, H + .75, (z0 + z1) / 2, 0, 0, -e * .45); for (let z = z0 + .3; z < z1; z += .6) b.box(tl, 2.6, .1, .12, x - e * 1.1, H + .83, z, 0, 0, -e * .45); } } // 琉璃瓦簷
      if (canopy && !shaped) for (const r of R) { for (const x of [r[0], r[1]]) b.box(M.steel, .12, .34, r[3] - r[2], x, H + .08, (r[2] + r[3]) / 2); }
      if (plat && L.post) { const q = L.post.map(c => this.mat({ color: c, roughness: .45 })); for (const d of ds) for (let k = 1, j = 0; k < DOORS_Z.length; k += 2, j++) { const z = (DOORS_Z[k - 1] + DOORS_Z[k]) / 2, x = d.x + d.px * .5; b.box(q[j % q.length], .34, F.h + .1, .42, x, y + F.h / 2, z); this.block(f, x, z, .56, .66); } } // 月台門旁的彩色立柱
      // 開口側板：封住天花板與上層樓板之間的夾層
      if (U) for (const [x0, x1, z0, z1] of dn) { const h = U.y - H, yc = H + h / 2 - .01, xc = (x0 + x1) / 2, zc = (z0 + z1) / 2; for (const x of [x0 - .04, x1 + .04]) { b.box(M.white, .08, h, z1 - z0 + .16, x, yc, zc); b.box(M.steel, .1, .08, z1 - z0 + .16, x, H, zc); } for (const z of [z0 - .04, z1 + .04]) { b.box(M.white, x1 - x0, h, .08, xc, yc, z); b.box(M.steel, x1 - x0, .08, .1, xc, H, z); } }
      // 燈具
      const free = (x, z, r = .5) => inside(F.R, x, z) && !dn.some(h => x > h[0] - r && x < h[1] + r && z > h[2] - r && z < h[3] + r);
      const [X0, X1, Z0, Z1] = [Math.min(...F.R.map(r => r[0])), Math.max(...F.R.map(r => r[1])), Math.min(...F.R.map(r => r[2])), Math.max(...F.R.map(r => r[3]))], W = X1 - X0, nx = Math.max(1, Math.round(W / 3.6));
      for (let i = 0; i < nx; i++) for (let z = Math.ceil(Z0 / 4) * 4, k = 0; z < Z1 - .5; z += 4, k++) { const x = X0 + W * (i + .5) / nx; const dy = this.fill(f).drop; if (free(x, z - 1.2) && free(x, z + 1.2) && !lamps(b, M, L.lt, x, H - .015 - dy, z)) b.box(M.lamp, F.k === 'plat' ? .3 : .42, .05, 2.4, x, H - .015, z); const x2 = x + W / nx * .36, ar = arched.find(r => x > r[0] && x < r[1] && z > r[2] - .5 && z < r[3] + .5); if (ar) { if (free(x, z - 1.2) && free(x, z + 1.2)) for (const e of [-1, 1]) { const zz = z + e, t = roofY(L.roof[0], ar[0], ar[1], H, x) + .1; if (zz > ar[2] && zz < ar[3]) b.cyl(M.steel, .016, t - H, x, (t + H) / 2, zz, 0, 0, 0, 6); } continue; } if (k % 3 === 1 && free(x2, z)) { b.cyl(M.white, .11, .03, x2, H - .012, z, 0, 0, 0, 16); b.cyl(M.frame, .08, .034, x2, H - .014, z, 0, 0, 0, 16); } if (k % 6 === 2 && free(x2, z)) { b.cyl(M.white, .1, .06, x2, H - .03, z, 0, 0, 0, 14); b.add(M.black, new THREE.SphereGeometry(.085, 12, 7, 0, 7, Math.PI / 2, Math.PI / 2), x2, H - .055, z); } if (k % 3 === 2 && free(x2, z)) this.put('vent', x2, H - .02, z, 0, Math.PI / 2); }
      // 樓梯口護欄
      for (const k of P.K) if (k.hi === f) { const zc = (k.a + k.b) / 2, len = k.b - k.a, rail = (w, d, x, z) => { b.box(M.psdGlass, w || .04, .95, d || .04, x, y + .5, z); p.box(M.pole, w || .06, .06, d || .06, x, y + 1.03, z); b.box(M.steel, w || .1, .1, d || .1, x, y + .05, z); }; for (const e of [-1, 1]) { rail(0, len, k.x + e * (k.hw + .07), zc); const n = Math.ceil(len / 2); for (let j = 0; j <= n; j++) p.box(M.pole, .05, 1, .05, k.x + e * (k.hw + .07), y + .5, k.a + j * len / n); } rail(k.hw * 2, 0, k.x, k.zl - k.q * .05); }
    });
  }
  walls() {
    const { b, p, M, m, P, out } = this, L = this.S.look;
    P.F.forEach((F, f) => { const wm = F.k === 'plat' ? m.theme : m.hall; for (const e of this.edges[f]) {
      const y = F.y, H = F.h, x = e.ax === 'x', B = (mt, th, h, l, off, yy, t) => x ? b.box(mt, th, h, l, e.p + e.sg * off, yy, t) : b.box(mt, l, h, th, t, yy, e.p + e.sg * off);
      const track = x && F.k === 'plat' && (P.D.some(d => d.f === f && Math.abs(d.x - e.p) < .02 && d.px === -e.sg) || (this.other && e.sg < 0));
      if (track) continue;
      const cuts = P.E.filter(q => q.f === f && q.ax === e.ax && Math.abs((x ? q.x : q.z) - e.p) < .1 && q.sg === e.sg).map(q => [x ? q.z : q.x, EW, EH]), pq = this.S.pass; if (pq && pq.f === f && pq.ax === e.ax && pq.sg === e.sg && Math.abs(pq.p - e.p) < .1 && pq.t > e.a && pq.t < e.b) cuts.push([pq.t, PW, PH, 1]); cuts.sort((u, v) => u[0] - v[0]);
      const octs = (a, c) => { // 磁磚牆與八角窗（關渡、竹圍）
        const w = c - a, n = Math.max(1, Math.round(w / 4)), s = w / n, r = .8, vy = y + 1.65; for (let k = 0; k < n; k++) { const t = a + (k + .5) * s, sh = new THREE.Shape(); sh.moveTo(-s / 2, 0); sh.lineTo(s / 2, 0); sh.lineTo(s / 2, H); sh.lineTo(-s / 2, H); const ho = new THREE.Path(); for (let i = 0; i < 8; i++) { const g = Math.PI / 8 + i * Math.PI / 4; ho[i ? 'lineTo' : 'moveTo'](r * Math.cos(g), 1.65 + r * Math.sin(g)); } if (s > 2.4) { sh.holes.push(ho); (this.oct ??= []).push([f, e.p, t]); }
          const G = new THREE.ShapeGeometry(sh); if (x) G.rotateY(Math.PI / 2); const G2 = G.clone(); G2.index.array.reverse(); G2.computeVertexNormals(); for (const [g, o] of [[G, .03], [G2, .02]]) b.add(m.theme, g, x ? e.p + e.sg * o : t, y, x ? t : e.p + e.sg * o);
          if (s > 2.4) { for (let i = 0; i < 8; i++) { const g = i * Math.PI / 4, l = 2 * r * Math.sin(Math.PI / 8) + .06, q = r * Math.cos(Math.PI / 8); x ? b.box(M.dark, .16, .08, l, e.p, vy + q * Math.sin(g), t + q * Math.cos(g), Math.PI / 2 - g) : b.box(M.dark, l, .08, .16, t + q * Math.cos(g), vy + q * Math.sin(g), e.p, 0, 0, Math.PI / 2 + g); } for (const v of [-.36, 0, .36]) { B(M.green2, .04, .04, 1.4, 0, vy + v, t); B(M.green2, .04, 1.4, .04, 0, vy, t + v); } }
        }
        B(M.dark, .02, .15, w, -.012, y + .075, (a + c) / 2);
      };
      const seg = (a, c, y0) => {
        const w = c - a, t = (a + c) / 2; if (w < .02) return;
        const til = L.pat === 'tile' && out && F.k === 'plat' && F.wall === 'back'; if (til && L.oct && x && !y0 && Math.abs(t) < PL) return octs(a, c);
        if (F.wall === 'glass' || (!til && out && F.k === 'plat' && F.wall === 'back')) { const hh = F.k === 'plat' ? Math.min(H, 2.9) : H; B(m.hall, .12, 1.05, w, .06, y + .525, t); B(M.psdGlass, .03, hh - 1.15, w, .06, y + 1.05 + (hh - 1.15) / 2, t); B(m.fr, .1, .1, w, .06, y + hh - .05, t); const n = Math.max(1, Math.round(w / 2.4)); for (let k = 0; k <= n; k++) B(m.fr, .1, H, .07, .06, y + H / 2, a + k * w / n); if (hh < H) B(m.fr, .1, .1, w, .06, y + H - .05, t); return; }
        if (F.wall === 'none' && out) { B(M.psdGlass, .03, 1, w, .06, y + .55, t); B(M.steel, .1, .08, w, .06, y + 1.1, t); B(m.inner, .12, .3, w, .06, y + .15, t); return; }
        B(F.wall === 'none' ? m.inner : wm, .14, H - y0, w, .07, y + y0 + (H - y0) / 2, t);
        if (!y0) { B(M.dark, .02, .15, w, -.012, y + .075, t); if (F.wall === 'theme') { B(M.blue, .02, .26, w, -.012, y + 2.62, t); for (let k = a + 1.2; k < c - .5; k += 2.4) B(M.frame, .012, 2.45, .014, -.007, y + 1.26, k); } }
      };
      let l = e.a; for (const [c, cw, ch, ps] of cuts) { seg(l, c - cw / 2, 0); const a = Math.max(l, c - cw / 2), z = Math.min(e.b, c + cw / 2); if (ps && F.wall === 'glass') B(m.hall, .12, H - ch, z - a, .06, y + (H + ch) / 2, (a + z) / 2); else seg(a, z, F.wall === 'glass' ? 0 : ch); l = c + cw / 2; } seg(l, e.b, 0);
      if (F.wall === 'none' && !out) { const c = (e.a + e.b) / 2, Q = -e.sg, ry = e.sg > 0 ? Math.PI : 0, z = e.p + Q * .03; this.put('door', c - 1.6, y + 1.1, z, ry); b.box(M.dark, 2, 2.34, .02, c - 1.6, y + 1.17, e.p + Q * .008); this.put('exitGreen', c - 1.6, y + 2.55, z, ry); this.put('hydrant', c + 1.3, y + 1.1, z, ry); this.put('alarm', c + 2.3, y + 1.45, z, ry); }
    } });
  }
  // 樓梯與電扶梯
  link(k, si) {
    const { b, p, M, m, P } = this, y0 = P.F[k.lo].y, { x: X, q, rise, run, hw } = k, zf = k.zl, at = u => zf + q * u, zc = at(run / 2), yc = y0 + rise / 2, y1 = y0 + rise, ang = Math.atan2(rise, run), len = Math.hypot(rise, run), n = Math.round(rise / .172); this.escs ??= [];
    for (const { x: lx, w, k: kind } of k.lanes) {
      const x0 = X + lx;
      if (!kind) {
        for (let j = 0; j < n; j++) { const h = rise * (j + 1) / n, z = at((j + .5) * run / n); b.box(m.floor, w + .02, .3, run / n + .02, x0, y0 + h - .15, z); b.box(M.frame, w, .008, .05, x0, y0 + h + .003, z - q * (run / n / 2 - .03)); b.box(M.yellow, w, .009, .014, x0, y0 + h + .004, z - q * (run / n / 2 - .065)); }
        for (const e of w > 1.5 ? [-1, 0, 1] : [-1, 1]) { const x = x0 + e * (w / 2 - .02), c = Math.ceil(run / 1.8); p.cyl(M.pole, .024, len + .3, x, yc + .95, zc, Math.PI / 2 - q * ang, 0, 0, 8); p.cyl(M.pole, .018, len, x, yc + .68, zc, Math.PI / 2 - q * ang, 0, 0, 8); for (let j = 0; j <= c; j++) p.cyl(M.pole, .02, .95, x, y0 + rise * j / c + .5, at(run * j / c), 0, 0, 0, 8); }
        continue;
      }
      this.escs.push({ q, zf, x: x0, k: kind, y0, rise, run });
      for (const e of [-.55, .55]) {
        const x = x0 + e, r = railGeo(run, rise); if (q < 0) r.rotateY(Math.PI); p.add(M.rubber, r, x, y0, zf);
        b.box(M.escal, .1, .42, len, x, yc + .12, zc, -q * ang); b.box(M.psdGlass, .02, .52, len, x, yc + .62, zc, -q * ang); b.box(M.pole, .05, .035, len, x, yc + .36, zc, -q * ang);
        for (const [y, u] of [[y0, -.4], [y1, run + .4]]) { b.box(M.escal, .1, .36, .9, x, y + .18, at(u)); b.box(M.psdGlass, .02, .6, .7, x, y + .64, at(u)); const N = new THREE.CircleGeometry(.33, 14, -Math.PI / 2, Math.PI); N.rotateY((u < 0 ? 1 : -1) * q * Math.PI / 2); b.add(M.psdGlass, N, x, y + .615, at(u + Math.sign(u) * .35)); }
      }
      const o = lx < 0 ? -.55 : .55; for (const [y, u, v, ok] of [[y0, -1.1, -.58, kind > 0], [y1, run + 1.1, run + .58, kind < 0]]) { b.box(M.steel, 1, .02, 1.1, x0, y + .012, at(u)); b.box(M.yellow, .95, .008, .06, x0, y + .026, at(v)); b.box(ok ? M.green : M.red, .12, .06, .05, x0 + o, y + .33, at(u < 0 ? -.86 : run + .86)); this.put(ok ? 'escGo' : 'escStop', x0 + o, y + .6, at(u < 0 ? -.9 : run + .9), (u < 0) === (q > 0) ? Math.PI : 0); }
    }
    // 側牆、背面與梯下設備
    const tri = new THREE.Shape(); tri.moveTo(at(0), y0); tri.lineTo(at(run), y0); tri.lineTo(at(run), y1 - .22); tri.lineTo(at(.35), y0);
    for (const e of [-1, 1]) { const u = new THREE.ShapeGeometry(tri); u.rotateY(-Math.PI / 2); const v = u.clone(); v.index.array.reverse(); v.computeVertexNormals(); b.add(m.inner, u, X + e * hw - .005, 0, 0); b.add(m.inner, v, X + e * hw + .005, 0, 0); b.box(M.dark, .04, .14, run, X + e * (hw + .01), y0 + .07, zc); b.box(M.steel, .05, .1, len, X + e * (hw + .01), yc - .12, zc, -q * ang); }
    const zb = at(run) + q * .05, ry = q > 0 ? 0 : Math.PI; b.box(m.inner, hw * 2 + .014, rise - .22, .1, X, y0 + (rise - .22) / 2, zb); b.box(M.dark, hw * 2 + .03, .14, .12, X, y0 + .07, zb);
    p.box(M.steel, 1.36, 1.66, .06, X, y0 + 1.5, zb + q * .06); (si % 2 ? this.routes : this.maps).push([X, y0 + 1.5, zb + q * .1, ry]);
    if (rise > 3) for (const e of [-1, 1]) { b.box(M.steel, .06, 1.7, 1.26, X + e * (hw + .02), y0 + 1.35, at(run - 1.1)); this.put('ad' + (this.i + si + (e > 0 ? 1 : 3)) % 4, X + e * (hw + .06), y0 + 1.35, at(run - 1.1), e * Math.PI / 2); }
    b.box(M.tactile, hw * 2 - .3, .008, .6, X, y0 + .004, at(-1.95)); if (k.lanes.some(l => !l.k)) b.box(M.tactile, 1.4, .008, .6, X + k.lanes.find(l => !l.k).x, y1 + .004, at(run + .9));
  }
  escalators() {
    const E = this.escs || []; if (!E.length) return; let n = 0; for (const e of E) { e.n = Math.ceil((e.run + 1.2) / .4); n += e.n; }
    this.esc = { t: 0, a: new THREE.InstancedMesh(stepGeo, this.M.step, n), b: new THREE.InstancedMesh(edgeGeo, this.M.yellow, n) }; for (const m of [this.esc.a, this.esc.b]) { m.frustumCulled = false; this.group.add(m); } this.moveEsc(0);
  }
  moveEsc(dt) {
    const e = this.esc; if (!e) return; e.t = (e.t + dt * .5 / .4) % 1; let i = 0;
    for (const { q, zf, x, k: dir, y0, rise, run, n } of this.escs) for (let k = 0; k < n; k++) { const u = (dir > 0 ? k + e.t : k + 1 - e.t) * .4 - .6; D3.position.set(x, y0 + clamp(u / run * rise, 0, rise) - .14, zf + q * u); D3.rotation.set(0, q > 0 ? 0 : Math.PI, 0); D3.scale.setScalar(u > run + .6 ? 0 : 1); D3.updateMatrix(); e.a.setMatrixAt(i, D3.matrix); e.b.setMatrixAt(i++, D3.matrix); }
    e.a.instanceMatrix.needsUpdate = e.b.instanceMatrix.needsUpdate = true;
  }
  lift1(v) {
    const { P } = this, F = v.fs.map(f => P.F[f]), room = d => Math.min(...F.flatMap(f => [...P.K.filter(k => (k.lo === f.i || k.hi === f.i) && Math.abs(k.x - v.x) < k.hw + 1.2).flatMap(k => [k.a, k.b]), ...P.V.filter(o => o !== v && Math.abs(o.x - v.x) < 2.2).map(o => o.z - d), ...f.R.filter(r => v.x > r[0] && v.x < r[1]).map(r => d > 0 ? r[3] : r[2])]).map(z => (z - v.z) * d).filter(t => t > 1)), q = room(1) >= room(-1) ? 1 : -1;
    const o = new Lift(this.M, this.b, this.p, this.group, { x: v.x, z: v.z, q, stops: F.map(f => ({ k: f.i, y: f.y, name: f.name.replace('層', '').replace('穿堂', '大廳'), top: this.top(f.i) })) }); for (const f of F) this.put('lift', v.x - .3 * q, f.y + 2.31, v.z + q * 1.066, q > 0 ? 0 : Math.PI); return o;
  }
  // 軌道區
  tracks() {
    const { b, M, m, P, out } = this, H = P.half2, T = []; for (const d of [1, -1]) if (!T.some(t => t.x === P.T[d].x && t.y === P.T[d].y)) T.push(P.T[d]); if (this.other) for (const d of [1, -1]) T.push({ x: -P.T[d].x, y: P.T[d].y, px: 1, oth: 1 });
    this.bays = T; for (const t of T) {
      const { x, y, px } = t, q = -px, ed = x + px * (P.D[0] ? Math.abs(P.D[0].x - P.T[P.D[0].d].x) : 1.72), mate = T.find(o => o !== t && o.y === y && (o.x - x) * q > 0 && (o.x - x) * q < 9), far = mate ? (x + mate.x) / 2 : x + q * (out ? 2.05 : 3), w = Math.abs(far - ed), c = (far + ed) / 2;
      b.box(out ? M.concrete : M.slab, w + .1, .3, H * 2, c, y - .35, 0);
      if (RUBBER) { for (const e of [-1, 1]) { b.box(M.concrete, .42, .14, H * 2, x + e * .82, y - .13, 0); b.box(M.rail, .1, .16, H * 2, x + e * 1.2, y + .12, 0); } b.box(M.dark, .16, .1, H * 2, x, y - .15, 0); }
      else { for (const e of [-1, 1]) b.box(M.rail, .07, .16, H * 2, x + e * .7525, y - .08, 0); for (let z = -H + 1; z < H; z += 1.4) b.box(M.concrete, 2.3, .1, .28, x, y - .17, z); b.box(M.yellow, .12, .1, H * 2, x + q * 1.45, y + .12, 0); }
      b.box(M.concrete, .3, .9, H * 2, ed + px * .35, y - .1, 0); // 月台側板
      if (out) { if (!mate) { b.box(M.concrete, .2, 1.5, H * 2, far, y + .15, 0); b.box(M.steel, .06, .06, H * 2, far, y + 1.2, 0); } b.box(M.concrete, Math.min(w, 3) + .6, 1.1, H * 2, c, y - 1, 0); }
      else {
        if (!mate) { b.box(m.theme, .12, 2.9, H * 2, far, y + 2.35, 0); b.box(M.voidc, .14, 1.4, H * 2, far, y + .3, 0); b.box(M.voidc, .16, 1.1, H * 2, far, y + 4.3, 0); for (const h of [.55, .8, 1.02]) b.box(M.frame, .05, .05, H * 2, far - q * .12, y + h, 0); }
        b.box(M.voidc, w + .3, .1, H * 2, c, y + 4.72, 0); b.box(M.voidc, .1, .5, H * 2, ed, y + 4.55, 0); b.box(M.lamp, .1, .07, PL * 2 - 2, ed + q * .12, y + 4.36, 0);
        for (const e of [-1, 1]) { const x0 = Math.min(ed, far) - .4, x1 = Math.max(ed, far) + .1, s = new THREE.Shape(); s.moveTo(x0, -1); s.lineTo(x1, -1); s.lineTo(x1, 4.8); s.lineTo(x0, 4.8); const h = new THREE.Path(); h.absarc(x, 2.05, Math.min(2.65, Math.abs(far - x) + (mate ? 0 : .3)), 0, 7); s.holes.push(h); const G = new THREE.ShapeGeometry(s, 24); if (e > 0) G.rotateY(Math.PI).translate(x0 + x1 - (x0 + x1), 0, 0); const G2 = e > 0 ? (() => { const v = new THREE.ShapeGeometry(s, 24); v.index.array.reverse(); v.computeVertexNormals(); return v; })() : G; b.add(M.voidc, G2, 0, y, e * H); if (t.oth) b.box(M.black, 5.4, 5.4, .05, x, y + 2, e * (H + .3)); }
        for (let z = -PL; z < PL; z += 18) for (const e of [-1, 1]) if (!mate) this.plates = [...this.plates || [], [far - q * .08, y + 2.75, z + 5, -q * Math.PI / 2]];
      }
    }
    if (out) { // 橋墩
      const xs = [...new Set(P.F.flatMap(f => f.k === 'plat' ? f.R.flatMap(r => [r[0] + 1, r[1] - 1]) : []))], g0 = P.gy ?? -8, y1 = -.5, h = y1 - g0 + 3; if (y1 - g0 > 2.5) for (let z = -PL + 4; z < H; z += 12) for (const x of uq([...T.map(t => t.x), ...xs]).filter((x, i, a) => !i || x - a[i - 1] > 3)) { if (P.F.some(f => f.y < 0 && f.R.some(r => x > r[0] - 1 && x < r[1] + 1 && z > r[2] - 1 && z < r[3] + 1))) continue; if (this.S.pass?.y < 0 && this.S.pass.foot.some(r => x > r[0] - .8 && x < r[1] + .8 && z > r[2] - .8 && z < r[3] + .8)) continue; b.box(M.concrete, .9, h, .9, x, y1 - h / 2, z); }
    }
  }
  // 月台門
  doorsBuild() {
    const { b, M, P, full } = this, g = this.group, F = [...P.D.map(d => ({ ...d })), ...(this.other ? P.D.map(d => ({ ...d, d: 'o' + d.d, x: -d.x, px: 1 })) : [])], n = DOORS_Z.length; this.sets = {}; const PS = this.m.psd, H = full ? 2.2 : 1.3;
    for (const { d, f, x, y, px } of F) {
      const gx = x + px * .14, D = -px;
      for (let k = 0; k <= n; k++) {
        const a = k ? DOORS_Z[k - 1] + .85 : -PL + .1, c = k < n ? DOORS_Z[k] - .85 : PL - .1, w = c - a, z = (a + c) / 2; if (w < .05) continue;
        b.box(PS, .16, .34, w, gx, y + .17, z); if (w > .7) b.box(M.psdGlass, .03, H - .5, w - .5, gx, y + .34 + (H - .5) / 2, z);
        for (const v of [.37, H - .13]) b.box(M.frame, .07, .07, Math.max(.1, w - .3), gx, y + v, z); for (const q of [0, -1, 1]) b.box(M.frame, .07, H - .4, .06, gx, y + .34 + (H - .5) / 2, z + q * Math.max(0, w / 2 - .33)); for (const e of [a + .13, c - .13]) b.box(PS, .22, H - .05, .26, gx, y + (H - .05) / 2, e);
        if (!full) { b.box(M.cap, .25, .09, w, gx, y + H, z); for (const e of [a + .13, c - .13]) b.box(M.cap, .27, .13, .3, gx, y + H + .02, e); }
        if (w > 2.4 && k % 2) this.put('psdMap', x + px * .25, y + (full ? 1.5 : .98), z, px * Math.PI / 2);
      }
      if (full) { b.box(PS, .3, 1, PL * 2, gx, y + 2.7, 0); b.box(M.frame, .31, .1, PL * 2, gx, y + 2.24, 0); }
      for (const [k, z] of DOORS_Z.entries()) { for (const q of [-1, 1]) { b.box(M.line, 1.1, .005, .07, x + px * 1.62, y + .003, z + q * .95); b.box(M.line, .8, .005, .07, x + px * 2.42, y + .003, z + q * 1.23, 0, D * q * .78); b.box(M.line, .9, .005, .07, x + px * 1.52, y + .003, z + q * 1.6); } if (k % 6 === 3) this.put('liftFloor', x + px * 1.5, y + .008, z, k < n / 2 ? Math.PI / 2 : -Math.PI / 2, -Math.PI / 2); if (k % 4 === 1) this.put('priority', x + px * 2.35, y + .008, z + 1.9, px * Math.PI / 2, -Math.PI / 2); }
      const src = GStation.leafs ??= {}, key = full ? 1 : 0; src[key] ??= (() => { const h = full ? 2.12 : 1.24, q = new Batch(); q.box(M.steel, .06, .42, .84, 0, .23, 0); for (const e of [-1, 1]) q.box(M.frame, .062, h - .04, .05, 0, h / 2 + .02, e * .395); q.box(M.frame, .062, .05, .84, 0, h, 0).box(M.psdGlass, .02, h - .5, .76, 0, .44 + (h - .5) / 2, 0); const o = q.build(); o.traverse(c => c.geometry && (c.geometry.shared = true)); return o; })();
      const inst = (geo, mt, c) => { const o = new THREE.InstancedMesh(geo, mt, c); o.frustumCulled = false; g.add(o); return o; }, leaf = src[key].children.map(c => { const o = inst(c.geometry, c.material, n * 2); o.renderOrder = c.renderOrder; return o; });
      const st = [0, 1].map(q => { const a = dec[q ? 'gapR' : 'gapL'](), c = dec.arrow(), u = inst(a.geo, a.mat, n), v = inst(c.geo, c.mat, n); v.renderOrder = 3; return [u, v]; });
      const wm = own(new THREE.MeshBasicMaterial({ color: '#4a1512', toneMapped: false })), wg = GStation.wg ??= Object.assign(box(.1, .06, .16), { shared: true }), warn = inst(wg, wm, n); DOORS_Z.forEach((z, k) => { D3.position.set(gx, y + (full ? 2.33 : 1.4), z + .98); D3.rotation.set(0, 0, 0); D3.scale.setScalar(1); D3.updateMatrix(); warn.setMatrixAt(k, D3.matrix); });
      this.sets[d] = { leaf, st, x, y, px, f, k: -1, wm }; this.setDoor(d, 0);
      for (const e of [-1, 1]) if (!P.F[f].R.some(r => e > 0 && r[3] > PL + 1)) { b.box(M.steel, .1, 1.25, .8, gx, y + .62, e * (PL - .45)); }
    }
  }
  setDoor(d, k) {
    if (this.P.single) { (this.sk ??= {})[d] = k; k = Math.max(this.sk[1] || 0, this.sk[-1] || 0); d = -1; }
    const S = this.sets[d]; if (!S || S.k === k) return; S.k = k; const e = k * k * (3 - 2 * k), { x, y, px } = S, D = -px; D3.rotation.set(0, 0, 0); D3.scale.setScalar(1);
    DOORS_Z.forEach((z, i) => { for (const q of [0, 1]) { D3.position.set(x + px * .14, y, z + (q ? 1 : -1) * (.42 + e * .82)); D3.updateMatrix(); for (const m of S.leaf) m.setMatrixAt(i * 2 + q, D3.matrix); } });
    S.st.forEach(([u, v], q) => { const s = (q ? 1 : -1) * D; DOORS_Z.forEach((z, i) => { D3.scale.setScalar(1); D3.rotation.set(0, px * Math.PI / 2, 0); D3.position.set(x + px * .176, y + (this.full ? 1.9 : 1.12), z + s * (.42 + e * .82)); D3.updateMatrix(); u.setMatrixAt(i, D3.matrix); D3.position.y = y + .75; if (q) D3.scale.x = -1; D3.updateMatrix(); v.setMatrixAt(i, D3.matrix); }); u.instanceMatrix.needsUpdate = v.instanceMatrix.needsUpdate = true; }); D3.scale.setScalar(1);
    for (const m of S.leaf) m.instanceMatrix.needsUpdate = true;
  }
  // 閘門線：寬度夠時附詢問處
  gate({ f, z, x0, x1, out }) {
    const { b, p, M } = this, y = this.P.F[f].y, w = x1 - x0, booth = w > 11 ? 3 : 0, a = x0 + .35, c = x1 - .35 - booth, n = Math.max(2, Math.floor((c - a) / 1.9)), step = 1.9, o = a + (c - a - n * step) / 2; this.gl ??= []; this.gl.push({ f, z, out, x0, x1, xs: Array.from({ length: n }, (_, k) => o + (k + .5) * step) });
    for (let k = 0; k <= n; k++) { const x = o + k * step; p.box(M.steel, .3, .86, 1.7, x, y + .43, z); for (const e of [-1, 1]) p.cyl(M.steel, .15, .86, x, y + .43, z + e * .85, 0, 0, 0, 16); p.box(M.black, .31, .06, 1.72, x, y + .89, z); b.box(M.blue, .31, .05, 1.71, x, y + .74, z); for (const e of [-1, 1]) { this.put('gateTop', x, y + .925, z + e * .55, e > 0 ? 0 : Math.PI, -Math.PI / 2); this.put('gateGo', x, y + .52, z + e * 1.005, e > 0 ? 0 : Math.PI); } if (k < n) for (const e of [-1, 1]) { b.box(M.flap, .5, .62, .035, x + step / 2 + e * .57, y + .58, z); b.box(M.red, .02, .4, .04, x + step / 2 + e * .33, y + .58, z); } }
    for (const [u, v] of [[x0, o - .15], [o + n * step + .15, x1 - booth]]) if (v - u > .05) { b.box(M.psdGlass, v - u, 1, .03, (u + v) / 2, y + .5, z); b.box(M.steel, v - u, .06, .06, (u + v) / 2, y + 1.02, z); }
    if (booth) { const X = x1 - 1.55; p.box(M.white, 2.9, 1.05, 3.2, X, y + .52, z); b.box(M.blue, 2.94, .12, 3.24, X, y + .95, z); p.box(M.steel, 3, .06, 3.3, X, y + 1.08, z); b.box(M.psdGlass, 2.8, 1.35, 3.1, X, y + 1.78, z); p.box(M.blue, 3, .36, 3.3, X, y + 2.64, z); for (const e of [-1.4, 1.4]) for (const q of [-1.55, 1.55]) b.box(M.steel, .07, 1.5, .07, X + e, y + 1.8, z + q); this.put('info', X - 1.51, y + 2.64, z, -Math.PI / 2); for (const e of [-1, 1]) this.put('info', X, y + 2.64, z + e * 1.66, e > 0 ? 0 : Math.PI, 0, .9); p.box(M.black, .5, .34, .04, X, y + 1.32, z, 0, .6); this.block(f, X, z, 3.1, 3.4); }
  }
  // 出口：有高差的做樓梯與電扶梯，與地面同高的做玻璃門廳；外側封閉
  exit(e) {
    const { b, p, M, m, P } = this, y = P.F[e.f].y, W = EW, H = EH, X = e.ax === 'x', d = e.sg, v = e.v, at = (mt, w, h, l, lat, yy, dep, sl = 0) => X ? b.box(mt, l, h, w, e.x + d * dep, yy, e.z + lat, 0, 0, d * sl) : b.box(mt, w, h, l, e.x + lat, yy, e.z + d * dep, -d * sl);
    for (const s of [-1, 1]) at(M.steel, .1, H, .24, s * W / 2, y + H / 2, 0); at(M.steel, W, .1, .24, 0, y + H, 0); at(M.shutter, W - .1, .16, .1, 0, y + H - .14, .15);
    const lit = this.out ? M.warm : M.lamp;
    if (v === 0) { // 平面出口
      at(m.floor, W, .2, 3.6, 0, y - .1, 1.8); at(this.fill(0).mat, W, .06, 3.6, 0, y + H + .06, 1.8); for (const s of [-1, 1]) { at(M.psdGlass, .03, H, 3.6, s * W / 2, y + H / 2, 1.8); at(M.steel, .08, H, .08, s * W / 2, y + H / 2, 3.56); at(M.psdGlass, W / 2 - .06, H - .35, .03, s * W / 4, y + (H - .35) / 2, 3.5); at(M.steel, .05, .5, .06, s * .1, y + 1.1, 3.44); at(M.steel, W / 2 - .06, .08, .05, s * W / 4, y + .05, 3.5); } at(M.steel, W, .34, .1, 0, y + H - .17, 3.5); at(M.blue, W + .6, .5, .12, 0, y + H + .35, 3.7); at(M.lamp, .9, .04, 2, 0, y + H + .02, 1.7);
    } else { // 樓梯與電扶梯
      const n = 26, dy = .17 * v, L = n * .32, A = v * Math.atan2(.17, .32), yc = y + v * n * .17 / 2, l = Math.hypot(L, n * .17), end = 3.2 + L + 1.6, ye = y + v * n * .17, gl = this.out;
      at(m.floor, W, .2, 3.3, 0, y - .1, 1.6); at(this.fill(0).mat, W, .06, 3.3, 0, y + H + .1, 1.6); at(M.lamp, .9, .04, 2, 0, y + H + .06, 1.6);
      for (let k = 0; k < n; k++) { const h = y + dy * (k + (v > 0 ? 1 : 1)), q = 3.36 + k * .32; at(m.floor, W * .52, .2, .34, -W * .22, h - .1, q); at(M.yellow, W * .52, .006, .02, -W * .22, h + .003, q - v * .14); at(M.step, W * .34, .2, .34, W * .3, h - .1, q); }
      for (const s of [.1, .5]) { at(M.escal, .1, .55, l, W * s - (s > .2 ? .07 : 0), yc + .28, 3.2 + L / 2, A); at(M.psdGlass, .02, .5, l, W * s - (s > .2 ? .07 : 0), yc + .78, 3.2 + L / 2, A); at(M.rubber, .09, .07, l + .5, W * s - (s > .2 ? .07 : 0), yc + 1.05, 3.2 + L / 2, A); } at(M.pole, .04, .04, l, -W / 2 + .12, yc + .95, 3.2 + L / 2, A);
      for (const s of [-1, 1]) { at(gl ? M.psdGlass : m.inner, gl ? .03 : .1, H, 3.28, s * (W / 2 + .056), y + H / 2, 1.66); at(gl ? M.psdGlass : m.inner, gl ? .03 : .1, H + .5, l + .4, s * (W / 2 + .056), yc + H / 2, 3.2 + L / 2, A); if (gl) { at(M.concrete, .12, .5, l + .3, s * (W / 2 + .056), yc - .12, 3.2 + L / 2, A); at(M.steel, .08, .1, l + .3, s * (W / 2 + .056), yc + H, 3.2 + L / 2, A); } at(gl ? M.psdGlass : m.inner, gl ? .03 : .1, H + .2, 1.8, s * (W / 2 + .056), ye + H / 2, end - .75); }
      if (gl) at(M.concrete, W, .2, l, 0, yc - .4, 3.2 + L / 2, A); at(gl ? M.roof : M.white, W + .2, .1, l + .5, 0, yc + H + .25, 3.2 + L / 2, A); at(lit, .3, .05, l - .5, 0, yc + H + .16, 3.2 + L / 2, A); at(m.floor, W, .2, 1.8, 0, ye - .1, end - .75); at(gl ? M.roof : M.white, W + .2, .1, 2, 0, ye + H + .2, end - .8); at(M.shutter, W, H + .3, .08, 0, ye + H / 2 + .1, end);
    }
    if (!e.no && !e.zh) return; const D = exitDecal(this.S.code, { no: e.no || '', zh: e.zh, el: e.el }), h = y + H + .3; if (P.F[e.f].h > H + .55) place(this.group, D, [X ? [e.x - d * .03, h, e.z, -d * Math.PI / 2] : [e.x, h, e.z - d * .03, d > 0 ? Math.PI : 0]]);
  }
  // 牆邊設備與柱
  spot(f, z, r, only, low) { // low：矮於窗台，可放在八角窗下
    const { P } = this, E = (only ? [only] : this.edges[f]).filter(e => e.ax === 'x' && e.b - e.a > r * 2 + .4 && !(P.F[f].k === 'plat' && P.D.some(d => d.f === f && Math.abs(d.x - e.p) < .1))); let best = null;
    for (const e of E) for (let k = 0; k < 40; k++) for (const s of k ? [1, -1] : [1]) { const t = z + s * k * .6; if (best && k * .6 >= best.c) continue; if (t - r < e.a + .2 || t + r > e.b - .2) continue; if (P.E.some(q => q.f === f && q.ax === 'x' && Math.abs(q.x - e.p) < .1 && Math.abs(q.z - t) < r + EW / 2 + .25)) continue; if ((this.gl || []).some(q => q.f === f && Math.abs(q.z - t) < r + 2)) continue; if (!low && this.oct?.some(q => q[0] === f && q[1] === e.p && Math.abs(q[2] - t) < Math.min(r, 1) + .82)) continue; if (this.taken.some(q => q[0] === f && q[1] === e.p && Math.abs(q[2] - t) < r + q[3] + .15)) continue; if (P.K.some(q => (q.lo === f || q.hi === f) && Math.abs(q.x - e.p) < q.hw + 1.1 && t > q.a - 1.5 - r && t < q.b + 1.5 + r) || P.V.some(q => q.fs.includes(f) && Math.abs(q.x - e.p) < 2 && Math.abs(q.z - t) < 2.4 + r)) continue; best = { c: k * .6, x: e.p, z: t, i: -e.sg }; }
    if (best) this.taken.push([f, best.x, best.z, r]); return best;
  }
  furnish() {
    const { b, p, M, m, P } = this, L = this.S.look, wall = (f, z, r, fn) => { const s = this.spot(f, z, r); if (s) fn(s.x, s.z, s.i, s.i * Math.PI / 2, P.F[f].y); };
    for (const { f, z, out } of P.G) {
      wall(f, z + out * 5, 2.4, (x, c, i, r, y) => { for (let k = 0; k < 4; k++) { const zz = c + (k - 1.5) * 1.15; p.box(M.steel, .7, 1.9, 1.04, x + i * .4, y + .95, zz); this.put('tvm', x + i * .76, y + .95, zz, r); } b.box(M.blue, .75, .34, 4.7, x + i * .4, y + 2.12, c); b.box(M.lamp, .5, .03, 4.5, x + i * .55, y + 1.935, c); this.block(f, x + i * .4, c, 1.1, 4.8); });
      wall(f, z - out * 4, 1.45, (x, c, i, r, y) => { this.maps.push([x + i * .03, y + 1.6, c - .72, r]); this.routes.push([x + i * .03, y + 1.6, c + .72, r]); });
      wall(f, z + out * 3, .4, (x, c, i, r, y) => this.put('noFood', x + i * .02, y + 1.6, c, r));
      wall(f, z + out * 3, .7, (x, c, i, r, y) => { for (const [e, mt] of [[-.28, M.steel], [.28, M.green2]]) { p.cyl(mt, .22, .8, x + i * .3, y + .4, c + e, 0, 0, 0, 20); b.cyl(M.frame, .15, .02, x + i * .3, y + .81, c + e, 0, 0, 0, 18); } });
    }
    const EQ = { wc: [1.6, (x, c, i, r, y) => { this.put('wc', x + i * .02, y + 2.3, c, r); for (const e of [-.75, .75]) this.put('staff2', x + i * .02, y + 1.05, c + e, r); }], lock: [1.6, (x, c, i, r, y, f) => { p.box(M.steel, .6, 1.95, 3.05, x + i * .32, y + .98, c); this.put('locker', x + i * .63, y + .98, c, r); this.block(f, x + i * .3, c, 1, 3.3); }], aed: [.4, (x, c, i, r, y) => { this.put('aed', x + i * .12, y + 1.5, c, r); p.box(M.white, .1, .54, .46, x + i * .06, y + 1.5, c); }], water: [.5, (x, c, i, r, y) => { p.box(M.steel, .42, 1.15, .5, x + i * .22, y + .58, c); b.box(M.blue, .02, .3, .4, x + i * .44, y + .95, c); this.put('water', x + i * .02, y + 1.75, c, r); }] };
    for (const [k, f, z] of P.eq) { const q = EQ[k]; if (q) { const s = this.spot(f, z, q[0]); if (s) q[1](s.x, s.z, s.i, s.i * Math.PI / 2, P.F[f].y, f); } }
    P.F.forEach((F, f) => {
      const y = F.y, [X0, X1, Z0, Z1] = [Math.min(...F.R.map(r => r[0])), Math.max(...F.R.map(r => r[1])), Math.min(...F.R.map(r => r[2])), Math.max(...F.R.map(r => r[3]))], busy = (x, z, r) => P.K.some(k => (k.lo === f || k.hi === f) && Math.abs(x - k.x) < k.hw + r && z > k.a - r - 1.2 && z < k.b + r + 1.2) || P.V.some(v => v.fs.includes(f) && Math.abs(x - v.x) < 1.2 + r && Math.abs(z - v.z) < 2.6 + r) || P.G.some(q => q.f === f && Math.abs(q.z - z) < 2.6 + r) || P.E.some(q => q.f === f && Math.hypot(q.x - x, q.z - z) < 2.8 + r) || !inside(F.R, x, z);
      // 側式月台的靠牆設施先占位，海報與消防栓再找空位，才不會互相蓋住
      const back = F.k === 'plat' && F.wall !== 'none' ? this.edges[f].filter(q => q.ax === 'x' && !P.D.some(d => d.f === f && Math.abs(d.x - q.p) < .1) && q.a >= -PL - .1 && q.b <= PL + .1) : [];
      for (const e of back) for (let z = e.a + 6; z < e.b - 4; z += 11) {
        const n = this.spot(f, z + 5, 1.15, e); if (n) (this.plates ??= []).push([n.x + n.i * .03, y + 1.75, n.z, n.i * Math.PI / 2]);
        const c = this.spot(f, z, 1.3, e, true); if (c && !busy(c.x + c.i * .55, c.z, 1.2)) this.bench(f, c.x + c.i * .55, c.z, -c.i); const t = this.spot(f, z + 2.6, .4, e); if (t) this.ext(f, t.x + t.i * .25, t.z);
      }
      if (F.wall !== 'none' && F.k !== 'bridge') { for (let z = Z0 + 8, k = 0; z < Z1 - 4; z += 15, k++) { wall(f, z, .7, (x, c, i, r, yy) => { if (this.out && F.k === 'plat') return; this.put('ad' + ((this.i + k) & 3), x + i * .03, yy + 1.45, c, r); }); if (k % 2) wall(f, z + 4, .5, (x, c, i, r, yy) => this.put('hydrant', x + i * .02, yy + 1, c, r)); } }
      const H = F.h, col = (x, z, w) => { if (L.col[0] === 'round') { p.cyl(m.col, w / 2, H, x, y + H / 2, z, 0, 0, 0, 28); b.cyl(M.dark, w / 2 + .02, .14, x, y + .07, z, 0, 0, 0, 28); b.cyl(m.ring, w / 2 + .005, L.col[2] ? .22 : .1, x, y + 2.5, z, 0, 0, 0, 28); if (L.col[2]) b.cyl(m.ring, w / 2 + .005, .22, x, y + 1.15, z, 0, 0, 0, 28); } else { p.box(m.col, w, H, w, x, y + H / 2, z); b.box(M.dark, w + .03, .14, w + .03, x, y + .07, z); b.box(M.blue, w + .01, .1, w + .01, x, y + 2.5, z); } this.block(f, x, z, w + .1, w + .1); };
      if (F.k === 'plat' && F.wall === 'none') { // 島式月台：柱、長椅、滅火器箱
        const front = (z, r) => P.K.some(k => { if (Math.abs(k.x) > 1.6 || (k.lo !== f && k.hi !== f)) return false; const e = k.lo === f ? k.zl : k.zh, o = k.lo === f ? k.zh : k.zl, d = (z - e) * Math.sign(e - o); return d > 0 && d < r; }); // 樓梯口前方留空，柱子與座椅不擋指標和動線
        let k = 0; for (let z = -PL + 4.5; z < PL - 3; z += 9) { if (busy(0, z, .6) || front(z, 7)) { if (!busy(3.3, z, .4)) for (const e of [-1, 1]) if (P.K.some(q => Math.abs(q.x) > .5)) continue; continue; } k++; if (L.col[0] !== 'none') { col(0, z, .75); for (const d of [-1, 1]) (this.cno ??= []).push([d * .4, y + 1.75, z, d * Math.PI / 2]); } if (!busy(0, z + 4.4, 1.3) && !front(z + 4.4, 6) && z + 6 < PL) this.bench(f, 0, z + 4.4, 0); if (k % 3 === 1 && !busy(0, z + 1, .4) && !front(z + .85, 5)) this.ext(f, 0, z + .85); }
        for (const e of [-1, 1]) for (let z = -PL + 9; z < PL - 6; z += 18) if (busy(0, z, .6) && !busy(e * 3.4, z, .2)) { /* 樓梯旁保留走道 */ }
      } else if (F.k === 'plat') { // 側式月台：外側鋼柱
        if (this.out) for (const e of back) for (let z = e.a + 6; z < e.b - 4; z += 22) p.box(M.steel, .16, H, .16, e.p - e.sg * .1, y + H / 2, z + 7.5);
      } else if (X1 - X0 > 14) for (let z = Math.ceil(Z0 / 11) * 11 + 3; z < Z1 - 3; z += 11) for (const e of [-1, 1]) { const x = (X0 + X1) / 2 + e * (X1 - X0) * .31; if (!busy(x, z, .7) && L.col[0] !== 'none') col(x, z, .7); }
    });
  }
  bench(f, X, z, sg) { // sg 0：背對背；±1：背靠該側牆
    const { p, b, M } = this, y = this.P.F[f].y; for (const e of sg ? [-sg] : [-1, 1]) { const o = sg ? 0 : e * .32; for (let s = 0; s < 4; s++) { const zz = z - .84 + s * .56; p.box(M.pole, .4, .025, .5, X + o, y + .45, zz); p.box(M.pole, .025, .44, .5, X + o - e * .22, y + .64, zz, 0, 0, e * .16); if (s) p.box(M.escal, .36, .02, .03, X + o, y + .66, zz - .28); } b.box(M.dark, .06, .05, 2.2, X + o, y + .41, z); for (const v of [-.8, .8]) { p.box(M.escal, .07, .4, .07, X + o, y + .2, z + v); p.box(M.escal, .42, .03, .1, X + o, y + .015, z + v); } } this.block(f, X, z, sg ? .6 : 1.3, 2.5);
  }
  ext(f, x, z) { const { p, M } = this, y = this.P.F[f].y; p.box(M.ext, .5, .24, .28, x, y + .12, z); for (const e of [-.12, .12]) { p.cyl(M.ext, .075, .42, x + e, y + .43, z, 0, 0, 0, 14); p.cyl(M.sticker, .077, .14, x + e, y + .42, z, 0, 0, 0, 14); p.cyl(M.dark, .03, .09, x + e, y + .68, z, 0, 0, 0, 8); } for (const e of [-1, 1]) this.put('extLabel', x, y + .13, z + e * .145, e > 0 ? 0 : Math.PI); this.block(f, x, z, .6, .5); }

  signs() {
    const { S, P, M, b } = this, g = this.group, L = S.look, put = (m, x, y, z, ry) => { m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m; }, dup = m => new THREE.Mesh(m.geometry, m.material), num = S.code.replace(/^[A-Z]+/, '');
    const plate = decal('plate' + S.code, 2.1, .62, 256, (c, w, h) => { c.fillStyle = '#f4f4f0'; c.fillRect(0, 0, w, h); c.fillStyle = LINE_COLOR; c.fillRect(0, h - 20, w, 20); badge(c, S.code, 56, 66, 78); c.fillStyle = '#16202a'; c.textAlign = 'center'; c.textBaseline = 'middle'; fit(c, S.zh, w / 2 + 40, 52, w - 140, 62); fit(c, S.en, w / 2 + 40, 108, w - 130, 24, 'bold', EN); }); place(g, plate, this.plates || []);
    if (this.cno) place(g, decal('colNo' + S.code, .34, .62, 260, (c, w, h) => { c.fillStyle = LINE_COLOR; c.fillRect(0, 0, w, h); badge(c, S.code, w / 2, 38, 54, 'rgba(0,0,0,.25)'); c.fillStyle = LINE_TEXT; c.textAlign = 'center'; c.textBaseline = 'middle'; const t = [...S.zh], s = Math.min(30, 88 / t.length); c.font = `bold ${s}px ${FONT}`; t.forEach((ch, i) => c.fillText(ch, w / 2, 76 + s * .5 + i * s)); }), this.cno);
    this.pids = {}; const bw = Math.min(23.5, PL * 2 / Math.max(2, Math.round(PL * 2 / 23.5))), nb = Math.round(PL * 2 / bw);
    for (const { d, f, x, y, px } of P.D) {
      const T = terminal(d), last = T.i === this.i, left = px * d < 0;
      const band = sign(bw, .5, 88, (c, w, h) => { if (L.psd && !(RUBBER && S.i < 12)) return creamBand(c, w, h, S, T, last, left); c.fillStyle = LINE_COLOR; c.fillRect(0, 0, w, h); c.fillStyle = c.strokeStyle = LINE_TEXT; c.textBaseline = 'middle'; for (const k of [0, 1]) { const x0 = k * w / 2; c.textAlign = 'left'; c.lineWidth = 3; if (!last) { c.font = `bold 38px ${EN}`; c.fillText(left ? '←' : '→', left ? x0 + 40 : x0 + w * .29 - 60, h / 2); const a = left ? x0 + 96 : x0 + 30; fit(c, '往 ' + T.zh, a, h * .36, w * .19, 24); fit(c, 'To ' + T.en, a, h * .76, w * .19, 13, 'bold', EN); } else { fit(c, '終點站　本月台不提供搭乘', x0 + 40, h / 2, w * .26, 24); } const sx = x0 + w * .3; badge(c, S.code, sx, h / 2, 38, 'rgba(0,0,0,.28)'); c.fillStyle = LINE_TEXT; c.textAlign = 'left'; fit(c, S.zh, sx + 30, h * .36, 230, 26); fit(c, S.en, sx + 30, h * .78, 230, 12, 'bold', EN); } });
      const by = this.full ? y + 2.74 : this.top(f) - .42, bx = this.full ? x + px * .32 : x + px * .3; for (let k = 0; k < nb; k++) put(k ? dup(band) : band, bx, by, (k - (nb - 1) / 2) * bw, px * Math.PI / 2); if (!this.full) { b.box(M.dark, .05, .54, PL * 2, x + px * .26, by, 0); }
      for (let k = 0; k < CARS; k++) { const nd = DOOR_Z.length, a = decal('carNo' + k, .25, .25, 512, (c, w) => { c.fillStyle = LINE_COLOR; c.fillRect(0, 0, w, w); c.fillStyle = LINE_TEXT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `bold 34px ${FONT}`; c.fillText('車廂', 42, 46); c.font = `22px ${EN}`; c.fillText('Car', 42, 86); c.font = `bold 84px ${EN}`; c.fillText(k + 1, 96, 68); }); place(g, a, DOORS_Z.slice(k * nd, k * nd + nd).map(z => [x + px * .255, y + (this.full ? 1.95 : 1.1), z + .98, px * Math.PI / 2])); }
      // 到站顯示器
      const tx = canvasTex(512, 288, () => {}), mt = own(new THREE.MeshBasicMaterial({ map: tx, toneMapped: false, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -36 })), geo = new THREE.PlaneGeometry(1.15, .65); this.pids[d] = tx; const top = this.top(f);
      for (const u of [-.75, -.3, .15, .6]) { const z = u * PL, X = x + px * 1.35; for (const r of [0, Math.PI]) put(new THREE.Mesh(geo, mt), X, top - .72, z + (r ? -.022 : .022), r); this.p.box(M.frame, 1.23, .73, .036, X, top - .72, z); { const a = top - .36, c = this.over(f, X, z); b.box(M.dark, .06, c - a, .05, X, (a + c) / 2, z); } }
      this.setPids(d, null);
    }
    // 他線月台標示
    if (this.other) for (const { d, f, x, y } of P.D) { const o = this.other, s = sign(6, .5, 100, (c, w, h) => { c.fillStyle = o.color; c.fillRect(0, 0, w, h); c.fillStyle = DARK_TEXT.has(P.other) ? '#1c1c1c' : '#fff'; c.textBaseline = 'middle'; c.textAlign = 'center'; fit(c, o.zh + '月台　' + lineEn(P.other), w / 2, h / 2, w - 20, 32); }); for (let k = 0; k < 6; k++) put(k ? dup(s) : s, -x + .3, this.top(f) - .42, (k - 2.5) * PL / 3, Math.PI / 2); }
    // 懸吊指標：依動線圖決定每塊牌兩面的內容
    const W = flow(P), to = ds => [...new Set(ds.map(q => q.d))].map(terminal).filter(T => T.i !== this.i).map(T => ({ t: '往 ' + T.zh, e: 'To ' + T.en })), metro = S.transfers.filter(METRO), outer = S.transfers.filter(k => !METRO(k)), pass = S.pass && S.to && passItem(S.to), name = [{ code: S.code }, { t: S.zh.replace(/站$/, '') + '站', e: S.en }];
    const face = (w, h, items, x, y, z, lz, sc = 1) => { const m = sign(w, h, 200, (c, A, B) => drawBoard(c, A, B, items)); m.scale.setScalar(sc); put(m, x, y, z - lz * .022, lz > 0 ? Math.PI : 0); }; // lz：讀者面向
    // 節點 n 內、由 (x,z) 面向 lz 時可去的地方：閘門與其他樓梯
    const goals = (n, x, z, lz, skip) => {
      const L = [], exs = new Set(), dirs = new Set(n.ds.map(q => q.d)); if (skip) for (const q of W.beyond(skip, n).ds) dirs.add(q.d);
      for (const q of n.gates) L.push([{ x: (q.g.x0 + q.g.x1) / 2, z: q.g.z }, { ex: q.ex }, 0]);
      for (const e of n.ks) if (e !== skip) { const p = W.end(e, n), r = W.beyond(e, n), o = []; if (r.ex.length) o.push({ ex: r.ex }); else { const t = to(r.ds.filter(q => !dirs.has(q.d))); if (t.length) o.push(...t); } if (o.length) L.push([p, o, 1]); }
      const out = []; for (const [p, o] of L.map(l => [l[0], [].concat(l[1]), l[2], rel(x, z, 0, lz, l[0].x, l[0].z), Math.hypot(l[0].x - x, l[0].z - z)]).sort((a, b) => (a[3] === 'b') - (b[3] === 'b') || a[4] - b[4])) { const key = JSON.stringify(o); if (exs.has(key)) continue; exs.add(key); out.push({ a: rel(x, z, 0, lz, p.x, p.z), o }); }
      if (pass && P.F[S.pass.f] && W.at(S.pass.f, S.pass.x, S.pass.z) === n) out.push({ a: rel(x, z, 0, lz, S.pass.x, S.pass.z), o: [pass] }); return out;
    };
    const hung = []; for (const n of W.nodes) for (const e of n.ks) {
      const k = e.k, up = e.lo === n, plat = P.F[n.f].k === 'plat', lz = up ? k.q : -k.q, z = (up ? k.zl : k.zh) - lz * (plat ? 2.6 : 2), x = k.x, r = W.beyond(e, n), R = n.R.find(q => x > q[0] && x < q[1] && z > q[2] + .3 && z < q[3] - .3), H = this.top(n.f); if (!R || hung.some(q => q[2] === n.f && Math.abs(q[0] - x) < 3.3 && Math.abs(q[1] - z) < 2.5)) continue; hung.push([x, z, n.f]);
      const own = new Set(n.ds.map(q => q.d)), front = [{ a: up ? 'u' : 'd' }], t = to(r.ds.filter(q => !own.has(q.d))); if (r.ex.length) front.push({ ex: r.ex }); if (plat || !r.ex.length) front.push(...(t.length || r.ex.length ? t : [{ t: '月台', e: 'Platforms' }])); if (r.ex.length && plat) front.push(...metro.filter(l => l !== P.other).map(ln => ({ ln, tight: 1 })));
      const gs = goals(n, x, z, -lz, e), near = gs.filter(q => q.a !== 'b'), back = (plat ? near.filter(q => q.a === 'u').slice(0, 1) : near.length ? [...near, ...gs.filter(q => q.a === 'b')].slice(0, 3) : gs.slice(0, 3)).flatMap(q => [{ a: q.a }, ...q.o]);
      const w = Math.min(plat ? 3 : 3.4, (Math.min(x - R[0], R[1] - x) - .1) * 2), sc = Math.min(1, w / (plat ? 3 : 3.4)), B = plat ? 3 : 3.4, y = H - (plat ? .55 : .42); face(B, .42, front, x, y, z, lz, sc); face(B, .42, back.length ? back : name, x, y, z, -lz, sc);
      b.box(M.frame, (B + .06) * sc, .48 * sc, .036, x, y, z); for (const s of [-1.2, 1.2]) { const a = y + .2 * sc, c = this.over(n.f, x + s * sc, z); b.cyl(M.dark, .014, c - a, x + s * sc, (a + c) / 2, z, 0, 0, 0, 6); }
    }
    // 閘門上方：進站面為本站與月台方向，出站面為出口
    for (const n of W.nodes) for (const { g: q, ex } of n.gates) {
      const y = this.top(q.f) - .42, X = (q.x0 + q.x1) / 2, sc = Math.min(1, (q.x1 - q.x0) / 6), here = to(n.ds), one = n.ds.length && new Set(P.D.map(k => k.d)).size > new Set(n.ds.map(k => k.d)).size;
      face(4.6, .5, [...name, { a: 'u' }, ...(one && here.length ? here : [{ t: LINE_ZH + '月台', e: LINE.en + ' Platforms' }]), ...metro.map(ln => ({ ln, tight: 1 }))], X, y, q.z + q.out, -q.out, sc); face(4.6, .5, [{ a: 'u' }, { ex: ex.length ? ex : [{ no: '' }], nm: 1 }, ...outer.map(ln => ({ ln, tight: 1 }))], X, y, q.z + q.out, q.out, sc); b.box(M.frame, 4.66 * sc, .54 * sc, .036, X, y, q.z + q.out);
    }
  }
  setPids(d, sec, note, to) {
    const t = this.pids[d]; if (!t) return; const key = sec == null ? note || '-' : sec > 60 ? Math.ceil(sec / 60) + '分' : sec > 20 ? '1分' : '進站中'; if (this['p' + d] === key + to) return; this['p' + d] = key + to;
    const g = t.g, T = terminal(d); g.fillStyle = '#0c2036'; g.fillRect(0, 0, 512, 288); g.fillStyle = LINE_COLOR; g.fillRect(0, 0, 512, 66); g.fillStyle = LINE_TEXT; g.textBaseline = 'middle'; g.textAlign = 'left'; fit(g, LINE_ZH, 18, 34, 230, 34); g.textAlign = 'right'; fit(g, this.S.zh, 494, 34, 230, 34);
    g.textAlign = 'center'; g.fillStyle = '#fff'; if (T.i === this.i) fit(g, '本月台列車為終點站', 256, 170, 480, 44); else { fit(g, '往 ' + (to || T.zh), 256, 120, 480, 46); g.fillStyle = key === '進站中' ? '#ffcf3a' : '#7ff0a6'; fit(g, key, 256, 215, 480, 80); } t.needsUpdate = true;
  }
  // 車站資訊圖：依本站模型的各層平面繪製
  mapDecal() {
    const { S, P } = this; return decal('gmap' + S.code, 1.28, 1.58, 330, (c, w, h) => {
      c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = LINE_COLOR; c.fillRect(0, 0, w, 70); badge(c, S.code, 38, 35, 50, 'rgba(0,0,0,.25)'); c.fillStyle = LINE_TEXT; c.textAlign = 'left'; c.textBaseline = 'middle'; fit(c, S.zh.replace(/站$/, '') + '站資訊圖', 74, 26, w - 86, 25); fit(c, S.en + ' Station Map', 74, 52, w - 86, 13, 'normal', EN);
      const F = [...P.F].sort((a, b) => b.y - a.y), Zm = P.half + 3, sx = (w - 30) / (Zm * 2), rh = Math.min(96, 330 / F.length), X = z => w / 2 - z * sx; F.forEach((f, i) => { const y0 = 84 + i * (rh + 12), ym = y0 + 20 + (rh - 20) / 2, sy = Math.min(sx * 1.4, (rh - 22) / 22), R = ([a, b, u, v], col) => { c.fillStyle = col; c.fillRect(X(v), ym + a * sy, (v - u) * sx, (b - a) * sy); }; c.fillStyle = '#223'; c.font = `bold 14px ${FONT}`; c.textAlign = 'left'; c.fillText(f.name, 14, y0 + 8); for (const r of f.R) R(r, f.k === 'plat' ? '#f6df8b' : '#e8ecef'); for (const d of P.D) if (d.f === f.i) R([d.x - .8, d.x + .8, -PL, PL], LINE_COLOR); for (const k of P.K) if (k.lo === f.i || k.hi === f.i) R([k.x - k.hw, k.x + k.hw, k.a, k.b], '#c33'); for (const v of P.V) if (v.fs.includes(f.i)) R([v.x - 1.5, v.x + 1.5, v.z - 1.5, v.z + 1.5], '#1787c9'); for (const q of P.G) if (q.f === f.i) R([q.x0, q.x1, q.z - .8, q.z + .8], '#444'); for (const e of P.E) if (e.f === f.i) { const x = clamp(X(e.z), 14, w - 14), y = ym + e.x * sy; c.fillStyle = '#f5c51d'; c.fillRect(x - 9, y - 9, 18, 18); c.fillStyle = '#111'; c.textAlign = 'center'; c.font = `bold 12px ${EN}`; c.fillText(e.no, x, y + 1); } });
      c.textAlign = 'left'; c.fillStyle = '#223'; uq2(P.E).slice(0, 10).forEach((e, k) => fit(c, `${e.no || '出口'}　${e.zh || ''}`, k % 2 ? w / 2 + 4 : 14, h - 82 + (k >> 1) * 17, w / 2 - 20, 12, 'normal')); });
  }
  people() {
    const B = GStation.bodies ??= Array.from({ length: 8 }, () => { const q = person(false); q.shared = true; return q; }), { P } = this, R = Math.random; this.npc = [];
    const add = (o, x, y, z, ry) => { const m = o.m = new THREE.Mesh(B[R() * 8 | 0], this.M.skin); m.castShadow = true; m.position.set(x, y, z); m.rotation.y = ry; this.group.add(m); this.npc.push(o); }, solid = (f, x, z) => P.K.some(k => (k.lo === f || k.hi === f) && Math.abs(x - k.x) < k.hw + .4 && z > k.a - .8 && z < k.b + .8) || P.V.some(v => v.fs.includes(f) && Math.abs(x - v.x) < 1.5 && Math.abs(z - v.z) < 1.8);
    for (const { d, f, x, y, px } of P.D) if (terminal(d).i !== this.i) DOORS_Z.forEach(z => { if (R() < .4) return; const hx = x + px * (1.25 + R() * .8), hz = z + (R() < .5 ? -1 : 1) * (1.05 + R() * .25); if (solid(f, hx, hz)) return; add({ d, x, px, y, door: z, hx, hz, delay: 2 + R() * 5, t: 0, gone: 0 }, hx, y, hz, px * Math.PI / 2); });
    for (const q of P.G) for (let k = 0; k < 4; k++) { const r = P.F[q.f].R.find(r => q.z > r[2] && q.z < r[3] && r[1] - .5 > q.x0); if (!r) continue; const w = r[1] - r[0]; let x = 0, lo, hi, ok = false; for (let t = 0; t < 14 && !ok; t++) { x = r[0] + 1.2 + R() * (w - 2.4); [lo, hi] = q.out > 0 ? [Math.max(r[2] + 1, q.z - 26), q.z - 2.5] : [q.z + 2.5, Math.min(r[3] - 1, q.z + 26)]; ok = hi - lo > 4; for (let z = lo; ok && z <= hi; z += .7) if (solid(q.f, x, z) || this.blocks.some(b => b[0] === q.f && x > b[1] - .35 && x < b[2] + .35 && z > b[3] - .35 && z < b[4] + .35)) ok = false; } if (!ok) continue; const z = lo + R() * (hi - lo), y = P.F[q.f].y; add({ walk: true, lo, hi, dz: R() < .5 ? 1 : -1, z, y0: y }, x, y, z, 0); }
  }
  update(dt, doors) {
    this.moveEsc(dt); for (const l of this.lifts) l.update(dt); this.wt = ((this.wt || 0) + dt) % 1; for (const [d, s] of Object.entries(this.sets)) s.wm.color.set(this.alert?.[d] && this.wt < .5 ? '#ff2a1e' : '#4a1512');
    for (const o of this.npc) {
      const p = o.m.position; if (o.walk) { o.z += o.dz * dt * 1.1; if (o.z > o.hi) o.dz = -1; else if (o.z < o.lo) o.dz = 1; p.z = o.z; o.m.rotation.y = o.dz > 0 ? Math.PI : 0; p.y = o.y0 + Math.abs(Math.sin(o.z * 4)) * .025; continue; }
      const open = doors[o.d] || 0, e = (p.x - o.x) * o.px;
      if (o.gone > 0) { o.gone -= dt; if (o.gone <= 0 && !open) { o.m.visible = true; o.t = 0; p.set(o.hx, o.y, o.hz); } else if (o.gone <= 0) o.gone = 5; continue; }
      if (open > .9) o.t += dt; else if (open === 0) o.t = 0;
      if (o.t > o.delay || (o.t > 0 && e < .5)) { const tx = Math.abs(p.z - o.door) < .35 ? o.x - o.px * 1.3 : o.hx, dx = tx - p.x, dz = o.door - p.z, l = Math.hypot(dx, dz) || 1, v = Math.min(l, 1.2 * dt); p.x += dx / l * v; p.z += dz / l * v; o.m.rotation.y = Math.atan2(-dx, -dz); p.y = o.y + Math.abs(Math.sin(o.t * 6)) * .02; if (e < -1.1) { o.m.visible = false; o.gone = 45 + Math.random() * 25; } }
    }
  }

  // ── 行走 ── c：{ f 樓層, on: null|'ramp'|'lift', k 樓梯, l 梯道, lift }；ev(名稱, 資料) 回報事件；canBoard(d) 該方向列車是否可上車
  walk(c, p, x, z, ev, canBoard) {
    const { P } = this, F = P.F[c.f]; if (!c.on && this.S.pass?.f === c.f) { const w = passWalk(this.S.pass, p, x, z, ev); if (w != null) return w; }
    if (c.on === 'ramp') { const { k, l } = c, X = k.x + l.x, u = (z - k.zl) * k.q; if (Math.abs(x - X) > Math.max(.06, l.w / 2 - .22) && Math.abs(x - X) > Math.abs(p.x - X)) return false; if (u < 0) { c.f = k.lo; c.on = null; } else if (u > k.run) { c.f = k.hi; c.on = null; } return true; }
    for (const L of c.on === 'lift' ? [c.lift] : this.lifts) { const w = L.walk(p.x, p.z, x, z, c.on === 'lift', c.f); if (w === false) return false; if (w === 'out') { c.f = L.lv; c.on = null; c.lift = null; } if (w === 'in') { c.on = 'lift'; c.lift = L; ev('lift', L); } if (w || c.on === 'lift') return true; }
    for (const [f, a, b, q, e] of this.blocks) if (f === c.f && x > a - .2 && x < b + .2 && z > q - .2 && z < e + .2 && !(p.x > a - .2 && p.x < b + .2 && p.z > q - .2 && p.z < e + .2)) return false;
    for (const k of P.K) {
      const lo = k.lo === c.f, hi = k.hi === c.f; if (!lo && !hi) continue; const u = (z - k.zl) * k.q, o = (p.z - k.zl) * k.q, X = x - k.x;
      if ((lo ? o <= .01 && u > 0 && u < 1 : o >= k.run - .01 && u < k.run && u > k.run - 1) && Math.abs(X) < k.hw) { const l = k.lanes.reduce((a, l) => Math.abs(l.x - X) < Math.abs(a.x - X) ? l : a); if (Math.abs(X - l.x) > l.w / 2 + .08) return false; if (l.k && l.k !== (lo ? 1 : -1)) { ev('wrong', l.k); return false; } c.on = 'ramp'; c.k = k; c.l = l; return true; }
      if (u > 0 - (hi ? .15 : 0) && u < k.run + (lo ? .45 : 0) && Math.abs(X) < k.hw + .3) { if (hi && Math.abs(X) < k.hw && u > k.run - .05) continue; return false; }
    }
    if (F.k === 'plat') for (const d of P.D) if (d.f === c.f && Math.abs(z) < PL) { const e = (x - d.x) * d.px; if (e < .4 && e > -1.2) { if (!DOORS_Z.some(q => Math.abs(q - z) < .6) || !canBoard(d.d)) return false; if (e < -.15) ev('board', d); return true; } }
    if (this.other && F.k === 'plat' && x < -P.D[0].x + .9) { ev('across', c.f); return false; }
    for (const e of [-.35, .35]) for (const q of [-.35, .35]) if (!inside(F.R, x + e, z + q)) { const E = P.E.find(v => v.f === c.f && Math.hypot(v.x - x, v.z - z) < 1.6); if (E) ev('exit', E); return false; }
    for (const g of this.gl) if (g.f === c.f && Math.abs(z - g.z) < .95) { if (x < g.x0 || x > g.x1) continue; if (!g.xs.some(q => Math.abs(q - x) < .72)) return false; const was = (p.z - g.z) * g.out, now = (z - g.z) * g.out; if (was * now <= 0 && was !== now) ev(now < was ? 'in' : 'out', g); }
    return true;
  }
  y(c, p) { return c.on === 'lift' ? c.lift.y : c.on === 'ramp' ? this.P.F[c.k.lo].y + c.k.rise * clamp((p.z - c.k.zl) * c.k.q / c.k.run, 0, 1) : this.P.F[c.f].y; }
  dispose() { this.group.removeFromParent(); dispose(this.group); }
}
const uq2 = a => a.filter((v, i) => a.findIndex(u => (u.no ?? u) === (v.no ?? v)) === i);
