/* Чистая логика без DOM и сети: разбор сумм, калькулятор, формат чисел, курсы. Покрыта тестами (tests/). */

export const EXTRA = ['XAU', 'XAG', 'BTC', 'ETH'];
export const CODES = new Set((
  'AED AFN ALL AMD ANG AOA ARS AUD AWG AZN BAM BBD BDT BGN BHD BIF BMD BND BOB BRL BSD BTN BWP BYN BZD CAD CDF CHF CLP ' +
  'CNY COP CRC CUP CVE CZK DJF DKK DOP DZD EGP ERN ETB EUR FJD FKP GBP GEL GHS GIP GMD GNF GTQ GYD HKD HNL HTG HUF IDR ' +
  'ILS INR IQD IRR ISK JMD JOD JPY KES KGS KHR KMF KRW KWD KYD KZT LAK LBP LKR LRD LSL LYD MAD MDL MGA MKD MMK MNT MOP ' +
  'MRU MUR MVR MWK MXN MYR MZN NAD NGN NIO NOK NPR NZD OMR PAB PEN PGK PHP PKR PLN PYG QAR RON RSD RUB RWF SAR SBD SCR ' +
  'SDG SEK SGD SHP SLE SOS SRD SSP STN SYP SZL THB TJS TMT TND TOP TRY TTD TWD TZS UAH UGX USD UYU UZS VES VND VUV WST ' +
  'XAF XCD XOF XPF YER ZAR ZMW').split(' ').concat(EXTRA));

/* Оставляет только известные валюты с положительным числом: ответы API — недоверенные данные */
export function cleanRates(src) {
  const out = {};
  for (const k of Object.keys(src || {})) {
    const c = k.toUpperCase(), v = Number(src[k]);
    if (CODES.has(c) && v > 0 && Number.isFinite(v)) out[c] = v;
  }
  return out;
}

/* ---------- ввод ---------- */

