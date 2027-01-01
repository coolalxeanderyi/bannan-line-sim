import * as THREE from 'three';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';
import { STATIONS, CAR_LEN, CARS, CAR_HW, CAB_L, TRAIN_LEN, DOOR_Z, FLOOR_Y as FY, LINES, LID, LINE, LINE_COLOR, LINE_TEXT, LINE_PRE, LINE_ZH, PLAT, DRIVERLESS, joined, fare, terminal } from './data.js';
import { Line } from './path.js';
import { TrainSim, runTime } from './sim.js';
import { makeMaterials } from './kit.js';
import { TrainModel } from './train.js';
import { seatsOf, canStand } from './interior.js';
import { World, CY, PX, DOORS_Z } from './world.js';
import { RUN, END, laneAt } from './layout.js';
import { Sfx, Announcer } from './audio.js';
import { passWalk, mirror, unmirror, toUV } from './passage.js';

const $ = id => document.getElementById(id), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// 畫布、音效與背景計時器由各路線的程式實例共用；live 表示目前在玩的是這一條線
const HOST = window.__metro ??= { inst: {} }; let live = false;
const line = new Line(), sfx = HOST.sfx ??= new Sfx(), ann = new Announcer(sfx, t => { $('caption').textContent = t; $('caption').hidden = !t; });
const renderer = HOST.renderer ??= new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#050608'); scene.fog = new THREE.Fog('#050608', 70, 420);
scene.environment = HOST.env ??= new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .42;
const sky = new THREE.HemisphereLight('#ffffff', '#9a968e', 1.1); scene.add(sky); const sun = new THREE.DirectionalLight('#fff', .5); sun.position.set(.3, 1, .4); scene.add(sun, sun.target); sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: -1.4, far: 9 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .01; sun.shadow.radius = 2.5;
const camera = new THREE.PerspectiveCamera(68, 1, .06, 900);
const head = new THREE.SpotLight('#fff3d8', 260, 170, .5, .6, 1.35); scene.add(head, head.target);
const KW = CAR_HW / 1.6, M = makeMaterials(), world = new World(scene, M, line);

let G = null, last = 0, paused = false, joy = { x: 0, y: 0 }, toastT = 0;
const keys = new Set(), look = { yaw: 0, pitch: 0 };
const opt = { mode: 'drive', from: 0, dir: 1 };

const toast = (t, c = '') => { $('toast').textContent = t; $('toast').className = c; $('toast').hidden = false; toastT = 2.8; };
const mmss = s => `${s < 0 ? '-' : ''}${Math.floor(Math.abs(s) / 60)}:${String(Math.floor(Math.abs(s) % 60)).padStart(2, '0')}`;

// ── 列車管理 ───────────────────────────────────────
function addTrain(dir, target) {
  const sim = new TrainSim(line, dir, target, onTrain), model = new TrainModel(M, dir); scene.add(model.group); sim.model = model; G.trains.push(sim); return sim;
}
function removeTrain(t) { t.model.dispose(); G.trains = G.trains.filter(x => x !== t); if (G.my === t) G.my = null; }
function onTrain(e, t) {
  const mine = t === G.my, here = !mine && !G.my && t.target === G.focus;
  if (e === 'next') { t.lead = STATIONS[t.target].transfers.length ? 680 : 430; if (mine) { if (ann.has('next', t.target, t.dir)) ann.say('next', t.target, t.dir); else if (LID === 'R' && STATIONS[t.target].code === 'R27' && t.dir > 0) ann.say('bike', t.target, t.dir); else if (!G.fast && t.dist > 1050 && Math.random() < .6) ann.say('psa_' + (1 + (G.psa = ((G.psa ?? Math.random() * 10 | 0) + 1) % 10)), t.target, t.dir); } }
  if (e === 'approach') {
    if (mine) { ann.say('arrive', t.target, t.dir, line.side(t.target, t.dir)); if (G.mode === 'ride' && t.target > 0 && t.target < STATIONS.length - 1 && !G.trains.some(x => x.dir !== t.dir)) { const o = addTrain(-t.dir, t.target); o.placeAtStation(); o.timer = 6; o.dwell = 30; } }
    else if (here) { if (ann.current === 'spread') ann.stop(); toast(`往 ${dest(t)} 的列車進站`); }
  }
  const near = mine || here;
  if (near && e === 'closing') sfx.play('close') || sfx.closing();
  if (near && e === 'open') { sfx.play('open'); sfx.doorMove(); }
  if (near && e === 'closed') sfx.thud(.2, 60);
  if (mine && e === 'stop') { G.fast = false; }
}

// 駕駛台螢幕：時速表與行車資訊
const cs = document.createElement('canvas'); cs.width = 1024; cs.height = 220; const csT = new THREE.CanvasTexture(cs); csT.colorSpace = THREE.SRGBColorSpace;
const csM = new THREE.Mesh(new THREE.PlaneGeometry(1.66, .3), new THREE.MeshBasicMaterial({ map: csT, toneMapped: false, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -36 }));
const lever = new THREE.Group(); { const a = new THREE.Mesh(new THREE.CylinderGeometry(.014, .014, .17, 10), M.pole), b = new THREE.Mesh(new THREE.CylinderGeometry(.028, .028, .15, 14), M.black); a.position.y = .085; b.position.y = .18; b.rotation.z = Math.PI / 2; lever.add(a, b); }
function cabScreen(t) { const z = -(CAR_LEN - .5) / 2 - .02; csM.position.set(.5 * KW, FY + .945, z + .39); csM.rotation.x = -.55; lever.position.set(1.12 * KW, FY + .79, z + (DRIVERLESS ? .5 : .62)); t.model.cars[0].add(csM, lever); }
function drawScreen(t, lim) {
  const g = cs.getContext('2d'); g.fillStyle = '#04101a'; g.fillRect(0, 0, 1024, 220); g.textBaseline = 'middle'; g.textAlign = 'left';
  g.fillStyle = '#fff'; g.font = '700 120px Arial'; g.fillText((t.v * 3.6).toFixed(0), 40, 90); g.font = '26px Arial'; g.fillStyle = '#8fb3c9'; g.fillText('km/h', 44, 172); g.fillStyle = '#7ff0a6'; g.fillText('ATP ' + lim, 124, 172);
  g.strokeStyle = '#2b5168'; g.lineWidth = 3; g.strokeRect(270, 14, 480, 192); g.fillStyle = '#8fb3c9'; g.font = '26px sans-serif'; g.fillText('下一站', 292, 44); g.fillStyle = '#fff'; g.font = '700 56px "Noto Sans TC","PingFang TC","Microsoft JhengHei","WenQuanYi Zen Hei",sans-serif'; g.fillText(STATIONS[t.target].zh, 292, 100, 440); g.fillStyle = '#ffcf3a'; g.font = '700 40px Arial'; g.fillText(Math.abs(t.dist).toFixed(Math.abs(t.dist) < 30 ? 1 : 0) + ' m', 292, 168);
  const p = t.notch / (t.notch > 0 ? 4 : 7); g.fillStyle = '#12303f'; g.fillRect(790, 20, 50, 180); g.fillStyle = p > 0 ? '#35c97a' : '#ffa52e'; g.fillRect(790, p > 0 ? 80 - 60 * p : 80, 50, Math.abs(p) * (p > 0 ? 60 : 120)); g.fillStyle = '#fff'; g.font = '700 48px Arial'; g.fillText(t.eb ? 'EB' : p > 0 ? 'P' + t.notch : p < 0 ? 'B' + -t.notch : 'N', 860, 66); g.font = '26px sans-serif'; g.fillStyle = t.door > 0 ? '#ff6b5e' : '#7ff0a6'; g.fillText(t.door > 0 ? '車門開啟' : '車門關閉', 860, 160); csT.needsUpdate = true;
  lever.rotation.x = -.1 - t.notch * -.09 * -1;
}

