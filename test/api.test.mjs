// Danglets — developed by Enosh Rodrigo (https://github.com/enoshrodrigo)
// What can be checked without a browser: the API, languages, sounds and reminder times.
// (The buddies themselves need a page: open demo/index.html after `npm run build`.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import Danglets, { VERSION } from '../dist/danglets.mjs';

const pkg = createRequire(import.meta.url)('../package.json');

test('the version is the package version', () => {
  assert.equal(VERSION, pkg.version);
  assert.equal(Danglets.version, pkg.version);
});

test('the same API from require', () => {
  const cjs = createRequire(import.meta.url)('../dist/danglets.cjs');
  assert.deepEqual(Object.keys(cjs.Danglets).sort(), Object.keys(Danglets).sort());
  assert.equal(cjs.default, cjs.Danglets);
});

test('characters: built-in ones, ready-made looks and random', () => {
  for (const c of ['ninja', 'cat', 'robot', 'monkey', 'spider', 'pirate', 'wizard', 'random']) assert.ok(Danglets.characters.includes(c), c);
  assert.ok(Danglets.presets.length >= 10);
  assert.ok(Danglets.parts.hat.some((p) => p.id === 'crown'));
  const d = Danglets.randomDesign();
  assert.match(d.topCol, /^#[0-9a-f]{6}$/i);
});

test('a language of your own falls back to English for what it leaves out', () => {
  Danglets.addLanguage('xx', { lines: { any: ['Hola!'] }, hi: '¡Hola!', angry: 'Basta!' });
  const xx = Danglets.language('xx');
  assert.deepEqual(xx.lines.any, ['Hola!']);
  assert.ok(xx.lines.cat.length > 0, 'cat lines from English');
  assert.equal(xx.hi, '¡Hola!');
  assert.deepEqual(xx.angry, ['Basta!'], 'a lone line becomes a list');
  assert.equal(xx.remind.custom.done.length, Danglets.language('en').remind.custom.done.length);
  assert.throws(() => Danglets.setLanguage('nope'));
});

test('sounds: known names only', () => {
  assert.ok(Danglets.sounds.includes('boing'));
  assert.throws(() => Danglets.setSound('kaboom', 'x.mp3'));
  Danglets.setSound('pop', false);
  Danglets.setSound('pop', null);
});

test('without a page, adding a buddy only warns', () => {
  const warn = console.warn;
  let warned = false;
  console.warn = () => {
    warned = true;
  };
  try {
    const b = Danglets.add('cat');
    assert.equal(b.element, null);
    assert.ok(warned);
    assert.equal(Danglets.buddies.length, 0);
  } finally {
    console.warn = warn;
  }
});

test('reminder times', () => {
  const t0 = Date.now();
  const soon = Danglets.remind({ text: 'Tea', in: 5 });
  assert.ok(Math.abs(soon.next - (t0 + 5 * 60000)) < 2000);

  const every = Danglets.remind({ text: 'Water', every: 20 });
  assert.ok(Math.abs(every.next - (t0 + 20 * 60000)) < 2000);

  const daily = Danglets.remind({ text: 'Stand-up', at: '09:30', repeat: 'daily' });
  const n = daily.next;
  assert.equal(n.getHours(), 9);
  assert.equal(n.getMinutes(), 30);
  assert.ok(n - t0 > 0 && n - t0 <= 86400000);

  const weekdays = Danglets.remind({ text: 'Work', at: '08:00', repeat: 'weekdays' });
  assert.ok(weekdays.next.getDay() >= 1 && weekdays.next.getDay() <= 5);

  const days = Danglets.remind({ text: 'Gym', at: '18:00', repeat: ['sat', 'sun'] });
  assert.ok([0, 6].includes(days.next.getDay()));

  const date = new Date(t0 + 3 * 86400000);
  const once = Danglets.remind({ text: 'Party', at: date });
  assert.equal(+once.next, +date);

  assert.throws(() => Danglets.remind({ text: 'x', at: '25:00' }));
  assert.throws(() => Danglets.remind({ text: 'x', repeat: 'daily' }), /time of day/);
  assert.throws(() => Danglets.remind({ text: 'x', at: 'someday' }));

  for (const r of [soon, every, daily, weekdays, days, once]) r.cancel();
  assert.equal(soon.next, null);
});
