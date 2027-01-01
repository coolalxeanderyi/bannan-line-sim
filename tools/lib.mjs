import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright'), root = process.cwd();
const mt = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json', '.mp3': 'audio/mpeg' };
export async function open(o = {}) {
  const srv = http.createServer((q, r) => { const f = path.join(root, /^\/(\?|$)/.test(q.url) ? 'index.html' : decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': mt[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); }).listen(0);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 1100, height: 640 }, ...o }), errs = [];
  p.on('pageerror', e => errs.push(e.stack)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto(`http://localhost:${srv.address().port}/${process.env.LINE ? '?line=' + process.env.LINE : ''}`); await p.waitForFunction(() => window.__sim, null, { timeout: 25000 }).catch(e => { console.error(errs.join("\n")); throw e; });
  const adv = s => p.evaluate(s => { for (let i = 0; i < s * 20 && __sim.G && !__sim.G.over; i++) __sim.tick(.05); }, s);
  return { p, errs, adv, shot: async f => { await p.waitForTimeout(500); await p.screenshot({ path: f }); }, close: async () => { await b.close(); srv.close(); } };
}