// ── 駕駛模式 ───────────────────────────────────────
function startDrive() {
  const t = G.my = addTrain(opt.dir, opt.from); t.placeAtStation(); t.auto = false; cabScreen(t); G.score = 0; G.log = []; G.view = 0; G.left = 22; look.yaw = 0; look.pitch = -.06; G.harsh = 0; G.served = true; G.clock = 0;
  toast('旅客上車中，時間到請按「關門」');
}
function driveLogic(dt) {
  const t = G.my; G.clock += dt;
  if (t.state === 'dwell') { // 停站
    G.left -= dt;
    if (t.last && G.served && G.arrived) { if (G.left < 14) return finishDrive(); }
    else if (t.door === 0 && !t.doorCmd && G.served) { if (t.notch > 0 && t.v > .3) { t.advance(); G.arrived = false; G.sched = runTime(line, t.from, t.dir) + 14; G.t0 = 0; G.harsh = 0; } }
    return;
  }
  G.t0 += dt;
  const lim = Math.min(t.limitHere(), t.limitAt(t.u) * 3.6), kmh = t.v * 3.6;
  if (kmh > lim + 4 && !t.atp) { t.atp = true; G.harsh += 2; sfx.buzz(); toast('超速！ATP 自動煞車', 'bad'); }
  if (t.atp && kmh < lim - 5) { t.atp = false; t.notch = Math.min(0, t.notch); }
  if (Math.abs(t.a) > 1.18) G.jerkT = (G.jerkT || 0) + dt; else G.jerkT = 0;
  if (G.jerkT > .5) { G.harsh++; G.jerkT = -1.5; }
  if (t.dist < -40) { // 過站
    G.log.push({ i: t.target, miss: true, pts: 0 }); toast(`錯過 ${STATIONS[t.target].zh} 站`, 'bad'); if (t.last) return finishDrive(); t.from = t.target; t.target += t.dir; t.announced = false; t.nextSaid = false; G.sched += runTime(line, t.from, t.dir);
  }
}
function driveDoors() {
  const t = G.my; if (!t || t.auto) return;
  if (t.doorCmd) { if (t.state === 'dwell' && G.left > 6) return toast('旅客還在上下車'); t.closeDoors(); return; }
  if (t.v > 0) return toast('列車尚未停妥', 'bad');
  if (t.state === 'dwell') { t.openDoors(); return; }
  const e = -t.dist; if (Math.abs(e) > 1.5) return toast(e > 0 ? `超過停車點 ${e.toFixed(1)} m，請切換後退` : `距停車點還有 ${(-e).toFixed(1)} m`, 'bad');
  const stop = Math.abs(e) <= .25 ? 100 : Math.abs(e) <= .5 ? 80 : Math.abs(e) <= 1 ? 60 : 40, d = G.t0 - G.sched, time = Math.abs(d) <= 12 ? 50 : Math.abs(d) <= 25 ? 30 : 10, comfort = Math.max(0, 50 - G.harsh * 10), pts = stop + time + comfort;
  G.score += pts; G.log.push({ i: t.target, err: e, diff: d, comfort, pts }); toast(`停車誤差 ${(e * 100).toFixed(0)} cm　+${pts} 分`, stop >= 80 ? 'good' : '');
  t.state = 'dwell'; t.timer = 0; t.rev = false; t.notch = Math.min(-3, t.notch); G.left = 22; G.served = G.arrived = true; t.openDoors();
}
function setNotch(n) { const t = G?.my; if (!t || t.auto) return; n = clamp(n, -7, 4); if (n === t.notch && !t.eb) return; if (t.eb) { if (t.v > 0) return; t.eb = false; } if (n > 0 && (t.door > 0 || t.doorCmd)) return toast('車門未關，無法出力', 'bad'); t.notch = n; sfx.notch(); }
function finishDrive() {
  const n = G.log.filter(x => !x.miss).length, max = G.log.length * 200;
  showEnd('運轉結束', `<div class="big">${G.score}<small> / ${max} 分</small></div><p>停靠 ${n} 站　錯過 ${G.log.length - n} 站　運轉 ${mmss(G.clock)}</p><table><tr><th>車站</th><th>停車誤差</th><th>時刻</th><th>舒適</th><th>得分</th></tr>${G.log.map(x => `<tr><td>${STATIONS[x.i].zh}</td>${x.miss ? '<td colspan=3>過站</td>' : `<td>${(x.err * 100).toFixed(0)} cm</td><td>${x.diff > 0 ? '晚' : '早'} ${Math.abs(x.diff).toFixed(0)} 秒</td><td>${x.comfort}</td>`}<td>${x.pts}</td></tr>`).join('')}</table>`);
}

