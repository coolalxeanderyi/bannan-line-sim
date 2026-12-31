// 各站截圖（月台、樓梯口、穿堂層）：node tools/looks.mjs <輸出資料夾> <站序,站序,...>
import { open } from './lib.mjs'; const [, , out, list] = process.argv, { p, errs, close } = await open({ viewport: { width: 640, height: 380 } });
await p.addStyleTag({ content: '#toast,#caption,#joy,#rideBtns{display:none!important}' });
for (const i of list.split(',').map(Number)) for (let v = 0; v < 3; v++) {
  await p.evaluate(([i, v]) => { const S = __sim; if (!v) S.start({ mode: 'ride', from: i, dir: i === 22 ? -1 : 1 }); const g = S.G, Y = S.lay(), q = Y.stairs[Math.min(1, Y.stairs.length - 1)], face = d => d < 0 ? 0 : Math.PI; g.inPaid = true; g.wait = { 1: 99, '-1': 99 };
    if (v === 0) { g.level = 'platform'; g.p.set(3, 1.1, q.zf - q.q * 11); S.look.yaw = face(q.q) + q.q * -.2; } // 往樓梯方向看
    if (v === 1) { g.level = 'concourse'; const G = Y.gates[0]; g.p.set(-3, 5.9, G.z + G.out * 11); S.look.yaw = face(-G.out) + G.out * .12; }
    if (v === 2) { g.level = 'concourse'; const h = Y.holes[Math.min(1, Y.holes.length - 1)]; g.p.set(6.6, 5.9, h.a - 7); S.look.yaw = Math.PI - .4; }
    S.look.pitch = v === 2 ? -.18 : .02; S.tick(.02); }, [i, v]);
  await p.waitForTimeout(260); await p.screenshot({ path: `${out}/s${String(i).padStart(2, '0')}_${v}.png` });
}
console.log(errs.join('\n')); await close();
