import { open } from './lib.mjs'; const out = process.argv[2], which = process.argv[3], { p, errs, adv, shot, close } = await open(which === 'phone' ? { viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true } : {});
if (which === 'drive' || which === 'phone') {
  await p.evaluate(() => __sim.start({ mode: 'drive', from: 11, dir: 1 })); await adv(3); await shot(`${out}/${which}1.png`);
  await p.evaluate(() => { __sim.act.view(); __sim.act.view(); }); await adv(.1); await shot(`${out}/${which}2.png`);
  await p.evaluate(() => { __sim.act.view(); __sim.G.left = 0; __sim.act.door(); }); await adv(5); await p.evaluate(() => __sim.setNotch(4)); await adv(12); await shot(`${out}/${which}3.png`);
} else {
  await p.evaluate(() => { __sim.start({ mode: 'ride', from: 9, dir: 1 }); const S = __sim, g = S.G; g.level = 'platform'; g.inPaid = true; g.entry = 9; g.t0 = 0; g.p.set(4, 1.1, 38.1875); S.look.yaw = -Math.PI / 2; for (let i = 0; i < 2000 && !g.trains.some(t => t.dir === 1 && t.door === 1); i++) S.tick(.05); }); await shot(`${out}/ride1.png`);
  await p.evaluate(() => { const S = __sim, k = t => dispatchEvent(new KeyboardEvent(t, { code: 'KeyW' })); k('keydown'); for (let i = 0; i < 60 && S.G.where !== 'train'; i++) S.tick(.05); k('keyup'); S.G.p.x = 0; S.look.yaw = .12; S.tick(.05); }); await shot(`${out}/ride2.png`);
  await p.evaluate(() => { const S = __sim; for (let i = 0; i < 1500 && S.G.my.v < 15; i++) S.tick(.05); S.look.yaw = -.7; S.tick(.05); }); await shot(`${out}/ride3.png`);
}
console.log(which, await p.evaluate(() => JSON.stringify(__sim.renderer.info.render)), errs.join('\n')); await close();