// ── 搭乘模式 ───────────────────────────────────────
// 中和新蘆線南勢角至大橋頭：往迴龍與往蘆洲的列車輪流到站，坐上另一支線的車就換到那條線
const TWIN = { O: ['O2', '蘆洲'], O2: ['O', '迴龍'] }[LID], twinAt = (i, d) => TWIN && d > 0 && i <= STATIONS.findIndex(s => s.code === 'O12'), dest = t => t.via ? TWIN[1] : terminal(t.dir).zh;
function startRide() {
  G.focus = opt.from; G.where = 'station'; G.level = 'concourse'; G.inPaid = false; G.legs = []; G.wait = { 1: 28, '-1': 50 }; look.pitch = 0; const st = world.station(G.focus);
  if (st.generic) { const q = st.P.start; G.c = { f: q.f, on: null }; G.p = new THREE.Vector3(q.x, st.P.F[q.f].y, q.z); look.yaw = q.yaw; } else { const g = lay().gates[0]; G.p = new THREE.Vector3(2.6, CY, g.z + g.out * 7); look.yaw = g.out > 0 ? 0 : Math.PI; } toast('刷卡進站，到月台搭車');
}
function rideTrains(dt) {
  if (G.where === 'station') for (const d of [1, -1]) {
    if (terminal(d).i === G.focus && !G.trains.some(t => t.dir === d)) continue;
    let t = G.trains.find(x => x.dir === d); if (!t && STATIONS[G.focus].plan.single && G.trains.length) continue;
    if (!t) { G.wait[d] -= dt; if (G.wait[d] <= 0) { t = addTrain(d, G.focus); t.u = t.stopU - 480; t.v = 15; t.dwell = 24; G.wait[d] = 45; if (twinAt(G.focus, d)) { t.via = !!G.twin; G.twin = !G.twin; if (t.via) t.model.setDest(TWIN[1]); } } }
    const coming = t && (t.state === 'dwell' || (t.target === G.focus && t.state === 'run')), via = twinAt(G.focus, d) && (coming ? t.via : G.twin); world.stations.get(G.focus)?.setPids(d, t ? (coming ? 0 : 60 + G.wait[d]) : G.wait[d] + 38, null, via ? TWIN[1] : null);
  }
  for (const t of [...G.trains]) if (t !== G.my && (t.state === 'run' && t.from != null && t.u - line.stopU(t.from, t.dir) > (G.my ? 260 : 420))) removeTrain(t);
}
const berthed = () => G.trains.some(t => t.target === G.focus && t.state === 'dwell' && t.doorCmd && !t.closing);
const cur = () => world.station(G.focus), stLocal = i => world.station(i).group, lay = () => STATIONS[G.focus].lay;
function trainAt(d) { return G.trains.find(t => (t.dir === d || (STATIONS[G.focus].plan.single && !t.last)) && t.target === G.focus && t.state === 'dwell' && t.door > .8); }
function movePlayer(dt) {
  let mx = (keys.has('KeyD') || keys.has('ArrowRight')) - (keys.has('KeyA') || keys.has('ArrowLeft')) + joy.x, mz = (keys.has('KeyS') || keys.has('ArrowDown')) - (keys.has('KeyW') || keys.has('ArrowUp')) + joy.y;
  const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
  if (l > .1 && G.seat != null) { const s = seatsOf(G.car)[G.seat]; G.p.set(0, FY, s.z); G.seat = null; }
  const v = (keys.has('ShiftLeft') ? 4.4 : 2.3) * dt, c = Math.cos(look.yaw), s = Math.sin(look.yaw), dx = (mx * c + mz * s) * v, dz = (-mx * s + mz * c) * v, p = G.p;
  G.bob = l > .1 ? (G.bob || 0) + v * 4.4 : 0;
  if (G.where === 'station' && cur().generic) {
    const st = cur(), c = G.c, k = c.on === 'ramp' && c.l.k ? c.l.k * c.k.q * .5 * dt : 0; if (c.on === 'ramp' && c.l.k) p.x += clamp(c.k.x + c.l.x - p.x, -1, 1) * Math.min(1, dt * 6);
    const n = { x: p.x + dx, z: p.z + dz + k };
    for (const [x, z] of [[n.x, p.z], [null, n.z]]) { const X = x ?? p.x; if (st.walk(c, p, X, z, (e, a) => stEvent(st, e, a, X, z), trainAt)) { if (!live || G.where !== 'station') return; p.x = X; p.z = z; } if (!live) return; }
    p.y = st.y(c, p); G.level = c.on || (st.P.F[c.f].k === 'plat' ? 'platform' : 'concourse'); runLifts(dt); stationVoice(dt);
  } else if (G.where === 'station') {
    const esc = G.level === 'ramp' && G.lane.k ? G.lane.k * G.stair.q * .5 * dt : 0; // 電扶梯載著人走
    if (G.level === 'ramp') p.x += clamp(G.lane.x - p.x, -1, 1) * (G.lane.k ? Math.min(1, dt * 6) : 0);
    const n = { x: p.x + dx, z: p.z + dz + esc };
    // 分軸處理，貼牆時可滑動
    for (const [x, z] of [[n.x, p.z], [null, n.z]]) { const X = x ?? p.x; if (stationMove(X, z)) { if (!live || G.where !== 'station') return; p.x = X; p.z = z; } if (!live) return; }
    p.y = G.level === 'platform' ? FY : G.level === 'concourse' ? CY : G.level === 'lift' ? cur().lift.y : FY + (CY - FY) * clamp((p.z - G.stair.zf) * G.stair.q / RUN, 0, 1);
    runLifts(dt); stationVoice(dt);
  } else if (G.seat == null) trainMove(dx, dz);
}
// 通用車站的事件：上車、進出電梯、刷卡、出口
function stEvent(st, e, a, x, z) {
  if (e === 'board') return board(trainAt(a.d), x, z);
  if (e === 'lift') a.hold = Math.max(a.hold, 5);
  if (e === 'wrong') once(`這台電扶梯往${a > 0 ? '上' : '下'}，請走另一側`);
  if (e === 'exit') noExit();
  if (e === 'xfer') cross(); if (e === 'across') acrossTo(a);
  if (e === 'in' && !G.inPaid) tapIn(); else if (e === 'out' && G.inPaid) { G.inPaid = false; sfx.gate(true); G.exit = true; }
}
const noExit = () => once('出口外不在活動範圍內，請由閘門進站搭車');
function tapIn() { G.inPaid = true; G.legs = []; G.entry = G.focus; G.t0 = performance.now(); sfx.gate(); toast(`悠遊卡 進站　${STATIONS[G.focus].zh}`, 'good'); }
// ── 電梯：要按鈕才會動。外側按鈕叫車，進車廂後選樓層（E、數字鍵、對準按鈕點一下，或畫面上的按鈕）
const hallKey = () => cur().generic ? (G.c.on ? null : G.c.f) : G.level === 'ramp' || G.level === 'lift' ? null : G.level;
const inLift = () => G?.where !== 'station' ? null : cur().generic ? G.c.lift : G.level === 'lift' ? cur().lift : null;
const liftsHere = () => cur().generic ? cur().lifts : [cur().lift];
const floorName = (L, k) => { const n = L.stop(k).name; return n.endsWith('層') ? n : n + '層'; };
function nearLift() { const k = G?.where === 'station' ? hallKey() : null; if (k == null) return null; let b = null, m = 2.4; for (const L of liftsHere()) if (L.stop(k)) { const d = L.near(G.p.x, G.p.z); if (d < m) { m = d; b = L; } } return b; }
function pressCall() { const L = nearLift(); if (!L) return false; const k = hallKey(); sfx.notch(); L.call(k); toast(L.lv === k && L.lv === L.to ? '電梯開門中' : '已按電梯，請稍候'); return true; }
function pressFloor(k) { const L = inLift(); if (!L) return false; if (!L.select(k)) { once('電梯行進中'); return true; } sfx.notch(); if (k !== L.lv) toast(`前往${floorName(L, k)}`); return true; }
function liftKey(n) { const L = inLift(); if (L && L.stops[n - 1]) pressFloor(L.stops[n - 1].k); }
function liftE() { const L = inLift(); if (!L) return pressCall(); if (L.stops.length === 2) return pressFloor(L.stops.find(s => s.k !== L.lv).k); once('請按數字鍵選樓層'); return true; }
function liftAim() { if (G?.where !== 'station') return null; const I = inLift(), L = I || nearLift(); if (!L) return null; const inv = stLocal(G.focus), o = inv.worldToLocal(camera.position.clone()), d = inv.worldToLocal(camera.getWorldDirection(new THREE.Vector3()).add(camera.position)).sub(o); return L.aim(o, d, !!I, hallKey()); }
function liftClick() { const a = liftAim(); if (!a) return; if (a.call) pressCall(); else if (a.open) { inLift().hold = 6; sfx.notch(); } else pressFloor(a.k); }
function runLifts(dt) {
  const I = inLift(), p = G.p; for (const L of liftsHere()) {
    L.run(dt, L === I && (p.z - L.z) * L.q > .5);
    if (L.ding) { L.ding = false; if (L.near(p.x, p.z) < 14) { sfx.tone(988, 0, .5, .09); sfx.tone(784, .28, .7, .09); } if (L === I) toast(floorName(L, L.lv)); }
  }
}
// 畫面上的電梯按鈕
let liftSig = ''; function liftHud() {
  const I = inLift(), L = I || nearLift(), box = $('liftBox'), sig = !L ? '' : I ? 'in' + L.stops.map(s => s.name) + L.lv + L.to + L.want : 'out' + (L.want ?? L.to) + (L.next ?? '') + hallKey(); $('aim').hidden = !L || !locked(); $('aim').classList.toggle('on', !!L && !!liftAim());
  if (sig === liftSig) return; liftSig = sig; box.hidden = !L; box.replaceChildren(); if (!L) return; const add = (t, k, hot, f) => { const b = document.createElement('button'); b.innerHTML = `<kbd>${k}</kbd>`; b.append(t); b.classList.toggle('hot', hot); b.onclick = () => { f(); b.blur(); }; box.append(b); };
  if (I) { L.stops.forEach((s, i) => box.prepend((add(floorName(L, s.k), i + 1, (L.want ?? (L.to !== L.lv ? L.to : null)) === s.k, () => pressFloor(s.k)), box.lastChild))); add('開門', 'O', false, () => { L.hold = 6; }); } else add('按電梯', 'E', (L.want ?? L.to) === hallKey() && L.lv !== hallKey(), pressCall);
}
// 站內廣播：電扶梯旁的安全提醒，以及到月台後的候車宣導（都是實際錄音）
function stationVoice(dt) {
  if (G.where !== 'station') return ann.loop(0, 0); const p = G.p; let d = 99;
  const gs = cur(); if (gs.generic) for (const e of gs.escs || []) { const u = clamp((p.z - e.zf) * e.q, 0, e.run); d = Math.min(d, Math.hypot(p.x - e.x, p.z - e.zf - e.q * u, (p.y - e.y0 - e.rise * u / e.run) * 2.5)); }
  else for (const q of lay().stairs) for (const l of q.lanes) if (l.k) { const u = clamp((p.z - q.zf) * q.q, 0, RUN), y = FY + (CY - FY) * u / RUN; d = Math.min(d, Math.hypot(p.x - l.x, p.z - q.zf - q.q * u, (p.y - y) * 2.5)); }
  ann.loop(G.focus, clamp(1.3 - d / 4.5, 0, 1));
  if (G.level === 'platform' && G.said !== G.focus && (G.platT = (G.platT || 0) + dt) > 9) { G.said = G.focus; G.platT = 0; if (!ann.busy && !G.trains.some(t => t.target === G.focus)) ann.say('spread', G.focus, 1); }
}
let nag = 0; const once = t => { if (performance.now() - nag > 2500) { nag = performance.now(); toast(t); } };
function stationMove(x, z) {
  const p = G.p, Y = lay(), pl = G.level === 'platform', ps = STATIONS[G.focus].pass;
  if (ps && G.level === 'concourse') { const w = passWalk(ps, p, x, z, cross); if (w != null) return w; }
  if (G.level === 'ramp') {
    const { stair: q, lane: l } = G, u = (z - q.zf) * q.q; if (Math.abs(x - l.x) > Math.max(.06, l.w / 2 - .22) && Math.abs(x - l.x) > Math.abs(p.x - l.x)) return false;
    if (u < 0) G.level = 'platform'; else if (u > RUN) G.level = 'concourse'; return true;
  }
  const f = cur().lift, w = f.walk(p.x, p.z, x, z, G.level === 'lift', G.level);
  if (w === false) return false; if (w === 'out') G.level = f.lv; if (w === 'in') { G.level = 'lift'; f.hold = Math.max(f.hold, 5); } if (w) return true;
  for (const [lv, a, b, c, e] of world.stations.get(G.focus)?.blocks || []) if (lv === G.level && x > a - .2 && x < b + .2 && z > c - .2 && z < e + .2 && !(p.x > a - .2 && p.x < b + .2 && p.z > c - .2 && p.z < e + .2)) return false;
  // 樓梯與電扶梯：從哪一端進入、對準哪一道
  for (const q of Y.stairs) {
    const u = (z - q.zf) * q.q, o = (p.z - q.zf) * q.q, entry = pl ? o <= .01 && u > 0 && u < 1 : o >= RUN - .01 && u < RUN && u > RUN - 1;
    if (entry && Math.abs(x) < q.hw) {
      const l = laneAt(q, x); if (Math.abs(x - l.x) > l.w / 2 + .08) return false;
      if (l.k && l.k !== (pl ? 1 : -1)) { once(`這台電扶梯往${l.k > 0 ? '上' : '下'}，請走另一側`); return false; }
      G.level = 'ramp'; G.stair = q; G.lane = l; return true;
    }
    if (pl && u > 0 && u < RUN + .45 && Math.abs(x) < q.hw + .25) return false;
  }
  if (pl) {
    if (Math.abs(z) > 71.4) return false;
    if (Math.abs(x) > PX - .4) { const d = Math.sign(x), door = DOORS_Z.find(q => Math.abs(q - z) < .6), t = door != null && trainAt(d); if (!t) return false; if (Math.abs(x) > PX + .15) board(t, x, z); return true; }
    return true;
  }
  for (const h of Y.holes) if (z > h.a - .2 && z < h.b + .2 && Math.abs(x) < h.hw + .3) { const st = h.st.some(q => Math.abs(x) < q.hw - .1 && (z - q.zh) * q.q > -.02); if (!st) return false; }
  if (Math.abs(x) > 9.3 || Math.abs(z) > END - .35) { if (Y.exits.some(e => e.end ? Math.sign(z) === e.end && Math.abs(z) > END - .5 && Math.abs(x - (e.x || 0)) < 1.6 : Math.sign(x) === e.side && Math.abs(x) > 9.2 && Math.abs(z - e.z) < 1.6)) noExit(); return false; }
  for (const g of Y.gates) if (Math.abs(z - g.z) < .95) { // 閘門
    if (x > 5.4 || x < -8.1) return false;
    if (Math.abs(((x + 8.4) % 2) - 1) > .72) return false;
    const was = (p.z - g.z) * g.out, now = (z - g.z) * g.out;
    if (was * now <= 0 && was !== now) { if (!G.inPaid && now < was) { tapIn(); } else if (G.inPaid && now > was) { G.inPaid = false; sfx.gate(true); G.exit = true; } }
  }
  return true;
}
function board(t, x, z) {
  for (const [k, o] of Object.entries(HOST.inst)) if (k !== LID) o.purge();
  const w = stLocal(G.focus).localToWorld(new THREE.Vector3(x, G.p.y, z)), dirWorld = new THREE.Vector3(-Math.sin(look.yaw), 0, -Math.cos(look.yaw)).transformDirection(stLocal(G.focus).matrixWorld);
  let b = 0, best = 1e9; t.model.cars.forEach((c, i) => { const l = c.worldToLocal(w.clone()); if (Math.abs(l.z) < best) { best = Math.abs(l.z); b = i; } });
  const l = t.model.cars[b].worldToLocal(w.clone()); G.where = 'train'; ann.loop(0, 0); if (ann.current === 'spread') ann.stop(); G.my = t; G.car = b; G.p.set(line.side(t.target, t.dir) * (CAR_HW - .32), FY, l.z);
  const q = dirWorld.transformDirection(t.model.cars[b].matrixWorld.clone().invert()); look.yaw = Math.atan2(-q.x, -q.z);
  if (t.via) handOver(TWIN[0], () => ({ kind: 'train', code: STATIONS[G.my.target].code, car: G.car, px: G.p.x, pz: G.p.z, yaw: look.yaw, timer: G.my.timer, dwell: G.my.dwell }), true);
}
function alight() {
  const t = G.my, w = t.model.cars[G.car].localToWorld(G.p.clone()), g = stLocal(t.target); G.focus = t.target;
  const f = new THREE.Vector3(-Math.sin(look.yaw), 0, -Math.cos(look.yaw)).transformDirection(t.model.cars[G.car].matrixWorld).transformDirection(g.matrixWorld.clone().invert()); look.yaw = Math.atan2(-f.x, -f.z);
  const l = g.worldToLocal(w); G.where = 'station'; G.level = 'platform'; const st = cur(); if (st.generic) { const D = st.P.D.find(q => q.d === t.dir) || st.P.D[0]; G.c = { f: D.f, on: null }; G.p.set(D.x + D.px * .6, D.y, l.z); } else G.p.set(t.dir * (PX - .6), FY, l.z); G.my = null; t.hold = false; G.fast = false; G.wait = { 1: 30, '-1': 45 };
}
function trainMove(dx, dz) {
  const p = G.p, t = G.my, H = CAR_LEN / 2;
  const i = G.car, side = line.side(t.target, t.dir), W = CAR_HW - .25, e = DRIVERLESS ? 1.35 : 2.7, tryTo = (x, z) => {
    z = clamp(z, joined(i, -1) ? -H - .2 : i === 0 ? -H + e : -H + .8, joined(i, 1) ? H + .2 : i === CARS - 1 ? H - e : H - .8);
    if (x * side > W && DOOR_Z.some(q => Math.abs(q - z) < .62) && t.state === 'dwell' && t.door > .8) { p.x = side * (CAR_HW - .05); p.z = z; alight(); return true; }
    x = clamp(x, -W, W); if (!canStand(i, x, z) && canStand(i, p.x, p.z)) return false; p.x = x; p.z = z; return false;
  };
  if (tryTo(p.x + dx, p.z) || tryTo(p.x, p.z + dz)) return;
  if (p.z < -H && i > 0) { G.car--; p.z += CAR_LEN; } else if (p.z > H && i < CARS - 1) { G.car++; p.z -= CAR_LEN; }
}
function sit() {
  if (G?.where === 'station') return liftE();
  if (G?.where !== 'train') return; if (G.seat != null) { G.p.set(0, FY, seatsOf(G.car)[G.seat].z); G.seat = null; return; }
  const tk = G.my.model.taken[G.car]; let b = -1, m = 1.7; seatsOf(G.car).forEach((s, i) => { const d = Math.hypot(s.x - G.p.x, s.z - G.p.z); if (!tk.has(i) && d < m) { m = d; b = i; } });
  if (b < 0) return toast('附近沒有空位'); G.seat = b; look.yaw = seatsOf(G.car)[b].ry; look.pitch = 0; if (seatsOf(G.car)[b].pri) toast('這是博愛座，請優先讓給有需要的旅客');
}
const leg = () => { const a = STATIONS[G.entry], b = STATIONS[G.focus]; return { from: a.zh, to: b.zh, lid: LID, line: LINE_ZH, km: Math.abs(line.stationS[G.entry] - line.stationS[G.focus]) / 1000, n: Math.abs(b.i - a.i) }; };
function finishRide() {
  const l = [...G.legs, leg()].filter(x => x.n), km = l.reduce((a, x) => a + x.km, 0), via = l.map(x => x.line).filter((x, i, a) => x !== a[i - 1]);
  showEnd('出站', `<div class="big">NT$ ${fare(km)}</div><p>${l[0].from} → ${STATIONS[G.focus].zh}</p>${via.length > 1 ? `<p>${via.join(' → ')}　轉乘 ${via.length - 1} 次</p>` : ''}<p>里程 ${km.toFixed(1)} 公里　經過 ${l.reduce((a, x) => a + x.n, 0)} 站　用時 ${mmss((performance.now() - G.t0) / 1000)}</p>`);
}

