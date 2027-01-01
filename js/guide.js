// 站內指標：依車站動線決定每塊吊牌正反兩面該指向哪裡，並畫出牌面。箭頭以向量繪製，不依賴字型。
import { roundRect, badge, FONT, EN } from './kit.js';
import { TRANSFERS, DARK_TEXT, LINES } from './data.js';
const YEL = '#f5c51d', byNo = (a, b) => (a.no || '').localeCompare(b.no || '', 'en', { numeric: true });
// 通道通往的路線；支線沒有獨立代碼，用主線字母與支線顏色
export const passItem = (to, tight) => ({ ln: to.lid, nm: !tight });
export const METRO = k => ['BL', 'R', 'G', 'O', 'BR', 'Y'].includes(k);
export const lineEn = k => (LINES[k] || TRANSFERS[k])?.en;

// u 直行、d 下樓、l 左、r 右、b 後方（迴轉）
function arrow(c, x, y, s, a, color) {
  c.save(); c.translate(x, y); c.scale(s / 100, s / 100); c.strokeStyle = c.fillStyle = color; c.lineWidth = 15; c.lineCap = 'butt'; c.lineJoin = 'miter';
  if (a === 'b') { c.beginPath(); c.moveTo(24, 40); c.lineTo(24, -8); c.arc(0, -8, 24, 0, Math.PI, true); c.lineTo(-24, 14); c.stroke(); c.beginPath(); c.moveTo(-50, 8); c.lineTo(2, 8); c.lineTo(-24, 44); c.fill(); }
  else { c.rotate({ u: 0, r: Math.PI / 2, d: Math.PI, l: -Math.PI / 2 }[a]); c.beginPath(); c.moveTo(0, 44); c.lineTo(0, -30); c.stroke(); c.lineWidth = 15; c.beginPath(); c.moveTo(-34, -4); c.lineTo(0, -38); c.lineTo(34, -4); c.stroke(); }
  c.restore();
}
// 牌面項目：{a} 箭頭、{code} 站碼、{t,e} 中英文字、{ex:[{no,zh}],nm} 出口、{ln} 路線、{gap}
// 以高 100 為單位排版，超出寬度時整排等比縮小
export function drawBoard(c, w, h, items, o = {}) {
  c.fillStyle = o.bg || '#15191c'; c.fillRect(0, 0, w, h); c.textBaseline = 'middle';
  const text = (t, f, s, fam = FONT) => { c.font = `${f} ${s}px ${fam}`; return c.measureText(t).width; }, pad = 16;
  const run = draw => { let x = 0; const two = (t, e, color) => { const W = Math.max(text(t, 'bold', 44), e ? text(e, 'normal', 23, EN) : 0); if (draw) { c.fillStyle = color; c.textAlign = 'left'; text(t, 'bold', 44); c.fillText(t, x, e ? 36 : 52); if (e) { text(e, 'normal', 23, EN); c.fillText(e, x, 78); } } x += W; };
    for (const q of items) {
      if (x) x += q.tight ? 10 : 24; const col = q.color || o.fg || '#fff';
      if (q.a) { if (draw) arrow(c, x + 32, 50, 66, q.a, q.color || YEL); x += 64; }
      else if (q.code) { if (draw) badge(c, q.code, x + 38, 50, 76, q.hue); x += 76; }
      else if (q.ln) { const t = TRANSFERS[q.ln] || LINES[q.ln], no = q.ln.replace(/2$/, ''); if (draw) { c.fillStyle = t.color; roundRect(c, x, 17, 66, 66, 10); c.fill(); c.fillStyle = DARK_TEXT.has(q.ln) ? '#1c1c1c' : '#fff'; c.textAlign = 'center'; c.font = `bold ${no.length > 2 ? 25 : no.length > 1 ? 32 : 44}px ${EN}`; c.fillText(no, x + 33, 53); } x += 66; if (q.nm) { x += 12; two(t.zh, lineEn(q.ln), '#fff'); } }
      else if (q.ex) { // 出口：相同名稱的編號併在一起
        const g = []; for (const e of [...q.ex].sort((a, b) => q.nm ? (a.zh || '').localeCompare(b.zh || '') || byNo(a, b) : byNo(a, b))) { const l = g.at(-1); if (l && l.zh === (e.zh || '')) l.no.push(e.no); else g.push({ zh: e.zh || '', no: [e.no] }); }
        if (!q.nm || g.every(k => !k.no[0])) { two('出口', 'Exit', YEL); x += 12; } const L = q.nm ? g : [{ no: [...q.ex].sort(byNo).map(e => e.no) }];
        L.forEach((k, i) => { if (i) x += 26; for (const n of k.no.filter(Boolean)) { if (draw) { c.fillStyle = YEL; roundRect(c, x, 17, 66, 66, 9); c.fill(); c.fillStyle = '#111'; c.textAlign = 'center'; c.font = `bold ${n.length > 1 ? 34 : 50}px ${EN}`; c.fillText(n, x + 33, 53); } x += 74; } if (k.zh && q.nm) { x += 4; two(k.zh, '', YEL); } });
      } else if (q.t) two(q.t, q.e, col);
    } return x; };
  let W = run(false); if ((w - pad * 2) / W < h / 100 * .5 && items.some(q => q.nm && q.ex)) { items = items.map(q => q.ex ? { ...q, nm: 0 } : q); W = run(false); } // 出口太多時只留編號，字才看得清楚
  const s = Math.min(h / 100, (w - pad * 2) / W); c.save(); c.translate(o.left ? pad : (w - W * s) / 2, (h - 100 * s) / 2); c.scale(s, s); run(true); c.restore();
}
// 讀者站在 (x,z) 面向 (lx,lz)，目標在 (tx,tz)：該畫哪個箭頭
export function rel(x, z, lx, lz, tx, tz) { const dx = tx - x, dz = tz - z, f = dx * lx + dz * lz, r = dx * -lz + dz * lx; return f >= Math.abs(r) * .7 ? 'u' : -f > Math.abs(r) ? 'b' : r > 0 ? 'r' : 'l'; }

