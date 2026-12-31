import * as THREE from 'three';
import { Batch, box, canvasTex, own, FONT, EN, fit } from './kit.js';
import { buildInterior, makeCrowd, seatsOf, winRing, winPanel, Lcd, LCD_GEO, LCD_AT } from './interior.js';
import { STATIONS, CAR_LEN, CARS, DOOR_Z, FLOOR_Y, terminal } from './data.js';

const HW = 1.6, L = CAR_LEN - .5, H2 = L / 2, DW = .7, CABZ = H2 - 1.95;
const Y0 = FLOOR_Y, SILL = Y0 + .85, WTOP = Y0 + 1.72, DTOP = Y0 + 1.92, EAVE = Y0 + 2.2;
const hasCab = i => i === 0 || i === CARS - 1; // 六節全車貫通，僅頭尾有駕駛室

function sideShape(M, b, s, cabEnd) {
  const x = s * HW, panel = (z0, z1, win) => {
    const w = z1 - z0, z = (z0 + z1) / 2; if (w < .02) return;
    b.box(M.steel, .05, SILL - Y0 + .16, w, x, (SILL + Y0 - .16) / 2, z);
    b.box(M.blue, .054, .4, w, x, SILL - .42, z); b.box(M.white, .056, .16, w, x, EAVE - .08, z);
    b.box(M.steel, .05, EAVE - WTOP, w, x, (EAVE + WTOP) / 2, z);
    if (!win) { b.box(M.steel, .05, WTOP - SILL, w, x, (WTOP + SILL) / 2, z); return; }
    const ww = (w - .78) / 2, hh = WTOP - SILL - .06, y = (WTOP + SILL) / 2, L = [-1, 1].map(q => [q * (ww / 2 + .14), ww, hh]); b.add(M.steel, winPanel(w, WTOP - SILL, L), x + s * .025, y, z, 0, s * Math.PI / 2); b.add(M.steel, winPanel(w, WTOP - SILL, L), x - s * .025, y, z, 0, -s * Math.PI / 2);
    for (const [q] of L) { b.box(M.glass, .015, hh, ww, x - s * .01, y, z + q); b.add(M.black, winRing(ww, hh, .035, .066), x, y, z + q, 0, Math.PI / 2); }
  };
  const e = [-H2, ...DOOR_Z.flatMap(z => [z - DW, z + DW]), H2];
  for (let i = 0; i < e.length; i += 2) panel(e[i], e[i + 1], i > 0 && i < 8);
  for (const z of DOOR_Z) {
    b.box(M.steel, .05, EAVE - DTOP, DW * 2, x, (EAVE + DTOP) / 2, z);
    b.box(M.white, .056, .16, DW * 2, x, EAVE - .08, z); b.box(M.sticker, .058, .13, DW * 2 - .06, x, DTOP + .08, z);
    for (const q of [-1, 1]) b.box(M.black, .07, DTOP - Y0, .035, x, (DTOP + Y0) / 2, z + q * DW);
  }
}