// ── 走路轉乘 ───────────────────────────────────────
// 換到另一條線的程式實例。st：到站後的狀態；fade：畫面淡出再切換（轉乘通道內則直接互換）
let moving = false; const other = lid => import(`./main.js?${lid}`);
const baton = () => ({ mode: 'ride', legs: [...G.legs, leg()], t0: G.t0, keys: [...keys], joy, pitch: look.pitch, bob: G.bob, day, dir: opt.dir });
async function handOver(lid, get, fade) {
  if (moving) return; moving = true;
  try { if (fade) { $('fade').classList.add('on'); await new Promise(r => setTimeout(r, 300)); } const o = await other(lid); if (!G || !live) return; const s = { ...baton(), ...get() }; deactivate(); o.activate(s); }
  catch (e) { console.error(e); toast('另一條線載入失敗，請再試一次', 'bad'); } finally { moving = false; $('fade').classList.remove('on'); }
}
function cross() { const S = STATIONS[G.focus], r = ready.get(S.to.lid); if (!r?.done) { once('通道前方載入中，請稍候'); prepare(); return; } if (moving) return; moving = true; try { const s = { ...baton(), kind: 'pass', code: S.to.code, m: mirror(S.pass, G.p, look.yaw) }; deactivate(); r.api.activate(s); } finally { moving = false; } }
function acrossTo(f) { const S = STATIONS[G.focus], z = G.p.z; handOver(S.across.lid, () => ({ kind: 'plat', code: S.across.code, f, z: -z, yaw: look.yaw + Math.PI }), true); }
// 走近通道時先在背景把另一站準備好，走過中點才不會停頓
const ready = new Map(); function prepare() {
  const S = STATIONS[G.focus], lid = S.to?.lid; if (!lid) return; const r = ready.get(lid); if (r && r.code === S.to.code && performance.now() - r.t < 9e4) return; const q = { code: S.to.code, t: performance.now() }; ready.set(lid, q);
  other(lid).then(async o => { q.api = o; await o.prepare(S.to.code); q.done = true; }).catch(e => { console.error(e); ready.delete(lid); });
}
function nearPass() { const S = STATIONS[G.focus]; if (!S.pass || G.where !== 'station' || Math.abs(G.p.y - S.pass.y) > .6) return 99; const [u, v] = toUV(S.pass, G.p.x, G.p.z); return u > 0 ? 0 : Math.hypot(u, v); }
export async function prepareStation(code) {
  const i = STATIONS.findIndex(s => s.code === code), s = line.stationS[i], nap = () => new Promise(r => setTimeout(r, 16)); world.station(i); await nap();
  for (let k = 0, n = -1; k < 60; k++) { const c = world.stations.size + world.chunks.size + world.pg.size; if (c === n) break; n = c; world.update(s, 1, false); await nap(); }
  // 先畫一次小圖，讓材質與著色器就緒
  if (!live) { size(); scene.updateMatrixWorld(true); const q = STATIONS[i].pass, g = world.station(i).group; if (q) camera.position.set(q.x + q.nx * 5, q.y + 1.6, q.z + q.nz * 5).applyMatrix4(g.matrixWorld); const rt = new THREE.WebGLRenderTarget(16, 16); await renderer.compileAsync(scene, camera); if (!live) { renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.setRenderTarget(null); } rt.dispose(); }
}

