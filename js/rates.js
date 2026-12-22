/* Сеть: мировые курсы, ЦБ Узбекистана, история по дням */
import { cleanRates, parseCbu, addDays, EXTRA } from './core.js';

async function getJson(url, { ms = 8000, cache = 'no-cache' } = {}) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, { cache, signal: c.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

const NPM = v => `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${v}/v1/currencies/usd.min.json`;
const PAGES = v => `https://${v}.currency-api.pages.dev/v1/currencies/usd.min.json`;

/* Основной источник + металлы и крипта из второго; любой из двух подменяет другой при сбое */
export async function fetchWorld() {
  const [a, b] = await Promise.allSettled([
    getJson('https://open.er-api.com/v6/latest/USD').then(j => { if (j.result !== 'success') throw 0; return cleanRates(j.rates); }),
    getJson(NPM('latest')).catch(() => getJson(PAGES('latest'))).then(j => cleanRates(j.usd)),
  ]);
  const main = a.value, alt = b.value;
  if (!main?.EUR) return alt?.EUR ? { ...alt, USD: 1 } : null;
  if (alt) for (const c of EXTRA) if (alt[c]) main[c] = alt[c];
  return { ...main, USD: 1 };
}

const CBU = 'https://cbu.uz/oz/arkhiv-kursov-valyut/json/';
/* Напрямую у ЦБ, при сбое — через /api/cbu, где ответ хранится в кэше Vercel */
export async function fetchCbu(date) {
  for (const url of [date ? `${CBU}all/${date}/` : CBU, '/api/cbu' + (date ? '?date=' + date : '')]) {
    try {
      const cbu = parseCbu(await getJson(url, { ms: 7000 }));
      if (cbu) return cbu;
    } catch { /* следующий адрес */ }
  }
  return null;
}

/* Курсы банков. Если источник не подключён или недоступен, возвращает null и раздел не показывается. */
let banks = null, banksAt = 0;
export function fetchBanks() {
  if (!banks || Date.now() - banksAt > 5 * 60e3) {
    banksAt = Date.now();
    banks = getJson('/api/banks').then(j => (Array.isArray(j.banks) ? j.banks : null)).catch(() => null);
  }
  return banks;
}

/* ---------- история: курсы прошедших дней не меняются, поэтому кэшируем навсегда ---------- */
const mem = new Map(), HCACHE = 'fx-hist-1', MAX = 240;
const store = () => ('caches' in self ? caches.open(HCACHE).catch(() => null) : Promise.resolve(null));

export function fetchDay(date) {
  if (!mem.has(date)) {
    const p = loadDay(date);
    mem.set(date, p);
    p.catch(() => mem.delete(date));
  }
  return mem.get(date);
}
async function loadDay(date) {
  const c = await store(), key = './_hist/' + date;
  const hit = await c?.match(key);
  if (hit) return hit.json();
  const opt = { cache: 'default' };
  const j = await getJson(NPM(date), opt).catch(() => getJson(PAGES(date), opt));
  const rates = cleanRates(j.usd);
  rates.USD = 1;
  if (!rates.EUR) throw new Error('empty day');
  try {
    await c?.put(key, new Response(JSON.stringify(rates), { headers: { 'content-type': 'application/json' } }));
  } catch { /* нет места — работаем без кэша */ }
  return rates;
}
export async function trimHistory() {
  const c = await store(); if (!c) return;
  const keys = await c.keys();
  for (const k of keys.slice(0, Math.max(0, keys.length - MAX))) await c.delete(k);
}
/* Ближайший доступный день не позже date (в источнике бывают пропуски) */
export async function fetchDayBack(date, tries = 4) {
  let err;
  for (let i = 0; i < tries; i++) {
    const d = addDays(date, -i);
    try { return { date: d, rates: await fetchDay(d) }; } catch (e) { err = e; }
  }
  throw err;
}
/* Ряд для графика; пропущенные дни отбрасываются */
export async function fetchSeries(dates) {
  const out = [], queue = [...dates];
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (queue.length) {
      const date = queue.shift();
      try { out.push({ date, rates: await fetchDay(date) }); } catch { /* пропуск */ }
    }
  }));
  return out.sort((a, b) => (a.date < b.date ? -1 : 1));
}