// 通用車站的動線圖：把各樓層相連的區塊當節點、樓梯當邊
export function flow(P) {
  const nodes = []; P.F.forEach((F, f) => { const left = F.R.map(r => [...r]); while (left.length) { const grp = [left.shift()]; for (let hit = true; hit;) { hit = false; for (let i = left.length - 1; i >= 0; i--) if (grp.some(g => left[i][0] < g[1] + .05 && left[i][1] > g[0] - .05 && left[i][2] < g[3] + .05 && left[i][3] > g[2] - .05)) { grp.push(left.splice(i, 1)[0]); hit = true; } } nodes.push({ f, R: grp, ks: [], gates: [], ds: [], dist: 1e9 }); } });
  const gap = (n, x, z) => Math.min(...n.R.map(r => Math.hypot(Math.max(r[0] - x, 0, x - r[1]), Math.max(r[2] - z, 0, z - r[3])))), at = (f, x, z) => nodes.filter(n => n.f === f).sort((a, b) => gap(a, x, z) - gap(b, x, z))[0];
  const E = P.K.map(k => { const lo = at(k.lo, k.x, k.zl), hi = at(k.hi, k.x, k.zh), e = { k, lo, hi }; lo.ks.push(e); hi.ks.push(e); return e; });
  for (const g of P.G) { const n = at(g.f, (g.x0 + g.x1) / 2, g.z); n.gates.push({ g, ex: P.E.filter(e => e.f === g.f && (e.z - g.z) * g.out > 0 && e.x > g.x0 - 3 && e.x < g.x1 + 3) }); }
  for (const n of nodes) for (const q of n.gates) q.ex.sort(byNo);
  for (const q of P.D) at(q.f, q.x + q.px, 0).ds.push(q);
  const Q = nodes.filter(n => n.gates.length); Q.forEach(n => n.dist = 0); for (const n of Q) for (const e of n.ks) { const m = e.lo === n ? e.hi : e.lo; if (m.dist > n.dist + 1) { m.dist = n.dist + 1; Q.push(m); } }
  const other = (e, n) => e.lo === n ? e.hi : e.lo;
  // 從 n 走 e 之後能到的月台（不折返、不含 n 本身）與最近的出口
  const beyond = (e, n) => { const m = other(e, n), seen = new Set([n, m]), L = [m], ds = []; for (const u of L) { ds.push(...u.ds); if (u.dist === 0 && u !== m) continue; for (const q of u.ks) { const v = other(q, u); if (!seen.has(v)) { seen.add(v); L.push(v); } } } let u = m; const ex = []; if (m.dist < n.dist) { while (u.dist > 0) u = other(u.ks.find(q => other(q, u).dist < u.dist), u); for (const q of u.gates) ex.push(...q.ex); } return { ds, ex }; };
  return { nodes, at, beyond, end: (e, n) => ({ x: e.k.x, z: e.lo === n ? e.k.zl : e.k.zh }) };
}
