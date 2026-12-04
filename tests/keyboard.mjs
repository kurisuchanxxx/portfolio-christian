// Navigazione da tastiera, menu comandi e cambio pagina con ClientRouter, con la scena attiva.
import { chromium } from 'playwright';
const executablePath = process.env.CHROME_PATH || undefined; // es. CHROME_PATH=/usr/bin/google-chrome
const base = process.argv[2] ?? 'http://localhost:4321';
const browser = await chromium.launch({ executablePath, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
await page.route('https://api.open-meteo.com/**', (r) => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ current: { temperature_2m: 9.4, weather_code: 3 } }) }));
await page.goto(`${base}/?scene=force`, { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);

const order = [];
for (let i = 0; i < 14; i++) {
  await page.keyboard.press('Tab');
  order.push(await page.evaluate(() => {
    const el = document.activeElement;
    const cs = getComputedStyle(el);
    return `${el.tagName.toLowerCase()} "${(el.textContent || el.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 40)}" outline:${cs.outlineStyle}`;
  }));
}
console.log('TAB ORDER\n ' + order.join('\n '));

await page.keyboard.press('Control+k');
await page.waitForTimeout(300);
console.log('menu open:', await page.evaluate(() => document.querySelector('[data-cmd]').open), '· focus:', await page.evaluate(() => document.activeElement.className));
await page.keyboard.type('experience');
await page.keyboard.press('Enter');
await page.waitForTimeout(2500);
console.log('after "experience": scrollY', await page.evaluate(() => Math.round(scrollY)), 'hash', await page.evaluate(() => location.hash));

await page.keyboard.press('Control+k');
await page.keyboard.type('cv');
await page.keyboard.press('Enter');
await page.waitForTimeout(2500);
console.log('after "cv": url', page.url(), '· scene-on:', await page.evaluate(() => document.documentElement.classList.contains('scene-on')));

await page.goBack();
await page.waitForTimeout(3000);
console.log('back: url', page.url(), '· scene-on:', await page.evaluate(() => document.documentElement.classList.contains('scene-on')));

await page.goto(`${base}/?scene=force`, { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
await page.click('.work-text a.br');
await page.waitForTimeout(3500);
console.log('case: url', page.url(), '· scene-on:', await page.evaluate(() => document.documentElement.classList.contains('scene-on')), '· log:', await page.evaluate(() => document.querySelector('[data-log-out]').textContent));
await page.screenshot({ path: 'tests/output/nav-case.png' });

await page.keyboard.press('Control+k');
await page.keyboard.type('italiano');
await page.keyboard.press('Enter');
await page.waitForTimeout(2500);
console.log('lang: url', page.url(), '· lang attr', await page.evaluate(() => document.documentElement.lang));

console.log(errors.length ? 'ERRORS\n' + errors.join('\n') : 'console: clean');
await browser.close();