/* "1 234,56", "1,234.56", "1.234,56", "1,234,567" → число. Одиночный разделитель считается десятичным. */
export function parseNumber(s) {
  s = String(s).replace(/[\s'’]/g, '');
  if (!/\d/.test(s) || /[^\d.,]/.test(s)) return NaN;
  const dots = s.split('.').length - 1, commas = s.split(',').length - 1;
  if (dots && commas) {
    const dec = s.lastIndexOf('.') > s.lastIndexOf(',') ? '.' : ',';
    s = s.split(dec === '.' ? ',' : '.').join('');
    if (s.split(dec).length > 2) return NaN;
    s = s.replace(dec, '.');
  } else if (dots > 1 || commas > 1) s = s.replace(/[.,]/g, '');
  else s = s.replace(',', '.');
  return Number(s);
}

export const isExpr = s => /[+−×÷%()]/.test(s);

/* Калькулятор: + − × ÷ ( ) и проценты в стиле обычного калькулятора (200+10% = 220). Без eval. */
export function evaluate(input) {
  const s = String(input).replace(/\s/g, '').replace(/\*/g, '×').replace(/\//g, '÷').replace(/-/g, '−')
    .replace(/[+−×÷(]+$/, '');
  if (!s) return NaN;
  const t = s.match(/[\d.,]+|[+−×÷()%]/g);
  if (!t || t.join('') !== s) return NaN;
  let i = 0;
  const atom = () => {
    if (t[i] === '−') { i++; const a = atom(); return { v: -a.v, pct: a.pct }; }
    let v;
    if (t[i] === '(') { i++; v = sum(); if (t[i] === ')') i++; else if (i < t.length) return { v: NaN }; }
    else v = parseNumber(t[i++] ?? '');
    let pct = false;
    while (t[i] === '%') { i++; v /= 100; pct = true; }
    return { v, pct };
  };
  const product = () => {
    const a = atom();
    while (t[i] === '×' || t[i] === '÷') {
      const op = t[i++], b = atom();
      a.v = op === '×' ? a.v * b.v : a.v / b.v; a.pct = false;
    }
    return a;
  };
  const sum = () => {
    let v = product().v;
    while (t[i] === '+' || t[i] === '−') {
      const sign = t[i++] === '+' ? 1 : -1, b = product();
      v += sign * (b.pct ? v * b.v : b.v);
    }
    return v;
  };
  const r = sum();
  return i === t.length && Number.isFinite(r) ? r : NaN;
}

/* Группировка разрядов на лету. Позиция курсора считается по значимым символам, поэтому он не прыгает. */
export function formatInput(raw, caret = raw.length) {
  const norm = s => s.replace(/\*/g, '×').replace(/\//g, '÷').replace(/[-–]/g, '−').replace(/[^\d.,+−×÷%()]/g, '');
  const clean = norm(raw).slice(0, 48);
  let before = Math.min(norm(raw.slice(0, caret)).length, clean.length);
  const text = clean.replace(/[\d.,]+/g, n => {
    const seps = n.match(/[.,]/g) || [];
    let int = n, frac = '';
    if (seps.length === 1) { const p = n.search(/[.,]/); int = n.slice(0, p); frac = n.slice(p); }
    else if (seps.length > 1) return n;             /* вставка вида 1,234.56 — разберёт parseNumber */
    return int.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + frac;
  });
  let pos = 0;
  while (before > 0 && pos < text.length) if (text[pos++] !== ' ') before--;
  return { text, caret: pos };
}

/* ---------- вывод ---------- */

const nf = new Map();
function numberFormat(key, opts) {
  if (!nf.has(key)) nf.set(key, new Intl.NumberFormat('en-US', opts));
  return nf.get(key);
}
/* Разряды всегда через пробел, дробная часть — по языку: так ввод и вывод однозначны */
const localize = (s, lang) => s.replace(/,/g, ' ').replace('.', lang === 'en' ? '.' : ',').replace('-', '−');

export function fmt(n, lang = 'ru') {
  if (!Number.isFinite(n)) return '';
  const a = Math.abs(n);
  if (a === 0) return '0';
  const f = a >= 1e9 ? numberFormat('d0', { maximumFractionDigits: 0 })
    : a >= 100 ? numberFormat('d2', { maximumFractionDigits: 2 })
    : a >= 1 ? numberFormat('d4', { maximumFractionDigits: 4 })
    : numberFormat('s4', { maximumSignificantDigits: 4 });
  return localize(f.format(n), lang);
}
export const fmtFixed = (n, d, lang = 'ru') =>
  localize(numberFormat('f' + d, { minimumFractionDigits: d, maximumFractionDigits: d }).format(n), lang);

/* ---------- курсы (единиц валюты за 1 USD) ---------- */

export const convert = (v, from, to, rates) => v / rates[from] * rates[to];

/* Ответ ЦБ: сумов за Nominal единиц, Diff — изменение к прошлому курсу. Возвращает текущие и предыдущие курсы к USD. */
export function parseCbu(arr) {
  if (!Array.isArray(arr)) return null;
  const num = x => Number(String(x).replace(',', '.'));
  const per = { UZS: 1 }, prev = { UZS: 1 };
  let date = '';
  for (const x of arr) {
    if (!x || !CODES.has(x.Ccy)) continue;
    const rate = num(x.Rate), diff = num(x.Diff), nominal = num(x.Nominal) || 1;
    if (!(rate > 0) || !(nominal > 0)) continue;
    per[x.Ccy] = rate / nominal;
    if (Number.isFinite(diff) && rate - diff > 0) prev[x.Ccy] = (rate - diff) / nominal;
    if (/^\d{2}\.\d{2}\.\d{4}$/.test(x.Date)) date = x.Date;
  }
  if (!per.USD) return null;
  const toUsd = p => { const o = {}; if (p.USD) for (const c in p) o[c] = p.USD / p[c]; return o; };
  return { rates: toUsd(per), prev: toUsd(prev), date };
}

/* Ответ, пришедший через сторонний прокси, принимаем, только если он близок к мировому курсу */
export function plausible(cbu, world, tolerance = 0.25) {
  if (!cbu || !world || !world.UZS) return false;
  const common = ['UZS', 'EUR', 'RUB', 'GBP', 'CNY', 'KZT', 'JPY'].filter(c => cbu.rates[c] && world[c]);
  return common.length >= 3 && common.every(c => Math.abs(cbu.rates[c] / world[c] - 1) <= tolerance);
}

export function pctChange(from, to, now, before) {
  if (!now?.[from] || !now?.[to] || !before?.[from] || !before?.[to]) return null;
  const p = (now[to] / now[from]) / (before[to] / before[from]) * 100 - 100;
  return Number.isFinite(p) ? p : null;
}

/* ---------- даты и график ---------- */

const DAY = 864e5;
export const isoDay = t => new Date(t).toISOString().slice(0, 10);
/* Сегодня по местному календарю пользователя */
export function today(now = new Date()) { return isoDay(now.getTime() - now.getTimezoneOffset() * 6e4); }
export const addDays = (iso, n) => isoDay(Date.parse(iso) + n * DAY);
export const HISTORY_START = '2024-03-02';

export const RANGES = { '7': 1, '30': 1, '90': 3, '365': 12 };
/* Даты для графика. Сетка привязана к эпохе, чтобы соседние дни переиспользовали кэш. */
export function sampleDates(last, days) {
  const step = RANGES[days] || 1, end = Date.parse(last) / DAY, out = [last];
  for (let d = Math.floor((end - 1) / step) * step; d >= end - days; d -= step) out.push(isoDay(d * DAY));
  return out.reverse().filter(d => d >= HISTORY_START);
}

/* Круглые деления оси */
export function ticks(min, max, count = 4) {
  if (min === max) { const pad = Math.abs(min) * 0.01 || 1; min -= pad; max += pad; }
  const raw = (max - min) / count, mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw * 0.999);
  const lo = Math.floor(min / step + 1e-9), hi = Math.ceil(max / step - 1e-9), values = [];
  for (let i = lo; i <= hi; i++) values.push(i * step);
  let decimals = 0;
  while (decimals < 10 && Math.abs(step * 10 ** decimals - Math.round(step * 10 ** decimals)) > 1e-6) decimals++;
  return { values, decimals };
}
