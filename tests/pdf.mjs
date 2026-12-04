// Stampa di /cv in PDF A4 con il foglio di stampa del sito.
import { chromium } from 'playwright';
const executablePath = process.env.CHROME_PATH || undefined; // es. CHROME_PATH=/usr/bin/google-chrome
const [url = 'http://localhost:4321/cv/', out = 'tests/output/cv.pdf'] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath });
const page = await browser.newPage();
await page.route('https://api.open-meteo.com/**', (r) => r.abort());
await page.goto(url, { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready);
await page.emulateMedia({ media: 'print' });
await page.pdf({ path: out, preferCSSPageSize: true, printBackground: true });
console.log('pdf ok');
await browser.close();
