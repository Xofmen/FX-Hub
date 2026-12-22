import test from 'node:test';
import assert from 'node:assert/strict';
import handler, { normalize } from '../api/banks.mjs';

const now = Date.parse('2026-12-22T06:00:00Z');
const bank = (name, rates, captured_at = '2026-12-22T04:00:00Z') => ({ name, captured_at, rates });
const usd = (buy, sell) => ({ ccy: 'USD', buy, sell, official: 12100 });

test('normalize отсеивает мусор и устаревшее', () => {
  const out = normalize({ banks: [
    bank('A', [usd(12040, 12110), { ccy: 'XXX', buy: 1, sell: 2 }]),
    bank('Только продаёт', [usd(null, 12150)]),
    bank('Старый', [usd(12040, 12110)], '2026-12-07T00:00:00Z'),
    bank('Перепутаны', [usd(12200, 12100)]),
    bank('Бред', [usd(1204, 121100)]),
    { captured_at: '2026-12-22T04:00:00Z', rates: [usd(1, 2)] },
  ] }, now);
  assert.deepEqual(out.map(b => [b.name, b.rates]), [['A', { USD: [12040, 12110] }], ['Только продаёт', { USD: [null, 12150] }]]);
  assert.deepEqual(normalize({}, now), []);
});

async function call(query = {}, key, upstream) {
  const out = { headers: {}, auth: null }, real = globalThis.fetch;
  if (key) process.env.ALLRATES_API_KEY = key; else delete process.env.ALLRATES_API_KEY;
  globalThis.fetch = async (u, o) => { out.auth = o.headers.authorization; return upstream(); };
  const res = { setHeader: (k, v) => { out.headers[k] = v; }, status(s) { out.status = s; return this; }, json(b) { out.body = b; return this; } };
  try { await handler({ method: 'GET', query }, res); } finally { globalThis.fetch = real; delete process.env.ALLRATES_API_KEY; }
  return out;
}
const good = () => Response.json({ banks: [bank('A', [usd(12040, 12110)], new Date().toISOString())] });

test('без ключа функция выключена', async () => {
  const r = await call({}, null, good);
  assert.equal(r.status, 503); assert.equal(r.auth, null); assert.equal(r.headers['Cache-Control'], 'no-store');
});
test('с ключом отдаёт банки и кэширует', async () => {
  const r = await call({}, 'k', good);
  assert.equal(r.status, 200); assert.equal(r.auth, 'Bearer k'); assert.equal(r.body.banks.length, 1);
  assert.match(r.headers['Cache-Control'], /s-maxage=1800/);
  assert.ok(!JSON.stringify(r.body).includes('Bearer'));
});
test('параметры не тратят лимит', async () => assert.equal((await call({ x: '1' }, 'k', good)).auth, null));
test('сбой источника не кэшируется', async () => {
  const r = await call({}, 'k', () => new Response('', { status: 401 }));
  assert.equal(r.status, 502); assert.equal(r.headers['Cache-Control'], 'no-store');
});
