// 從「台北捷運廣播選播」（ShippoHsuVlog）下載板南線廣播並寫入 manifest：node tools/hippo.mjs
// 錄音由該站站長錄製。使用條款要求公開計畫使用前先來信告知，並註明 @ShippoHsuVlog 與連結。完成告知後再執行並提交。
import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
const B = 'https://hippoinwindow20.github.io/trtc/audio/', out = 'audio/hippo/', M = JSON.parse(fs.readFileSync('audio/manifest.json')), TR = ['bl01', 'bl07', 'bl08', 'bl11', 'bl12', 'bl14', 'bl15', 'bl22', 'bl23'];
const G = { closing: 'close', psa_2: 'no_food', psa_3: 'headphones', psa_4: 'family', psa_5: 'lean_new', spread: 'spread' };
fs.mkdirSync(out, { recursive: true }); const jobs = { left: 'left' };
for (let i = 1; i < 24; i++) { const c = 'bl' + String(i).padStart(2, '0'); jobs[c] = (TR.includes(c) ? 'transfer/' : 'standard/') + c; M.files['arrive_' + c.toUpperCase()] = ['hippo/' + c + '.mp3', 'hippo/left.mp3']; }
for (const [k, id, src] of [['esc', 'esc_r03', 'p5_r03'], ['esc_BL07', 'esc_y16', 'p4_y16'], ['esc_BL14', 'esc_o07', 'dual_o07'], ['esc_BL15', 'esc_br10', 'p1_br10'], ['esc_BL23', 'esc_br24', 'p3_br24']]) { jobs[id] = 'escalator/' + src; M.files[k] = 'hippo/' + id + '.mp3'; }
for (const [k, id] of Object.entries(G)) { jobs[id] = 'general/' + id; M.files[k] = 'hippo/' + id + '.mp3'; }
await Promise.all(Object.entries(jobs).map(async ([k, u]) => { if (fs.existsSync(out + k + '.mp3')) return; const r = await fetch(B + u + '.mp3'); if (!r.ok) throw Error(u + ' ' + r.status); fs.writeFileSync(out + k + '.mp3', Buffer.from(await r.arrayBuffer())); }));
fs.writeFileSync('audio/manifest.json', JSON.stringify(M, null, 2) + '\n'); console.log(Object.keys(jobs).length, '個檔案', execFileSync('du', ['-sh', out]).toString().trim());
