// 進站音樂：LINE=BL node tools/melody-check.mjs。用現有檔案頂替，確認列車進站時在月台播放一次、暫停時停住、上車視角不觸發、端點站不播
import assert from 'node:assert'; import { open } from './lib.mjs'; const { p, errs, close } = await open({ viewport: { width: 160, height: 100 } }); await p.mouse.click(5, 5);
const r = await p.evaluate(async () => {
  const S = __sim, hit = [], A = Audio, n = S.STATIONS.length, o = {}, wait = t => new Promise(r => setTimeout(r, t)); window.Audio = function (u) { if (u.includes('zz')) hit.push(u); return new A(u.replace('zz', 'door_open')); };
  await wait(500); for (const k of Object.keys(S.ann.files)) if (k.startsWith('melody')) delete S.ann.files[k]; S.ann.files['melody_' + S.LID] = 'zz.mp3';
  const go = async i => { S.start({ mode: 'ride', from: i, dir: 1 }); const G = S.G; hit.length = 0; let k = 0; const h = []; for (; k < 9000 && !G.trains.some(t => t.target === i && t.state === 'dwell'); k++) S.tick(.05); h.push(...hit); return h.length; };
  const i = S.STATIONS.findIndex((s, k) => k && k < n - 1 && s.plan.env === 'T'), up = S.STATIONS.findIndex((s, k) => k && k < n - 1 && s.plan.env !== 'T');
  if (i > 0) { o.mid = await go(i); await wait(250); const m = S.ann.mel; o.on = !m.paused; S.act.pause(); o.held = m.paused; S.act.pause(); await wait(150); o.back = !m.paused || m.ended; } if (up > 0) o.up = await go(up); o.end = await go(0); return o;
});
console.log(process.env.LINE || 'BL', JSON.stringify(r)); assert.equal(errs.length, 0, errs.join()); if ('mid' in r) assert(r.mid >= 1 && r.mid <= 2 && r.on && r.held && r.back); assert(!r.up && !r.end); await close(); console.log('melody OK'); process.exit(0);