// ── 介面 ───────────────────────────────────────────
function showEnd(t, html) { ann.stop(); ann.loop(0, 0); G.over = true; $('endTitle').textContent = t; $('endBody').innerHTML = html; $('end').hidden = false; $('hud').hidden = true; document.exitPointerLock?.(); }
function reset() { joy = { x: 0, y: 0 }; ann.loop(0, 0); if (G) for (const t of [...G.trains]) removeTrain(t); G = null; ann.stop(); keys.clear(); $('end').hidden = $('hud').hidden = true; $('caption').hidden = true; }
export function start(o = {}) {
  paused = false;
  Object.assign(opt, o); if (terminal(opt.dir).i === opt.from) opt.dir *= -1;
  reset(); sfx.start(); sfx.load(ann.sfxNames); G = { mode: opt.mode, trains: [], focus: opt.from, my: null }; const s0 = line.stationS[opt.from];
  for (const [k, o] of Object.entries(HOST.inst)) if (k !== LID) o.purge(); world.update(s0, opt.dir, true); opt.mode === 'drive' ? startDrive() : startRide();
  $('menu').hidden = true; $('hud').hidden = false; document.body.dataset.mode = opt.mode; paused = false; $('pause').hidden = true;
}
function toMenu() { reset(); $('menu').hidden = false; $('pause').hidden = true; paused = false; delete document.body.dataset.mode; }
function setPause(p) { if (!G || G.over) return; paused = p; $('pause').hidden = !p; if (p) { sfx.ctx?.suspend(); ann.loop(0, 0); if (ann.el && !ann.el.paused && !ann.el.ended) { ann.held = ann.el; ann.el.pause(); } if (ann.mel && !ann.mel.paused) { ann.melHeld = ann.mel; ann.mel.pause(); } document.exitPointerLock?.(); } else { sfx.ctx?.resume(); ann.held?.play(); ann.held = null; ann.melHeld?.play(); ann.melHeld = null; } }

