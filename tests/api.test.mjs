import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/cbu.mjs';

async function call(query = {}, upstream, method = 'GET') {
  const out = { headers: {}, url: null }, real = globalThis.fetch;
  globalThis.fetch = async u => { out.url = u; return upstream(); };
  const res = { setHeader: (k, v) => { out.headers[k] = v; }, status(s) { out.status = s; return this; }, json(b) { out.body = b; return this; } };
  try { await handler({ method, query }, res); } finally { globalThis.fetch = real; }
  return out;
}
const good = () => Response.json([{ Ccy: 'USD' }]);

test('сегодняшний курс', async () => {
  const r = await call({}, good);
  assert.equal(r.status, 200);
  assert.match(r.headers['Cache-Control'], /s-maxage=600/);
});
test('курс на дату', async () => {
  const r = await call({ date: '2025-03-01' }, good);
  assert.equal(r.url, 'https://cbu.uz/oz/arkhiv-kursov-valyut/json/all/2025-03-01/');
  assert.match(r.headers['Cache-Control'], /s-maxage=31536000/);
});
test('плохие даты не уходят в ЦБ', async () => {
  for (const date of ['../../x', '2025-02-30', '9999-01-01', '', ['2025-01-01']]) {
    const r = await call({ date }, good);
    assert.equal(r.status, 400); assert.equal(r.url, null);
  }
});
test('сбой ЦБ не кэшируется', async () => {
  for (const up of [() => new Response('<html>'), () => new Response('', { status: 500 }), () => { throw new Error('net'); }]) {
    const r = await call({}, up);
    assert.equal(r.status, 502); assert.equal(r.headers['Cache-Control'], 'no-store');
  }
});
test('только чтение', async () => assert.equal((await call({}, good, 'POST')).status, 405));
