import * as THREE from 'three';
import { Batch, box, canvasTex, dispose, own, badge, chips, fit, FONT, EN, person } from './kit.js';
import { STATIONS, TRACK_X, STATION_HALF as SH, FLOOR_Y as FY, LINE_COLOR, CARS, CAR_LEN, DOOR_Z, terminal, TRANSFERS } from './data.js';

export const CY = 5.9;                    // 穿堂層地面高度
export const PX = 4.98;                   // 月台邊緣
export const STAIR = { z0: 14, z1: 23, x: 2.35 };
export const GATE_Z = 36, END_Z = 50;
export const DOORS_Z = []; for (let i = 0; i < CARS; i++) for (const z of DOOR_Z) DOORS_Z.push(z + (i - (CARS - 1) / 2) * CAR_LEN);
const WX = 9.7, TR = 2.75, TCY = 2.05;

function sign(w, h, px, draw) { const t = canvasTex(Math.round(w * px), Math.round(h * px), draw); return new THREE.Mesh(new THREE.PlaneGeometry(w, h), own(new THREE.MeshBasicMaterial({ map: t, color: '#e8e8e8' }))); }

export class Station {
  constructor(M, line, i) {
    this.M = M; this.i = i; const S = this.S = STATIONS[i], g = this.group = new THREE.Group(), b = new Batch();
    const s = line.stationS[i], t = line.tangent(s); line.point(s, g.position);
    g.rotation.y = Math.atan2(-t.x, -t.z);
    const theme = own(new THREE.MeshStandardMaterial({ color: S.theme, roughness: .45, map: this.wallTex(S) }));
    const accent = own(new THREE.MeshStandardMaterial({ color: S.theme, roughness: .5 }));
    // 月台層
    const holes = []; // 樓梯口
    b.box(M.floor, PX * 2 - .8, .2, 144, 0, FY - .1, 0);
    for (const d of [-1, 1]) {
      b.box(M.concourse, .4, .2, 144, d * (PX - .2), FY - .1, 0); b.box(M.tactile, .3, .012, 141, d * (PX - .72), FY + .004, 0);
      b.box(M.concrete, .15, FY, 144, d * (PX - .1), FY / 2 - .1, 0);
      b.box(theme, .12, 2.7, SH * 2, d * WX, 2.55, 0); b.box(M.concrete, .14, 1.5, SH * 2, d * WX, .45, 0); b.box(M.slab, .16, .6, SH * 2, d * WX, 4.15, 0);
      b.box(M.slab, 4.7, .3, SH * 2, d * 7.35, -.35, 0);
      for (const q of [-1, 1]) b.box(M.rail, .07, .16, SH * 2, d * TRACK_X + q * .7525, -.08, 0);
      b.box(M.yellow, .12, .1, SH * 2, d * (TRACK_X + 1.45), .12, 0);
      for (let z = -SH + 1; z < SH; z += 1.4) b.box(M.concrete, 2.3, .1, .28, d * TRACK_X, -.17, z);
      // 月台門
      for (let k = 0; k <= DOORS_Z.length; k++) {
        const a = k ? DOORS_Z[k - 1] + .85 : -71, c = k < DOORS_Z.length ? DOORS_Z[k] - .85 : 71, w = c - a, z = (a + c) / 2;
        b.box(M.steel, .16, .3, w, d * (PX - .14), FY + .15, z); b.box(M.psdGlass, .03, .85, w - .1, d * (PX - .14), FY + .72, z); b.box(M.steel, .18, .1, w, d * (PX - .14), FY + 1.2, z); b.box(M.blue, .185, .05, w, d * (PX - .14), FY + 1.13, z);
        for (const e of [a + .08, c - .08]) b.box(M.steel, .2, 1.24, .16, d * (PX - .14), FY + .62, e);
      }
    }
    b.box(M.slab, PX * 2 + .2, .3, SH * 2, 0, -.35, 0);
    // 天花板與樓板（留樓梯口）
    const slab = (mat, y, th, z0, z1, x0, x1) => b.box(mat, x1 - x0, th, z1 - z0, (x0 + x1) / 2, y, (z0 + z1) / 2);
    const { z0, z1, x } = STAIR;
    for (const [m, y, th] of [[M.slat, 4.42, .06], [M.concourse, CY - .1, .2]]) {
      slab(m, y, th, -SH, -z1, -WX, WX); slab(m, y, th, z1, SH, -WX, WX); slab(m, y, th, -z0, z0, -WX, WX);
      for (const q of [-1, 1]) for (const e of [-1, 1]) slab(m, y, th, q > 0 ? z0 : -z1, q > 0 ? z1 : -z0, e > 0 ? x : -WX, e > 0 ? WX : -x);
    }
    for (const d of [-1, 1]) {
      for (let z = -68; z <= 68; z += 8) b.box(M.lamp, .22, .05, 5.6, d * 3.4, 4.37, z);
      b.box(M.slab, 2.6, .5, SH * 2, d * 8.4, 4.68, 0);
      for (let z = -44; z <= 44; z += 8) b.box(M.lamp, .3, .05, 5.4, d * 4.6, 8.92, z);
    }
    for (const q of [-1, 1]) for (let z = 32; z <= 68; z += 9) {
      if (S.wall === 'temple') { b.cyl(accent, .38, 3.3, 0, FY + 1.65, q * z, 0, 0, 0, 20); b.cyl(M.yellow, .42, .18, 0, FY + 3, q * z, 0, 0, 0, 20); b.box(M.wood, 2.2, .18, .5, 0, FY + 3.2, q * z); }
      else { b.box(M.steel, .72, 3.3, .72, 0, FY + 1.65, q * z); b.box(accent, .74, .5, .74, 0, FY + 2.6, q * z); }
      if (z < 66) for (const e of [-1, 1]) { b.box(M.escal, .42, .05, 2, e * .32, FY + .45, q * (z + 4.5)); for (const f of [-.8, .8]) b.box(M.dark, .4, .43, .06, e * .32, FY + .22, q * (z + 4.5 + f)); }
    }
    for (const q of [-1, 1]) b.box(M.concrete, PX * 2, 3.4, .3, 0, FY + 1.6, q * 72.2), b.box(accent, PX * 2, .5, .32, 0, FY + 2.6, q * 72.2);
    // 樓梯與電扶梯
    const run = z1 - z0, rise = CY - FY, n = 28;
    for (const q of [-1, 1]) {
      for (let k = 0; k < n; k++) { const h = rise * (k + 1) / n, z = q * (z0 + (k + .5) * run / n); b.box(M.concrete, 2.1, .3, run / n + .02, 0, FY + h - .15, z); for (const e of [-1, 1]) b.box(M.step, .98, .3, run / n + .02, e * 1.62, FY + h - .15, z); }
      const ang = Math.atan2(rise, run), len = Math.hypot(rise, run), zc = q * (z0 + z1) / 2, yc = (FY + CY) / 2;
      for (const e of [-2.28, -1.07, 1.07, 2.28]) { b.box(M.escal, .12, .75, len, e, yc + .35, zc, -q * ang); b.box(M.rubber, .09, .07, len + .3, e, yc + .92, zc, -q * ang); }
      const tri = new THREE.Shape(); tri.moveTo(q * z0, FY); tri.lineTo(q * z1, FY); tri.lineTo(q * z1, CY - .15);
      for (const e of [-1, 1]) { const m = new THREE.ShapeGeometry(tri); m.rotateY(-Math.PI / 2); const m2 = m.clone(); m2.index.array.reverse(); m2.computeVertexNormals(); b.add(theme, m, e * 2.34, 0, 0); b.add(theme, m2, e * 2.35, 0, 0); }
      b.box(theme, 4.7, CY - FY - .15, .1, 0, (FY + CY) / 2, q * z1);
      for (const e of [-1, 1]) { b.box(M.psdGlass, .04, 1, run, e * 2.42, CY + .5, zc); b.box(M.pole, .06, .06, run, e * 2.42, CY + 1.03, zc); }
      b.box(M.psdGlass, 4.84, 1, .04, 0, CY + .5, q * (z0 - .05)); b.box(M.pole, 4.84, .06, .06, 0, CY + 1.03, q * (z0 - .05));
    }
    // 電梯
    b.box(M.psdGlass, 2, CY - FY + 2.6, 2, 0, (FY + CY + 2.6) / 2, 0); for (const e of [-1, 1]) for (const q of [-1, 1]) b.box(M.steel, .14, CY - FY + 2.6, .14, e, (FY + CY + 2.6) / 2, q); b.box(M.steel, 1.7, 2.2, 1.7, 0, FY + 1.1, 0);
    // 穿堂層
    b.box(M.slat, WX * 2, .06, 104, 0, 8.98, 0);
    for (const d of [-1, 1]) { b.box(theme, .12, 3.2, 104, d * (WX - .05), CY + 1.5, 0); b.box(theme, WX * 2, 3.2, .12, 0, CY + 1.5, d * (END_Z + 1)); }
    for (const q of [-1, 1]) {
      this.gates(b, q * GATE_Z);
      for (let k = 0; k < 4; k++) { b.box(M.steel, 1, 1.9, .6, -5 + k * 1.25, CY + .95, q * 50.4); b.box(M.blue, 1.02, .3, .62, -5 + k * 1.25, CY + 1.75, q * 50.4); b.box(M.green, .5, .35, .02, -5 + k * 1.25, CY + 1.35, q * 50.09); }
      b.box(M.steel, 3, 1.1, 2.4, 7.9, CY + .55, q * GATE_Z); b.box(M.psdGlass, 3, 1.4, 2.4, 7.9, CY + 1.8, q * GATE_Z); b.box(M.blue, 3.05, .3, 2.45, 7.9, CY + 2.6, q * GATE_Z);
      for (const [xx, t] of [[4.5, '1'], [6.9, '2']]) { const e = sign(1.6, .5, 160, (c, w, h) => { c.fillStyle = '#e8b400'; c.fillRect(0, 0, w, h); c.fillStyle = '#111'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `bold 44px ${FONT}`; c.fillText('出口 Exit ' + (+t + (q > 0 ? 0 : 2)), w / 2, h / 2, w - 10); }); e.position.set(xx, CY + 2.4, q * 50.88); if (q > 0) e.rotation.y = Math.PI; g.add(e); }
    }
    // 端牆（含隧道口）
    for (const q of [-1, 1]) {
      const w = new THREE.Shape(); w.moveTo(-WX, -1.4); w.lineTo(WX, -1.4); w.lineTo(WX, 4.6); w.lineTo(-WX, 4.6);
      for (const d of [-1, 1]) { const h = new THREE.Path(); h.absarc(d * TRACK_X, TCY, TR - .1, 0, Math.PI * 2); w.holes.push(h); }
      const G = new THREE.ShapeGeometry(w, 24); if (q > 0) G.rotateY(Math.PI); b.add(M.concrete, G, 0, 0, q * SH);
    }
    for (const d of [-1, 1]) { b.box(M.amber, .5, .5, .05, d * (TRACK_X + 2.4), 2.6, -d * 70.6); b.box(M.black, .1, .5, .08, d * (TRACK_X + 2.4), 2.6, -d * 70.6); }
    b.build(g);
    this.signs(g);
    // 月台門扇
    this.leaf = {};
    const lg = box(.07, 1.1, .84), lgl = lg; lgl.translate(0, .56, 0);
    for (const d of [-1, 1]) { const m = new THREE.InstancedMesh(lgl, this.leafMat(), 48); m.frustumCulled = false; this.leaf[d] = m; m.renderOrder = 2; g.add(m); this.setDoor(d, 0); }
    this.people(g);
    g.updateMatrixWorld(true);
  }
  leafMat() { return own(new THREE.MeshStandardMaterial({ color: '#c3d3d8', roughness: .2, metalness: .2, transparent: true, opacity: .55 })); }
  setDoor(d, k) {
    if (this['k' + d] === k) return; this['k' + d] = k; const m = this.leaf[d], M4 = new THREE.Matrix4(), e = k * k * (3 - 2 * k);
    DOORS_Z.forEach((z, i) => { for (const q of [0, 1]) m.setMatrixAt(i * 2 + q, M4.makeTranslation(d * (PX - .14 + .11 * (e > 0 ? 0 : 0)), FY, z + (q ? 1 : -1) * (.42 + e * .82))); }); m.instanceMatrix.needsUpdate = true;
  }
  wallTex(S) {
    return canvasTex(512, 512, (g) => {
      g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 512);
      if (S.wall === 'panel') { for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#f3f3f3' : '#fff'; g.fillRect(i * 128, 0, 128, 512); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(i * 128, 0, 3, 512); } g.fillRect(0, 254, 512, 3); }
      else if (S.wall === 'mural') { for (let i = 0; i < 60; i++) { g.fillStyle = `hsl(${Math.random() * 360},70%,${60 + Math.random() * 25}%)`; g.beginPath(); g.arc(Math.random() * 512, Math.random() * 512, 15 + Math.random() * 50, 0, 7); g.fill(); } }
      else { const n = S.wall === 'temple' ? 8 : 16, k = 512 / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const v = 225 + Math.random() * 30 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(i * k + 1, j * k + 1, k - 2, k - 2); } if (S.wall === 'temple') { g.strokeStyle = '#ffd98a'; g.lineWidth = 10; for (let i = 0; i < 4; i++) { g.strokeRect(i * 128 + 22, 214, 84, 84); g.beginPath(); g.arc(i * 128 + 64, 256, 26, 0, 7); g.stroke(); } } }
    }, [3.2, 2.7]);
  }
  gates(b, z) {
    const M = this.M;
    for (let k = 0; k <= 7; k++) { const x = -8.4 + k * 2; b.box(M.steel, .3, 1, 1.7, x, CY + .5, z); b.box(M.black, .26, .02, .5, x, CY + 1.01, z - .5); b.box(M.black, .26, .02, .5, x, CY + 1.01, z + .5); b.box(M.green, .14, .14, .02, x, CY + .75, z + .86); b.box(M.green, .14, .14, .02, x, CY + .75, z - .86); if (k < 7) for (const e of [-1, 1]) b.box(M.psdGlass, .6, .7, .04, x + 1 + e * .53, CY + .65, z); }
  }
  signs(g) {
    const S = this.S, put = (m, x, y, z, ry) => { m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m; };
    // 軌道側站名牌
    const plate = sign(3.6, 1.05, 200, (c, w, h) => {
      c.fillStyle = '#fbfbf9'; c.fillRect(0, 0, w, h); c.fillStyle = LINE_COLOR; c.fillRect(0, h - 34, w, 34); badge(c, S.code, 74, 84, 92);
      c.fillStyle = '#16202a'; c.textAlign = 'center'; c.textBaseline = 'middle'; fit(c, S.zh, w / 2 + 34, 68, w - 240, 86); fit(c, S.en, w / 2 + 34, 138, w - 200, 34, 'bold', EN);
    });
    plate.material.map.anisotropy = 16;
    for (const d of [-1, 1]) for (let z = -60; z <= 60; z += 15) { const m = z === -60 && d < 0 ? plate : new THREE.Mesh(plate.geometry, plate.material); put(m, d * (WX - .08), 2.75, z, -d * Math.PI / 2); }
    // 月台懸吊指標（往終點）
    for (const d of [-1, 1]) {
      const T = terminal(d), last = T.i === this.i, name = last ? '終點站 不提供載客' : '往 ' + T.zh, en = last ? 'Terminal' : 'To ' + T.en;
      const m = sign(3.4, .5, 240, (c, w, h) => { c.fillStyle = '#1b2126'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.beginPath(); c.arc(62, h / 2, 42, 0, 7); c.fill(); c.fillStyle = '#1b2126'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `bold 62px ${EN}`; c.fillText(d > 0 ? '1' : '2', 62, h / 2 + 4); badge(c, 'BL', 158, h / 2, 74); c.fillStyle = '#fff'; c.textAlign = 'left'; fit(c, name, 214, 44, w - 230, 46); fit(c, en, 214, 90, w - 230, 26, 'normal', EN); });
      let first = true;
      for (const z of [-52, -30, 30, 52]) for (const r of [0, Math.PI]) { put(first ? m : new THREE.Mesh(m.geometry, m.material), d * 3.1, FY + 2.75, z + (r ? -.02 : .02), r); first = false; }
      // 列車到站顯示器
      const p = canvasTex(512, 288, () => {}), mat = own(new THREE.MeshBasicMaterial({ map: p, toneMapped: false })), geo = new THREE.PlaneGeometry(1.15, .65);
      (this.pids ??= {})[d] = p; for (const z of [-40, 9, -9, 40]) for (const r of [0, Math.PI]) put(new THREE.Mesh(geo, mat), d * 3.7, FY + 2.65, z + (r ? -.04 : .04), r);
      this.setPids(d, null);
    }
    // 穿堂層指標與路線圖
    const c1 = sign(5, .6, 200, (c, w, h) => { c.fillStyle = '#1b2126'; c.fillRect(0, 0, w, h); badge(c, S.code, 70, h / 2, 96); c.fillStyle = '#fff'; c.textAlign = 'left'; c.textBaseline = 'middle'; fit(c, S.zh + '站', 140, 44, 300, 50); fit(c, S.en, 140, 92, 330, 26, 'normal', EN); c.font = `bold 40px ${FONT}`; c.fillText('板南線月台 ↓', 520, 44); c.font = `24px ${EN}`; c.fillText('Bannan Line Platforms', 520, 92); });
    let f = true; for (const q of [-1, 1]) for (const z of [GATE_Z, 25]) { put(f ? c1 : new THREE.Mesh(c1.geometry, c1.material), 0, CY + 2.5, q * (z + 1), q > 0 ? 0 : Math.PI); f = false; }
    if (S.transfers.length) { const t = sign(5, .4, 200, (c, w, h) => { c.fillStyle = '#1b2126'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = `bold 36px ${FONT}`; c.textBaseline = 'middle'; c.fillText('轉乘', 20, h / 2); chips(c, S.transfers, 110, h / 2, 34); }); put(t, 0, CY + 1.95, 26, 0); put(new THREE.Mesh(t.geometry, t.material), 0, CY + 1.95, -26, Math.PI); const u = new THREE.Mesh(t.geometry, t.material); u.scale.setScalar(.7); put(u, 0, FY + 2.6, 28, Math.PI); }
    const map = sign(7, 1.5, 200, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = LINE_COLOR; c.fillRect(0, 0, w, 44); c.fillStyle = '#fff'; c.font = `bold 28px ${FONT}`; c.textBaseline = 'middle'; c.fillText('板南線 Bannan Line', 20, 23); c.fillStyle = LINE_COLOR; c.fillRect(40, 220, w - 80, 10); STATIONS.forEach((s, k) => { const x = 50 + k * (w - 100) / 22; c.fillStyle = s === S ? '#e3002c' : '#fff'; c.strokeStyle = '#223'; c.lineWidth = 4; c.beginPath(); c.arc(x, 225, s === S ? 14 : 9, 0, 7); c.fill(); c.stroke(); c.fillStyle = s === S ? '#e3002c' : '#223'; c.textAlign = 'center'; fit(c, s.zh, x, k % 2 ? 180 : 262, 110, 24); s.transfers.forEach((q, j) => { c.fillStyle = TRANSFERS[q].color; c.fillRect(x - 28 + j * 15, k % 2 ? 148 : 280, 12, 12); }); }); });
    put(map, -(WX - .13), CY + 1.6, 44, Math.PI / 2); put(new THREE.Mesh(map.geometry, map.material), WX - .13, CY + 1.6, -44, -Math.PI / 2);
  }
  setPids(d, sec, note) {
    const key = sec == null ? note || '-' : sec > 60 ? Math.ceil(sec / 60) + '分' : sec > 20 ? '1分' : '進站中'; if (this['p' + d] === key) return; this['p' + d] = key;
    const t = this.pids[d], g = t.g, T = terminal(d); g.fillStyle = '#0c2036'; g.fillRect(0, 0, 512, 288); g.fillStyle = LINE_COLOR; g.fillRect(0, 0, 512, 66); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = `bold 34px ${FONT}`; g.fillText('板南線', 18, 34); g.textAlign = 'right'; g.fillText(this.S.zh, 494, 34);
    g.textAlign = 'center'; if (T.i === this.i) { fit(g, '本月台列車為終點站', 256, 170, 480, 44); } else { fit(g, '往 ' + T.zh, 256, 120, 480, 46); g.fillStyle = key === '進站中' ? '#ffcf3a' : '#7ff0a6'; fit(g, key, 256, 215, 480, 80); } t.needsUpdate = true;
  }
  // 候車乘客：門開時走入車廂，列車離站後補上
  people(g) {
    Station.bodies ??= Array.from({ length: 8 }, () => { const p = person(false); p.shared = true; return p; });
    this.npc = [];
    for (const d of [-1, 1]) if (terminal(d).i !== this.i) for (let k = 0; k < 24; k++) { if (Math.random() < .35) continue; const m = new THREE.Mesh(Station.bodies[Math.random() * 8 | 0], this.M.skin), o = { m, d, door: DOORS_Z[k], hx: d * (PX - 1.25 - Math.random() * .8), hz: DOORS_Z[k] + (Math.random() < .5 ? -1 : 1) * (1.05 + Math.random() * .25), delay: 2 + Math.random() * 5, t: 0, gone: 0 }; m.position.set(o.hx, FY, o.hz); m.rotation.y = -d * Math.PI / 2; g.add(m); this.npc.push(o); }
    for (let k = 0; k < 7; k++) { const m = new THREE.Mesh(Station.bodies[k], this.M.skin), o = { m, walk: true, z: (Math.random() - .5) * 60, dz: Math.random() < .5 ? 1 : -1, x: (k % 2 ? 1 : -1) * (3.4 + Math.random() * 3) }; m.position.set(o.x, CY, o.z); g.add(m); this.npc.push(o); }
  }
  update(dt, doors) {
    for (const o of this.npc) {
      const p = o.m.position;
      if (o.walk) { o.z += o.dz * dt * 1.1; if (Math.abs(o.z) > 33) o.dz = -Math.sign(o.z); p.z = o.z; o.m.rotation.y = o.dz > 0 ? Math.PI : 0; p.y = CY + Math.abs(Math.sin(o.z * 4)) * .025; continue; }
      const open = doors[o.d] || 0;
      if (o.gone > 0) { o.gone -= dt; if (o.gone <= 0 && !open) { o.m.visible = true; o.t = 0; p.set(o.hx, FY, o.hz); } else if (o.gone <= 0) o.gone = 5; continue; }
      if (open > .9) o.t += dt; else if (open === 0) o.t = 0;
      if (o.t > o.delay || (o.t > 0 && Math.abs(p.x) > PX - .5)) {
        const tz = o.door, inDoor = Math.abs(p.z - tz) < .35, tx = inDoor ? o.d * (PX + 1.3) : o.hx, dx = tx - p.x, dz = tz - p.z, l = Math.hypot(dx, dz) || 1, v = Math.min(l, 1.2 * dt);
        p.x += dx / l * v; p.z += dz / l * v; o.m.rotation.y = Math.atan2(-dx, -dz); p.y = FY + Math.abs(Math.sin(o.t * 6)) * .02;
        if (Math.abs(p.x) > PX + 1.1) { o.m.visible = false; o.gone = 45 + Math.random() * 25; }
      }
    }
  }
  dispose() { this.group.removeFromParent(); dispose(this.group); }
}

