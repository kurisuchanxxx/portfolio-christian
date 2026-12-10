// Screenshot di controllo con Chrome headless (WebGL via SwiftShader).
// Uso: node tests/shoot.mjs <url> <out.png> <width> <height> [scrollY] [waitMs]
import { chromium } from 'playwright';
const executablePath = process.env.CHROME_PATH || undefined; // es. CHROME_PATH=/usr/bin/google-chrome
const [url, out, w = '1440', h = '900', scrollY = '0', wait = '4500'] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const mobile = Number(w) < 700;
const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
const logs = [];
page.on('console', (m) => logs.push(`${m.type()}: ${m.text()}`));
page.on('pageerror', (e) => logs.push(`pageerror: ${e.message}`));
await page.route('https://api.open-meteo.com/**', (r) => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ current: { temperature_2m: 9.4, weather_code: 3 } }) }));
await page.goto(url, { waitUntil: 'networkidle' });
if (+scrollY) { await page.mouse.wheel(0, +scrollY); }
await page.waitForTimeout(+wait);
// la riga dei ruoli nel suo stato di apertura (il primo ruolo), per screenshot confrontabili
await page.evaluate(() => { const r = document.querySelector('[data-roles]'); const t = r?.querySelector('[data-role-text]'); if (t) t.textContent = JSON.parse(r.dataset.roles)[0]; });
await page.screenshot({ path: out });
console.log(logs.filter((l) => !l.includes('GPU stall')).join('\n') || 'console: clean');
await browser.close();