const gauge = $('gauge').getContext('2d');
function drawGauge(v, lim, atp) {
  const g = gauge, R = 100; g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, 240, 240); g.translate(120, 120); const A = k => Math.PI * (.75 + 1.5 * k / 100);
  g.fillStyle = 'rgba(8,14,20,.86)'; g.beginPath(); g.arc(0, 0, 116, 0, 7); g.fill(); g.lineWidth = 7; g.strokeStyle = '#26b36a'; g.beginPath(); g.arc(0, 0, 108, A(0), A(lim)); g.stroke(); g.strokeStyle = '#d63a31'; g.beginPath(); g.arc(0, 0, 108, A(lim), A(100)); g.stroke();
  g.fillStyle = g.strokeStyle = '#dfe8ee'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 14px system-ui'; for (let k = 0; k <= 100; k += 10) { const a = A(k), c = Math.cos(a), s = Math.sin(a), b = k % 20 === 0; g.lineWidth = b ? 2.5 : 1.2; g.beginPath(); g.moveTo(c * R, s * R); g.lineTo(c * (b ? 88 : 93), s * (b ? 88 : 93)); g.stroke(); if (b) g.fillText(k, c * 74, s * 74); }
  const a = A(Math.min(100, v)); g.strokeStyle = '#ff9a2b'; g.lineWidth = 4; g.beginPath(); g.moveTo(-Math.cos(a) * 14, -Math.sin(a) * 14); g.lineTo(Math.cos(a) * 82, Math.sin(a) * 82); g.stroke(); g.beginPath(); g.fillStyle = '#ff9a2b'; g.arc(0, 0, 6, 0, 7); g.fill();
  g.fillStyle = atp ? '#ff5a4d' : '#fff'; g.font = '700 34px system-ui'; g.fillText(v.toFixed(0), 0, 48); g.font = '12px system-ui'; g.fillStyle = '#9fb0bc'; g.fillText('km/h', 0, 72);
}
const passName = () => LINES[STATIONS[G.focus].to.lid].zh.replace(/（.*/, '');
// 月台提示：站在哪個方向的月台
function platHint() {
  const st = cur(), S = STATIONS[G.focus]; let d; if (st.generic) { const l = st.P.D.filter(q => q.f === G.c.f); if (!l.length) return ''; d = l.reduce((a, q) => Math.abs(q.x - G.p.x) < Math.abs(a.x - G.p.x) ? q : a).d; } else d = G.p.x > 0 ? 1 : -1;
  const no = S.plat?.[d > 0 ? 0 : 1] ?? (st.generic || LID !== 'BL' ? null : d > 0 ? 1 : 2); return `${no ? no + ' 月台　' : ''}${terminal(d).i === G.focus ? '終點月台' : '往 ' + terminal(d).zh}`;
}
const setText = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; };
function hud() {
  const t = G.my;
  if (G.mode === 'drive') {
    const lim = Math.min(t.limitHere(), Math.round(t.limitAt(t.u) * 3.6)); drawGauge(t.v * 3.6, lim, t.atp || t.eb); const dw = t.state === 'dwell' && t.v < .3; drawScreen(t, lim);
    setText('stName', STATIONS[t.target].zh); setText('stEn', STATIONS[t.target].en); setText('stCode', STATIONS[t.target].code); setText('stLabel', dw ? '停靠中' : '下一站');
    setText('dist', dw ? (t.doorCmd ? (G.left > 0 ? `開門中 ${Math.ceil(Math.max(0, G.left))} 秒` : '請關門發車') : '可以發車') : Math.abs(t.dist) < 30 ? `停車點 ${t.dist.toFixed(1)} m` : `距離 ${Math.round(t.dist)} m`);
    setText('sched', dw ? '' : `剩餘 ${mmss(G.sched - G.t0)}`); setText('limit', '速限 ' + lim); setText('score', G.score + ' 分'); setText('notch', t.eb ? 'EB' : t.rev && t.notch > 0 ? '退' : t.notch > 0 ? 'P' + t.notch : t.notch < 0 ? 'B' + -t.notch : 'N');
    $('lever').style.setProperty('--n', (4 - (t.eb ? -8 : t.notch)) / 12); setText('btnDoor', t.doorCmd ? '關門' : '開門'); $('btnDoor').classList.toggle('hot', (t.doorCmd && G.left < 0) || (!dw && t.v === 0 && Math.abs(t.dist) < 1.5)); $('btnRev').classList.toggle('hot', t.rev);
  } else {
    const i = t ? t.target : G.focus; setText('stName', STATIONS[i].zh); setText('stEn', STATIONS[i].en); setText('stCode', STATIONS[i].code); setText('stLabel', t ? (t.state === 'dwell' ? '停靠中' : '下一站') : '目前車站');
    let hint = ''; if (t) hint = t.state === 'dwell' ? (t.last ? '終點站，請下車' : `車門開啟時可從${line.side(t.target, t.dir) < 0 ? '左' : '右'}側下車`) : `往 ${terminal(t.dir).zh}　${Math.round(t.v * 3.6)} km/h　${G.seat != null ? '' : '按 E 找空位坐下'}`; else if (!G.inPaid) hint = '通過閘門進站'; else if (G.level === 'lift') { const L = inLift(); hint = L.lv !== L.to ? '電梯行進中' : L.stops.length > 2 ? `按 1–${L.stops.length} 選樓層` : `按 E 前往${floorName(L, L.stops.find(s => s.k !== L.lv).k)}`; } else if (G.level === 'ramp') hint = (cur().generic ? G.c.l : G.lane).k ? '電扶梯，可站著不動或往前走' : '樓梯'; else if (nearPass() < 5) hint = `轉乘通道　通往${STATIONS[G.focus].pass && passName()}`; else if (G.level === 'concourse') hint = '搭電扶梯、電梯或走樓梯往月台，或通過閘門出站'; else hint = platHint();
    setText('dist', hint); $('btnSit').hidden = !t; $('btnFast').hidden = false; $('btnFast').classList.toggle('hot', !!G.fast); setText('fastTx', G.fast ? '快轉中' : t ? '快轉' : '快轉等車'); setText('sitTx', G.seat != null ? '站起' : '坐下'); liftHud();
  }
}

// ── 攝影機 ─────────────────────────────────────────
const V = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ');
function placeCamera() {
  const t = G.my; let parent, yaw = look.yaw; const pitch = look.pitch;
  if (G.mode === 'drive') {
    if (G.view === 2) { const q = line.side(t.target, t.dir); V.set(q * 1.5, 2.5, -CAR_LEN / 2 - 7.5); parent = t.model.cars[0]; yaw += Math.PI - q * .2; }
    else if (G.view === 1) { parent = t.model.cars[1]; V.set(0, FY + 1.62, CAR_LEN * .255); }
    else { parent = t.model.cars[0]; V.set(.5 * KW, FY + 1.46, -CAR_LEN / 2 + 1.4); }
  } else if (G.where === 'train') { parent = t.model.cars[G.car]; if (G.seat != null) { const s = seatsOf(G.car)[G.seat]; V.set(s.x - Math.sin(s.ry) * .08, FY + 1.18, s.z - Math.cos(s.ry) * .08); } else V.set(G.p.x, FY + 1.6, G.p.z); }
  else { parent = stLocal(G.focus); V.set(G.p.x, G.p.y + 1.62 + Math.sin(G.bob || 0) * .022, G.p.z); }
  camera.position.copy(V).applyMatrix4(parent.matrixWorld); E.set(pitch, yaw, 0); camera.quaternion.copy(parent.getWorldQuaternion(Q)).multiply(new THREE.Quaternion().setFromEuler(E));
  if (t && t.v > 3) camera.position.y += Math.sin(performance.now() * .021) * .0012 * Math.min(1, t.v / 15);
}
// 陰影光源跟著鏡頭，位置壓在天花板下緣
const SD = new THREE.Vector3(.13, 1, .1).normalize();
function aimSun() { const st = G?.where === 'station' ? stLocal(G.focus) : null, y = G ? (st && cur().generic ? (G.c.on ? G.p.y + 2.5 : cur().top(G.c.f) - .12) + st.position.y : st ? (G.level === 'concourse' ? CY + 2.9 : G.level === 'platform' ? 4.3 : G.p.y + 2.5) + st.position.y : camera.position.y + 1.6) : 4.3; sun.target.position.copy(camera.position); sun.target.position.y = y - 3.3; sun.position.copy(sun.target.position).addScaledVector(SD, 3.3 / SD.y); }
function frame(now) {
  if (!live) return; requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
  if (toastT > 0 && (toastT -= dt) <= 0) $('toast').hidden = true;
  if (G && !paused && !G.over) tick(dt);
  else if (!G) idle(now / 1000); if (!live) return;
  aimSun(); renderer.render(scene, camera);
}
const idleI = LID === 'BL' ? 11 : STATIONS.length >> 1; function idle(t) { const st = world.stations.get(idleI) || (world.update(line.stationS[idleI], 1, true), world.station(idleI)); st.update(.016, {}); if (st.generic) { const D = st.P.D[0], a = (t * .5) % (PLAT * .7); camera.position.set(D.x + D.px * (1.9 + Math.sin(t * .05) * .2), D.y + 1.75, PLAT * .82 - a).applyMatrix4(st.group.matrixWorld); } else camera.position.set(2.9 + Math.sin(t * .05) * .8, FY + 1.75, 62 - (t * .5) % 26).applyMatrix4(st.group.matrixWorld); E.set(0, .1 + Math.sin(t * .08) * .22, 0); camera.quaternion.copy(st.group.quaternion).multiply(new THREE.Quaternion().setFromEuler(E)); head.intensity = 0; daylight(line.stationS[idleI], .05); }
// 戶外：天空、霧與光線隨隧道內外漸變
let day = null; const DARK = new THREE.Color('#050608'), DAY = new THREE.Color('#c9d8e0');
function daylight(s, dt) {
  if (!line.outdoor) return; const k = line.kind(s) !== 'T' ? 1 : 0; day = day == null ? k : day + clamp(k - day, -dt * 1.4, dt * 1.4); const f = scene.fog; f.color.lerpColors(DARK, DAY, day); f.near = 70 + 110 * day; f.far = 420 + 340 * day; world.sky.visible = day > 0; world.sky.material.color.setScalar(day); world.sky.position.copy(camera.position); sky.intensity = sky.base * (1 + .55 * day); sun.intensity = sun.base * (1 + .25 * day);
}
// 分頁在背景時瀏覽器會停掉畫面更新：改由 Worker 計時推進，列車與廣播照常運轉
function beat() { if (!live || !document.hidden) return; const now = performance.now(); let dt = Math.min(5, (now - last) / 1000); last = now; while (dt > .001 && live && G && !paused && !G.over) { const q = Math.min(.05, dt); tick(q); dt -= q; } }
if (!HOST.clock) try { HOST.clock = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),100)'], { type: 'text/javascript' }))); HOST.clock.onmessage = () => HOST.beat?.(); } catch { setInterval(() => HOST.beat?.(), 250); }
// 太靠近鏡頭的旅客不畫，避免看到模型內部
function crowd() { const st = world.stations.get(G.focus); if (!st?.npc) return; const inS = G.where === 'station'; for (const o of st.npc) { const q = o.m.position; o.m.layers.set(inS && Math.abs(q.y - G.p.y) < 1 && Math.hypot(q.x - G.p.x, q.z - G.p.z) < .62 ? 1 : 0); } }
function tick(dt) {
  // 快轉：行車 8 倍，開始播到站廣播後 4 倍；停靠中提早關門；在車站則快轉到下一班車開門
  const n = !G.fast ? 1 : !G.my ? 8 : G.my.state === 'run' ? (G.my.announced ? 4 : 8) : 3;
  for (let k = 0; k < n && G; k++) { for (const t of [...G.trains]) for (let r = dt; r > 1e-6; r -= 1 / 60) t.step(Math.min(r, 1 / 60)); if (G.mode === 'drive') { driveLogic(dt); if (G.over) return; } else rideTrains(dt); if (G.fast && !G.my && berthed()) G.fast = false; }
  const t = G.my;
  if (G.mode === 'ride') { if (t?.last && t.state === 'dwell') t.hold = true; movePlayer(dt); if (!live) return; if (G.exit) { G.exit = false; if (G.entry !== G.focus || G.legs.some(x => x.n)) return finishRide(); toast('同站進出'); } if (STATIONS[G.focus].to && nearPass() < 22) prepare(); crowd();  }
  const my = G.my; for (const x of G.trains) x.model.update(x, line, dt, x === my || !my);
  const s = my ? my.dir * (my.u - TRAIN_LEN / 2) : line.stationS[G.focus]; world.update(s, my ? my.dir : 1, false);
  const doors = {}; for (const d of [1, -1]) for (const [i, st] of world.stations) { const x = G.trains.find(q => q.dir === d && q.target === i && (q.state === 'dwell' || q.door > 0) && Math.abs(q.dist) < 2); st.setDoor(d, x ? x.door : 0); if (x) (doors[i] ??= {})[d] = x.door; }
  for (const [i, st] of world.stations) { st.alert = {}; for (const t of [G.train, G.my, ...(G.trains || [])]) if (t && t.target === i && (t.state === 'run' && t.stopU - t.u < 230 || t.state === 'dwell' && t.door > 0 && t.door < 1 && t.doorCmd === 0)) { st.alert[t.dir] = true; if (t.state === 'run' && t.mel !== i && !G.my && G.where === 'station' && i === G.focus) { t.mel = i; ann.melody(i); } } }
  for (const [i, st] of world.stations) st.update(dt, doors[i] || {});
  const L = my || G.trains.find(x => x.state === 'run') || G.trains[0]; if (L) { const c = L.model.cars[0]; head.intensity = 260; head.position.set(0, 2.2, -CAR_LEN / 2 - .6).applyMatrix4(c.matrixWorld); head.target.position.set(0, .6, -CAR_LEN / 2 - 40).applyMatrix4(c.matrixWorld); } else head.intensity = 0;
  if (my) sfx.run(my.v, my.a, G.view === 2 ? .8 : 1); else { const q = G.trains.filter(x => Math.abs(x.dist) < 320 || x.state === 'run').sort((a, b) => b.v - a.v)[0]; sfx.run(q?.v || 0, q?.a || 0, q ? (G.level === 'platform' ? .8 : .25) * Math.max(0, 1 - Math.abs(q.u - TRAIN_LEN / 2 - q.dir * line.stationS[G.focus]) / 420) : 0); }
  placeCamera(); daylight(my ? my.dir * (my.u - (G.mode === 'drive' ? (G.view === 1 ? CAR_LEN * 1.5 : 1) : CAR_LEN * (G.car + .5))) : s, dt); hud();
}

