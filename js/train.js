import * as THREE from 'three';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { Batch, box, canvasTex, own, FONT, EN, fit, badge, person } from './kit.js';
import { STATIONS, CAR_LEN, CARS, DOOR_Z, FLOOR_Y, LINE_COLOR, terminal, TRANSFERS } from './data.js';

const HW = 1.6, L = CAR_LEN - .5, H2 = L / 2, DW = .7, CABZ = H2 - 1.95;
const Y0 = FLOOR_Y, SILL = Y0 + .85, WTOP = Y0 + 1.72, DTOP = Y0 + 1.92, EAVE = Y0 + 2.2;
export const hasCab = i => i === 0 || i === 2 || i === 3 || i === 5;
export const cabFront = i => i === 0 || i === 3;   // 駕駛室在車廂前端
// 座位：站距之間靠窗一側縱向、一側橫向，貼近高運量車廂配置
export const SEATS = [];
for (let b = 0; b < 3; b++) for (const s of [-1, 1]) {
  const c = (DOOR_Z[b] + DOOR_Z[b + 1]) / 2;
  for (const k of [-1.5, -1]) SEATS.push({ x: s * 1.25, z: c + k * .5 - .85, ry: s > 0 ? Math.PI / 2 : -Math.PI / 2, pri: b !== 1 });
  for (const x of [.76, 1.2]) { SEATS.push({ x: s * x, z: c + .05, ry: Math.PI, pri: false }); SEATS.push({ x: s * x, z: c + 1.62, ry: 0, pri: false }); }
}

function sideShape(M, b, s, cabEnd) {
  const x = s * HW, panel = (z0, z1, win) => {
    const w = z1 - z0, z = (z0 + z1) / 2; if (w < .02) return;
    b.box(M.steel, .05, SILL - Y0 + .16, w, x, (SILL + Y0 - .16) / 2, z);
    b.box(M.interior, .03, SILL - Y0, w, x - s * .06, (SILL + Y0) / 2, z);
    b.box(M.blue, .054, .4, w, x, SILL - .42, z); b.box(M.white, .056, .16, w, x, EAVE - .08, z);
    b.box(M.steel, .05, EAVE - WTOP, w, x, (EAVE + WTOP) / 2, z);
    b.box(M.interior, .03, EAVE - WTOP, w, x - s * .06, (EAVE + WTOP) / 2, z);
    if (!win) { b.box(M.steel, .05, WTOP - SILL, w, x, (WTOP + SILL) / 2, z); b.box(M.interior, .03, WTOP - SILL, w, x - s * .06, (WTOP + SILL) / 2, z); return; }
    b.box(M.glass, .02, WTOP - SILL, w - .5, x, (WTOP + SILL) / 2, z);
    for (const e of [-1, 1]) { b.box(M.steel, .05, WTOP - SILL, .27, x, (WTOP + SILL) / 2, z + e * (w / 2 - .135)); b.box(M.interior, .03, WTOP - SILL, .27, x - s * .06, (WTOP + SILL) / 2, z + e * (w / 2 - .135)); }
    b.box(M.black, .06, WTOP - SILL, .07, x, (WTOP + SILL) / 2, z);
    for (const y of [SILL, WTOP]) b.box(M.black, .062, .04, w - .5, x, y, z);
  };
  const e = [-H2, ...DOOR_Z.flatMap(z => [z - DW, z + DW]), H2];
  for (let i = 0; i < e.length; i += 2) panel(e[i], e[i + 1], i > 0 && i < 8);
  for (const z of DOOR_Z) {
    b.box(M.steel, .05, EAVE - DTOP, DW * 2, x, (EAVE + DTOP) / 2, z);
    b.box(M.white, .056, .16, DW * 2, x, EAVE - .08, z); b.box(M.sticker, .058, .13, DW * 2 - .06, x, DTOP + .08, z);
    b.box(M.interior, .22, .34, DW * 2 + .3, x - s * .14, DTOP + .16, z);
    b.box(M.yellow, .12, .012, DW * 2, x - s * .06, Y0 + .008, z);
    for (const q of [-1, 1]) b.box(M.black, .07, DTOP - Y0, .035, x, (DTOP + Y0) / 2, z + q * DW);
  }
}

