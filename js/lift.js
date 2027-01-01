// 電梯：玻璃梯井、有牆有門的車廂、各層外門、樓層顯示。各層可任意指定，供不同站型共用。
import * as THREE from 'three';
import { Batch, canvasTex, own, FONT, EN, roundRect } from './kit.js';

const D = new THREE.Object3D(), OPEN_W = .5, HD = 2.12;
let leafG, padM, litG, litM;
// 門扇：不鏽鋼框與玻璃窗
function leafGeo(M) {
  if (leafG) return leafG; const b = new Batch();
  for (const e of [-1, 1]) b.box(M.steel, .07, HD, .035, e * .24, HD / 2, 0);
  b.box(M.steel, .42, .34, .035, 0, .17, 0).box(M.steel, .42, .1, .035, 0, HD - .05, 0).box(M.steel, .42, .05, .035, 0, 1.0, 0).box(M.psdGlass, .42, HD - .42, .012, 0, .34 + (HD - .44) / 2, 0);
  leafG = b.build().children.map(m => (m.geometry.shared = true, [m.geometry, m.material])); return leafG;
}
// 車廂操作盤：opt 為樓層按鈕名稱（由上到下）
const padTex = names => canvasTex(160, 512, (c, w, h) => {
  c.fillStyle = '#c3c8cb'; c.fillRect(0, 0, w, h); c.strokeStyle = '#7d8488'; c.lineWidth = 3; c.strokeRect(5, 5, w - 10, h - 10); c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = '#23282c'; c.font = `bold 17px ${FONT}`; c.fillText('緊急對講', w / 2, 142); c.fillStyle = '#d23a2e'; c.beginPath(); c.arc(w / 2, 180, 20, 0, 7); c.fill();
  names.forEach((n, i) => { const y = 246 + i * 58; c.fillStyle = '#fff'; c.beginPath(); c.arc(48, y, 21, 0, 7); c.fill(); c.strokeStyle = '#e39a1c'; c.lineWidth = 4; c.stroke(); c.fillStyle = '#23282c'; c.font = `bold 17px ${FONT}`; c.fillText(n, 48, y); c.font = '22px serif'; c.fillText('⠿⠇', 112, y); });
  for (const [x, t] of [[48, '◀▶'], [112, '▶◀']]) { c.fillStyle = '#fff'; roundRect(c, x - 24, 448, 48, 36, 8); c.fill(); c.strokeStyle = '#7d8488'; c.lineWidth = 2; c.stroke(); c.fillStyle = '#23282c'; c.font = `bold 18px ${EN}`; c.fillText(t, x, 467); }
});

