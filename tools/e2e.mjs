// 端對端測試：drive 以腳本駕駛兩站；ride 從穿堂層刷卡、上車、下車、出站
import assert from 'node:assert'; import { open } from './lib.mjs'; const which = process.argv[2], { p, errs, close } = await open({ viewport: { width: 320, height: 200 } });
const r = await p.evaluate(which => {
  const S = __sim, T = .05, key = (c, d) => dispatchEvent(new KeyboardEvent(d ? 'keydown' : 'keyup', { code: c }));
  if (which === 'drive') {
    S.start({ mode: 'drive', from: 20, dir: 1 }); const log = [];
    for (let i = 0; i < 9000 && !S.G.over; i++) {
      const g = S.G, t = g.my;
      if (t.state === 'dwell') { if (g.left < 0 && t.doorCmd && !t.closing) S.act.door(); else if (!t.doorCmd && t.door === 0) S.setNotch(3); }
      else { const d = t.dist, [vt] = t.curve(true, .62), k = (vt - t.v) * 1.5 - (vt < 16 && d < 330 ? .6 : 0); if (t.v === 0 && Math.abs(d) < 1.5) { if (!t.doorCmd) S.act.door(); } else S.setNotch(d < .25 ? -7 : k > .05 ? Math.min(4, Math.ceil(k * 4)) : Math.max(-7, Math.round(k * 6.3))); }
      S.tick(T);
    }
    return { over: S.G.over, log: S.G.log };
  }
  S.start({ mode: 'ride', from: 4, dir: 1 }); const seen = [], g = S.G, go = (x, z, max = 1500) => { // 直接朝目標走
    for (let i = 0; i < max; i++) { const dx = x - g.p.x, dz = z - g.p.z; if (Math.hypot(dx, dz) < .15) return true; S.look.yaw = Math.atan2(-dx, -dz); key('KeyW', 1); const w = g.where; S.tick(T); if (g.where !== w || g.over) { key('KeyW', 0); return w; } } key('KeyW', 0); return false; };
  seen.push(go(.6, 40), go(.6, 30), g.inPaid, go(1, 24), go(1, 12), g.level, go(3.6, 8.81)); key('KeyW', 0);
  for (let i = 0; i < 3000 && !(g.trains.some(t => t.dir === 1 && t.state === 'dwell' && t.door === 1)); i++) S.tick(T);
  seen.push(go(7, 8.81), g.where, g.car); key('KeyW', 0); const t = g.my; S.act.fast();
  for (let i = 0; i < 6000 && !(t.target === 5 && t.state === 'dwell' && t.door === 1); i++) S.tick(T);
  const Z = [-8.8125, -2.9375, 2.9375, 8.8125].sort((a, b) => Math.abs(a - g.p.z) - Math.abs(b - g.p.z))[0]; go(0, Z); seen.push(go(-3, Z), g.where, g.focus); key('KeyW', 0);
  const q = Math.sign(g.p.z) || 1; seen.push(go(3.4, q * 12), go(1, q * 12.5), go(1, q * 24), g.level, go(.6, q * 30), go(.6, q * 40), g.over); return { seen, end: document.getElementById('endBody').innerText, caps: S.ann.queue.length };
}, which);
console.log(JSON.stringify(r)); assert.equal(errs.length, 0, errs.join('\n')); assert(which === 'drive' ? r.over && r.log.length === 2 && r.log.every(x => !x.miss) : r.seen.at(-1) === true); await close(); console.log(which, 'OK');
