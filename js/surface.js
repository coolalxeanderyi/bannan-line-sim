// 牆面、天花板、地坪貼圖與天花板、屋頂造型。種類說明見 looks.js
import * as THREE from 'three';
import { canvasTex, own } from './kit.js';
const rnd = Math.random, spk = a => `rgba(${rnd() < .5 ? '0,0,0' : '255,255,255'},${rnd() * a})`;
export const shade = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();

const SIZE = { linear: .9, panel: 1.35, gloss: 1.35, grid: 1.2, coffer: 2.4, tri: 2.4, egg: .9, strips: 3.6, scale: 1.2, hex: 3.2, lattice: 1.6, box: 4, fold: 4, baffle: 1, rainbow: 3.6, deck: 1.2 };
export function ceilTex([kind, c, , alt]) {
  const sz = SIZE[kind] || 1.35;
  return canvasTex(512, 512, g => {
    const line = (...p) => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); }, poly = (f, ...p) => { g.fillStyle = f; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); };
    g.fillStyle = c; g.fillRect(0, 0, 512, 512); g.strokeStyle = 'rgba(15,15,15,.6)'; g.lineWidth = 5;
    if (kind === 'linear') for (let i = 0; i < 512; i += 64) { g.fillStyle = 'rgba(10,12,14,.55)'; g.fillRect(i, 0, 14, 512); }
    else if (kind === 'deck') for (let i = 0; i < 512; i += 64) { g.fillStyle = 'rgba(10,12,14,.32)'; g.fillRect(0, i, 512, 26); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, i + 26, 512, 6); }
    else if (kind === 'grid') { g.fillStyle = 'rgba(20,18,15,.5)'; g.fillRect(70, 70, 372, 372); g.strokeRect(0, 0, 512, 512); g.lineWidth = 3; for (let i = 100; i < 440; i += 34) { line([i, 70], [i, 442]); line([70, i], [442, i]); } }
    else if (kind === 'egg') { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = i * 128 + 16, y = j * 128 + 16; g.fillStyle = shade(c, .28); g.fillRect(x, y, 96, 96); poly(shade(c, .62), [x, y], [x + 96, y], [x + 80, y + 18], [x + 16, y + 18]); poly(shade(c, .45), [x, y], [x + 16, y + 18], [x + 16, y + 96], [x, y + 96]); } }
    else if (kind === 'coffer') { g.lineWidth = 26; g.strokeStyle = 'rgba(40,36,32,.8)'; g.strokeRect(0, 0, 512, 512); g.lineWidth = 5; g.strokeRect(60, 60, 392, 392); }
    else if (kind === 'tri') { poly('#3f7fb5', [0, 0], [256, 0], [0, 256]); poly('#9fbdd2', [512, 512], [256, 512], [512, 256]); poly('#5e97c4', [256, 256], [512, 256], [256, 512]); g.strokeRect(0, 0, 256, 256); g.strokeRect(256, 256, 256, 256); }
    else if (kind === 'strips') { g.fillStyle = alt; g.fillRect(0, 0, 100, 512); g.strokeRect(100, 0, 206, 512); g.strokeRect(306, 0, 206, 512); line([100, 256], [512, 256]); }
    else if (kind === 'scale') { for (let j = 8; j >= -1; j--) for (let i = -1; i < 5; i++) { const x = i * 128 + (j & 1 ? 64 : 0) + 64, y = j * 64; g.fillStyle = shade(c, .75 + (j + 1) % 2 * .25); g.beginPath(); g.arc(x, y, 68, 0, 7); g.fill(); g.strokeStyle = 'rgba(0,0,0,.55)'; g.stroke(); } }
    else if (kind === 'hex') { const H = (x, y, r, f) => poly(f, ...[0, 1, 2, 3, 4, 5].map(k => [x + r * Math.cos(k * Math.PI / 3), y + r * Math.sin(k * Math.PI / 3)])); g.strokeStyle = 'rgba(255,255,255,.1)'; for (const [x, y, r, f] of [[140, 130, 82, '#f4f8fa'], [276, 208, 82, '#eef3f5'], [140, 290, 60, '#cfd6d9'], [400, 420, 82, '#f4f8fa'], [410, 120, 40, '#8d9498']]) H(x, y, r, f); g.lineWidth = 3; g.strokeRect(0, 0, 512, 512); }
    else if (kind === 'lattice') { g.fillStyle = '#d5e0ea'; for (const [x, y] of [[256, 128], [0, 384], [512, 384]]) { g.beginPath(); g.arc(x, y, 30, 0, 7); g.fill(); } g.strokeStyle = '#c3ccd3'; g.lineWidth = 16; for (const k of [-512, 0, 512]) { line([k, 0], [k + 512, 512]); line([k + 512, 0], [k, 512]); } line([0, 256], [512, 256]); line([0, 0], [512, 0]); }
    else if (kind === 'box') { for (let i = 0; i < 4; i++) { const q = g.createLinearGradient(0, i * 128, 0, i * 128 + 128); q.addColorStop(0, '#ffffff'); q.addColorStop(1, '#c9ccca'); g.fillStyle = q; g.fillRect(14, i * 128 + 5, 484, 118); } }
    else if (kind === 'fold') { for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const x = i * 256, y = j * 256; poly(shade(c, 1), [x, y], [x + 256, y], [x + 128, y + 128]); poly(shade(c, .78), [x + 256, y], [x + 256, y + 256], [x + 128, y + 128]); poly(shade(c, .9), [x + 256, y + 256], [x, y + 256], [x + 128, y + 128]); poly(shade(c, .68), [x, y + 256], [x, y], [x + 128, y + 128]); } }
    else if (kind === 'rainbow') { ['#5fb7b2', '#7fcf9a', '#d9e37a', '#f0b95a', '#e88f7a', '#b98fd0', '#7fa3dc', '#5fb7d2'].forEach((f, i) => { g.fillStyle = f; g.fillRect(0, i * 64, 512, 52); g.fillStyle = 'rgba(20,30,34,.55)'; g.fillRect(0, i * 64 + 52, 512, 12); }); }
    else g.strokeRect(0, 0, 512, 512);
  }, [sz, sz]);
}
// 室內漫射光：實景的牆面與天花板受月台燈反射，補一點自發光
export const bright = (m, k) => { m.emissiveMap = m.map; m.emissive = new THREE.Color('#ffffff'); m.emissiveIntensity = k; return m; };
// 天花板鋪面：fill(x0, x1, z0, z1, y)，依規格處理中央帶與懸掛隔板；xc 為中央帶的中心
export function ceilFiller(b, spec, mat) {
  const mk = s => { const k = s[0]; if (k === 'baffle') return { base: mat({ color: shade(s[1], .3), roughness: .9 }), fin: mat({ color: s[1], roughness: .55, metalness: .1 }) }; const lit = k === 'box'; return { base: lit ? own(new THREE.MeshBasicMaterial({ map: ceilTex(s) })) : mat({ map: ceilTex(s), roughness: k === 'gloss' ? .22 : .7, metalness: k === 'gloss' ? .5 : 0 }) }; };
  const A = mk(spec), C = spec[2] && mk(spec[2]), hw = spec[2]?.[2];
  const put = (m, x0, x1, z0, z1, y) => { const w = x1 - x0; if (w < .02 || z1 - z0 < .02) return; b.box(m.base, w, .06, z1 - z0, (x0 + x1) / 2, y, (z0 + z1) / 2); if (m.fin && w > .2) for (let z = Math.ceil(z0 / .5) * .5 + .1; z < z1 - .05; z += .5) b.box(m.fin, w, .13, .07, (x0 + x1) / 2, y - .09, z); };
  const f = (x0, x1, z0, z1, y, xc = 0) => { if (!C) return put(A, x0, x1, z0, z1, y); put(A, x0, Math.min(x1, xc - hw), z0, z1, y); put(C, Math.max(x0, xc - hw), Math.min(x1, xc + hw), z0, z1, y); put(A, Math.max(x0, xc + hw), x1, z0, z1, y); };
  f.mat = A.base; f.drop = spec[0] === 'baffle' ? .13 : 0; f.dropC = spec[2]?.[0] === 'baffle' ? .13 : f.drop; return f;
}
// 一排燈具：line 連續燈帶、sq 方形燈盤、spot 嵌燈
export function lamps(b, M, lt, x, y, z) {
  if (lt === 'line') b.box(M.lamp, .13, .05, 3.96, x, y, z); else if (lt === 'sq') { b.box(M.frame, .68, .03, 1.3, x, y + .012, z); b.box(M.lamp, .62, .05, 1.24, x, y, z); }
  else if (lt === 'spot') for (const e of [-1, 1]) { b.cyl(M.steel, .16, .03, x, y + .01, z + e, 0, 0, 0, 18); b.cyl(M.lamp, .125, .04, x, y, z + e, 0, 0, 0, 18); } else return false; return true;
}