// 沿軌道掃掠的隧道區塊
function tunnelChunk(M, line, s0, s1, dir) {
  const g = new THREE.Group(), o = line.track(s0, dir), n = Math.max(1, Math.round((s1 - s0) / 5)); g.position.copy(o);
  const fr = []; for (let i = 0; i <= n; i++) { const s = s0 + (s1 - s0) * i / n, t = line.tangent(s), p = line.track(s, dir).sub(o), h = Math.hypot(t.x, t.z); fr.push([p, -t.z / h * dir, t.x / h * dir, s]); }
  const sweep = (mat, pts, vs, closed) => {
    const pos = [], uv = [], idx = [], m = pts.length;
    fr.forEach(([p, rx, rz, s]) => pts.forEach(([x, y], j) => { pos.push(p.x + rx * x, p.y + y, p.z + rz * x); uv.push(s / 10, vs ? vs[j] : j / m); }));
    for (let i = 0; i < n; i++) for (let j = 0; j < m - (closed ? 0 : 1); j++) { const a = i * m + j, b = i * m + (j + 1) % m, c = a + m, d = b + m; idx.push(a, b, c, b, d, c); }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); G.setIndex(idx); G.computeVertexNormals(); g.add(new THREE.Mesh(G, mat));
  };
  const ring = [], v = [], A = 2.62; for (let i = 0; i <= 22; i++) { const a = -A + 2 * A * i / 22; ring.push([Math.sin(a) * TR, TCY + Math.cos(a) * TR]); v.push(i / 22); }
  sweep(M.tunnel, ring, v);
  sweep(M.slab2, [[-1.7, -.2], [1.7, -.2]]);
  const rect = (x, y, w, h) => [[x - w / 2, y], [x - w / 2, y + h], [x + w / 2, y + h], [x + w / 2, y]];
  for (const q of [-1, 1]) sweep(M.rail2, rect(q * .7525, -.2, .075, .2));
  sweep(M.dark2, rect(1.5, -.1, .16, .26)); sweep(M.slab2, rect(-2.35, -.3, .7, 1.3)); sweep(M.dark2, rect(2.5, 1.7, .1, .35)); sweep(M.pole2, rect(-2.55, 1.95, .05, .05));
  const lamps = [], sl = []; for (let s = Math.ceil((s0 - 5) / 10) * 10 + 5; s < s1; s += 10) lamps.push(s); for (let s = Math.ceil(s0 / 1.25) * 1.25; s < s1; s += 1.25) sl.push(s);
  const inst = (geo, mat, list, x, y) => { if (!list.length) return; const m = new THREE.InstancedMesh(geo, mat, list.length), d = new THREE.Object3D(); m.frustumCulled = false; list.forEach((s, i) => { const t = line.tangent(s), p = line.track(s, dir).sub(o), h = Math.hypot(t.x, t.z); d.position.set(p.x - t.z / h * dir * x, p.y + y, p.z + t.x / h * dir * x); d.rotation.y = Math.atan2(-t.x, -t.z); d.updateMatrix(); m.setMatrixAt(i, d.matrix); }); g.add(m); };
  tunnelChunk.lamp ??= Object.assign(box(.08, .1, 1.2), { shared: true }); tunnelChunk.sl ??= Object.assign(box(2.3, .1, .28), { shared: true });
  inst(tunnelChunk.lamp, M.lamp, lamps, -2.33, 3.3); inst(tunnelChunk.sl, M.concrete2, sl, 0, -.18);
  return g;
}