function buildCar(M, cab) {
  const b = new Batch(), z0 = cab ? -H2 + .35 : -H2;
  for (const s of [-1, 1]) sideShape(M, b, s, cab);
  // 車頂（弧形）
  const arc = (r0, y, inner) => { const sh = new THREE.Shape(); const n = 10; for (let i = 0; i <= n; i++) { const t = -1 + 2 * i / n; const px = t * r0, py = y + .32 * (1 - Math.abs(t) ** 3.2); i ? sh.lineTo(px, py) : sh.moveTo(px, py); } if (!inner) { sh.lineTo(r0, y - .02); sh.lineTo(-r0, y - .02); } return new THREE.ExtrudeGeometry(sh, { depth: L, bevelEnabled: false }); };
  b.add(M.roof, arc(HW + .025, EAVE), 0, 0, -H2);
  for (const z of [-5.5, 5.5]) b.box(M.roof, 1.9, .22, 3.6, 0, EAVE + .36, z);
  b.box(M.ceiling, 3.1, .05, L - .1, 0, EAVE - .02, 0);
  for (const s of [-1, 1]) { b.box(M.lamp, .2, .03, L - 4.4, s * .62, EAVE - .055, 0); b.box(M.slat, .22, .035, L - 4.4, s * .25, EAVE - .055, 0); }
  b.box(M.trainFloor, 3.12, .08, L, 0, Y0 - .04, 0);
  b.box(M.under, 2.9, .3, L - .3, 0, Y0 - .24, 0);
  // 車下設備與轉向架
  for (const [z, w] of [[-3.2, 2.2], [-.4, 2.6], [2.8, 2.4]]) b.box(M.under, 2.5, .5, w, 0, .62, z);
  for (const z of [-7.8, 7.8]) {
    b.box(M.under, 2.2, .3, 3, 0, .5, z);
    for (const q of [-1.1, 1.1]) { b.cyl(M.dark, .06, 1.6, 0, .43, z + q, 0, 0, Math.PI / 2); for (const s of [-1, 1]) b.cyl(M.rail, .425, .13, s * .76, .425, z + q, 0, 0, Math.PI / 2, 20); }
  }
  // 內裝：扶手、拉環、座椅
  for (const z of DOOR_Z) for (const s of [-1, 1]) for (const q of [-1, 1]) {
    const pz = z + q * .82; b.cyl(M.pole, .018, 2.05, s * 1.02, Y0 + 1.1, pz);
    b.box(M.glass, .5, .75, .02, s * 1.28, Y0 + 1.15, pz); b.box(M.interior, .5, .5, .03, s * 1.28, Y0 + .5, pz);
  }
  for (const z of DOOR_Z) b.cyl(M.pole, .018, 2.1, 0, Y0 + 1.1, z);
  const ztop = cab ? CABZ - .1 : H2 - .3, zlen = cab ? (H2 - .3 + CABZ - .1) : L - .6, zc = cab ? (H2 - .3 - (CABZ - .1)) / 2 : 0;
  for (const s of [-1, 1]) {
    b.cyl(M.pole, .016, zlen, s * .72, Y0 + 1.93, zc, Math.PI / 2);
    for (let z = -ztop + .4; z < H2 - .6; z += .42) { if (DOOR_Z.some(d => Math.abs(d - z) < .15)) continue; b.box(M.handle, .025, .17, .012, s * .72, Y0 + 1.84, z); b.add(M.handle, new THREE.TorusGeometry(.055, .01, 5, 12), s * .72, Y0 + 1.7, z, 0, Math.PI / 2); }
  }
  for (const s of SEATS) {
    const m = s.pri ? M.priority : M.seat, g = box(.42, .06, .42), k = box(.42, .52, .05);
    g.translate(0, .44, 0); k.rotateX(.14); k.translate(0, .72, .22);
    const p = box(.4, .3, .1); p.translate(0, .24, .12);
    for (const [q, mm] of [[g, m], [k, m], [p, M.interior]]) b.add(mm, q, s.x, Y0, s.z, 0, s.ry, 0);
  }
  // 端牆與車廂間通道
  const endWall = (z, open) => {
    for (const s of [-1, 1]) { b.box(M.interior, .95, 2.2, .06, s * 1.1, Y0 + 1.1, z); b.box(M.steel, .95, 2.35, .05, s * 1.1, Y0 + 1.02, z + Math.sign(z) * .05); }
    b.box(M.interior, 1.3, .3, .06, 0, Y0 + 2.05, z);
    if (open) for (const s of [-1, 1]) b.box(M.rubber, .08, 2, .34, s * .66, Y0 + 1, z + Math.sign(z) * .2); else b.box(M.interior, 1.3, 1.95, .05, 0, Y0 + .95, z);
    if (open) { b.box(M.rubber, 1.4, .08, .34, 0, Y0 + 1.94, z + Math.sign(z) * .2); b.box(M.escal, 1.25, .03, .5, 0, Y0 + .005, z + Math.sign(z) * .2); }
  };
  endWall(H2 - .05, true);
  if (!cab) endWall(-H2 + .05, true);
  else {
    // 駕駛室隔間與車頭
    b.box(M.interior, 1.05, 2.2, .06, -1.05, Y0 + 1.1, -CABZ); b.box(M.interior, 1.05, 2.2, .06, 1.05, Y0 + 1.1, -CABZ); b.box(M.interior, 1.05, .3, .06, 0, Y0 + 2.05, -CABZ);
    b.box(M.slat, 1.05, 1.92, .05, 0, Y0 + .96, -CABZ);
    const zf = -H2 - .02;
    b.box(M.white, 3.2, .98, .12, 0, Y0 + .3, zf); b.box(M.blue, 3.22, .09, .125, 0, SILL - .12, zf); b.box(M.frame, 3.21, .1, .13, 0, SILL - .02, zf);
    b.box(M.black, 3.2, .3, .14, 0, Y0 - .25, zf);
    const rake = -.13, wy = (SILL + EAVE) / 2, wh = EAVE - SILL + .02;
    b.box(M.shield, 2.96, wh, .03, 0, wy, zf + .1, -rake);
    for (const s of [-1, 1]) b.box(M.black, .13, wh, .09, s * 1.535, wy, zf + .1, -rake);
    for (const s of [-1, 1]) b.box(M.black, .035, wh, .05, s * .42, wy, zf + .1, -rake);
    b.box(M.black, 3.2, .5, .1, 0, EAVE + .04, zf + .17, -rake);
    for (const s of [-1, 1]) { b.box(M.frame, .56, .25, .06, s * 1.2, Y0 + .22, zf - .05); b.box(M.warm, .26, .19, .05, s * 1.32, Y0 + .22, zf - .07); b.cyl(M.tail, .055, .04, s * 1.05, Y0 + .22, zf - .08, Math.PI / 2, 0, 0, 14); b.cyl(M.amber, .055, .05, s * 1.3, EAVE + .02, -H2 - .02, Math.PI / 2, 0, 0, 14); }
    b.box(M.dark, .3, .3, .6, 0, Y0 - .3, zf - .25); b.cyl(M.steel, .16, .12, 0, Y0 - .3, zf - .58, Math.PI / 2);
    b.box(M.frame, 2.95, .27, .06, 0, EAVE - .11, -H2 - .02);
    // 操作台
    b.box(M.dark, 2.9, .72, .62, 0, Y0 + .36, zf + .5); b.box(M.desk, 2.9, .05, .74, 0, Y0 + .76, zf + .55, .22);
    b.box(M.black, 1.75, .36, .05, .5, Y0 + .93, zf + .36, -.55); b.box(M.desk, 2.9, .1, .2, 0, Y0 + .82, zf + .22);
    b.box(M.black, .26, .03, .34, 1.12, Y0 + .79, zf + .62, .22); b.cyl(M.pole, .012, .5, -.12, Y0 + .98, zf + .5, 0, 0, .5); b.cyl(M.black, .025, .07, -.25, Y0 + 1.2, zf + .5, 0, 0, .9);
    for (let i = 0; i < 6; i++) b.cyl(i % 3 ? M.green : M.amber, .018, .03, -1.05 + i * .11, Y0 + .79, zf + .6, .22);
    b.cyl(M.red, .045, .05, -.3, Y0 + .79, zf + .68, .22);
    b.box(M.seat, .5, .1, .48, .55, Y0 + .52, zf + 1.45); b.box(M.seat, .5, .7, .08, .55, Y0 + .9, zf + 1.72);
  }
  return b.build();
}