// ── 輸入 ───────────────────────────────────────────
let hiq = null; function resize() { size(); const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, hiq ? 2 : 1)); renderer.setSize(w, h, false); }
const lis = (t, e, f, o) => t.addEventListener(e, v => live && f(v), o);
function size() { const hi = $('quality').value === 'high'; if (hiq !== hi) { hiq = hi; renderer.shadowMap.enabled = sun.castShadow = hi; sun.intensity = sun.base = hi ? 1.7 : .5; sky.intensity = sky.base = hi ? .62 : 1.1; sky.groundColor.set(hi ? '#e6e2da' : '#9a968e'); scene.traverse(o => o.material && (o.material.needsUpdate = true)); } const w = innerWidth, h = innerHeight; camera.aspect = w / h; camera.fov = w < h ? 82 : 66; camera.updateProjectionMatrix(); }
lis(window, 'resize', resize);
const act = {
  door: driveDoors, up: () => setNotch(G.my.notch + 1), down: () => setNotch(G.my.notch - 1), neutral: () => setNotch(0),
  eb: () => { const t = G?.my; if (G?.mode === 'drive' && !t.eb) { t.eb = true; t.notch = -7; if (t.v > 0) G.harsh += 2; sfx.buzz(); } },
  rev: () => { const t = G?.my; if (G?.mode !== 'drive') return; if (t.v > 0) return toast('停車後才能切換方向', 'bad'); if (t.state === 'dwell') return; t.rev = !t.rev; toast(t.rev ? '後退（限 5 km/h）' : '前進'); },
  pa: () => { if (G?.mode === 'drive' && !ann.busy) ann.say('closing', G.my.target, G.my.dir); },
  view: () => { if (G?.mode === 'drive') { G.view = (G.view + 1) % 3; look.yaw = 0; look.pitch = G.view ? 0 : -.06; } },
  sit, fast: () => { if (G?.mode !== 'ride') return; const t = G.my; if (!G.fast && !t && berthed()) return toast('列車已在月台，請上車'); if (!G.fast && t?.last && t.state === 'dwell') return toast('終點站，請下車'); G.fast = !G.fast; if (G.fast && t?.state === 'dwell') t.timer = Math.max(t.timer, t.dwell); toast(G.fast ? (t ? '快轉到下一站' : '快轉到下一班車') : '恢復正常速度'); }, horn: () => { sfx.tone(370, 0, .7, .12, 'sawtooth'); sfx.tone(466, 0, .7, .1, 'sawtooth'); }, pause: () => setPause(!paused),
};
lis(window, 'keydown', e => {
  if (e.target.matches?.('input,select')) return; if (!G || G.over) return; if (e.code === 'Tab') { e.preventDefault(); if (locked()) { free = true; document.exitPointerLock(); } else grab(); return; } keys.add(e.code); if (/Arrow|Space/.test(e.code)) e.preventDefault(); if (e.code === 'Escape') return act.pause(); if (paused) return;
  if (G.mode === 'drive') { const m = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyN: 'neutral', KeyD: 'door', Space: 'eb', KeyC: 'view', KeyR: 'rev', KeyH: 'horn', KeyB: 'pa' }[e.code]; if (m && !(e.repeat && !/up|down/.test(m))) act[m](); }
  else if (!e.repeat) { const m = { KeyE: 'sit', KeyF: 'fast' }[e.code]; if (m) act[m](); else if (/^(Digit|Numpad)[1-9]$/.test(e.code)) liftKey(+e.code.at(-1)); else if (e.code === 'KeyO' && inLift()) inLift().hold = 6; }
});
lis(window, 'keyup', e => keys.delete(e.code)); lis(window, 'blur', () => keys.clear());
document.querySelectorAll('[data-act]').forEach(b => lis(b, 'click', () => { if (G && !G.over && (!paused || b.dataset.act === 'pause')) act[b.dataset.act](); b.blur(); }));
// 滑鼠直接控制視角（鎖定游標）；觸控與無法鎖定時以拖曳轉頭
const view = $('view'), touch = matchMedia('(pointer:coarse)').matches; let drag = null, free = false, lockT = 0;
const turn = (dx, dy, k) => { if (!G || paused || G.over) return; look.yaw += dx * k; look.pitch = clamp(look.pitch + dy * k, -1.35, 1.35); if (G.mode === 'drive' && G.view === 0) look.yaw = clamp(look.yaw, -2.2, 2.2); };
const locked = () => document.pointerLockElement === view;
function grab() { if (touch || !view.requestPointerLock || locked() || !G || paused || G.over) return; clearTimeout(lockT); free = false; const retry = () => { if (!locked()) lockT = setTimeout(() => { if (G && !paused && !G.over && !free) view.requestPointerLock()?.catch?.(() => {}); }, 1300); }; try { view.requestPointerLock()?.catch?.(retry); } catch { retry(); } }
// 鎖定游標時瀏覽器會攔下 Esc，只能從「游標被放開」得知；切換視窗或分頁也會放開游標，但那時頁面已失去焦點，不暫停
lis(document, 'pointerlockchange', () => { document.body.classList.toggle('locked', locked()); if (locked() || free || !G || G.over || paused) return; const g = G; if (!document.hasFocus() || document.hidden) return; setTimeout(() => { if (live && G === g && !locked() && !free && !paused && document.hasFocus() && !document.hidden) setPause(true); }, 180); });
lis(document, 'mousemove', e => { if (locked()) turn(-clamp(e.movementX, -150, 150), -clamp(e.movementY, -150, 150), .0022); });
lis(view, 'pointerdown', e => { if (G && !paused && G.mode === 'ride' && locked()) liftClick(); if (locked()) return; if (e.pointerType === 'mouse') grab(); drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { view.setPointerCapture(e.pointerId); } catch { /* 游標剛被鎖定 */ } });
lis(view, 'pointermove', e => { if (locked() || !drag || drag.id !== e.pointerId) return; turn(e.clientX - drag.x, e.clientY - drag.y, .0042); drag.x = e.clientX; drag.y = e.clientY; });
for (const k of ['pointerup', 'pointercancel']) lis(view, k, () => drag = null);
let wheel = 0; lis(window, 'wheel', e => { if (G?.mode !== 'drive' || paused || G.over) return; wheel += e.deltaY; if (Math.abs(wheel) > 60) { setNotch(G.my.notch - Math.sign(wheel)); wheel = 0; } }, { passive: true });

