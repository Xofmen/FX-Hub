/* Vercel Function: резервный путь к официальному курсу ЦБ Узбекистана.
   Приложение сначала обращается к cbu.uz напрямую; если он недоступен, выручает кэш Vercel. */
const BASE = 'https://cbu.uz/oz/arkhiv-kursov-valyut/json/';

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return res.status(405).json({ error: 'method_not_allowed' });
  }
  const date = req.query?.date;
  if (date !== undefined) {
    const t = typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? Date.parse(date) : NaN;
    /* +1 день: в Ташкенте новая дата наступает раньше, чем по UTC */
    if (Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== date || t > Date.now() + 864e5)
      return res.status(400).json({ error: 'bad_date' });
  }
  try {
    const r = await fetch(date ? `${BASE}all/${date}/` : BASE, {
      signal: AbortSignal.timeout(8000), headers: { accept: 'application/json' },
    });
    const data = r.ok ? await r.json() : null;
    if (!Array.isArray(data) || !data.length) throw new Error('unexpected response');
    const past = date && Date.parse(date) < Date.now() - 2 * 864e5;
    res.setHeader('Cache-Control', past
      ? 'public, max-age=86400, s-maxage=31536000'
      : 'public, max-age=0, s-maxage=600, stale-while-revalidate=86400');
    return res.status(200).json(data);
  } catch {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(502).json({ error: 'upstream_unavailable' });
  }
}
