#!/usr/bin/env node
// Contact sheet: node sheet.cjs <items.json> <out.jpg> [cols]
// items.json = [{ "img": "path.jpg", "label": "s001  4.2s", "sub": "stadium | wide", "status": "ok|warn|fail" }]
'use strict';
const path = require('path'), fs = require('fs'), url = require('url');
const { chromium } = require(path.join(__dirname, '..', 'node_modules', 'playwright'));
(async () => {
  const [itemsFile, out, colsArg] = process.argv.slice(2);
  const items = JSON.parse(fs.readFileSync(itemsFile, 'utf8')); const cols = Number(colsArg || 6);
  const font = url.pathToFileURL(path.join(__dirname, '..', 'engine', 'fonts', 'Anton-Regular.ttf')).href;
  const col = { ok: '#3fb54a', warn: '#f2c230', fail: '#e0262f' };
  const cells = items.map(it => `<div class="c" style="border-color:${col[it.status] || '#444'}"><img src="${url.pathToFileURL(path.resolve(it.img)).href}"><div class="l"><b>${it.label}</b><span>${it.sub || ''}</span></div></div>`).join('');
  const html = `<html><head><style>@font-face{font-family:A;src:url(${font})}body{margin:0;background:#15161c;font-family:A,sans-serif;color:#fff}
  .g{display:grid;grid-template-columns:repeat(${cols},1fr);gap:10px;padding:14px}.c{border:4px solid;border-radius:6px;overflow:hidden;background:#000}
  img{width:100%;display:block}.l{display:flex;justify-content:space-between;padding:4px 8px;font-size:22px;letter-spacing:.5px}.l span{color:#aab;font-size:18px;font-family:sans-serif}
  h1{margin:14px 18px 0;font-size:34px;font-weight:400}</style></head><body><h1>${items.title || path.basename(out)}</h1><div class="g">${cells}</div></body></html>`;
  const tmp = out + '.html'; fs.writeFileSync(tmp, html);
  const b = await chromium.launch({ args: ['--allow-file-access-from-files'] }); const p = await b.newPage({ viewport: { width: 2400, height: 800 } });
  await p.goto(url.pathToFileURL(path.resolve(tmp)).href); await p.waitForLoadState('load');
  await p.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 82 }); await b.close(); fs.unlinkSync(tmp);
  console.log('contact sheet', out);
})();