{ const j = $('joy'), k = j.firstElementChild; let id = null; const mv = e => { const r = j.getBoundingClientRect(); let x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } joy = { x, y }; k.style.transform = `translate(${x * 36}px,${y * 36}px)`; }; lis(j, 'pointerdown', e => { id = e.pointerId; j.setPointerCapture(id); mv(e); }); lis(j, 'pointermove', e => e.pointerId === id && mv(e)); for (const n of ['pointerup', 'pointercancel']) lis(j, n, () => { id = null; joy = { x: 0, y: 0 }; k.style.transform = ''; }); }
{ const L = $('lever'); let on = false; const mv = e => { const r = L.getBoundingClientRect(), n = 4 - Math.round(clamp((e.clientY - r.top) / r.height, 0, 1) * 12); if (n < -7) act.eb(); else setNotch(n); }; lis(L, 'pointerdown', e => { on = true; L.setPointerCapture(e.pointerId); mv(e); }); lis(L, 'pointermove', e => on && mv(e)); for (const n of ['pointerup', 'pointercancel']) lis(L, n, () => on = false); }

// ── 選單 ───────────────────────────────────────────
const sel = $('from'), syncDir = () => { opt.from = +sel.value; for (const r of document.querySelectorAll('[name=dir]')) { r.disabled = terminal(+r.value).i === opt.from; if (r.disabled && r.checked) document.querySelector(`[name=dir][value="${-r.value}"]`).checked = true; } opt.dir = +document.querySelector('[name=dir]:checked').value; };
const syncMode = () => { opt.mode = document.querySelector('[name=mode]:checked').value; $('dirRow').hidden = opt.mode === 'ride'; $('help').dataset.m = opt.mode; };
// 介面換成本線：選單、路線色、起站清單與按鈕
function bind(from) {
  const box = $('lines'), q = new URLSearchParams(location.search); box.replaceChildren(); for (const [k, l] of Object.entries(LINES)) { const b = document.createElement('button'); b.type = 'button'; b.textContent = l.zh; b.title = l.dep; b.style.setProperty('--c', l.color); b.setAttribute('aria-pressed', k === LID); b.onclick = () => { if (k === LID) return; q.set('line', k); q.set('mode', opt.mode); location.search = q; }; box.append(b); }
  const c = document.documentElement.style; c.setProperty('--line', LINE_COLOR); c.setProperty('--line-text', LINE_TEXT); document.title = `${LINE.zh}｜台北捷運模擬器`; $('lineCode').textContent = LINE_PRE; $('lineName').textContent = LINE.zh; $('lineDep').textContent = `${LINE.dep}　${STATIONS.length} 站`; $('dirHi').textContent = '往' + terminal(1).zh; $('dirLo').textContent = '往' + terminal(-1).zh; if (q.get('mode') === 'ride') document.querySelector('[name=mode][value=ride]').checked = true;
  sel.replaceChildren(...STATIONS.map(s => new Option(`${s.code} ${s.zh}`, s.i))); sel.value = opt.from = from; sel.onchange = syncDir; document.querySelectorAll('[name=dir]').forEach(r => r.onchange = syncDir); syncDir(); document.querySelectorAll('[name=mode]').forEach(r => r.onchange = syncMode); syncMode();
  $('go').onclick = $('again').onclick = () => { start(); grab(); }; $('home').onclick = $('quit').onclick = toMenu; $('resume').onclick = () => { setPause(false); grab(); };
  const vol = () => { sfx.volume(+$('vol').value); ann.volume(+$('vol').value); }; $('vol').oninput = vol; if (sfx.ctx) vol(); $('quality').onchange = resize;
}
// 接手：開頁時沒有狀態，走路轉乘時帶著上一條線的行程與位置
export function activate(s) {
  live = true; HOST.beat = beat; last = performance.now(); window.__sim = sim; bind(s ? STATIONS.findIndex(x => x.code === s.code) : idleI); resize(); document.body.classList.toggle('locked', locked());
  if (s) arrive(s); requestAnimationFrame(frame); $('loading').hidden = true;
}
function deactivate() { live = false; keys.clear(); drag = null; joy = { x: 0, y: 0 }; ann.loop(0, 0); ann.stop(); for (const t of [...G.trains]) removeTrain(t); G = null; last = 0; }
export const purge = () => { if (!live) { world.clear(); ready.clear(); for (const o of Object.values(HOST.inst)) o.forget(LID); } };
function arrive(s) {
  const i = opt.from; opt.mode = 'ride'; G = { mode: 'ride', trains: [], focus: i, my: null, legs: s.legs, t0: s.t0, entry: i, inPaid: true, where: 'station', level: 'concourse', p: new THREE.Vector3(), wait: { 1: 22 + Math.random() * 20, '-1': 30 + Math.random() * 25 }, bob: s.bob }; day = line.outdoor ? s.day : null; for (const k of s.keys) keys.add(k); joy = s.joy; look.pitch = s.pitch;
  world.update(line.stationS[i], 1, s.kind !== 'pass'); const st = world.station(i), S = STATIONS[i];
  if (s.kind === 'pass') { const q = S.pass, a = unmirror(q, s.m); if (st.generic) G.c = { f: q.f, on: null }; G.p.set(a.x, q.y, a.z); look.yaw = a.yaw; toast(`轉乘 ${LINE_ZH}　${S.zh}`, 'good'); }
  else if (s.kind === 'plat') { const D = st.P.D.find(d => d.f === s.f) || st.P.D[0]; G.c = { f: D.f, on: null }; G.p.set(D.x + D.px * 1.35, D.y, clamp(s.z, -PLAT + 2, PLAT - 2)); look.yaw = s.yaw; G.level = 'platform'; G.wait[D.d] = 14; toast(`${LINE_ZH}月台　往 ${terminal(D.d).zh}`, 'good'); }
  else { const t = addTrain(1, i); t.placeAtStation(); t.timer = s.timer; t.dwell = Math.max(s.dwell, s.timer + 3); G.my = t; G.where = 'train'; G.car = s.car; G.p.set(s.px, FY, s.pz); look.yaw = s.yaw; toast(`往 ${terminal(1).zh}`, 'good'); }
  $('menu').hidden = true; $('hud').hidden = false; $('pause').hidden = true; document.body.dataset.mode = 'ride'; paused = false; sfx.load(ann.sfxNames); last = performance.now(); tick(.001);
}
const sim = { LID, DOORS_Z, THREE, get G() { return G; }, get paused() { return paused; }, start, act, line, look, world, lay, STATIONS, ann, tick, renderer, setNotch, ready, M };
HOST.inst[LID] = { purge, forget: k => ready.delete(k) }; export { prepareStation as prepare };
ann.load();