export class World {
  constructor(scene, M, line) {
    Object.assign(this, { scene, M, line, stations: new Map(), chunks: new Map() });
    for (const k of ['slab', 'rail', 'dark', 'pole', 'concrete']) { M[k + '2'] = M[k].clone(); M[k + '2'].envMapIntensity = .08; M[k + '2'].side = THREE.DoubleSide; M[k + '2'].color.multiplyScalar(.6); }
    this.defs = []; const S = line.stationS, cut = [40, ...S.flatMap(s => [s - SH, s + SH]), line.length - 40];
    for (let i = 0; i < cut.length; i += 2) { const n = Math.max(1, Math.round((cut[i + 1] - cut[i]) / 100)); for (let k = 0; k < n; k++) this.defs.push([cut[i] + (cut[i + 1] - cut[i]) * k / n, cut[i] + (cut[i + 1] - cut[i]) * (k + 1) / n]); }
  }
  station(i) { let s = this.stations.get(i); if (!s) { s = new Station(this.M, this.line, i); this.stations.set(i, s); this.scene.add(s.group); } return s; }
  // 只保留附近的車站與隧道；每次最多產生少量，避免卡頓
  update(s, dir, all) {
    let budget = all ? 1e9 : 1;
    this.line.stationS.forEach((q, i) => { const d = Math.abs(q - s); if (d < 520 && !this.stations.has(i) && budget > 0) { this.station(i); budget--; } else if (d > 720 && this.stations.has(i)) { this.stations.get(i).dispose(); this.stations.delete(i); } });
    this.defs.forEach(([a, b], i) => { const d = Math.max(a - s, s - b, 0); for (const k of [1, -1]) { const key = i * k + k * 1000, near = Math.min(...this.line.stationS.map(q => Math.max(a - q, q - b))) < 200; const R = k === dir ? 480 : near ? 330 : -1; const c = this.chunks.get(key); if (d < R && !c && budget > 0) { const g = tunnelChunk(this.M, this.line, a, b, k); this.chunks.set(key, g); this.scene.add(g); budget--; } else if (c && d > R + 120) { c.removeFromParent(); dispose(c); this.chunks.delete(key); } } });
  }
}
