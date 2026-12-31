// 重點畫面截圖：node tools/views.mjs <輸出資料夾> <atrium|train>
import { open } from './lib.mjs'; const [, , out, which] = process.argv, { p, errs, close } = await open();
const at = (n, f, a) => p.evaluate(f, a).then(() => p.evaluate(() => { document.getElementById('toast').hidden = true; })).then(() => p.waitForTimeout(400)).then(() => p.screenshot({ path: `${out}/${n}.png` }));
if (which === 'atrium') {
  await at('v1', () => { const S = __sim; S.start({ mode: 'ride', from: 17, dir: 1 }); const g = S.G; g.level = 'platform'; g.p.set(2.6, 1.1, 26); S.look.yaw = -.15; S.look.pitch = .12; S.tick(.05); });
  await at('v2', () => { const S = __sim; S.start({ mode: 'ride', from: 8, dir: 1 }); const g = S.G; g.p.set(-6.2, 5.9, 27); S.look.yaw = -.5; S.look.pitch = -.3; S.tick(.05); });
} else {
  await at('v3', () => { const S = __sim; S.start({ mode: 'ride', from: 11, dir: 1 }); const g = S.G; g.level = 'platform'; g.inPaid = true; g.p.set(2.2, 1.1, 44); S.look.yaw = -.5; for (let i = 0; i < 2000 && !g.trains.some(t => t.dir === 1 && t.door === 1); i++) S.tick(.05); });
  await at('v4', () => { const S = __sim; S.start({ mode: 'drive', from: 16, dir: 1 }); S.G.view = 2; S.tick(.05); });
}
console.log(which, errs.join('\n'), await p.evaluate(() => JSON.stringify(__sim.renderer.info.render))); await close();
