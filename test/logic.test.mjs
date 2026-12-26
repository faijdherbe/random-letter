// Uitvoeren met: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const source = html.match(/<script id="logic">([\s\S]*?)<\/script>/)[1];
const logic = new Function(source + '; return { ALPHABET, DEFAULT_OFF, pickLetter, lettersForFaces, formatTime, toDuration, toColor, DEFAULT_COLOR, toCooldown };')();
const { ALPHABET, DEFAULT_OFF, pickLetter, lettersForFaces, formatTime, toDuration, toColor, DEFAULT_COLOR, toCooldown } = logic;
const standard = ALPHABET.filter(letter => !DEFAULT_OFF.includes(letter));

test('standaard zijn er 20 letters', () => {
  assert.equal(standard.length, 20);
});

test('een letter komt minimaal 10 beurten niet terug', () => {
  const history = [];
  for (let i = 0; i < 5000; i++) {
    const letter = pickLetter(standard, history, 10);
    assert.ok(letter);
    assert.ok(!history.slice(-10).includes(letter));
    history.push(letter);
  }
});

test('na precies 10 andere beurten mag een letter weer', () => {
  const eleven = standard.slice(0, 11);
  assert.equal(pickLetter(eleven, eleven.slice(0, 10), 10), eleven[10]);
  assert.equal(pickLetter(eleven, eleven, 10), eleven[0]);
});

test('met 10 letters of minder is er na die letters geen worp mogelijk', () => {
  const ten = standard.slice(0, 10);
  assert.equal(pickLetter(ten, ten, 10), null);
});

test('elke standaardletter staat precies op een vlak, de worp op vlak 0', () => {
  const faces = lettersForFaces(standard, 'K');
  assert.equal(faces[0], 'K');
  assert.deepEqual([...faces].sort(), standard);
});

test('minder of meer dan 20 letters vult toch 20 vlakken', () => {
  for (const active of [['A'], ['A', 'B', 'C'], ALPHABET]) {
    const faces = lettersForFaces(active, 'A');
    assert.equal(faces.length, 20);
    assert.equal(faces[0], 'A');
    assert.ok(faces.every(letter => active.includes(letter)));
  }
});

test('minuten en seconden worden een geldige tijd', () => {
  assert.equal(toDuration('2', '30'), 150);
  assert.equal(toDuration('0', '90'), 90);
  assert.equal(toDuration('', '45'), 45);
  assert.equal(toDuration('0', '0'), 0);
  assert.equal(toDuration('-5', '0'), 0);
  assert.equal(toDuration('10', '0'), 600);
  assert.equal(toDuration('10', '1'), 600);
});

test('een ongeldige kleur valt terug op de standaardkleur', () => {
  assert.equal(toColor('#12ab34'), '#12ab34');
  assert.equal(toColor(null), DEFAULT_COLOR);
  assert.equal(toColor('red;'), DEFAULT_COLOR);
});

test('het manifest verwijst naar bestaande PNG-iconen met het juiste formaat', () => {
  const manifest = JSON.parse(readFileSync(new URL('../manifest.webmanifest', import.meta.url), 'utf8'));
  assert.equal(manifest.display, 'standalone');
  for (const icon of manifest.icons) {
    const png = readFileSync(new URL('../' + icon.src, import.meta.url));
    assert.equal(png.readUInt32BE(16) + 'x' + png.readUInt32BE(20), icon.sizes);
  }
});

test('elke ingestelde blokkade wordt precies aangehouden', () => {
  for (const cooldown of [1, 3, 19]) {
    const history = [];
    for (let i = 0; i < 1000; i++) {
      const letter = pickLetter(standard, history, cooldown);
      assert.ok(letter);
      assert.ok(!history.slice(-cooldown).includes(letter));
      history.push(letter);
    }
  }
});

test('blokkade 0 laat dezelfde letter direct weer toe', () => {
  assert.equal(pickLetter(['A'], ['A', 'A'], 0), 'A');
});

test('de blokkade wordt begrensd en valt terug op 10', () => {
  assert.equal(toCooldown('5'), 5);
  assert.equal(toCooldown('0'), 0);
  assert.equal(toCooldown('-3'), 0);
  assert.equal(toCooldown('99'), 25);
  assert.equal(toCooldown(''), 10);
  assert.equal(toCooldown(null), 10);
  assert.equal(toCooldown('abc'), 10);
});

test('tijd wordt als m:ss getoond', () => {
  assert.equal(formatTime(180), '3:00');
  assert.equal(formatTime(9), '0:09');
});