// o：{ x, z, q, stops: [{ k: 代號, y: 地面高, name, top: 該層天花板高 }]（由低到高）}；q 為門朝向（±z）
export class Lift {
  constructor(M, b, p, g, o) {
    Object.assign(this, o); const { x, z, q, stops } = o, n = stops.length, lo = stops[0], hi = stops[n - 1], roof = hi.y + 2.75;
    this.y = lo.y; this.lv = this.to = lo.k; this.door = 0; this.open = false; const Z = v => z + q * v;
    // ── 梯井：樓層之間以實牆封閉，各層為玻璃 ──
    for (const e of [-1, 1]) for (const f of [-1, 1]) p.box(M.steel, .09, roof - lo.y, .09, x + e * .965, (lo.y + roof) / 2, z + f * .965);
    b.box(M.steel, 2.04, .1, 2.04, x, roof, z); b.box(M.dark, 1.84, .02, 1.84, x, roof - .06, z);
    stops.forEach((s, i) => {
      const top = i < n - 1 ? s.top : roof, y = s.y, H = top - y, up = stops[i + 1]?.y;
      for (const e of [-1, 1]) b.box(M.psdGlass, .024, H, 1.86, x + e * .97, y + H / 2, z).box(M.steel, .04, .1, 1.86, x + e * .97, y + .05, z).box(M.steel, .04, .06, 1.86, x + e * .97, y + 2.3, z);
      b.box(M.psdGlass, 1.86, H, .024, x, y + H / 2, Z(-.97)).box(M.steel, 1.86, .1, .04, x, y + .05, Z(-.97)).box(M.steel, 1.86, .06, .04, x, y + 2.3, Z(-.97));
      if (up) { // 樓板與天花板之間
        const h = up - top + .04, c = (up + top) / 2 - .02; for (const e of [-1, 1]) b.box(M.concrete, .06, h, 1.98, x + e * .965, c, z); for (const f of [-1, 1]) b.box(M.concrete, 1.98, h, .06, x, c, z + f * .965);
      }
      // 門框、門楣與外側按鈕
      for (const e of [-1, 1]) p.box(M.steel, .43, HD + .02, .07, x + e * .715, y + HD / 2, Z(.99));
      p.box(M.cap, 2.02, .36, .12, x, y + HD + .19, Z(1)); if (top - y > HD + .42) b.box(M.psdGlass, 1.86, top - y - HD - .37, .024, x, (top + y + HD + .37) / 2, Z(.97));
      b.box(M.steel, 1.1, .022, .2, x, y + .002, Z(.93)); b.box(M.tactile, 1.2, .008, .6, x, y + .004, Z(1.55));
      const bx = x + q * .74; b.box(M.frame, .13, .34, .02, bx, y + 1.08, Z(1.032)); (n === 1 ? [] : i === 0 ? [0] : i === n - 1 ? [0] : [-.06, .06]).forEach(v => b.cyl(M.warm, .032, .02, bx, y + 1.04 + v, Z(1.045), Math.PI / 2, 0, 0, 18)); b.box(M.white, .09, .06, .01, bx, y + 1.2, Z(1.046));
    });
    // ── 車廂 ──
    const c = new Batch(), F = v => q * v; this.cab = new THREE.Group(); this.cab.position.set(x, this.y, z); g.add(this.cab);
    c.box(M.dark, 1.72, .07, 1.72, 0, -.025, 0).box(M.steel, 1.72, .012, .05, 0, .013, F(.82)); c.box(M.steel, 1.74, .08, 1.74, 0, 2.38, 0);
    for (const e of [-1, 1]) c.box(M.lamp, .16, .02, 1.3, e * .45, 2.33, 0); c.box(M.frame, .3, .015, .3, 0, 2.335, F(-.35)); c.cyl(M.white, .05, .04, .7, 2.32, F(-.7), 0, 0, 0, 14); c.box(M.steel, 1.3, .5, 1.3, 0, 2.66, 0);
    // 側牆與後牆：下段鋼板、上段玻璃窗、扶手、防撞條
    const wall = (w, d, X, V, solid) => { const t = .035, W = w || t, T = d || t; c.box(M.steel, W, .98, T, X, .5, F(V)).box(M.steel, W, .3, T, X, 2.19, F(V)).box(solid ? M.steel : M.psdGlass, w ? w - .2 : solid ? .03 : .014, 1.06, d ? d - .2 : solid ? .03 : .014, X, 1.51, F(V)); for (const e of [-1, 1]) c.box(M.steel, w ? .1 : t, 1.06, d ? .1 : t, X + (w ? e * (w / 2 - .05) : 0), 1.51, F(V + (d ? e * (d / 2 - .05) : 0))); };
    wall(0, 1.7, -.85, 0, true); wall(0, 1.7, .85, 0); wall(1.7, 0, 0, -.85);
    for (const e of [-1, 1]) { c.cyl(M.pole, .019, 1.4, e * .775, .9, F(-.02), Math.PI / 2, 0, 0, 12); for (const v of [-.6, 0, .56]) c.box(M.pole, .06, .025, .025, e * .805, .9, F(v)); c.box(M.rubber, .02, .12, 1.6, e * .826, .3, 0); }
    c.cyl(M.pole, .019, 1.34, 0, .9, F(-.775), 0, 0, Math.PI / 2, 12); for (const v of [-.5, 0, .5]) c.box(M.pole, .025, .025, .06, v, .9, F(-.805)); c.box(M.rubber, 1.6, .12, .02, 0, .3, F(-.826));
    // 門側：兩側面板、門楣
    for (const e of [-1, 1]) c.box(M.steel, .34, 2.34, .05, e * .69, 1.17, F(.83)); c.box(M.steel, 1.7, .24, .05, 0, 2.24, F(.83)); c.box(M.frame, .5, .17, .012, 0, 2.235, F(.8));
    c.build(this.cab);
    const ry = q > 0 ? Math.PI : 0, names = stops.map(s => s.name).reverse(), key = names.join(); padM ??= {}; padM[key] ??= new THREE.MeshStandardMaterial({ map: padTex(names), roughness: .35, metalness: .3, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -36 });
    const add = (geo, m, X, y, V, r, r2 = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(X, y, F(V)); o.rotation.set(0, r, r2); this.cab.add(o); return o; };
    add(new THREE.PlaneGeometry(.24, .77), padM[key], q * .69, 1.28, .803, ry); // 門旁操作盤
    c.m.clear(); const side = -1; { const m = add(new THREE.BoxGeometry(.03, .2, .5), M.steel, side * .826, 1.12, -.1, 0); stops.forEach((s, i) => { const v = -.1 + (i - (n - 1) / 2) * .13; add(new THREE.CylinderGeometry(.03, .03, .02, 18), M.warm, side * .807, 1.12, v, 0, Math.PI / 2); }); m.name = '輪椅操作盤'; }
    // 樓層顯示：車廂內門楣與各層門楣共用一張畫面
    this.tex = canvasTex(256, 80, () => {}); this.scr = own(new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -36 })); add(new THREE.PlaneGeometry(.46, .144), this.scr, 0, 2.235, .79, ry);
    for (const s of stops) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.46, .144), this.scr); m.position.set(x + q * .72, s.y + HD + .19, Z(1.066)); m.rotation.y = q > 0 ? 0 : Math.PI; g.add(m); }
    // ── 門扇：各層外門與車廂門 ──
    this.leaf = leafGeo(M).map(([geo, mat]) => { const m = new THREE.InstancedMesh(geo, mat, n * 2 + 2); m.frustumCulled = false; m.renderOrder = mat.transparent ? 2 : 0; g.add(m); return m; });
    // 按鈕燈：各層叫車鈕與車廂內樓層鈕，按下後亮到抵達
    const lit = (grp, X, y, Zz, r) => { const o = new THREE.Mesh(litG ??= Object.assign(new THREE.CircleGeometry(.03, 20), { shared: true }), litM ??= new THREE.MeshBasicMaterial({ color: '#ff9a1c', toneMapped: false })); o.position.set(X, y, Zz); o.rotation.y = r; o.visible = false; grp.add(o); return o; };
    this.lamps = stops.map((s, i) => ({ k: s.k, out: lit(g, x + q * .74, s.y + 1.04, Z(1.058), q > 0 ? 0 : Math.PI), pad: lit(this.cab, q * .69 + (ry ? 1 : -1) * .048, this.padY(i), F(.799), ry) })); this.hold = 0; this.want = null;
    this.update(0);
  }
  padY(i) { return 1.28 + .385 - .77 * (246 + (this.stops.length - 1 - i) * 58) / 512; }
  // 按鈕：外側叫車（同層則開門）、車廂內選樓層、開門鈕
  call(k) { if (this.lv === this.to && this.lv === k) this.hold = 6; else if (this.lv === this.to) { this.want = k; this.hold = 0; } else this.next = k; }
  select(k) { if (this.lv !== this.to) return false; if (k === this.lv) this.hold = 6; else { this.want = k; this.hold = 0; } return true; }
  // 每格呼叫一次。inside 表示玩家在車廂裡，block 表示站在門口（不關門）
  run(dt, block) {
    if (this.lv === this.to) {
      if (this.ding) this.hold = 7; if (block) this.hold = Math.max(this.hold, 1.2); this.hold = Math.max(0, this.hold - dt);
      if (this.next != null && !this.hold && this.want == null) { if (this.next !== this.lv) this.want = this.next; else this.hold = 6; this.next = null; }
      if (this.want != null && !block) { this.to = this.want; this.want = null; }
    }
    this.open = this.hold > 0; const on = this.want ?? (this.lv !== this.to ? this.to : null); for (const l of this.lamps) l.out.visible = l.pad.visible = l.k === on || l.k === this.next;
  }
  // 準心對到哪個按鈕：o、d 為車站座標的視線。回傳 { k } 樓層、{ open } 開門、{ call } 外側叫車
  aim(o, d, inside, lv) {
    const hit = (ax, v) => { const t = (v - o[ax]) / d[ax]; return t > 0 && t < 2.4 ? { x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t } : null; };
    if (!inside) { const s = this.stop(lv), h = s && hit('z', this.z + this.q * 1.045); return h && Math.abs(h.x - this.x - this.q * .74) < .16 && Math.abs(h.y - s.y - 1.08) < .24 ? { call: true } : null; }
    let h = hit('z', this.z + this.q * .803); if (h && Math.abs(h.x - this.x - this.q * .69) < .14) { const y = h.y - this.y, i = this.stops.findIndex((_, i) => Math.abs(y - this.padY(i)) < .044); if (i >= 0) return { k: this.stops[i].k }; if (y > .9 && y < 1.02) return { open: true }; }
    h = hit('x', this.x - .807); if (h && Math.abs(h.y - this.y - 1.12) < .11) { const n = this.stops.length, i = Math.round(((h.z - this.z) * this.q + .1) / .13 + (n - 1) / 2); if (this.stops[i]) return { k: this.stops[i].k }; }
    return null;
  }
  stop(k) { return this.stops.find(s => s.k === k); }
  update(dt) {
    const T = this.stop(this.to), dy = T.y - this.y;
    if (this.lv !== this.to) {
      if (this.door > 0) this.door = Math.max(0, this.door - dt / 1.8);
      else { this.start ??= this.y; const gone = Math.abs(this.y - this.start), v = Math.min(1, .22 + Math.min(Math.abs(dy), gone) * 1.1); this.y += Math.sign(dy) * Math.min(Math.abs(dy), v * dt); if (Math.abs(this.y - T.y) < .002) { this.y = T.y; this.lv = this.to; this.start = null; this.ding = true; } }
    } else this.door = Math.max(0, Math.min(1, this.door + (this.open ? dt : -dt) / 1.8));
    this.cab.position.y = this.y; const e = this.door * this.door * (3 - 2 * this.door); let i = 0;
    const put = (y, v, o) => { for (const s of [-1, 1]) { D.position.set(this.x + s * (.275 + o * OPEN_W * .92), y + .01, this.z + this.q * v); D.updateMatrix(); for (const m of this.leaf) m.setMatrixAt(i, D.matrix); i++; } };
    for (const s of this.stops) put(s.y, .935, s.k === this.lv && this.lv === this.to || s.k === this.lv && this.door > 0 ? e : 0); put(this.y, .878, e);
    for (const m of this.leaf) m.instanceMatrix.needsUpdate = true;
    const near = this.stops.reduce((a, s) => Math.abs(s.y - this.y) < Math.abs(a.y - this.y) ? s : a), ar = this.lv === this.to ? '' : dy > 0 ? '▲' : '▼', t = ar + near.name; if (t === this.shown) return; this.shown = t;
    const c = this.tex.g; c.fillStyle = '#0b0d0f'; c.fillRect(0, 0, 256, 80); c.fillStyle = '#ff9a2e'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `bold 46px ${FONT}`; c.fillText(near.name, ar ? 156 : 128, 42); if (ar) c.fillText(ar, 48, 42); this.tex.needsUpdate = true;
  }
  // 能否走到 (nx, nz)：inside 表示人在車廂內。回傳 null 不相干、false 擋住、true 可走、'in' 進車廂、'out' 出車廂
  walk(px, pz, nx, nz, inside, lv) {
    const X = nx - this.x, u = (nz - this.z) * this.q, U = (pz - this.z) * this.q, ready = this.door > .75 && this.lv === this.to;
    if (inside) { if (u > .62 ? !(ready && Math.abs(X) < .42) : Math.abs(X) > .64 || u < -.6) return false; return u > 1.25 ? 'out' : true; }
    if (Math.abs(X) > 1.25 || Math.abs(u) > 1.3) return null;
    if (ready && this.lv === lv && Math.abs(X) < .42 && u > 0 && u < U + 1e-6) return u < .85 ? 'in' : true;
    const was = Math.abs(px - this.x) <= 1.25 && Math.abs(U) <= 1.3; return was && Math.hypot(X, u) >= Math.hypot(px - this.x, U) - 1e-6 ? null : false; // 已在範圍內時只准往外
  }
  near(px, pz) { return Math.hypot(px - this.x, pz - this.z - this.q * 1.2); }
}
