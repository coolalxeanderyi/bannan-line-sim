// 逐站截圖：LINE=R node tools/looks.mjs 輸出資料夾 [起] [迄]。每站：各層月台、大廳、出口
import { open } from './lib.mjs'; import fs from 'node:fs'; const [out, a = 0, z = 99] = process.argv.slice(2), L = process.env.LINE || 'BL'; fs.mkdirSync(out, { recursive: true });
const { p, errs, close } = await open({ viewport: { width: 480, height: 270 } }); await p.addStyleTag({ content: 'body>*:not(#view){display:none!important}' });
const N = await p.evaluate(() => __sim.STATIONS.map(s => s.code));
for (let i = +a; i < Math.min(N.length, +z); i++) {
  const v = await p.evaluate(i => { const S = __sim; S.start({ mode: 'ride', from: i, dir: 1 }); const G = S.G, st = S.world.station(i); G.wait = { 1: 1e9, '-1': 1e9 }; if (!st.generic) return [['hall'], ['exit'], ['plat']].map(x => x[0]); const l = ['hall', 'exit']; st.P.D.forEach((d, k) => l.push('p' + k)); if (st.P.K[0]) l.push('stair'); return l; }, i);
  for (const w of v) { await p.evaluate(([i, w]) => { const S = __sim, G = S.G, st = S.world.station(i), k = S.look; k.pitch = -.03; if (w === 'exit') { k.yaw += Math.PI; k.pitch = 0; } if (st.generic) { const P = st.P; if (w[0] === 'p') { const D = P.D[+w[1]]; G.c = { f: D.f, on: null }; G.p.set(D.x + D.px * 2, D.y, S.DOORS_Z.at(-1) - 1); k.yaw = D.px * .3; } if (w === 'stair') { const K = P.K[P.K.length - 1]; G.c = { f: K.lo, on: null }; G.p.set(K.x + (K.x > 0 ? -.6 : .6), P.F[K.lo].y, K.zl - K.q * 5); k.yaw = K.q > 0 ? Math.PI : 0; k.pitch = .1; } } else if (w === 'plat') { G.level = 'platform'; G.p.set(3.2, 1.1, 60); k.yaw = -.2; } S.tick(.02); }, [i, w]); await p.waitForTimeout(60); await p.screenshot({ path: `${out}/${N[i]}_${w}.png` }); }
}
console.log(L, a, z, errs.slice(0, 3).join('\n')); await close();
