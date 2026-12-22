/* Vercel Function: курсы покупки и продажи банков Узбекистана.
   Источник: AllRatesToday, нужен ключ в переменной окружения ALLRATES_API_KEY (платный тариф для публичного показа).
   Ключ остаётся на сервере, а кэш Vercel бережёт лимит запросов. */
const URL_ALL = 'https://allratestoday.com/api/v1/bank-rates/uz';
const CURRENCIES = ['USD', 'EUR', 'RUB', 'GBP', 'CHF', 'JPY', 'CNY', 'KZT'];
const MAX_AGE = 3 * 864e5;                       /* доска старше трёх дней (с учётом выходных) уже вводит в заблуждение */

/* Чужие данные проверяем: только известные валюты, положительные числа, правдоподобные к курсу ЦБ */
export function normalize(data, now = Date.now()) {
  const banks = [];
  for (const b of Array.isArray(data?.banks) ? data.banks : []) {
    const at = Date.parse(b?.captured_at);
    if (typeof b?.name !== 'string' || !(now - at <= MAX_AGE)) continue;
    const rates = {};
    for (const r of Array.isArray(b.rates) ? b.rates : []) {
      if (!CURRENCIES.includes(r?.ccy)) continue;
      const official = r.official > 0 ? r.official : null;
      const ok = v => typeof v === 'number' && v > 0 && (!official || Math.abs(v / official - 1) <= 0.2);
      const buy = ok(r.buy) ? r.buy : null, sell = ok(r.sell) ? r.sell : null;
      if (buy && sell && buy > sell) continue;
      if (buy || sell) rates[r.ccy] = [buy, sell];
    }
    if (Object.keys(rates).length) banks.push({ name: b.name.slice(0, 60), at: new Date(at).toISOString(), rates });
  }
  return banks;
}

export default async function handler(req, res) {
  const fail = (status, error) => { res.setHeader('Cache-Control', 'no-store'); return res.status(status).json({ error }); };
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.setHeader('Allow', 'GET, HEAD'); return fail(405, 'method_not_allowed'); }
  /* параметры не нужны, а каждый новый адрес обходил бы кэш и тратил лимит */
  if (Object.keys(req.query || {}).length) return fail(400, 'no_parameters');
  const key = process.env.ALLRATES_API_KEY;
  if (!key) return fail(503, 'not_configured');
  try {
    const r = await fetch(URL_ALL, { signal: AbortSignal.timeout(8000), headers: { authorization: 'Bearer ' + key } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const banks = normalize(await r.json());
    if (!banks.length) throw new Error('empty');
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=1800, stale-while-revalidate=1800');
    return res.status(200).json({ banks });
  } catch {
    return fail(502, 'upstream_unavailable');
  }
}
