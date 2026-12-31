// 各站月台截圖：node tools/looks.mjs <輸出資料夾> <站序,站序,...>
import { open } from './lib.mjs'; const [, , out, list] = process.argv, { p, errs, close } = await open({ viewport: { width: 640, height: 380 } });
for (const i of list.split(',').map(Number)) { await p.evaluate(i => { const S = __sim; S.start({ mode: 'ride', from: i, dir: i === 22 ? -1 : 1 }); const g = S.G, d = i === 22 ? -1 : 1; g.level = 'platform'; g.inPaid = true; g.p.set(d * 2.2, 1.1, d * 30.5); S.look.yaw = (d > 0 ? 0 : Math.PI) - .42; S.look.pitch = .03; g.wait = { 1: 99, '-1': 99 }; S.tick(.05); document.getElementById('toast').hidden = true; }, i); await p.waitForTimeout(350); await p.screenshot({ path: `${out}/s${String(i).padStart(2, '0')}.png` }); }
console.log(errs.join('\n')); await close();
