// 端對端測試：drive 駕駛兩站；ride 刷卡、上車、下車、出站；ways 逐站搭電扶梯、樓梯、電梯；mouse 滑鼠鎖定視角
import assert from 'node:assert'; import { open } from './lib.mjs'; const [, , which, a0 = 0, a1 = 23] = process.argv, { p, errs, close } = await open({ viewport: { width: 320, height: 200 } });
if (which === 'mouse') {
  await p.click('input[value=ride]', { force: true }); await p.click('#go'); await p.waitForTimeout(600); const st = () => p.evaluate(() => ({ lock: document.pointerLockElement?.id || null, yaw: __sim.look.yaw, pitch: __sim.look.pitch, paused: !document.getElementById('pause').hidden, notch: __sim.G?.my?.notch }));
  const s0 = await st(); await p.mouse.move(120, 100); await p.mouse.move(180, 90); await p.waitForTimeout(100); const s1 = await st(); await p.keyboard.press('Tab'); await p.waitForTimeout(200); const s2 = await st(); await p.keyboard.press('Tab'); await p.waitForTimeout(1700); const s3 = await st(); await p.evaluate(() => document.exitPointerLock()); await p.waitForTimeout(700); const s4 = await st();
  console.log(JSON.stringify([s0, s1, s2, s3, s4])); assert.equal(s0.lock, 'view'); assert(s1.yaw !== s0.yaw, '沒按鍵移動滑鼠也要能轉頭'); assert(!s2.lock && !s2.paused); assert(s4.paused); assert.equal(errs.length, 0, errs.join('\n')); await close(); console.log('mouse OK'); process.exit(0);
}
const r = await p.evaluate(([which, a0, a1]) => {
  const S = __sim, T = .05, key = (c, d) => dispatchEvent(new KeyboardEvent(d ? 'keydown' : 'keyup', { code: c }));
  if (which === 'drive') {
    S.start({ mode: 'drive', from: 20, dir: 1 });
    for (let i = 0; i < 9000 && !S.G.over; i++) {
      const g = S.G, t = g.my;
      if (t.state === 'dwell') { if (g.left < 0 && t.doorCmd && !t.closing) S.act.door(); else if (!t.doorCmd && t.door === 0) S.setNotch(3); }
      else { const d = t.dist, [vt] = t.curve(true, .62), k = (vt - t.v) * 1.5 - (vt < 16 && d < 330 ? .6 : 0); if (t.v === 0 && Math.abs(d) < 1.5) { if (!t.doorCmd) S.act.door(); } else S.setNotch(d < .25 ? -7 : k > .05 ? Math.min(4, Math.ceil(k * 4)) : Math.max(-7, Math.round(k * 6.3))); }
      S.tick(T);
    }
    return { over: S.G.over, log: S.G.log };
  }
  let g; const go = (x, z, max = 700) => { // 直接朝目標走
    let n = 0, lx = g.p.x, lz = g.p.z; for (let i = 0; i < max; i++) { const dx = x - g.p.x, dz = z - g.p.z; if (Math.hypot(dx, dz) < .16) { key('KeyW', 0); return true; } S.look.yaw = Math.atan2(-dx, -dz); key('KeyW', 1); const w = g.where; S.tick(T); if (g.where !== w || g.over) { key('KeyW', 0); return w; } n = Math.hypot(g.p.x - lx, g.p.z - lz) < 1e-4 ? n + 1 : 0; lx = g.p.x; lz = g.p.z; if (n > 40) break; } key('KeyW', 0); return false; };
  const wait = (f, n = 600) => { for (let i = 0; i < n; i++) { if (f()) return true; S.tick(T); } return f(); };
  const calm = () => { g.wait = { 1: 1e9, '-1': 1e9 }; };
  if (which === 'ways') { // 每站：每道電扶梯站著不動會到、逆向進不去、樓梯可走、電梯來回、閘門可過
    const bad = [], count = { esc: 0, stair: 0, lift: 0 };
    for (let i = a0; i < a1; i++) { if (S.world.station(i).generic) continue;
      S.start({ mode: 'ride', from: i, dir: i === 22 ? -1 : 1 }); g = S.G; calm(); const Y = S.lay(), G = Y.gates[0], tag = S.STATIONS[i].zh, ck = (c, m) => c || bad.push(tag + ' ' + m), set = (lv, x, z) => { g.level = lv; g.inPaid = true; g.p.set(x, lv === 'platform' ? 1.1 : 5.9, z); };
      ck(go(.6, G.z + G.out * 1.6), '走到閘門'); ck(go(.6, G.z - G.out * 1.6) && g.inPaid, '進閘門');
      Y.stairs.forEach((q, k) => { const foot = q.zf - q.q * 1.6, head = q.zh + q.q * 1.6;
        for (const l of q.lanes) for (const up of [true, false]) { const from = up ? foot : head, to = up ? head : foot; set(up ? 'platform' : 'concourse', l.x, from); S.look.yaw = Math.atan2(0, -(to - from)); key('KeyW', 1); wait(() => g.level === 'ramp' || !1, 45); 
          if (l.k && l.k !== (up ? 1 : -1)) { key('KeyW', 0); ck(g.level !== 'ramp', `第${k + 1}座逆向電扶梯`); continue; }
          if (l.k) key('KeyW', 0); const done = wait(() => g.level === (up ? 'concourse' : 'platform'), 700); key('KeyW', 0); ck(done, `第${k + 1}座${l.k ? '電扶梯' : '樓梯'}${up ? '上' : '下'}`); if (done) ck(go(l.x, to), `第${k + 1}座出口`); count[l.k ? 'esc' : 'stair']++; } });
      for (const lv of ['concourse', 'platform']) { const other = lv === 'platform' ? 'concourse' : 'platform'; set(lv, 0, Y.lift + Y.liftQ * 1.9); const L = S.world.stations.get(i).lift, at = L.lv; wait(() => 0, 200); ck(L.lv === at && L.door === 0, '沒按就動了'); S.act.sit(); ck(wait(() => L.lv === lv && L.door === 1), '電梯沒來'); ck(go(0, Y.lift), '進電梯'); ck(g.level === 'lift', '不在電梯內'); wait(() => 0, 260); ck(L.lv === lv && L.to === lv, '沒選樓層就動了'); S.act.sit(); ck(wait(() => L.lv === other && L.door === 1), '電梯沒到'); ck(go(0, Y.lift + Y.liftQ * 1.9) && g.level === other, '出電梯'); count.lift++; }
    }
    return { bad, count };
  }
  S.start({ mode: 'ride', from: 8, dir: 1 }); g = S.G; const seen = {}, ok = (k, v) => seen[k] = v; let Y = S.lay(), G = Y.gates[0];
  ok('gate', go(.6, G.z + G.out * 1.6) && go(.6, G.z - G.out * 1.6) && g.inPaid); let q = [...Y.stairs].filter(q => q.lanes.some(l => l.k <= 0) && Math.sign(q.zh - G.z) === -G.out).sort((a, b) => Math.abs(a.zh - G.z) - Math.abs(b.zh - G.z)).find(q => Math.abs(q.zh - G.z) > 6) || Y.stairs[0], l = q.lanes.find(l => l.k <= 0);
  ok('hall', go(6.4, Y.gates[0].z - 5) && go(6.4, q.zh + q.q * 3) && go(l.x, q.zh + q.q * 2)); ok('down', go(l.x, q.zf - q.q * 1) && g.level === 'platform');
  const near = v => [-8.8125, -2.9375, 2.9375, 8.8125].flatMap(d => [0, 1, 2, 3, 4, 5].map(c => d + (c - 2.5) * 23.5)).sort((a, b) => Math.abs(a - v) - Math.abs(b - v))[0], D = near(q.zf - q.q * 3); ok('door', go(3.6, D));
  wait(() => g.trains.some(t => t.dir === 1 && t.state === 'dwell' && t.door === 1), 3000); ok('board', go(7, D) === 'station' && g.where === 'train'); const t = g.my, car0 = g.car; g.p.x = 0;
  ok('walkThrough', (() => { S.look.yaw = 0; key('KeyW', 1); const c = wait(() => g.car === 0 && g.p.z < 9, 1500); key('KeyW', 0); return c; })()); for (let z = -9; z < 9 && g.seat == null; z += 1) { g.p.z = z; S.act.sit(); } ok('sit', g.seat != null); S.act.sit(); S.act.fast(); let nf = 0; wait(() => (nf++, t.target === 9 && t.state === 'dwell')); ok('fast', nf * T < 35 && !g.fast);
  wait(() => t.target === 9 && t.state === 'dwell' && t.door === 1, 6000); const Z = [-8.8125, -2.9375, 2.9375, 8.8125].sort((a, b) => Math.abs(a - g.p.z) - Math.abs(b - g.p.z))[0]; go(0, Z); ok('alight', go(-3, Z) === 'train' && g.where === 'station' && g.focus === 9);
  Y = S.lay(); q = [...Y.stairs].filter(q => q.lanes.some(l => l.k >= 0)).sort((a, b) => Math.abs(a.zf - g.p.z) - Math.abs(b.zf - g.p.z))[0]; l = q.lanes.find(l => l.k >= 0); ok('toStair', go(3.2, g.p.z) && go(3.2, q.zf - q.q * 2) && go(l.x, q.zf - q.q * 1.6)); ok('up', go(l.x, q.zh + q.q * 1.5) && g.level === 'concourse');
  G = Y.gates.sort((a, b) => Math.abs(a.z - g.p.z) - Math.abs(b.z - g.p.z))[0]; ok('exit', !!(go(6, g.p.z) && go(6, G.z - G.out * 4) && go(.6, G.z - G.out * 2) && go(.6, G.z + G.out * 2)) && g.over); return { seen, pos: [g.level, g.p.x, g.p.z], end: document.getElementById('endBody').innerText };
}, [which, +a0, +a1]);
console.log(JSON.stringify(r)); assert.equal(errs.length, 0, errs.join('\n')); assert(which === 'drive' ? r.over && r.log.length === 2 && r.log.every(x => !x.miss) : which === 'ways' ? !r.bad.length : Object.values(r.seen).every(Boolean)); await close(); console.log(which, 'OK');