// 牆面：寬 6.4 m、高 H
export function wallTex(L, H = 2.7) {
  return canvasTex(1024, Math.round(160 * H), (g, w, h) => {
    const m = h / H, P = L.pat, n = 4, r = 2, cw = w / n, rh = h / r, Y = v => h - v * m; g.fillStyle = L.wall; g.fillRect(0, 0, w, h);
    if (P === 'tile') { const s = 32, N = Math.round(h / s); for (let i = 0; i < w / s; i++) for (let j = 0; j < N; j++) { g.fillStyle = spk(.09); g.fillRect(i * s, j * h / N, s, h / N); } g.strokeStyle = 'rgba(84,62,46,.62)'; g.lineWidth = 3; for (let i = 0; i < w / s; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, h); g.stroke(); } for (let j = 0; j <= N; j++) { g.beginPath(); g.moveTo(0, j * h / N); g.lineTo(w, j * h / N); g.stroke(); } return; }
    if (P === 'flute' || P === 'flute2') { for (let i = 0; i < 64; i++) { g.fillStyle = `rgba(0,0,0,${i % 2 ? .13 : 0})`; if (P === 'flute') g.fillRect(i * 16, 0, 16, h); } if (P === 'flute2') { g.fillStyle = L.alt; g.fillRect(cw * 1.8, 0, cw * .4, h); } g.strokeStyle = 'rgba(12,12,12,.45)'; g.lineWidth = 3; for (let i = 0; i < n; i++) g.strokeRect(i * cw, 0, cw, h); return; }
    for (let i = 0; i < n; i++) for (let j = 0; j < r; j++) { g.fillStyle = spk(.07); g.fillRect(i * cw, j * rh, cw, rh); if (P === 'check' && (i * 3 + j) % 4 === 1) { g.fillStyle = L.alt; g.fillRect(i * cw, j * rh, cw, rh); } }
    g.fillStyle = L.alt; const line = 'rgba(12,12,12,.5)';
    if (P === 'stripe') g.fillRect(0, 26, w, 62);
    if (P === 'cap') g.fillRect(0, 0, w, h - .82 * h);
    if (P === 'low') g.fillRect(0, Y(.75), w, .16 * m);
    if (P === 'lines') for (const v of [2.2, 1.1]) g.fillRect(0, Y(v), w, .12 * m);
    if (P === 'band') { g.fillRect(0, Y(1.75), w, .3 * m); }
    if (P === 'base') g.fillRect(0, Y(.75), w, .75 * m);
    if (P === 'patch') { const s = 64; for (let j = 0; j < h / s; j++) for (let i = 0; i < 16; i++) { const k = (i * 7 + j * 5 + (i * j) % 3) % 5; g.fillStyle = k < 2 ? L.alt : k === 2 ? shade(L.wall, .75) : L.wall; g.fillRect(i * s, j * s, s, s); g.strokeStyle = line; g.lineWidth = 2; g.strokeRect(i * s, j * s, s, s); } return; }
    if (P === 'blocks') { const s = 64; for (const [i, j] of [...Array(16)].flatMap((_, i) => [[i, 0], [i, Math.floor(h / s) - 1]]).concat([[5, 1], [6, 2], [5, 3], [7, 1], [7, 3], [6, 4], [13, 1], [13, 2], [13, 3], [13, 4]])) { g.fillStyle = L.alt; g.fillRect(i * s, j * s, s, s); } }
    if (P === 'dish') { for (let i = 0; i < 16; i++) for (let j = 0; j < Math.floor(h / 64); j++) { const x = i * 64 + 32, y = j * 64 + 32; g.fillStyle = L.alt; g.beginPath(); g.arc(x, y, 22, 0, 7); g.fill(); g.fillStyle = '#eadfd8'; g.beginPath(); g.arc(x - 3, y - 4, 13, 0, 7); g.fill(); g.strokeStyle = 'rgba(60,40,34,.4)'; g.lineWidth = 2; g.strokeRect(i * 64, j * 64, 64, 64); } return; }
    if (P === 'mural') { for (let i = 0; i < 170; i++) { g.fillStyle = `rgba(255,${230 + rnd() * 25},${190 + rnd() * 60},${.4 + rnd() * .6})`; g.beginPath(); g.arc(rnd() * w, rnd() * h * .8, 1 + rnd() * 3.5, 0, 7); g.fill(); } for (let i = 0; i < 26; i++) { const x = rnd() * w, q = 50 + rnd() * 130; g.fillStyle = `hsl(${215 + rnd() * 25},45%,${14 + rnd() * 14}%)`; g.fillRect(x, h - q, 46, q); g.fillStyle = '#ffd98a'; for (let k = 0; k < 7; k++) g.fillRect(x + 6 + rnd() * 32, h - q + 8 + rnd() * (q - 16), 5, 7); } for (let i = 0; i < n; i++) g.strokeRect(i * cw, -4, cw, h + 8); return; }
    g.strokeStyle = line; g.lineWidth = 3; for (let i = 0; i < n; i++) for (let j = 0; j < r; j++) g.strokeRect(i * cw, j * rh, cw, rh);
  }, [6.4, H]);
}
// 地坪：blocks 散布色塊、border 線框、rings 同心圓
export function floorTex([c, pat, alt]) {
  const z = pat ? 4 : 1.6, n = pat ? 10 : 4, s = 512 / n;
  return canvasTex(512, 512, (g, w) => {
    g.fillStyle = c; g.fillRect(0, 0, w, w); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = spk(.09); g.fillRect(i * s, j * s, s, s); if (pat === 'blocks' && (i * 13 + j * 7 + (i * j) % 5) % 11 < 2 || pat === 'border' && (j === 0 && i % 5 !== 4 || i === 0 && j > 6)) { g.fillStyle = alt; g.globalAlpha = .55; g.fillRect(i * s, j * s, s, s); g.globalAlpha = 1; } }
    if (pat === 'rings') { g.strokeStyle = alt; g.lineWidth = 12; for (const [x, y, q] of [[190, 200, 5], [400, 390, 3]]) for (let k = 1; k <= q; k++) { g.beginPath(); g.arc(x, y, k * 28, 0, 7); g.stroke(); } }
    for (let i = 0; i < 9000; i++) { g.fillStyle = spk(.09); g.fillRect(rnd() * w, rnd() * w, 2, 2); } g.strokeStyle = 'rgba(60,54,48,.5)'; g.lineWidth = pat ? 2 : 3; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) g.strokeRect(i * s, j * s, s, s);
  }, [z, z]);
}

