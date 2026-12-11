// usage: L_USER=.. L_PASS=.. M_USER=.. M_PASS=.. node capture.js legacy|modern <url> <outdir> [name]
const { chromium } = require('playwright-core');
const fs = require('fs');
const [which, url, outdir = 'cap', name = 'screen'] = process.argv.slice(2);
const legacy = which === 'legacy';
(async () => {
  fs.mkdirSync(outdir, { recursive: true });
  const b = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
  const p = await (await b.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
  await p.goto(legacy ? 'https://damco-dev.outsystemsenterprise.com/InsureEdgePortal/Login' : 'http://localhost:3000/login', { waitUntil: 'networkidle' });
  if (legacy) { await p.fill('#Input_UsernameVal', process.env.L_USER); await p.fill('#Input_PasswordVal', process.env.L_PASS); }
  else { await p.fill('#email', process.env.M_USER); await p.fill('#password', process.env.M_PASS); }
  await p.click('button[type=submit]'); await p.waitForTimeout(8000);
  await p.goto(url, { waitUntil: 'networkidle' }); await p.waitForTimeout(3500);
  await p.screenshot({ path: `${outdir}/${which}_${name}.png` });
  const geo = await p.evaluate(() => [...document.querySelectorAll('button,a,input,select,th,td,h1,h2,h3,label,svg')].filter(e => e.getBoundingClientRect().width > 0).slice(0, 600).map(e => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return { t: e.tagName, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), txt: (e.innerText || '').slice(0, 30), font: c.fontSize + ' ' + c.fontWeight, color: c.color, bg: c.backgroundColor }; }));
  fs.writeFileSync(`${outdir}/${which}_${name}.json`, JSON.stringify(geo, null, 1));
  await b.close();
})().catch(e => { console.error(e.message); process.exit(1); });
