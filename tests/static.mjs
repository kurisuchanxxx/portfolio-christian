// Versione statica: reduced motion (emulato) e senza JavaScript, screenshot a pagina intera.
// Uso: node tests/static.mjs <url> <out.png> <width> <mode: reduced|nojs>
import { chromium } from 'playwright';
const executablePath = process.env.CHROME_PATH || undefined; // es. CHROME_PATH=/usr/bin/google-chrome
const [url, out, w = '1440', mode = 'reduced'] = process.argv.slice(2);
const mobile = Number(w) < 700;
const browser = await chromium.launch({ executablePath });
const ctx = await browser.newContext({ viewport: { width: +w, height: mobile ? 844 : 900 }, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile, reducedMotion: mode === 'reduced' ? 'reduce' : 'no-preference', javaScriptEnabled: mode !== 'nojs' });
const page = await ctx.newPage();
const logs = [];
page.on('console', (m) => m.type() === 'error' && logs.push(m.text()));
page.on('pageerror', (e) => logs.push(e.message));
await page.route('https://api.open-meteo.com/**', (r) => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ current: { temperature_2m: 9.4, weather_code: 3 } }) }));
await page.goto(url, { waitUntil: 'load', timeout: 20000 });
if (mode !== 'nojs') await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } window.scrollTo(0, 0); });
await page.waitForTimeout(800);
if (mode === 'nojs') { for (let i = 0; i < 40; i++) { await page.mouse.wheel(0, 700); await page.waitForTimeout(80); } await page.waitForTimeout(1200); }
await page.screenshot({ path: out, fullPage: true });
const cls = mode === 'nojs' ? '(no js)' : await page.evaluate(() => document.documentElement.className);
console.log(`html: ${cls}`);
console.log(logs.join('\n') || 'console: clean');
await browser.close();