// 屋頂在 x 處的高度，供吊燈的吊桿使用
export const roofY = (kind, x0, x1, H, x) => { const W = x1 - x0, u = (x - (x0 + x1) / 2) / W, r = { gable: Math.min(2.5, W * .2), space: 3, arch: Math.min(2, W * .2), rib: Math.min(1.7, W * .16) }[kind]; return H + .12 + r * (kind === 'gable' || kind === 'space' ? 1 - Math.abs(u) * 2 : 1 - 4 * u * u); };
// 高架站屋頂。rect：[x0, x1, z0, z1]，H：簷口高度。型式：gable 斜屋架、space 立體桁架、arch 拱頂、rib 彩色弧形肋架
export function roof(b, M, mat, cache, [kind, c, skin], [x0, x1, z0, z1], H, close = []) {
  const W = x1 - x0, xc = (x0 + x1) / 2, L = z1 - z0, zc = (z0 + z1) / 2; if (L < 1) return;
  const st = cache.st ??= mat({ color: c, roughness: .5, metalness: .15 }), sk = cache.sk ??= mat({ map: ceilTex([kind === 'arch' ? 'panel' : 'deck', skin]), roughness: .7, metalness: .1, side: THREE.DoubleSide }), rise = { gable: Math.min(2.5, W * .2), space: 3, arch: Math.min(2, W * .2), rib: Math.min(1.7, W * .16) }[kind], n = kind === 'gable' || kind === 'space' ? 2 : 10;
  const Y = u => kind === 'gable' || kind === 'space' ? H + .12 + rise * (1 - Math.abs(u) * 2) : H + .12 + rise * (1 - 4 * u * u), pts = Array.from({ length: n + 1 }, (_, i) => { const u = i / n - .5; return [xc + u * W, Y(u)]; });
  const bar = (m, w, h, d, p, q, z) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); b.box(m, l + .02, h, d, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, z, 0, 0, Math.atan2(q[1] - p[1], q[0] - p[0])); };
  const sky = kind === 'gable' || kind === 'space' ? .5 : 0; // 屋脊採光帶
  for (let i = 0; i < n; i++) { let [p, q] = [pts[i], pts[i + 1]]; const up = v => [v[0], v[1] + .16]; if (sky) { const k = .86, A = i ? q : p, B = i ? p : q, m = [A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k]; bar(sk, 0, .05, L, up(A), up(m), zc); bar(M.psdGlass, 0, .03, L, up(m), up(B), zc); } else bar(sk, 0, .05, L, up(p), up(q), zc); }
  const step = kind === 'space' ? 3 : kind === 'rib' ? 3.3 : 3.6, N = Math.max(1, Math.round(L / step));
  for (let k = 0; k <= N; k++) { const z = z0 + L * k / N; for (let i = 0; i < n; i++) bar(st, 0, kind === 'gable' ? .3 : kind === 'rib' ? .2 : .1, kind === 'space' ? .08 : .15, pts[i], pts[i + 1], z);
    if (kind === 'gable') { b.box(st, W * .56, .18, .13, xc, H + .12 + rise * .44, z); b.box(st, .13, rise * .5, .13, xc, H + rise * .72, z); }
    if (kind === 'space') { b.box(st, W, .08, .08, xc, H + .1, z); if (k < N) for (let i = 0; i < 6; i++) { const u = i / 6 - .5, v = u + 1 / 6, a = [xc + u * W, H + .1], d = [xc + (u + 1 / 12) * W, Y(u + 1 / 12)], e = [xc + v * W, H + .1]; bar(st, 0, .06, .06, a, d, z); bar(st, 0, .06, .06, d, e, z); } } }
  const pur = kind === 'gable' ? [-.4, -.27, -.14, .14, .27, .4] : kind === 'space' ? [-.5, -.33, -.17, 0, .17, .33, .5] : [-.33, 0, .33]; for (const u of pur) { b.box(st, .08, .1, L, xc + u * W, Y(u) + .08, zc); if (kind === 'space') b.box(st, .07, .07, L, xc + u * W, H + .1, zc); }
  for (const x of [x0, x1]) b.box(M.steel, .14, .34, L, x, H + .12, zc);
  for (const z of close) { const s = new THREE.Shape(); s.moveTo(x0, H); s.lineTo(x1, H); for (let i = n; i >= 0; i--) s.lineTo(pts[i][0], pts[i][1] + .16); const f = new THREE.ShapeGeometry(s), r = f.clone(); r.index.array.reverse(); r.computeVertexNormals(); b.add(M.white, f, 0, 0, z); b.add(M.white, r, 0, 0, z - .01); }
}
