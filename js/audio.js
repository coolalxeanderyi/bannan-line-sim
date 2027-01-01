import { STATIONS, TRANSFERS, LID, terminal } from './data.js';

// ── 音效（以 Web Audio 即時合成） ─────────────────────────
export class Sfx {
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const c = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.master = c.createGain(); this.master.gain.value = this.vol ?? .8; this.master.connect(c.destination);
    const buf = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = buf.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = b * .96 + (Math.random() * 2 - 1) * .04; d[i] = b * 6; }
    const noise = (type, f, q) => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(fl).connect(g).connect(this.master); s.start(0, Math.random() * 3); return { fl, g }; };
    this.roll = noise('lowpass', 300, .5); this.wind = noise('bandpass', 900, .6); this.air = noise('lowpass', 420, .3); this.brake = noise('bandpass', 2600, 5);
    this.mot = [1, 2.01, 3.98].map((k, i) => { const o = c.createOscillator(), g = c.createGain(); o.type = i ? 'triangle' : 'sawtooth'; g.gain.value = 0; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1500; o.connect(f).connect(g).connect(this.master); o.start(); return { o, g, k }; });
  }
  volume(v) { this.vol = v; if (this.master) this.master.gain.value = v; }
  // 真實錄音音效
  load(names = {}) { this.buf ??= {}; for (const [k, f] of Object.entries(names)) if (!(k in this.buf)) { this.buf[k] = null; fetch('audio/' + f).then(r => r.arrayBuffer()).then(b => this.ctx.decodeAudioData(b)).then(b => this.buf[k] = b).catch(() => {}); } }
  play(k, g = .9) { const b = this.buf?.[k]; if (!b) return false; const s = this.ctx.createBufferSource(), a = this.ctx.createGain(); a.gain.value = g; s.buffer = b; s.connect(a).connect(this.master); s.start(); return true; }
  // 隨車速與加速度變化；inside: 0 車外遠處 ~ 1 車內
  run(v, a, inside) {
    if (!this.ctx) return; const t = this.ctx.currentTime, set = (p, x) => p.setTargetAtTime(x, t, .08), k = v / 22;
    set(this.roll.g.gain, inside * Math.min(.5, k * .5)); set(this.roll.fl.frequency, 160 + 500 * k); set(this.wind.g.gain, inside * k * k * .16); set(this.air.g.gain, .035);
    set(this.brake.g.gain, inside * (a < -.3 && v > .2 && v < 5 ? .05 : 0));
    // 變頻器：低速固定載波，之後隨轉速分段換檔
    const kmh = v * 3.6, step = kmh < 8 ? 380 : kmh < 16 ? 250 + kmh * 22 : kmh < 30 ? 120 + kmh * 15 : 60 + kmh * 9, load = Math.min(1, Math.abs(a) / .8) * (v > .1 ? 1 : 0);
    for (const m of this.mot) { m.o.frequency.setTargetAtTime(step * m.k, t, .03); set(m.g.gain, inside * load * [.02, .035, .012][this.mot.indexOf(m)] * (kmh > 60 ? .5 : 1)); }
    if (v > 1 && inside) { this.gap = (this.gap || 0) + v / 60; if (this.gap > 25) { this.gap = 0; this.thud(.06 * inside, 90); this.thud(.05 * inside, 80, 2.2 / v); } }
  }
  tone(f, t0, d, g = .15, type = 'sine') { if (!this.ctx) return; const c = this.ctx, o = c.createOscillator(), a = c.createGain(), t = c.currentTime + t0; o.type = type; o.frequency.value = f; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .008); a.gain.setValueAtTime(g, t + d * .6); a.gain.exponentialRampToValueAtTime(.0005, t + d); o.connect(a).connect(this.master); o.start(t); o.stop(t + d + .02); }
  thud(g, f, t0 = 0) { this.tone(f, t0, .09, g, 'triangle'); }
  closing() { for (let i = 0; i < 6; i++) this.tone(1480, i * .36, .2, .09, 'square'); }
  doorMove() { if (!this.ctx) return; const g = this.wind.g.gain, t = this.ctx.currentTime; for (let i = 0; i < 9; i++) this.tone(150 + i * 5, i * .16, .17, .025, 'sawtooth'); this.thud(.16, 70, 1.55); }
  gate(exit) { this.tone(1850, 0, .11, .14, 'square'); if (exit) this.tone(1850, .15, .11, .14, 'square'); }
  buzz() { this.tone(220, 0, .35, .12, 'square'); }
  notch() { this.tone(900, 0, .03, .05, 'square'); }
}

