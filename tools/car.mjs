// 車廂內部截圖：node tools/car.mjs <輸出資料夾> [站序]
import { open } from './lib.mjs'; const [, , out, n = 8] = process.argv, { p, errs, close } = await open({ viewport: { width: 960, height: 600 } });
await p.evaluate(n => { const S = __sim; S.start({ mode: 'ride', from: n, dir: 1 }); }, +n);
// [車廂, x, z, yaw, pitch, 行駛狀態]
const V = [[2, 0, 9.4, 0, -.02, 0], [0, 0, 9.6, 0, -.02, 0], [1, .2, 1.2, 1.9, .28, 1], [3, .9, -8.8, -1.2, -.12, 1], [2, 0, 10.3, Math.PI, 0, 1], [4, -1.0, 2.9, -1.35, .3, 2], [1, -.3, -4.4, .9, -.1, 1], [3, 0, 2.9, .5, .55, 1]];
for (const [k, v] of V.entries()) {
  await p.evaluate(([[c, x, z, yaw, pitch, st]]) => { const S = __sim, g = S.G; let t = g.trains[0]; if (!t) { g.wait[1] = 0; S.tick(.05); t = g.trains[0]; } if (st && t.state === 'dwell') for (let i = 0; i < 900 && !(t.state === 'run' && t.v > 12); i++) { g.where = 'train'; g.my = t; S.tick(.05); } else if (!st) for (let i = 0; i < 1500 && !(t.state === 'dwell' && t.door === 1); i++) S.tick(.05);
    g.where = 'train'; g.my = t; g.car = c; g.seat = null; g.p.set(x, 1.1, z); S.look.yaw = yaw; S.look.pitch = pitch; if (st === 2) t.model.clock = 19; t.model.lt = 0; S.tick(.02); document.getElementById('toast').hidden = true; }, [v]);
  await p.waitForTimeout(500); await p.screenshot({ path: `${out}/c${k}.png` }); console.log(k, await p.evaluate(() => { const r = __sim.renderer.info.render; return `${r.calls} calls ${r.triangles} tri`; })); }
console.log(errs.slice(0, 4).join('\n')); await close();
