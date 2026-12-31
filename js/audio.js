import { STATIONS, TRANSFERS, terminal } from './data.js';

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
  chime() { [[784, 0], [988, .22], [1175, .44], [1568, .66]].forEach(([f, t]) => this.tone(f, t, .7, .1)); }
  arrive() { [[659, 0], [784, .3], [988, .6], [784, .9], [1047, 1.2]].forEach(([f, t]) => this.tone(f, t, .8, .07)); }
  buzz() { this.tone(220, 0, .35, .12, 'square'); }
  notch() { this.tone(900, 0, .03, .05, 'square'); }
}

// ── 廣播 ────────────────────────────────────────────────
// 每則廣播有一個代號，例如 next_BL12。audio/manifest.json 有對應音檔就播音檔，否則用語音合成。
const other = s => s.transfers.map(k => TRANSFERS[k]);
export function script(kind, i, dir) {
  const s = STATIONS[i], T = terminal(dir), o = other(s), last = T.i === i, l = [];
  if (kind === 'next') l.push(['zh-TW', `下一站，${s.zh}。`], ['en-US', `Next station, ${s.en}.`]);
  else if (kind === 'arrive') { // 句型依實際錄音：站名與轉乘，國語後接英語，最後報開門側
    l.push(['zh-TW', `${last ? '終點站，' : ''}${s.zh}${o.length ? `，轉乘${o.map(x => x.zh).join('、')}，請在本站換車` : ''}。`]);
    l.push(['en-US', `${s.en}${last ? ', Terminal Station' : ''}.${o.length ? ` Transfer station for the ${o.map(x => x.en).join(', ').replace(/, ([^,]*)$/, ', and $1')}.` : ''}`], ['zh-TW', '左側開門。']);
  } else if (kind === 'platform') l.push(['zh-TW', `往${T.zh}的列車即將進站，請勿跨越黃線。`], ['en-US', `The train to ${T.en} is approaching. Please stand behind the yellow line.`]);
  else if (kind === 'closing') l.push(['zh-TW', '車門即將關閉。'], ['en-US', 'Doors closing.']);
  else if (kind === 'psa_1') l.push(['zh-TW', '您好，請發揮愛心，將座位優先禮讓給需要的旅客，謝謝。'], ['en-US', 'Please give your seat to those in need.']);
  else if (kind === 'psa_2') l.push(['zh-TW', '您好，在車站及列車上請勿吸菸、飲食、嚼食口香糖或檳榔，謝謝。'], ['en-US', 'Please do not smoke, eat, drink, chew gum or betel nut in the Taipei Metro system. Thank you.']);
  else if (kind === 'psa_3') l.push(['zh-TW', '您好，使用隨身電子產品請戴耳機，與人交談請降低音量。'], ['en-US', 'Please speak softly and wear headphones when using personal electronics.']);
  else if (kind === 'psa_4') l.push(['zh-TW', '「親子友善區」請優先禮讓座位給親子、孕婦及推嬰兒車旅客。'], ['en-US', 'Please yield seats in Family Areas to families, expectant mothers, and passengers with strollers.']);
  else if (kind === 'psa_5') l.push(['zh-TW', '您好，請勿坐在車廂地板上、佔用無障礙空間，或倚靠車門或立柱。'], ['en-US', 'Please do not sit on the floor or occupy accessible areas. Do not lean against the doors or poles.']);
  return l;
}
export class Announcer {
  constructor(sfx, onCaption) { Object.assign(this, { sfx, onCaption, files: {}, sfxNames: {}, queue: [], busy: false, tts: true, vol: 1 }); }
  async load() { try { const r = await fetch('audio/manifest.json'); if (r.ok) { const j = await r.json(); this.files = j.files || {}; this.sfxNames = j.sfx || {}; } } catch { /* 沒有音檔時使用語音合成 */ } }
  has(kind, i, dir) { const c = STATIONS[i].code, d = dir > 0 ? 'E' : 'W', f = this.files; return f[`${kind}_${c}_${d}`] || f[`${kind}_${c}`] || f[`${kind}_${d}`] || f[kind]; }
  say(kind, i, dir) {
    const file = this.has(kind, i, dir);
    if (kind === 'arrive' && this.current?.startsWith('psa')) this.stop();
    if (this.queue.length > 1) this.queue.shift();
    this.queue.push({ kind, lines: script(kind, i, dir), file }); if (!this.busy) this.next();
  }
  stop() { this.queue = []; this.token = {}; this.el?.pause(); window.speechSynthesis?.cancel(); this.busy = false; this.current = null; this.onCaption(''); }
  async next() {
    const q = this.queue.shift(); if (!q) { this.busy = false; this.current = null; this.onCaption(''); return; }
    this.busy = true; this.current = q.kind; const tk = this.token = {}, wait = ms => new Promise(r => setTimeout(r, ms));
    if (q.file) {
      this.onCaption(q.lines.map(x => x[1]).join('　'));
      for (const f of [].concat(q.file)) { if (this.token !== tk) return; await new Promise(r => { const a = this.el = new Audio('audio/' + f); a.volume = this.vol; a.onended = a.onerror = r; a.play().catch(r); }); }
    } else {
      if (q.kind === 'next') { this.sfx.chime(); await wait(1300); } else if (q.kind === 'platform') { this.sfx.arrive(); await wait(1900); }
      for (const [lang, text] of q.lines) { if (this.token !== tk) return; this.onCaption(text); await this.speak(lang, text, wait); }
    }
    if (this.token === tk) this.next();
  }
  async speak(lang, text, wait) {
    const est = 700 + text.length * (lang[0] === 'z' ? 230 : 70), S = window.speechSynthesis, v = S?.getVoices() || [];
    const voice = v.find(x => x.lang.replace('_', '-') === lang) || v.find(x => x.lang.startsWith(lang.slice(0, 2)));
    if (!this.tts || !voice) return wait(est);
    const u = new SpeechSynthesisUtterance(text); u.voice = voice; u.lang = lang; u.rate = .95; u.volume = this.vol;
    await Promise.race([new Promise(r => { u.onend = u.onerror = r; S.speak(u); }), wait(est * 2.5 + 2000)]);
  }
}