function buildCar(M, cab) {
  const b = new Batch(), z0 = cab ? -H2 + .35 : -H2;
  for (const s of [-1, 1]) sideShape(M, b, s, cab);
  // 車頂（弧形）
  const arc = (r0, y, inner) => { const sh = new THREE.Shape(); const n = 10; for (let i = 0; i <= n; i++) { const t = -1 + 2 * i / n; const px = t * r0, py = y + .32 * (1 - Math.abs(t) ** 3.2); i ? sh.lineTo(px, py) : sh.moveTo(px, py); } if (!inner) { sh.lineTo(r0, y - .02); sh.lineTo(-r0, y - .02); } return new THREE.ExtrudeGeometry(sh, { depth: L, bevelEnabled: false }); };
  b.add(M.roof, arc(HW + .025, EAVE + .075), 0, 0, -H2); for (const s of [-1, 1]) b.box(M.white, .05, .09, L, s * HW, EAVE + .035, 0);
  for (const z of [-5.5, 5.5]) b.box(M.roof, 1.9, .22, 3.6, 0, EAVE + .36, z);
  b.box(M.under, 2.9, .3, L - .3, 0, Y0 - .24, 0);
  // 車下設備與轉向架
  for (const [z, w] of [[-3.2, 2.2], [-.4, 2.6], [2.8, 2.4]]) b.box(M.under, 2.5, .5, w, 0, .62, z);
  for (const z of [-7.8, 7.8]) {
    b.box(M.under, 2.2, .3, 3, 0, .5, z);
    for (const q of [-1.1, 1.1]) { b.cyl(M.dark, .06, 1.6, 0, .43, z + q, 0, 0, Math.PI / 2); for (const s of [-1, 1]) b.cyl(M.rail, .425, .13, s * .76, .425, z + q, 0, 0, Math.PI / 2, 20); }
  }
  // 端牆外側
  for (const q of cab ? [1] : [-1, 1]) { for (const s of [-1, 1]) b.box(M.steel, .8, 2.35, .05, s * 1.18, Y0 + 1.02, q * (H2 - .015)); b.box(M.steel, 1.6, .2, .05, 0, EAVE - .05, q * (H2 - .015)); }
  if (cab) {
    b.box(M.trainFloor, 3.12, .08, 2, 0, Y0 - .04, -H2 + .95); b.box(M.ceiling, 3.1, .05, 1.95, 0, EAVE + .03, -H2 + .97);
    for (const s of [-1, 1]) { b.box(M.interior, .03, 2.2, 1.9, s * 1.54, Y0 + 1.1, -H2 + .95); }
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
      const wh = hh * .43, wy = hh * .685, wl = DW - .2; f.box(M.steel, .045, hh * .47, DW, 0, hh * .235, 0).box(M.blue, .012, .4, DW, .022, SILL - .42 - Y0, 0).box(M.steel, .045, hh * .1, DW, 0, hh * .95, 0);
      for (const s of [-1, 1]) f.add(M.steel, winPanel(DW, wh, [[0, wl, wh - .03]]), s * .0225, wy, 0, 0, s * Math.PI / 2);
      f.add(M.black, winRing(wl, wh - .03, .025, .056), 0, wy, 0, 0, Math.PI / 2).box(M.glass, .012, wh - .03, wl, 0, wy, 0); for (const q of [-1, 1]) f.box(M.rubber, .04, hh, .012, 0, hh / 2, q * (DW / 2 - .004)); f.box(M.dark, .05, .16, .025, 0, 1.0, DW / 2 - .1);
      P.door = f.build(); P.crowds = Array.from({ length: CARS }, (_, i) => makeCrowd(i, Math.min(.95, crowd * (i > 0 && i < CARS - 1 ? 1.15 : .8)))); P.inner = Array.from({ length: CARS }, (_, i) => buildInterior(M, i)); P.lcdG = LCD_GEO();
      for (const o of [P.mid, P.cab, P.door, ...P.inner]) o.traverse(m => m.geometry && (m.geometry.shared = true));
      P.crowds.forEach(c => c.sit.shared = c.stand.shared = true);
    }
    this.front = canvasTex(512, 64, (g, w, h) => { g.fillStyle = '#050a1c'; g.fillRect(0, 0, w, h); g.fillStyle = '#7fb0ff'; g.textAlign = 'center'; g.textBaseline = 'middle'; fit(g, terminal(dir).zh, w / 2, h / 2 + 2, w - 20, 50); });
    this.frontMat = own(new THREE.MeshBasicMaterial({ map: this.front, toneMapped: false }));
    this.lcd = new Lcd(); this.lcdMat = {}; for (const s of [-1, 1]) this.lcdMat[s] = own(new THREE.MeshBasicMaterial({ map: this.lcd.t[s], toneMapped: false, color: '#dcdcdc' }));
    this.stand = []; this.clock = Math.random() * 9;
    this.doors = [];
    for (let i = 0; i < CARS; i++) {
      const car = new THREE.Group(), body = (hasCab(i) ? P.cab : P.mid).clone();
      const flip = i === CARS - 1; if (flip) body.rotation.y = Math.PI;
      car.add(body, P.inner[i].clone());
      for (const part of P.door.children) { const d = new THREE.InstancedMesh(part.geometry, part.material, 16); d.frustumCulled = false; d.renderOrder = part.renderOrder; car.add(d); this.doors.push(d); }
      for (const s of [-1, 1]) for (const z of DOOR_Z) { const m = new THREE.Mesh(P.lcdG, this.lcdMat[s]); m.position.set(s * LCD_AT.x, LCD_AT.y, z); m.rotation.set(0, -s * Math.PI / 2, 0); car.add(m); }
      if (hasCab(i)) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.25, .19), this.frontMat); const e = flip ? 1 : -1; m.position.y = EAVE - .11; m.position.x = -(flip ? 1 : -1) * -.62; m.rotation.y = flip ? 0 : Math.PI; m.position.z = e * (H2 + .06); car.add(m); }
      const c = P.crowds[i], a = new THREE.Mesh(c.sit, M.skin), q = new THREE.Mesh(c.stand, M.skin); q.matrixAutoUpdate = false; car.add(a, q); this.stand.push(q); this.taken.push(c.taken);
      this.cars.push(car); this.group.add(car);
    }
    // 車側終點顯示器
    const sideG = new THREE.PlaneGeometry(.95, .13); for (const car of this.cars) for (const s of [-1, 1]) { const m = new THREE.Mesh(sideG, this.frontMat); m.position.set(s * (HW + .02), WTOP - .1, 0); m.rotation.y = s * Math.PI / 2; car.add(m); }
    this.setDoor(0);
  }
  setDoor(k) { if (k === this.dk) return; this.dk = k; const e = k * k * (3 - 2 * k); const m = new THREE.Matrix4(); let n = 0; for (const s of [-1, 1]) for (const z of DOOR_Z) for (const q of [-1, 1]) { m.makeTranslation(s * (HW + .045), Y0, z + q * (DW / 2 + (s < 0 ? e * (DW - .04) : 0))); for (const d of this.doors) d.setMatrixAt(n, m); n++; } for (const d of this.doors) d.instanceMatrix.needsUpdate = true; }
  update(sim, line, dt, near) {
    const f = this.f ??= new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3();
    this.cars.forEach((c, i) => {
      const u = sim.u - CAR_LEN * (i + .5);
      line.track(sim.dir * (u + 7.8), sim.dir, a); line.track(sim.dir * (u - 7.8), sim.dir, b);
      c.position.addVectors(a, b).multiplyScalar(.5); f.subVectors(a, b).normalize();
      X.set(-f.z, 0, f.x).normalize(); Y.crossVectors(X, f); f.negate(); c.matrix.makeBasis(X, Y, f); c.quaternion.setFromRotationMatrix(c.matrix); c.updateMatrixWorld();
    });
    this.setDoor(sim.door);
    if (!near) return; this.clock += dt;
    // 站立乘客隨加減速與晃動微微傾斜
    const v = Math.min(1, sim.v / 14), T = this.clock; this.lean = (this.lean || 0) + (sim.a * .035 - (this.lean || 0)) * Math.min(1, dt * 2.5);
    this.stand.forEach((m, i) => { const e = m.matrix.elements, kx = Math.sin(T * 1.9 + i) * .006 * v + Math.sin(T * 3.1) * .003 * v, kz = this.lean + Math.sin(T * 1.3 + i * 2) * .004 * v; e[4] = kx; e[12] = -kx * Y0; e[6] = kz; e[14] = -kz * Y0; m.matrixWorldNeedsUpdate = true; });
    if ((this.lt = (this.lt || 0) - dt) > 0) return; this.lt = .25;
    const last = line.stopU(sim.target - sim.dir < 0 || sim.target - sim.dir >= line.stationS.length ? sim.target : sim.target - sim.dir, sim.dir), span = sim.stopU - last, now = new Date();
    this.lcd.draw({ dir: this.dir, target: sim.target, f: span > 0 ? Math.max(0, Math.min(.96, (sim.u - last) / span)) : 0, dwell: sim.state === 'dwell', near: sim.dist < 260, clock: this.clock, time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}` });
  }
  dispose() { this.group.removeFromParent(); for (const d of this.doors) d.dispose(); this.lcd.dispose(); for (const m of [this.frontMat, ...Object.values(this.lcdMat)]) { m.map.dispose(); m.dispose(); } }
}
