// 從一段錄音剪出各線進站音樂並寫入 manifest：node tools/melody.mjs 來源檔 BL=0:12-0:20 R=1:05.5-1:14 …
// 代號可用路線（BL、R、G、O、O2…）或站碼（BL12）。頭尾各淡化 0.05／0.4 秒，響度對齊 -20 LUFS。需要 ffmpeg。
import fs from 'node:fs'; import { execFileSync, spawnSync } from 'node:child_process';
const [, , src, ...cuts] = process.argv, F = 'audio/manifest.json', M = JSON.parse(fs.readFileSync(F)); fs.mkdirSync('audio/melody', { recursive: true });
const sec = t => t.split(':').reduce((a, v) => a * 60 + +v, 0);
for (const c of cuts) {
  const m = c.match(/^([A-Z]+\d*[A-Z]?)=([\d:.]+)-([\d:.]+)$/); if (!m || !(sec(m[3]) > sec(m[2]))) throw Error('格式不對 ' + c);
  const a = sec(m[2]), d = sec(m[3]) - a, f = `melody/${m[1].toLowerCase()}.mp3`;
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', a, '-t', d, '-i', src, '-vn', '-af', `afade=t=in:d=0.05,afade=t=out:st=${Math.max(0, d - .4)}:d=0.4`, '-b:a', '160k', 'audio/' + f]);
  const I = +[...spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', 'audio/' + f, '-af', 'ebur128', '-f', 'null', '-']).stderr.toString().matchAll(/ I:\s+(-?[\d.]+) LUFS/g)].at(-1)[1];
  M.files['melody_' + m[1]] = f; M.gain[f] = Math.round((-20 - I) * 10) / 10; console.log(m[1], d.toFixed(1) + ' 秒', I + ' LUFS');
}
for (const k of ['files', 'gain']) M[k] = Object.fromEntries(Object.entries(M[k]).sort()); fs.writeFileSync(F, JSON.stringify(M, null, 1) + '\n');
