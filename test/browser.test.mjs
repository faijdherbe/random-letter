// Eenmalig: npm install && npx playwright install chromium
// Uitvoeren met: npm test
import test, { after, before, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { chromium } from 'playwright';

const url = new URL('../index.html', import.meta.url).href;
let browser;
let page;

before(async () => {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
});
after(() => browser.close());
beforeEach(async () => {
  page = await browser.newPage();
  // Zonder three.js landt de worp direct, dat houdt de test snel en offline.
  await page.route('https://cdn.jsdelivr.net/**', route => route.abort());
});
afterEach(() => page.close());

const isFull = () => page.evaluate(() => document.body.classList.contains('full'));

test('bij de landing verschijnt de letter groot en start de timer', async () => {
  await page.goto(url);
  assert.equal(await page.textContent('#timer'), 'Start timer');
  await page.click('#roll');
  await page.waitForSelector('#big.show', { state: 'attached' });
  const letter = await page.textContent('#big');
  assert.equal(await page.textContent('#used'), 'Laatste letters: ' + letter);
  assert.equal(await page.textContent('#timer'), 'Stop timer');
  await page.waitForFunction(() => document.getElementById('clock').textContent === '2:59');
});

test('na 12 worpen staan alleen de laatste 10 letters geblokkeerd', async () => {
  await page.goto(url);
  const rolled = [];
  for (let i = 0; i < 12; i++) {
    await page.click('#roll');
    await page.waitForSelector('#roll:enabled');
    rolled.push(await page.textContent('#big'));
  }
  assert.equal(await page.textContent('#used'), 'Laatste letters: ' + rolled.slice(-10).join(', '));
});

async function countSounds() {
  await page.addInitScript(() => {
    window.sounds = 0;
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...args) {
      window.sounds++;
      return start.apply(this, args);
    };
  });
  return () => page.evaluate(() => window.sounds);
}

test('geluid bij de landing, de laatste 5 seconden en het einde', async () => {
  const sounds = await countSounds();
  await page.clock.install();
  await page.goto(url);
  await page.click('#roll');
  await page.waitForSelector('#big.show', { state: 'attached' });
  assert.equal(await sounds(), 2);
  await page.clock.runFor(174000);
  assert.equal(await sounds(), 2);
  await page.clock.runFor(7000);
  assert.equal(await page.textContent('#message'), 'Tijd is om!');
  assert.equal(await sounds(), 2 + 5 + 8);
});

test('met geluid uit blijft het stil', async () => {
  const sounds = await countSounds();
  await page.goto(url);
  await page.click('#sound');
  assert.equal(await page.textContent('#sound'), 'Geluid aanzetten');
  await page.click('#roll');
  await page.waitForSelector('#big.show', { state: 'attached' });
  assert.equal(await sounds(), 0);
  await page.click('#sound');
  assert.equal(await sounds(), 1);
});

test('de ingestelde tijd geldt voor de timer en blijft bewaard', async () => {
  await page.goto(url);
  await page.fill('#minutes', '1');
  await page.fill('#seconds', '75');
  await page.press('#seconds', 'Tab');
  assert.equal(await page.textContent('#clock'), '2:15');
  assert.equal(await page.inputValue('#minutes'), '2');
  assert.equal(await page.inputValue('#seconds'), '15');
  await page.reload();
  assert.equal(await page.textContent('#clock'), '2:15');
  await page.click('#roll');
  await page.waitForFunction(() => document.getElementById('clock').textContent === '2:14');
});

test('bij 0:00 gooi je zonder timer of alarm', async () => {
  const sounds = await countSounds();
  await page.goto(url);
  await page.fill('#minutes', '0');
  await page.press('#minutes', 'Tab');
  await page.click('#roll');
  await page.waitForSelector('#big.show', { state: 'attached' });
  await page.waitForTimeout(500);
  assert.equal(await page.textContent('#clock'), '0:00');
  assert.equal(await page.textContent('#timer'), 'Start timer');
  assert.equal(await sounds(), 2);
  await page.click('#timer');
  assert.equal(await page.textContent('#message'), 'Stel eerst een tijd in.');
});

test('de achtergrondkleur is instelbaar, blijft bewaard en is te herstellen', async () => {
  const color = () => page.evaluate(() => document.documentElement.style.getPropertyValue('--table'));
  await page.goto(url);
  assert.equal(await color(), '#6f4568');
  await page.click('summary');
  await page.fill('#color', '#225544');
  assert.equal(await color(), '#225544');
  await page.reload();
  assert.equal(await color(), '#225544');
  assert.equal(await page.inputValue('#color'), '#225544');
  await page.click('summary');
  await page.click('#color-reset');
  assert.equal(await color(), '#6f4568');
});

test('als PWA werkt de app na het eerste bezoek ook offline', async () => {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png' };
  const server = createServer(async (request, response) => {
    const path = request.url === '/app/' ? 'index.html' : request.url.replace('/app/', '');
    try {
      const body = await readFile(new URL('../' + path, import.meta.url));
      response.setHeader('Content-Type', types[extname(path)]);
      response.end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const context = await browser.newContext();
  try {
    await context.route('https://cdn.jsdelivr.net/**', route => route.abort());
    const app = await context.newPage();
    await app.goto(`http://127.0.0.1:${server.address().port}/app/`);
    await app.evaluate(() => navigator.serviceWorker.ready);
    await context.setOffline(true);
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    await app.reload();
    await app.click('#roll');
    await app.waitForSelector('#big.show', { state: 'attached' });
    assert.match(await app.textContent('#big'), /^[A-Z]$/);
  } finally {
    await context.close();
    server.close();
  }
});

test('het aantal geblokkeerde beurten is instelbaar en blijft bewaard', async () => {
  await page.goto(url);
  await page.click('summary');
  await page.fill('#cooldown', '2');
  await page.press('#cooldown', 'Tab');
  await page.reload();
  assert.equal(await page.inputValue('#cooldown'), '2');
  const rolled = [];
  for (let i = 0; i < 4; i++) {
    await page.click('#roll');
    await page.waitForSelector('#roll:enabled');
    rolled.push(await page.textContent('#big'));
  }
  assert.equal(await page.textContent('#used'), 'Laatste letters: ' + rolled.slice(-2).join(', '));
});

test('knop en F-toets zetten volledig scherm aan en uit', async () => {
  await page.goto(url);
  await page.click('#fullscreen');
  await page.waitForFunction(() => document.fullscreenElement);
  assert.equal(await isFull(), true);
  assert.equal(await page.isVisible('#reset'), false);
  assert.equal(await page.isVisible('#roll'), true);
  await page.keyboard.press('f');
  await page.waitForFunction(() => !document.fullscreenElement);
  assert.equal(await isFull(), false);
  assert.equal(await page.isVisible('#reset'), true);
});

test('zonder fullscreen-ondersteuning werkt de grote weergave toch', async () => {
  await page.addInitScript(() => { Element.prototype.requestFullscreen = undefined; });
  await page.goto(url);
  await page.click('#fullscreen');
  assert.equal(await isFull(), true);
  await page.click('#fullscreen');
  assert.equal(await isFull(), false);
});