// ── 廣播 ────────────────────────────────────────────────
// 每則廣播有一個代號，例如 next_BL12。audio/manifest.json 只播放錄音：沒有對應音檔的廣播不出聲也不顯示字幕，不使用語音合成。
// 錄音裡提到、但不屬於本遊戲轉乘資料的路線
const EXTRA = { G13: ['A'], R27: ['V'] }, other = s => [...s.transfers, ...(EXTRA[s.code] || []).filter(k => !s.transfers.includes(k))].map(k => TRANSFERS[k]);
// 分岔站的專用錄音，字幕照錄音內容
const SPECIAL = (c, dir) => ({ 'G03/G': '七張，往小碧潭站的旅客，請在本站換車。', 'G03/G2': '終點站，七張。本列車到站後，不再提供載客服務。轉乘松山新店線，請在本站換車。', 'R22/R': '北投，往新北投的旅客，請在本站換車。', 'R22/R2': '終點站，北投。轉乘淡水信義線，請在本站換車。', 'R25/R': '關渡，下車時請注意間隙。', 'O12/O/1': '大橋頭，往蘆洲方向的旅客，請在本站換車。', 'O12/O2/1': '大橋頭，往迴龍方向的旅客，請在本站換車。' })[`${c}/${LID}` + (c === 'O12' ? '/' + dir : '')];
export function script(kind, i, dir, side = -1) {
  const s = STATIONS[i], T = terminal(dir), o = other(s), last = T.i === i, l = [];
  if (kind === 'next') l.push(['zh-TW', `下一站，${s.zh}。`], ['en-US', `Next station, ${s.en}.`]);
  else if (kind === 'arrive' && SPECIAL(s.code, dir)) l.push(['zh-TW', SPECIAL(s.code, dir)], ['en-US', `${s.en}.`], ['zh-TW', side < 0 ? '左側開門。' : '右側開門。']);
  else if (kind === 'arrive') { // 句型依實際錄音：站名與轉乘，國語後接英語，最後報開門側
    l.push(['zh-TW', `${last ? '終點站，' : ''}${s.zh}${o.length ? `，轉乘${o.map(x => x.zh).join('、')}，請在本站換車` : ''}。`]);
    l.push(['en-US', `${s.en}${last ? ', Terminal Station' : ''}.${o.length ? ` Transfer station for the ${o.map(x => x.en).join(', ').replace(/, ([^,]*)$/, ', and $1')}.` : ''}`], ['zh-TW', side < 0 ? '左側開門。' : '右側開門。']);
  } else if (kind === 'spread') l.push(['zh-TW', '您好，請分散位置候車，遵守先下後上的乘車秩序。'], ['en-US', 'Please spread out along the platform to wait for the train. Let alighting passengers off first.']);
  else if (kind === 'closing') l.push(['zh-TW', '車門即將關閉。'], ['en-US', 'Doors closing.']);
  else if (kind === 'psa_1') l.push(['zh-TW', '您好，請發揮愛心，將座位優先禮讓給需要的旅客，謝謝。'], ['en-US', 'Please give your seat to those in need.']);
  else if (kind === 'psa_2') l.push(['zh-TW', '您好，在車站及列車上請勿吸菸、飲食、嚼食口香糖或檳榔，謝謝。'], ['en-US', 'Please do not smoke, eat, drink, chew gum or betel nut in the Taipei Metro system. Thank you.']);
  else if (kind === 'psa_3') l.push(['zh-TW', '您好，使用隨身電子產品請戴耳機，與人交談請降低音量。'], ['en-US', 'Please speak softly and wear headphones when using personal electronics.']);
  else if (kind === 'psa_4') l.push(['zh-TW', '「親子友善區」請優先禮讓座位給親子、孕婦及推嬰兒車旅客。'], ['en-US', 'Please yield seats in Family Areas to families, expectant mothers, and passengers with strollers.']);
  else if (kind === 'psa_5') l.push(['zh-TW', '您好，請勿坐在車廂地板上、佔用無障礙空間，或倚靠車門或立柱。'], ['en-US', 'Please do not sit on the floor or occupy accessible areas. Do not lean against the doors or poles.']);
  else if (PSA[kind]) l.push(['zh-TW', PSA[kind][0]], ['en-US', PSA[kind][1]]);
  return l;
}
const PSA = {
  psa_6: ['您好，搭乘捷運時，請握緊扶手或拉環。', 'When taking the Metro, please hold on the handrails or hand grips for your safety.'],
  psa_7: ['您好，請往車廂內部移動，將後背包提於手上或置於前方，並勿倚靠車門。', 'Please move to the center of the car, and hold your backpack by hand or place it in front of you.'],
  psa_8: ['您好，上下車、搭乘電扶梯、上下樓梯或行走時，不要使用手機，避免踩空跌倒。', 'To avoid injuries, please refrain from using mobile phones when walking, boarding, and alighting, or on stairs and escalators.'],
  psa_9: ['您好，關門警示音響起時，請勿再進出車廂。', 'Do not rush onto the train once the door closing buzzer has sounded.'],
  psa_10: ['您好，有感冒症狀或身體不適的旅客，請戴口罩。', 'Please wear a surgical mask if you have a cold.'],
  bike: ['您好，淡水站不開放自行車進出，攜帶自行車的旅客，請在紅樹林站下車出站，謝謝。', 'Attention please. Cyclists are not allowed to enter or exit Tamsui station. Passengers with bicycles should exit by Hongshulin station. Thank you.'],
};
const TURN = new Set(['R05', 'R22', 'G08', 'BL05', 'BL21']); // 區間車端點
export class Announcer {
  constructor(sfx, onCaption) { Object.assign(this, { sfx, onCaption, files: {}, sfxNames: {}, queue: [], busy: false, vol: 1 }); }
  async load() { try { const r = await fetch('audio/manifest.json'); if (r.ok) { const j = await r.json(); this.files = j.files || {}; this.sfxNames = j.sfx || {}; this.gain = j.gain || {}; } } catch { /* 沒有清單就不播廣播 */ } }
  has(kind, i, dir) { const c = STATIONS[i].code, d = dir > 0 ? 'E' : 'W', f = this.files; return f[`${kind}_${c}_${LID}_${d}`] || f[`${kind}_${c}_${LID}`] || f[`${kind}_${c}_${d}`] || f[`${kind}_${c}`] || f[`${kind}_${d}`] || f[kind]; }
  // side：開門側，-1 左、1 右
  say(kind, i, dir, side) {
    let file = this.has(kind, i, dir); if (!file) return; if (kind === 'arrive' && side) file = [].concat(file, this.files[side < 0 ? 'left' : 'right'] || []);
    if (kind === 'arrive' && /^(psa|spread)/.test(this.current)) this.stop();
    if (this.queue.length > 1) this.queue.shift();
    this.queue.push({ kind, lines: script(kind, i, dir, side), file }); if (!this.busy) this.next();
  }
  stop() { this.queue = []; this.mel?.pause(); this.token = {}; this.el?.pause(); this.busy = false; this.current = null; this.onCaption(''); }
  async next() {
    const q = this.queue.shift(); if (!q) { this.busy = false; this.current = null; this.onCaption(''); return; }
    this.busy = true; this.current = q.kind; const tk = this.token = {};
    this.onCaption(q.lines.map(x => x[1]).join('　'));
    for (const f of [].concat(q.file)) { if (this.token !== tk) return; await new Promise(r => { const a = this.el = new Audio('audio/' + f); this.wire(a, f); a.onended = a.onerror = r; a.play().catch(r); }); }
    if (this.token === tk) this.next();
  }
  // 各錄音原始音量差到 12 dB：依 manifest 的增益拉到同樣響度，再經限幅器輸出
  wire(a, f, k = 1) {
    const g = 10 ** ((this.gain?.[f] || 0) / 20), c = this.sfx.ctx; if (!c || c.state !== 'running') { a.volume = Math.min(1, this.vol * k * g); return a.amp = { set: k => a.volume = Math.min(1, this.vol * k * g) }; }
    if (!this.bus) { this.bus = c.createGain(); this.bus.gain.value = this.vol; const l = c.createDynamicsCompressor(); l.threshold.value = -3; l.knee.value = 0; l.ratio.value = 20; l.attack.value = .002; l.release.value = .12; this.bus.connect(l).connect(c.destination); }
    const n = c.createGain(); n.gain.value = g * k; c.createMediaElementSource(a).connect(n).connect(this.bus); return a.amp = { set: k => n.gain.setTargetAtTime(g * k, c.currentTime, .08) };
  }
  volume(v) { this.vol = v; if (this.bus) this.bus.gain.value = v; else this.el?.amp?.set(1); }
  // 月台列車進站音樂：melody_<站碼> 優先，否則 melody_<路線>。平行轉乘站、高架、平面站與端點站（含大安等區間車折返站）不播，除非指定站碼
  melody(i) {
    const s = STATIONS[i], f = this.files['melody_' + s.code] || (s.plan?.env === 'T' && s.ty !== 'K' && !TURN.has(s.code) && i > 0 && i < STATIONS.length - 1 && this.files['melody_' + LID]); if (!f || (this.mel && !this.mel.paused)) return;
    this.mel = new Audio('audio/' + f); this.wire(this.mel, f, .7); this.mel.play().catch(() => {});
  }
  // 電扶梯旁的安全提醒：走近才聽得到，播完一輪停 25 秒；i 為車站、k 為 0–1，其他廣播播放時靜音
  loop(i, k) {
    const f = k > .01 && (this.files['esc_' + STATIONS[i].code] || this.files['esc_' + LID] || this.files.esc); if (!f) { if (this.lp && !this.lp.paused) this.lp.pause(); return; }
    if (this.lf !== f) { this.lp?.pause(); this.lp = new Audio('audio/' + f); this.lp.onended = () => { this.rest = performance.now() + 25000; }; this.rest = 0; this.lf = f; this.wire(this.lp, f, 0); }
    this.lp.amp.set(this.busy ? 0 : k * .28); if (this.lp.paused && performance.now() > this.rest) this.lp.play().catch(() => {});
  }
}
