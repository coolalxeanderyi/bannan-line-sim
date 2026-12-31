// 通用車站的電梯：LINE=R node tools/lift.mjs。沒按不動；叫車、逐層選樓層（數字鍵）、走出都要成功；準心對準按鈕點選也要有反應
import assert from 'node:assert'; import { open } from './lib.mjs'; const { p, errs, close } = await open({ viewport: { width: 200, height: 120 } });
const r = await p.evaluate(() => { const S = __sim, T = .1, bad = [], key = c => { dispatchEvent(new KeyboardEvent('keydown', { code: c })); dispatchEvent(new KeyboardEvent('keyup', { code: c })); }; let n = 0;
  for (let i = 0; i < S.STATIONS.length; i++) { const st0 = S.world.station(i); if (!st0.generic) continue; S.start({ mode: 'ride', from: i, dir: 1 }); const G = S.G, st = S.world.station(i), run = (f, m = 700) => { for (let k = 0; k < m; k++) { if (f()) return true; S.tick(T); } return f(); }; G.wait = { 1: 1e9, '-1': 1e9 };
    st.lifts.forEach((L, j) => { const tag = S.STATIONS[i].code + '梯' + j; for (const s of L.stops) { const o = L.stops.find(x => x !== s); G.c = { f: s.k, on: null }; G.p.set(L.x, s.y, L.z + L.q * 1.7); L.lv = L.to = o.k; L.y = o.y; L.start = null; L.hold = 0; L.want = L.next = null; L.door = 0;
        run(() => 0, 40); if (L.lv !== o.k || L.door) bad.push(tag + ' 沒按就動'); key('KeyE'); if (!run(() => L.lv === s.k && L.door === 1)) { bad.push(tag + ' 叫不來 ' + s.name); continue; }
        const go = (z, w) => { S.look.yaw = Math.sign(z - G.p.z) < 0 ? 0 : Math.PI; dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' })); const r = run(w, 60); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' })); return r; };
        if (!go(L.z, () => (G.p.z - L.z) * L.q < .3)) { bad.push(tag + ' 進不去'); continue; } run(() => 0, 90); if (L.lv !== s.k || L.to !== s.k) bad.push(tag + ' 沒選就走'); 
        key('Digit' + (L.stops.indexOf(o) + 1)); if (!run(() => L.lv === o.k && L.door === 1)) { bad.push(tag + ' 到不了 ' + o.name); continue; } if (!go(L.z + L.q * 3, () => G.c.f === o.k && !G.c.on && (G.p.z - L.z) * L.q > 1.5)) bad.push(tag + ' 出不來 ' + o.name); n++; }
      const s = L.stops[0], C = (x, y, z) => ({ x, y, z }), c = C(L.x + .1, L.y + 1.6, L.z - L.q * .3), to = C(L.x + L.q * .69, L.y + L.padY(1), L.z + L.q * .803); const a = L.aim(c, C(to.x - c.x, to.y - c.y, to.z - c.z), true); if (a?.k !== L.stops[1].k) bad.push(tag + ' 按鈕點選失準'); }); }
  return { bad, n }; });
console.log(process.env.LINE || 'BL', JSON.stringify(r)); assert.equal(errs.length, 0, errs.join('\n')); await close();
