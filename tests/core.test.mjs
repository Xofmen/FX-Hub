import test from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../js/core.js';

test('parseNumber понимает разные форматы вставки', () => {
  for (const [s, v] of [['1 234,56', 1234.56], ['1,234.56', 1234.56], ['1.234,56', 1234.56], ['1,234,567', 1234567], ['12\u00a0000', 12000], ['0,5', .5], ['.5', .5], ['5.', 5]])
    assert.equal(c.parseNumber(s), v, s);
  for (const s of ['', ',', 'abc', '1,2,3.4.5']) assert.ok(Number.isNaN(c.parseNumber(s)), s);
});

test('калькулятор', () => {
  for (const [s, v] of [['100+50×2', 200], ['(100+50)×2', 300], ['200+10%', 220], ['200−10%', 180], ['200×10%', 20], ['100+', 100], ['100+(', 100], ['10/4', 2.5], ['-5+8', 3], ['1 000×1,5', 1500], ['(2+3', 5], ['7', 7]])
    assert.equal(c.evaluate(s), v, s);
  for (const s of ['', '+', '1÷0', '2×+3', '5)', '1 2a']) assert.ok(Number.isNaN(c.evaluate(s)), s);
});

test('formatInput группирует разряды и держит курсор', () => {
  assert.deepEqual(c.formatInput('1234567'), { text: '1 234 567', caret: 9 });
  assert.deepEqual(c.formatInput('12934', 3), { text: '12 934', caret: 4 });
  assert.equal(c.formatInput('1000+2000,5').text, '1 000+2 000,5');
  assert.equal(c.formatInput('12abc').text, '12');
  assert.equal(c.evaluate(c.formatInput('1,234.56').text), 1234.56);
  assert.equal(c.formatInput('10*2-1').text, '10×2−1');
});

test('fmt', () => {
  assert.equal(c.fmt(12205.5226), '12 205,52');
  assert.equal(c.fmt(12205.5226, 'en'), '12 205.52');
  assert.equal(c.fmt(1.23456), '1,2346');
  assert.equal(c.fmt(0.0000819301), '0,00008193');
  assert.equal(c.fmt(1234567890.55), '1 234 567 891');
  assert.equal(c.fmt(0), '0');
  assert.equal(c.fmt(-5), '−5');
  assert.equal(c.fmt(Infinity), '');
});

const CBU = [
  { Ccy: 'USD', Rate: '12000.00', Diff: '100.00', Nominal: '1', Date: '22.12.2026' },
  { Ccy: 'EUR', Rate: '13200.00', Diff: '-50', Nominal: '1', Date: '22.12.2026' },
  { Ccy: 'IDR', Rate: '7.50', Diff: '0', Nominal: '10', Date: '22.12.2026' },
  { Ccy: '<img src=x onerror=alert(1)>', Rate: '1', Diff: '0', Nominal: '1', Date: 'x' },
];
test('parseCbu: номинал, прошлый курс и отсев чужих кодов', () => {
  const r = c.parseCbu(CBU);
  assert.equal(r.date, '22.12.2026');
  assert.equal(r.rates.UZS, 12000);
  assert.equal(r.rates.IDR, 16000);
  assert.equal(r.prev.UZS, 11900);
  assert.ok(Math.abs(c.convert(1, 'EUR', 'UZS', r.rates) - 13200) < 1e-6);
  assert.deepEqual(Object.keys(r.rates).sort(), ['EUR', 'IDR', 'USD', 'UZS']);
  assert.ok(Math.abs(c.pctChange('USD', 'UZS', r.rates, r.prev) - 100 / 119) < 1e-9);
  assert.equal(c.parseCbu([]), null);
  assert.equal(c.parseCbu({}), null);
});

test('plausible отсекает подменённый курс', () => {
  const world = { UZS: 12100, EUR: .91, RUB: 80, GBP: .8 }, ok = { rates: { UZS: 12000, EUR: .9, RUB: 80 } };
  assert.ok(c.plausible(ok, world));
  assert.ok(!c.plausible({ rates: { ...ok.rates, UZS: 1200 } }, world));
  assert.ok(!c.plausible(ok, null));
});

test('cleanRates', () => assert.deepEqual(c.cleanRates({ usd: 1, EUR: '0.9', RUB: -1, KZT: null, FOO: 5 }), { USD: 1, EUR: .9 }));

test('sampleDates', () => {
  for (const d of [7, 30, 90, 365]) {
    const s = c.sampleDates('2026-12-21', d);
    assert.equal(s.at(-1), '2026-12-21');
    assert.ok(s.length >= 8 && s.length <= 32, `${d}: ${s.length}`);
    assert.deepEqual(s, [...new Set(s)].sort());
  }
  assert.ok(c.sampleDates('2024-03-10', 30)[0] >= c.HISTORY_START);
});

test('ticks охватывают диапазон', () => {
  for (const [a, b] of [[11800, 12205], [.934, .9362], [5, 5], [.0000812, .0000853]]) {
    const { values } = c.ticks(a, b, 3);
    assert.ok(values[0] <= a * (1 + 1e-9) && values.at(-1) >= b * (1 - 1e-9) && values.length >= 2 && values.length <= 6, `${a}-${b}: ${values}`);
  }
});
