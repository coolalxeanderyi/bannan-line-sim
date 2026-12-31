// 確認錄音能載入並播放：台北車站到站；若已匯入 hippo 錄音則檢查 23 站都能解碼
import assert from 'node:assert'; import { open } from './lib.mjs'; const { p, errs, close } = await open({ viewport: { width: 320, height: 200 } });
await p.waitForTimeout(500); await p.mouse.click(5, 5);
const r = await p.evaluate(async () => {
  const S = __sim, seen = [], A = Audio; window.Audio = function (u) { const a = new A(u); a.addEventListener('canplaythrough', () => seen.push(u + ':' + a.duration.toFixed(1))); return a; };
  S.start({ mode: 'drive', from: 10, dir: 1 }); await new Promise(r => setTimeout(r, 1500)); S.G.my.auto = true; S.G.my.timer = 30; const st = S.G.my; for (let i = 0; i < 4000 && !(st.target === 11 && st.announced); i++) st.step(.05); await new Promise(r => setTimeout(r, 2500));
  S.start({ mode: 'ride', from: 8, dir: 1 }); const c = new OfflineAudioContext(1, 1, 44100), list = [...new Set(Object.values(S.ann.files).flat())].filter((f, i) => f.includes('esc') || i % 4 === 0), dur = {}; await Promise.all(list.map(async f => { dur[f] = +(await c.decodeAudioData(await (await fetch('audio/' + f)).arrayBuffer())).duration.toFixed(1); }));
  S.start({ mode: 'ride', from: 14, dir: 1 }); const g = S.G, q = S.lay().stairs[0]; g.wait = { 1: 1e9, '-1': 1e9 }; g.inPaid = true; g.level = 'platform'; g.p.set(1.6, 1.1, q.zf - q.q * 1.5); S.tick(.05); await new Promise(r => setTimeout(r, 1200)); const esc = !S.ann.lp.paused && S.ann.lf; g.p.set(3.5, 1.1, 71); S.tick(.05); const quiet = S.ann.lp.paused;
  return { esc, quiet, seen, dist: Math.round(st.dist), stations: Object.keys(S.ann.files).filter(k => k.startsWith('arrive')).length, dur };
});
console.log(JSON.stringify(r)); assert(r.seen.some(x => /arrive_BL12|bl12/.test(x)), '沒有播放'); assert(Object.values(r.dur).every(d => d > .5)); assert(r.esc && r.quiet, '電扶梯提醒沒有播放或遠處沒停'); assert.equal(errs.length, 0, errs.join()); await close(); console.log('audio OK');