export class TrainModel {
  constructor(M, dir, crowd = .5) {
    this.M = M; this.dir = dir; this.group = new THREE.Group(); this.cars = []; this.taken = [];
    const P = TrainModel;
    P.mid ??= buildCar(M, false); P.cab ??= buildCar(M, true);
    if (!P.door) {
      const f = new Batch(), hh = DTOP - Y0;
      f.box(M.steel, .045, hh * .47, DW, 0, hh * .235, 0).box(M.blue, .05, .4, DW, 0, SILL - .42 - Y0, 0).box(M.steel, .045, hh * .1, DW, 0, hh * .95, 0);
      for (const s of [-1, 1]) f.box(M.steel, .045, hh * .43, .13, 0, hh * .685, s * (DW / 2 - .065));
      f.box(M.glass, .015, hh * .43, DW - .26, 0, hh * .685, 0);
      P.door = f.build(); P.crowds = [0, 1, 2].map(() => this.makeCrowd(crowd));
      P.lcd = {}; for (const o of [P.mid, P.cab, P.door]) o.traverse(m => m.geometry && (m.geometry.shared = true));
      P.crowds.forEach(c => c.geo.shared = true);
    }
    this.leds = canvasTex(1024, 64, () => {}); this.ledMat = own(new THREE.MeshBasicMaterial({ map: this.leds, toneMapped: false }));
    this.front = canvasTex(512, 64, (g, w, h) => { g.fillStyle = '#050a1c'; g.fillRect(0, 0, w, h); g.fillStyle = '#7fb0ff'; g.textAlign = 'center'; g.textBaseline = 'middle'; fit(g, terminal(dir).zh, w / 2, h / 2 + 2, w - 20, 50); });
    this.frontMat = own(new THREE.MeshBasicMaterial({ map: this.front, toneMapped: false }));
    this.mapMat = own(new THREE.MeshBasicMaterial({ map: canvasTex(2048, 200, () => {}), color: '#e6e6e6' }));
    this.doors = [];
    const ledG = new THREE.PlaneGeometry(1.5, .1), mapG = new THREE.PlaneGeometry(1.62, .16);
    for (let i = 0; i < CARS; i++) {
      const car = new THREE.Group(), body = (hasCab(i) ? P.cab : P.mid).clone();
      const flip = !cabFront(i) && !(i === 1); if (flip) body.rotation.y = Math.PI;
      car.add(body);
      for (const part of P.door.children) { const d = new THREE.InstancedMesh(part.geometry, part.material, 16); d.frustumCulled = false; d.renderOrder = part.renderOrder; car.add(d); this.doors.push(d); }
      for (const s of [-1, 1]) DOOR_Z.forEach((z, k) => { const m = new THREE.Mesh(k % 2 ? ledG : mapG, k % 2 ? this.ledMat : this.mapMat); m.position.set(s * (HW - .262), DTOP + .17, z); m.rotation.y = -s * Math.PI / 2; car.add(m); });
      if (hasCab(i)) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.25, .19), this.frontMat); const e = flip ? 1 : -1; m.position.y = EAVE - .11; m.position.x = -(flip ? 1 : -1) * -.62; m.rotation.y = flip ? 0 : Math.PI; m.position.z = e * (H2 + .06); car.add(m); }
      const c = P.crowds[i % 3], p = new THREE.Mesh(c.geo, M.skin); car.add(p); this.taken.push(c.taken);
      this.cars.push(car); this.group.add(car);
    }
    // 車側終點顯示器
    const sideG = new THREE.PlaneGeometry(.95, .13); for (const car of this.cars) for (const s of [-1, 1]) { const m = new THREE.Mesh(sideG, this.frontMat); m.position.set(s * (HW + .02), WTOP - .1, 0); m.rotation.y = s * Math.PI / 2; car.add(m); }
    this.setDoor(0);
  }
  makeCrowd(k) {
    const l = [], taken = new Set();
    SEATS.forEach((s, i) => { if (Math.random() < k) { taken.add(i); const g = person(true); g.rotateY(s.ry); g.translate(s.x, Y0, s.z); l.push(g); } });
    for (let b = 0; b < 3; b++) for (const s of [-1, 1]) if (Math.random() < .55) { const g = person(false); g.rotateY(s * Math.PI / 2 + Math.random() - .5); g.translate(s * .5, Y0, (DOOR_Z[b] + DOOR_Z[b + 1]) / 2 + (Math.random() - .5)); l.push(g); }
    if (!l.length) l.push(person(true));
    return { geo: mergeGeometries(l), taken };
  }
  setDoor(k) { if (k === this.dk) return; this.dk = k; const e = k * k * (3 - 2 * k); const m = new THREE.Matrix4(); let n = 0; for (const s of [-1, 1]) for (const z of DOOR_Z) for (const q of [-1, 1]) { m.makeTranslation(s * (HW + .045), Y0, z + q * (DW / 2 + (s < 0 ? e * (DW - .04) : 0))); for (const d of this.doors) d.setMatrixAt(n, m); n++; } for (const d of this.doors) d.instanceMatrix.needsUpdate = true; }
  setText(t) { this.text = t; const g = this.leds.g; g.font = `bold 46px ${FONT}`; this.tw = g.measureText(t).width; this.tx = 1024; }
  setMap(target) {
    const t = this.mapMat.map, g = t.g, w = 2048, h = 200, n = STATIONS.length; g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = LINE_COLOR; g.fillRect(40, 128, w - 80, 14);
    STATIONS.forEach((_, j) => { const s = STATIONS[this.dir > 0 ? j : n - 1 - j], x = 60 + j * (w - 120) / (n - 1), past = (s.i - target) * this.dir < 0; g.fillStyle = s.i === target ? '#e3002c' : past ? '#9aa4ab' : '#fff'; g.strokeStyle = '#1a2a38'; g.lineWidth = 4; g.beginPath(); g.arc(x, 135, s.i === target ? 17 : 12, 0, 7); g.fill(); g.stroke(); g.fillStyle = s.i === target ? '#e3002c' : past ? '#9aa4ab' : '#1a2a38'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; fit(g, s.zh, x, 90, 86, 32); g.font = `bold 17px ${EN}`; g.fillText(s.code, x, 180); s.transfers.slice(0, 4).forEach((k, q) => { g.fillStyle = TRANSFERS[k].color; g.fillRect(x - 36 + q * 18, 28, 15, 15); }); }); t.needsUpdate = true;
  }
  update(sim, line, dt, near) {
    const f = this.f ??= new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3();
    this.cars.forEach((c, i) => {
      const u = sim.u - CAR_LEN * (i + .5);
      line.track(sim.dir * (u + 7.8), sim.dir, a); line.track(sim.dir * (u - 7.8), sim.dir, b);
      c.position.addVectors(a, b).multiplyScalar(.5); f.subVectors(a, b).normalize();
      X.set(-f.z, 0, f.x).normalize(); Y.crossVectors(X, f); f.negate(); c.matrix.makeBasis(X, Y, f); c.quaternion.setFromRotationMatrix(c.matrix); c.updateMatrixWorld();
    });
    this.setDoor(sim.door);
    if (near && this.text) {
      this.tx -= dt * 190; if (this.tx < -this.tw) this.tx = 1024;
      const g = this.leds.g; g.fillStyle = '#0a0a08'; g.fillRect(0, 0, 1024, 64); g.fillStyle = '#ff9a2b'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = `bold 46px ${FONT}`; g.fillText(this.text, this.tx, 34); this.leds.needsUpdate = true;
    }
  }
  dispose() { this.group.removeFromParent(); for (const d of this.doors) d.dispose(); for (const m of [this.ledMat, this.frontMat, this.mapMat]) { m.map.dispose(); m.dispose(); } }
}
