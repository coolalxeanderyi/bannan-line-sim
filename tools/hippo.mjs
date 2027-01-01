// 從「台北捷運廣播選播」（ShippoHsuVlog，站長已知悉）匯入全線真人錄音並寫入 manifest：node tools/hippo.mjs
// 使用條款：公開計畫使用前先來信告知，並註明 @ShippoHsuVlog 與連結。最後量測響度，寫入各檔增益（目標 -16 LUFS）。需要 ffmpeg。
import fs from 'node:fs'; import { execFile } from 'node:child_process';
const B = 'https://hippoinwindow20.github.io/trtc/audio/', out = 'audio/hippo/', M = JSON.parse(fs.readFileSync('audio/manifest.json')); fs.mkdirSync(out, { recursive: true });
const jobs = {}, get = (id, src) => { jobs[id] = src; return `hippo/${id}.mp3`; }, F = {};
F.left = get('left', 'left'); F.right = get('right', 'right');
const codes = new Set(['BR', 'R', 'R2', 'G', 'G2', 'O', 'O2', 'BL', 'Y'].flatMap(l => [...fs.readFileSync(`js/lines/${l}.js`, 'utf8').matchAll(/"c":"([^"]*)"/g)].map(m => m[1])));
for (const c of codes) { const k = c.toLowerCase(); F['arrive_' + c] = get(k, ['transfer/' + k, 'standard/' + k]); } // 有轉乘版的優先
// 同一站在不同行車路線上的專用版本
for (const [k, id, src] of JSON.parse(fs.readFileSync('tools/hippo-variants.json'))) F[k] = get(id, src);
for (const [k, id, src] of [['esc', 'esc_r03', 'p5_r03'], ['esc_BR', 'esc_br10', 'p1_br10'], ['esc_Y', 'esc_y16', 'p4_y16'], ['esc_O02', 'esc_o02', 'p2_o02'], ['esc_BL07', 'esc_y16', 'p4_y16'], ['esc_BL14', 'esc_o07', 'dual_o07'], ['esc_O07', 'esc_o07', 'dual_o07'], ['esc_BL15', 'esc_br10', 'p1_br10'], ['esc_BL23', 'esc_br24', 'p3_br24'], ['esc_BR24', 'esc_br24', 'p3_br24']]) F[k] = get(id, 'escalator/' + src);
for (const [k, id] of Object.entries({ closing: 'close', psa_2: 'no_food', psa_3: 'headphones', psa_4: 'family', psa_5: 'lean_new', psa_6: 'handrail', psa_7: 'move', psa_8: 'phone', psa_9: 'doors', psa_10: 'cold', spread: 'spread', bike: 'r28_bike' })) F[k] = get(id, 'general/' + id);
F.psa_1 = M.files.psa_1;
const pool = async (list, n, f) => { list = [...list]; await Promise.all(Array.from({ length: n }, async () => { while (list.length) await f(list.shift()); })); };
await pool(Object.entries(jobs), 12, async ([k, u]) => { if (fs.existsSync(out + k + '.mp3')) return; for (const s of [].concat(u)) { const r = await fetch(B + encodeURI(s) + '.mp3'); if (!r.ok) continue; fs.writeFileSync(out + k + '.mp3', Buffer.from(await r.arrayBuffer())); return; } throw Error('找不到錄音 ' + u); });
// 前後段落差超過 6 dB 的錄音：先分段拉平（只動音量，不改內容）。已處理過的記在 manifest 的 levelled
M.levelled ??= []; for (const f of ['hippo/bl12.mp3', 'hippo/family.mp3', 'hippo/bl01.mp3', 'hippo/y11.mp3', 'hippo/r28.mp3', M.files.psa_1]) if (!M.levelled.includes(f)) {
  const t = 'audio/' + f + '.tmp.mp3'; await new Promise((ok, no) => execFile('ffmpeg', ['-v', 'error', '-y', '-i', 'audio/' + f, '-af', 'speechnorm=e=6:c=2:p=0.7:r=0.0005:f=0.001,alimiter=limit=0.9', '-b:a', '128k', t], e => e ? no(e) : ok())); fs.renameSync(t, 'audio/' + f); M.levelled.push(f);
}
const gain = {}; await pool(new Set(Object.values(F)), 4, f => new Promise(ok => execFile('ffmpeg', ['-hide_banner', '-nostats', '-i', 'audio/' + f, '-af', 'ebur128', '-f', 'null', '-'], (e, so, se) => { const I = +[...se.matchAll(/ I:\s+(-?[\d.]+) LUFS/g)].at(-1)[1]; gain[f] = Math.round((-16 - I) * 10) / 10; ok(); })));
for (const [k, f] of Object.entries(M.files)) if (k.startsWith('melody_')) { F[k] = f; gain[f] = M.gain[f]; } // 進站音樂由 tools/melody.mjs 寫入
M.files = Object.fromEntries(Object.entries(F).sort()); M.gain = Object.fromEntries(Object.entries(gain).sort()); fs.writeFileSync('audio/manifest.json', JSON.stringify(M, null, 1) + '\n');
console.log(codes.size, '站', Object.keys(jobs).length, '個檔案，增益', Math.min(...Object.values(gain)), '~', Math.max(...Object.values(gain)), 'dB');
