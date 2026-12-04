// Screenshot di ogni sezione (e di ogni passo delle sezioni fissate) a una larghezza data.
// Uso: node tests/sections.mjs <baseUrl> <width> <height> <outPrefix> [query] [only]
import { chromium } from 'playwright';
const executablePath = process.env.CHROME_PATH || undefined; // es. CHROME_PATH=/usr/bin/google-chrome

const [base = 'http://localhost:4321/', w = '1440', h = '900', prefix = 'tests/output/s', query = 'scene=force&hold', only = ''] = process.argv.slice(2);
const mobile = Number(w) < 700;
const browser = await chromium.launch({ executablePath, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
const logs = [];
page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && logs.push(`${m.type()}: ${m.text()}`));
page.on('pageerror', (e) => logs.push(`pageerror: ${e.message}`));
await page.route('https://api.open-meteo.com/**', (r) => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ current: { temperature_2m: 9.4, weather_code: 3 } }) }));
await page.goto(`${base}${base.includes('?') ? '&' : '?'}${query}`, { waitUntil: 'networkidle' });
await page.waitForTimeout(3500);

const targets = await page.evaluate(() => {
  const out = [];
  const vh = window.innerHeight;
  for (const el of document.querySelectorAll('main > section, .case > header, .case-body, .cv')) {
    const top = el.getBoundingClientRect().top + window.scrollY;
    const name = el.id || el.dataset.scene || el.className.split(' ')[0];
    const steps = el.classList.contains('pinned') && document.documentElement.classList.contains('motion') ? el.querySelectorAll('[data-step]').length : 0;
    if (steps > 1) {
      const len = el.offsetHeight - vh;
      for (let i = 0; i < steps; i++) out.push({ name: `${name}-${i + 1}`, y: Math.round(top + ((i + 0.5) / steps) * len) });
    } else {
      out.push({ name, y: Math.max(0, Math.round(top + (name === 'top' ? 0 : name === 'work' || name === 'services' || name === 'stack' ? Math.min(el.offsetHeight * 0.22, vh * 0.35) : 0))) });
    }
  }
  return out;
});

for (const t of targets) {
  if (only && !t.name.startsWith(only)) continue;
  await page.evaluate((y) => window.scrollTo(0, y), t.y);
  await page.waitForTimeout(4200);
  await page.screenshot({ path: `${prefix}-${t.name}.png` });
  console.log(`${t.name} @ ${t.y}`);
}
console.log(logs.join('\n') || 'console: clean');
await browser.close();
