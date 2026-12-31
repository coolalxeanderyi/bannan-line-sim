// 物理與路線的檢查：node --import ./tools/three-loader.mjs tools/test-sim.mjs
import assert from 'node:assert';
import '../js/layout.js';
import { Line } from '../js/path.js';
import { TrainSim, runTime } from '../js/sim.js';
import { STATIONS } from '../js/data.js';
const l = new Line(), N = STATIONS.length - 1;
console.log('總長', ((l.stationS.at(-1) - l.stationS[0]) / 1000).toFixed(2), 'km');
let tot = 0;
for (let i = 0; i < N; i++) {
  const d = l.stationS[i + 1] - l.stationS[i], t = runTime(l, i, 1), t2 = runTime(l, i + 1, -1); tot += t + 25;
  let m = 80; for (let s = l.stationS[i]; s < l.stationS[i + 1]; s += 10) m = Math.min(m, l.limit(s));
  console.log(STATIONS[i].zh, '→', STATIONS[i + 1].zh, d.toFixed(0) + 'm', t.toFixed(0) + 's', t2.toFixed(0) + 's', '最低速限', m);
  assert(t < 400 && t2 < 400 && d > 300);
}
console.log('全線', (tot / 60).toFixed(1), '分');
for (const dir of [1, -1]) {
  const ev = [], t = new TrainSim(l, dir, dir > 0 ? 0 : N, (e, x) => ev.push(e + x.target));
  t.placeAtStation(); let over = 0;
  for (let k = 0; k < 1e6 && !(t.last && t.state === 'dwell' && t.timer > 5); k++) { t.step(1 / 60); over = Math.max(over, t.v - t.limitAt(t.u)); if (t.state === 'dwell') assert(Math.abs(t.dist) < .02); }
  assert(t.last && over < 1.2, 'over ' + over); assert.equal(ev.filter(e => e.startsWith('stop')).length, N); assert.equal(ev.filter(e => e.startsWith('approach')).length, N); assert.equal(ev.filter(e => e.startsWith('next')).length, N);
}
console.log('OK');
