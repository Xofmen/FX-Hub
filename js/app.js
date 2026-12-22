import {
  CODES, EXTRA, cleanRates, evaluate, isExpr, formatInput, fmt, convert, pctChange,
  today, addDays, HISTORY_START, RANGES, sampleDates,
} from './core.js';
import { I18N, currencyName, matches, fmtDate } from './i18n.js';
import { fetchWorld, fetchCbu, fetchDayBack, fetchSeries, trimHistory, fetchBanks } from './rates.js';
import { drawChart } from './chart.js';

const $ = s => document.querySelector(s);
const REFRESH_MS = 10 * 60e3;         /* ЦБ и мировой источник обновляются раз в день — чаще опрашивать незачем */
const TOP = ['UZS','USD','EUR','RUB','KZT','GBP','CNY','TRY','AED','KRW','JPY','CHF','KGS','TJS','UAH','PLN','INR','XAU','BTC'];
const FLAGS = { EUR:'eu', XAF:'cm', XOF:'sn', XCD:'ag', XPF:'pf', ANG:'cw', XCG:'cw' };
const QUICK = [1, 100, 500, 1000, 10000];

/* ---------- состояние ---------- */
const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* приватный режим */ } };

const validList = l => Array.isArray(l) ? [...new Set(l.filter(c => CODES.has(c)))] : [];
let list = validList(load('list', []));
if (list.length < 2) list = ['USD', 'EUR', 'RUB', 'UZS'];
let active = list.includes(load('active')) ? load('active') : list[0];
let amount = Number.isFinite(load('amount')) ? load('amount') : 1;
let source = load('source') === 'market' ? 'market' : 'cbu';
let theme = ['light', 'dark'].includes(load('theme')) ? load('theme') : 'auto';
const nl = navigator.language || 'ru';
let lang = I18N[load('lang')] ? load('lang') : /^uz/i.test(nl) ? 'uz' : /^en/i.test(nl) ? 'en' : 'ru';

/* live — свежие данные, asOf — выбранный день; 'rates' — ключ прошлой версии приложения */
const live = { world: cleanRates(load('world') || load('rates')), prevDay: null, cbu: load('cbu', null), at: load('updated', 0) };
if (!live.cbu?.rates?.USD) live.cbu = null;
let asOf = null, net = 'load', cbuFailed = false;
let rates = {}, prev = null;
let pairTo = null, range = RANGES[load('range')] ? String(load('range')) : '30';

const T = k => I18N[lang][k];
const wide = matchMedia('(min-width:940px)');

function computeRates() {
  const d = asOf || live, cbu = source === 'cbu' ? d.cbu : null;
  rates = { ...d.world, ...cbu?.rates };
  /* Изменение считаем только внутри одного источника, иначе разница источников выглядит как скачок курса */
  prev = (from, to) => cbu?.rates[from] && cbu.rates[to] ? pctChange(from, to, cbu.rates, cbu.prev)
    : !asOf && live.prevDay ? pctChange(from, to, live.prevDay.now, live.prevDay.before) : null;
}
const known = c => rates[c] > 0;

/* ---------- мелочи интерфейса ---------- */
const icon = id => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS(s.namespaceURI, 'use');
  u.setAttribute('href', '#i-' + id); s.setAttribute('aria-hidden', 'true'); s.append(u); return s;
};
const h = (tag, props = {}, ...kids) => {
  const { data, ...rest } = props, n = Object.assign(document.createElement(tag), rest);
  Object.assign(n.dataset, data); n.append(...kids); return n;
};
function flag(c) {
  const f = h('span', { className: 'flag' }, c);
  if (!EXTRA.includes(c) && c !== 'XDR') {
    const img = h('img', { alt: '', loading: 'lazy', decoding: 'async' });
    img.onerror = () => img.remove();
    img.src = `flags/${(FLAGS[c] || c.slice(0, 2)).toLowerCase()}.svg`;
    f.append(img);
  }
  return f;
}
const who = c => h('span', { className: 'who' }, h('b', {}, c), h('span', {}, currencyName(c, lang)));

let toastTimer;
function toast(text, action, run) {
  const t = $('#toast'), b = t.querySelector('button');
  (document.querySelector('dialog[open]') || document.body).append(t);
  t.querySelector('span').textContent = text;
  b.hidden = !action; b.textContent = action || '';
  b.onclick = () => { t.hidden = true; run(); };
  t.hidden = true; void t.offsetWidth; t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, action ? 5000 : 1800);
}
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch { /* запасной путь ниже */ }
  const a = h('textarea', { value: t });
  (document.querySelector('dialog[open]') || document.body).append(a); a.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch { /* не поддерживается */ }
  a.remove(); return ok;
}
function segment(host, options, value, onPick) {
  host.replaceChildren(...options.map(([v, text]) => {
    const b = h('button', { type: 'button', textContent: text, onclick: () => {
      for (const x of host.children) x.setAttribute('aria-pressed', x === b);
      onPick(v);
    } });
    b.setAttribute('aria-pressed', v === value);
    return b;
  }));
}

/* ---------- список валют ---------- */
const row = c => $(`.row[data-c="${c}"]`);

function render() {
  $('#rows').replaceChildren(...list.map(c => {
    const pick = h('button', { type: 'button', className: 'pick', title: T('details'), onclick: () => openDetail(c) }, flag(c), who(c));
    const inp = h('input', { type: 'text', inputMode: 'decimal', placeholder: '0', autocomplete: 'off' });
    inp.setAttribute('aria-label', `${T('amount')}, ${c}`);
    const val = h('div', { className: 'val' }, inp, h('div', { className: 'sub' }));
    val.onclick = e => { if (e.target !== inp) inp.focus(); };
    bindInput(inp, c);
    const grip = h('button', { type: 'button', className: 'grip' }, icon('grip'));
    grip.setAttribute('aria-label', `${T('move')}: ${c}`);
    const del = h('button', { type: 'button', className: 'del', onclick: () => removeCurrency(c) }, icon('minus'));
    del.setAttribute('aria-label', `${T('del')}: ${c}`);
    const r = h('li', { className: 'row', data: { c } }, grip, pick, val, del);
    bindDrag(grip, r);
    return r;
  }));
  fill();
}

function subLine(c, sub) {
  sub.replaceChildren();
  if (!known(c)) { sub.textContent = rates.USD ? T('noRate') : ''; return; }
  if (c === active || !known(active)) return;
  /* 1 сум = 0,00008193 USD нечитаемо — показываем обратный курс */
  const one = convert(1, active, c, rates), flip = one < 0.01;
  sub.append(flip ? `1 ${c} = ${fmt(1 / one, lang)}` : `1 ${active} = ${fmt(one, lang)}`);
  const p = flip ? prev(c, active) : prev(active, c);
  if (p !== null && Math.abs(p) >= 0.005) {
    const s = delta(p); s.title = T('sinceDay');
    sub.append(' ', s);
  }
}
const delta = p => h('span', { className: p > 0 ? 'up' : 'dn' }, `${p > 0 ? '▲' : '▼'} ${fmt(Math.abs(Number(p.toFixed(2))), lang)}%`);

const fit = inp => {
  inp.classList.toggle('m', inp.value.length > 11 && inp.value.length <= 15);
  inp.classList.toggle('s', inp.value.length > 15);
  inp.classList.toggle('xs', inp.value.length > 18);
};
function fill() {
  for (const r of document.querySelectorAll('.row')) {
    const c = r.dataset.c, inp = r.querySelector('input'), sub = r.querySelector('.sub');
    r.classList.toggle('active', c === active);
    r.classList.toggle('sel', c === pairTo && c !== active);
    subLine(c, sub);
    if (document.activeElement === inp) {
      if (isExpr(inp.value) && Number.isFinite(amount)) sub.textContent = '= ' + fmt(amount, lang);
    } else {
      inp.value = c === active ? fmt(amount, lang)
        : known(c) && known(active) ? fmt(convert(amount, active, c, rates), lang) : '';
    }
    fit(inp);
  }
  paintDetailHead();
}

function activate(c) {
  if (c === active) return;
  if (known(c) && known(active) && Number.isFinite(amount)) amount = convert(amount, active, c, rates);
  if (pairTo === c) pairTo = active;
  active = c;
  save('active', c); save('amount', amount);
}

let lastGood = amount;
function bindInput(inp, c) {
  inp.addEventListener('focus', () => {
    activate(c); lastGood = amount;
    inp.value = fmt(amount, lang); inp.select();
    fill(); drawStrip(); syncChart();
  });
  inp.addEventListener('input', () => {
    const f = formatInput(inp.value, inp.selectionStart ?? undefined);
    inp.value = f.text; inp.setSelectionRange(f.caret, f.caret);
    amount = f.text ? evaluate(f.text) : 0;
    if (Number.isFinite(amount)) save('amount', amount);
    fill();
  });
  inp.addEventListener('blur', () => {
    /* пустое или незаконченное поле возвращает прежнюю сумму */
    if (!inp.value || !Number.isFinite(amount)) { amount = lastGood; save('amount', amount); }
    requestAnimationFrame(() => { fill(); drawStrip(); });
  });
  inp.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === 'Escape') inp.blur(); });
}

/* Полоса над списком: быстрые суммы, а во время ввода — операции калькулятора */
const focusedInput = () => document.activeElement?.closest?.('.val') && document.activeElement.tagName === 'INPUT' ? document.activeElement : null;
function drawStrip() {
  const on = !!focusedInput(), strip = $('#strip');
  if (strip.dataset.on === String(on) && strip.dataset.lang === lang) return;
  Object.assign(strip.dataset, { on, lang });
  strip.classList.toggle('ops', on);
  strip.replaceChildren(...(on ? ['+', '−', '×', '÷', '%', 'C'] : QUICK).map(v => {
    const b = h('button', { type: 'button' });
    b.textContent = on ? v : fmt(v, lang);
    if (v === 'C') b.setAttribute('aria-label', T('clear'));
    b.onpointerdown = e => { if (on) e.preventDefault(); };    /* не отдаём фокус поля */
    b.onclick = () => {
      const inp = focusedInput();
      if (!on) { amount = lastGood = v; save('amount', v); fill(); return; }
      if (!inp) return;
      if (v === 'C') inp.value = '';
      else {
        /* после фокуса сумма выделена целиком: операция должна продолжить её, а не стереть */
        const end = inp.selectionEnd, start = inp.selectionStart === 0 && end === inp.value.length ? end : inp.selectionStart;
        const replaceOp = v !== '%' && v !== '−' && /[+−×÷]$/.test(inp.value.slice(0, start)) ? 1 : 0;
        inp.setRangeText(v, start - replaceOp, end, 'end');
      }
      inp.dispatchEvent(new Event('input'));
    };
    return b;
  }));
}

/* ---------- изменение списка ---------- */
function setList(next) {
  list = next; save('list', list);
  if (!list.includes(active)) activate(list[0]);
  if (!list.includes(pairTo) || pairTo === active) pairTo = null;
  render(); syncChart();
}
function removeCurrency(c) {
  if (list.length <= 2) return toast(T('min2'));
  const before = [...list], was = active, sum = amount;
  setList(list.filter(x => x !== c));
  toast(`${T('removed')}: ${c}`, T('undo'), () => {
    active = was; amount = sum; save('active', active); save('amount', amount);
    setList(before); if ($('#dlgAdd').open) drawList();
  });
}
function setEdit(on) {
  document.activeElement?.blur();
  document.body.classList.toggle('edit', on);
}
function bindDrag(grip, r) {
  const box = $('#rows'), scroller = $('#scroll');
  grip.addEventListener('keydown', e => {
    const d = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (!d) return;
    e.preventDefault();
    const i = list.indexOf(r.dataset.c), j = i + d; if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]]; save('list', list); render();
    row(list[j]).querySelector('.grip').focus();
  });
  grip.addEventListener('pointerdown', e => {
    if (e.button || box.querySelector('.drag')) return;
    e.preventDefault(); grip.setPointerCapture(e.pointerId);
    const rect = r.getBoundingClientRect(), off = e.clientY - rect.top;
    const ph = h('li', { className: 'ph' }); ph.style.height = rect.height + 'px';
    r.after(ph); r.classList.add('drag');
    Object.assign(r.style, { width: rect.width + 'px', left: rect.left + 'px', top: rect.top + 'px' });
    let y = e.clientY, raf;
    const loop = () => {
      const s = scroller.getBoundingClientRect(), z = 56;
      if (y < s.top + z) scroller.scrollTop -= Math.ceil((s.top + z - y) / 5);
      else if (y > s.bottom - z) scroller.scrollTop += Math.ceil((y - s.bottom + z) / 5);
      r.style.top = y - off + 'px';
      const mid = y - off + rect.height / 2;
      const next = [...box.querySelectorAll('.row:not(.drag)')].find(x => { const b = x.getBoundingClientRect(); return mid < b.top + b.height / 2; });
      if (next ? ph.nextElementSibling !== next : box.lastElementChild !== ph) box.insertBefore(ph, next || null);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const move = ev => { y = ev.clientY; };
    const end = () => {
      cancelAnimationFrame(raf);
      grip.removeEventListener('pointermove', move);
      grip.removeEventListener('lostpointercapture', end);
      r.classList.remove('drag'); r.removeAttribute('style'); ph.replaceWith(r);
      list = [...box.querySelectorAll('.row')].map(x => x.dataset.c); save('list', list);
    };
    grip.addEventListener('pointermove', move);
    grip.addEventListener('lostpointercapture', end);
  });
}

/* ---------- окна ---------- */
function openDlg(id) { const d = $(id); if (!d.open) d.showModal(); return d; }
for (const d of document.querySelectorAll('dialog')) {
  d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
  d.addEventListener('close', () => { const t = $('#toast'); if (d.contains(t)) { t.hidden = true; document.body.append(t); } });
  /* смахивание вниз за шапку */
  let y0 = null, dy = 0;
  d.addEventListener('pointerdown', e => {
    if (wide.matches || e.target.closest('button') || !e.target.closest('.sheet-head,.d-head')) return;
    y0 = e.clientY; dy = 0; d.setPointerCapture(e.pointerId);
  });
  d.addEventListener('pointermove', e => { if (y0 !== null) { dy = Math.max(0, e.clientY - y0); d.style.transform = `translateY(${dy}px)`; } });
  d.addEventListener('lostpointercapture', () => { if (y0 === null) return; y0 = null; d.style.transform = ''; if (dy > 90) d.close(); });
}

function drawList() {
  const q = $('#q').value.trim(), rank = c => { const i = TOP.indexOf(c); return i < 0 ? 99 : i; };
  const codes = Object.keys(rates).filter(c => CODES.has(c) && (!q || matches(c, q)))
    .sort((a, b) => rank(a) - rank(b) || (a < b ? -1 : 1));
  $('#list').replaceChildren(...(codes.length ? codes.map(c => {
    const it = h('button', { type: 'button', className: 'item' }, flag(c), who(c), h('span', { className: 'box' }, icon('check')));
    it.setAttribute('aria-pressed', list.includes(c));
    it.onclick = () => {
      if (list.includes(c)) removeCurrency(c); else setList([...list, c]);
      it.setAttribute('aria-pressed', list.includes(c));
    };
    return it;
  }) : [h('p', { className: 'empty' }, rates.USD ? T('empty') : T('none'))]));
}

/* ---------- пара и график ---------- */
const quote = () => pairTo && pairTo !== active ? pairTo : list.find(c => c !== active);
/* Дорогую валюту ставим слева: «1 USD = 12 205 сум», а не «1 сум = 0,00008 USD» */
let flipped = false;
function pair() {
  let a = active, b = quote();
  if (known(a) && known(b) && rates[a] > rates[b]) [a, b] = [b, a];
  return flipped ? [b, a] : [a, b];
}
function openDetail(c) {
  if (document.body.classList.contains('edit')) return;
  pairTo = c === active ? quote() : c; flipped = false;
  if (!wide.matches) openDlg('#dlgDetail');
  fill(); syncChart();
}
function paintDetailHead() {
  const [a, b] = pair(), ok = known(a) && known(b);
  $('#dPair').textContent = `${a} / ${b}`;
  $('#dRate').replaceChildren(h('small', {}, `1 ${a} =`), ' ', ok ? fmt(convert(1, a, b, rates), lang) : '—', ' ', h('small', {}, b));
  const p = ok ? prev(a, b) : null;
  $('#dSub').replaceChildren(...(p !== null && Math.abs(p) >= 0.005 ? [delta(p), ' ', T('sinceDay')] : []));
  const q = quote(), v = known(q) && known(active) ? convert(amount, active, q, rates) : NaN;
  $('#dCopyT').textContent = Number.isFinite(v) ? `${T('copy')} ${fmt(v, lang)} ${q}` : T('copy');
  $('#dCopy').disabled = !Number.isFinite(v);
  paintBanks();
  $('#dCopy').onclick = async () => {
    const t = fmt(v, lang).replace(/\s/g, '').replace('−', '-');
    if (await copyText(t)) toast(`${T('copied')}: ${t}`);
  };
}

/* Банки: только для пары с сумом и только для сегодняшнего курса */
let banks = null, bankSide = 'buy', bankAll = false;
function paintBanks() {
  const [a, b] = pair(), c = a === 'UZS' ? b : b === 'UZS' ? a : null;
  const host = $('#banks');
  if (!c || !banks || asOf) { host.hidden = true; return; }
  if (!banks.some(x => x.rates[c])) { host.hidden = true; return; }
  host.hidden = false;
  /* «Купить валюту» — это цена продажи банка: чем ниже, тем лучше */
  const i = bankSide === 'buy' ? 1 : 0;
  const offers = banks.filter(x => x.rates[c]?.[i]).map(x => ({ name: x.name, at: x.at, rate: x.rates[c][i] }))
    .sort((x, y) => (bankSide === 'buy' ? x.rate - y.rate : y.rate - x.rate) || (x.name < y.name ? -1 : 1));
  for (const n of $('#bSide').children) n.textContent = `${T(n.dataset.side === 'buy' ? 'bBuy' : 'bSell')} ${c}`;
  const shown = bankAll ? offers : offers.slice(0, 5);
  $('#bList').replaceChildren(...(offers.length ? shown.map(o => {
    /* сумма сделки: если вводят валюту — сколько это в сумах, если сумы — сколько валюты */
    const total = !(amount > 0) ? '' : active === c ? `${fmt(amount * o.rate, lang)} UZS` : active === 'UZS' ? `${fmt(amount / o.rate, lang)} ${c}` : '';
    const when = new Date(o.at);
    return h('li', {},
      h('span', { className: 'who' }, h('b', {}, o.name), h('span', {}, `${fmtDate(today(when), lang, false)}, ${when.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}`)),
      h('span', { className: 'price' }, h('b', {}, fmt(o.rate, lang)), h('span', {}, total)));
  }) : [h('li', { className: 'note' }, T('bNone'))]));
  $('#bMore').hidden = offers.length <= 5;
  $('#bMore').textContent = bankAll ? T('bLess') : `${T('bAll')} (${offers.length})`;
}
async function loadBanks() {
  const next = await fetchBanks();
  if (next !== banks) { banks = next; paintBanks(); }
}

const detailVisible = () => wide.matches || $('#dlgDetail').open;
let chartKey = '', chartData = null, chartReq = 0;
async function syncChart(force) {
  if (!detailVisible()) return;
  loadBanks();
  const [a, b] = pair(), last = addDays(today(), -1), key = [a, b, range, last].join();
  if (key === chartKey && !force) return;
  chartKey = key;
  const req = ++chartReq, host = $('#chart');
  host.classList.add('busy');
  if (!host.firstChild) host.replaceChildren(h('p', { className: 'msg' }, T('chartLoad')));
  const days = await fetchSeries(sampleDates(last, Number(range)));
  if (req !== chartReq) return;                 /* пользователь уже выбрал другое */
  host.classList.remove('busy');
  const points = days.filter(d => d.rates[a] && d.rates[b]).map(d => ({ date: d.date, value: d.rates[b] / d.rates[a] }));
  chartData = points.length > 1 ? { a, b, points } : null;
  if (!chartData) chartKey = '';
  paintChart();
}
function paintChart() {
  const host = $('#chart');
  $('#dStats').hidden = $('#dTable').hidden = $('#dNote').hidden = !chartData;
  if (!chartData) {
    host.replaceChildren(h('p', { className: 'msg' }, T('chartFail'), h('br'), h('button', { type: 'button', className: 'link', onclick: () => { host.replaceChildren(); syncChart(true); } }, T('retry'))));
    return;
  }
  const { a, b, points } = chartData, vs = points.map(p => p.value);
  drawChart(host, points, { lang, label: `${a} / ${b}, ${T('r' + range)}: ${T('min')} ${fmt(Math.min(...vs), lang)}, ${T('max')} ${fmt(Math.max(...vs), lang)}` });
  const ch = vs.at(-1) / vs[0] * 100 - 100;
  const stat = (k, v) => h('div', {}, h('dt', {}, T(k)), h('dd', {}, v));
  $('#dStats').replaceChildren(
    stat('change', Math.abs(ch) < 0.005 ? '0%' : delta(ch)), stat('avg', fmt(vs.reduce((s, v) => s + v, 0) / vs.length, lang)),
    stat('min', fmt(Math.min(...vs), lang)), stat('max', fmt(Math.max(...vs), lang)));
  const tr = (tag, x, y) => h('tr', {}, h(tag, {}, x), h(tag, {}, y));
  $('#dTableBody').replaceChildren(h('table', {},
    h('thead', {}, tr('th', T('day'), T('rate'))),
    h('tbody', {}, ...[...points].reverse().map(p => tr('td', fmtDate(p.date, lang), fmt(p.value, lang))))));
}
/* На широком экране подробности живут в боковой панели, на телефоне — в шторке */
function placeDetail() {
  if (wide.matches && $('#dlgDetail').open) $('#dlgDetail').close();
  (wide.matches ? $('#dock') : $('#detailHost')).append($('#detail'));
  syncChart();
}
async function share() {
  const q = new URLSearchParams({ from: active, amount: String(Number(amount.toPrecision(12))), to: [quote(), ...list.filter(c => c !== active && c !== quote())].join(',') });
  if (asOf) q.set('date', asOf.date);
  const url = `${location.origin}${location.pathname}?${q}`;
  const text = `${fmt(amount, lang)} ${active} = ${fmt(convert(amount, active, quote(), rates), lang)} ${quote()}`;
  if (navigator.share) { try { await navigator.share({ text, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  if (await copyText(`${text}\n${url}`)) toast(T('linkCopied'));
}
/* Открытие по ссылке ?from=USD&amount=100&to=UZS,EUR&date=2026-01-15 */
function readLink() {
  const q = new URLSearchParams(location.search), from = q.get('from')?.toUpperCase();
  if (!CODES.has(from)) return null;
  const to = validList((q.get('to') || '').toUpperCase().split(',')).slice(0, 20).filter(c => c !== from), v = Number(q.get('amount'));
  list = [...new Set([...list, from, ...to])]; active = from; pairTo = to[0] || null;
  if (q.has('amount') && Number.isFinite(v) && Math.abs(v) < 1e15) amount = lastGood = v;
  save('list', list); save('active', active); save('amount', amount);
  history.replaceState(null, '', location.pathname);
  return q.get('date');
}

/* ---------- обновление курсов ---------- */
let busy = false;
async function update() {
  if (busy) return; busy = true;
  $('#refresh').classList.add('spin');
  try {
    const world = fetchWorld().catch(() => null);
    const [w, cbu] = await Promise.all([world, fetchCbu()]);
    cbuFailed = !cbu;
    if (w || cbu) {
      if (w) live.world = w;
      if (cbu) live.cbu = cbu;
      live.at = Date.now(); net = 'on';
      save('world', live.world); save('cbu', live.cbu); save('updated', live.at);
      localStorage.removeItem('rates'); localStorage.removeItem('snap');
    } else net = 'off';
  } finally { busy = false; $('#refresh').classList.remove('spin'); }
  refreshUi();
  if (net === 'on') loadPrevDay();
}
/* Дневное изменение для валют, которых нет у ЦБ, и для рыночного режима: два соседних дня одного источника */
async function loadPrevDay() {
  if (live.prevDay?.day === today()) return;
  try {
    const now = await fetchDayBack(addDays(today(), -1)), before = await fetchDayBack(addDays(now.date, -1));
    live.prevDay = { day: today(), now: now.rates, before: before.rates };
    refreshUi(); trimHistory();
  } catch { /* без стрелок изменения */ }
}
function refreshUi() {
  computeRates(); fill(); stat(); syncChart();
  if ($('#dlgAdd').open && !$('#list .item')) drawList();
}
function stat() {
  const dot = $('#dot'); let t;
  if (net === 'off') {
    t = live.at ? `${T('offline')} ${fmtDate(today(new Date(live.at)), lang)}, ${new Date(live.at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}` : T('none');
  } else if (net === 'load') t = T('load');
  else if (source === 'market') t = T('market');
  /* при сбое ЦБ остаётся последний официальный курс — его дата видна в статусе */
  else if (live.cbu) t = `${T('cbu')}, ${live.cbu.date}`;
  else t = T('cbuDown');
  dot.className = 'dot' + (net === 'off' || (source === 'cbu' && cbuFailed && net === 'on') ? ' off' : net === 'on' ? ' on' : '');
  $('#stat').textContent = t;
  $('#asof').hidden = !asOf;
  $('#status').hidden = !!asOf && net !== 'off';
  if (asOf) $('#asofText').textContent = `${T('rateOn')} ${fmtDate(asOf.date, lang)}, ${source === 'cbu' ? (asOf.cbu ? T('cbu') : T('cbuDown')) : T('market')}`;
}

let dateReq = 0;
async function showDate(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < HISTORY_START || date > today()) return toast(T('dateFail'));
  const req = ++dateReq;
  $('#refresh').classList.add('spin');
  const world = fetchDayBack(date).then(x => x.rates).catch(() => null);
  const [w, cbu] = await Promise.all([world, fetchCbu(date)]);
  if (!busy) $('#refresh').classList.remove('spin');
  if (req !== dateReq) return;
  if (!w && !(cbu && source === 'cbu')) return toast(T('dateFail'));
  asOf = { date, world: w || {}, cbu };
  refreshUi();
}

/* ---------- язык, тема, установка ---------- */
function applyLang() {
  document.documentElement.lang = lang; document.title = T('title');
  for (const n of document.querySelectorAll('[data-t]')) n.textContent = T(n.dataset.t);
  for (const n of document.querySelectorAll('[data-l]')) { n.setAttribute('aria-label', T(n.dataset.l)); n.title = T(n.dataset.l); }
  $('#q').placeholder = T('search'); $('#q').setAttribute('aria-label', T('all'));
  $('#dateInput').setAttribute('aria-label', T('day'));
  segment($('#setSource'), [['cbu', T('s_cbu')], ['market', T('s_market')]], source, v => { source = v; save('source', v); refreshUi(); });
  segment($('#setLang'), [['ru', 'Русский'], ['uz', 'O‘zbekcha'], ['en', 'English']], lang, v => { lang = v; save('lang', v); applyLang(); });
  segment($('#setTheme'), [['auto', T('t_auto')], ['light', T('t_light')], ['dark', T('t_dark')]], theme, v => { theme = v; save('theme', v === 'auto' ? null : v); applyTheme(); });
  segment($('#bSide'), [['buy', T('bBuy')], ['sell', T('bSell')]], bankSide, v => { bankSide = v; paintBanks(); });
  [...$('#bSide').children].forEach((n, i) => { n.dataset.side = i ? 'sell' : 'buy'; });
  segment($('#dRange'), Object.keys(RANGES).map(r => [r, T('r' + r)]), range, v => { range = v; save('range', v); syncChart(); });
  const t = today();
  $('#datePresets').replaceChildren(...[['d_yest', addDays(t, -1)], ['d_month', t.slice(0, 8) + '01'], ['d_year', addDays(t, -365)]]
    .map(([k, d]) => h('button', { type: 'button', onclick: () => { $('#dateInput').value = d; } }, T(k))));
  instText(); render(); stat(); drawStrip();
  if (chartData && detailVisible()) paintChart();
}
function applyTheme() {
  if (theme === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = theme;
  $('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
}
let deferred = null;
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const installed = () => navigator.standalone || matchMedia('(display-mode: standalone)').matches;
function instText() {
  $('#instD').textContent = deferred ? T('inst_d') : T('inst_ios');
  $('#instB').hidden = !deferred;
  $('#setInst').hidden = installed() || !(deferred || isIOS);
}
function offerInstall(force) {
  if (installed() || !(deferred || isIOS) || (!force && Date.now() - load('instX', 0) < 7 * 864e5)) return;
  instText(); $('#inst').hidden = false;
}
async function install() {
  if (!deferred) return;
  const d = deferred; deferred = null; $('#inst').hidden = true;
  d.prompt(); await d.userChoice.catch(() => {}); instText();
}

/* ---------- события ---------- */
$('#refresh').onclick = () => update();
$('#edit').onclick = () => setEdit(true);
$('#done').onclick = () => setEdit(false);
$('#settings').onclick = () => openDlg('#dlgSettings');
$('#add').onclick = () => { $('#q').value = ''; drawList(); openDlg('#dlgAdd'); $('#list').scrollTop = 0; if (!matchMedia('(hover:hover)').matches) document.activeElement?.blur(); };
$('#q').oninput = drawList;
$('#dateBtn').onclick = () => {
  const i = $('#dateInput'); i.min = HISTORY_START; i.max = today(); i.value = asOf?.date || addDays(today(), -1);
  openDlg('#dlgDate');
};
$('#dateForm').onsubmit = e => { e.preventDefault(); $('#dlgDate').close(); showDate($('#dateInput').value); };
$('#asofBack').onclick = () => { dateReq++; asOf = null; refreshUi(); };
$('#dSwap').onclick = () => { flipped = !flipped; paintDetailHead(); syncChart(); };
$('#dShare').onclick = share;
$('#bMore').onclick = () => { bankAll = !bankAll; paintBanks(); };
$('#setInst').onclick = () => { $('#dlgSettings').close(); if (deferred) install(); else offerInstall(true); };
$('#instB').onclick = install;
$('#instX').onclick = () => { save('instX', Date.now()); $('#inst').hidden = true; };
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; instText(); setTimeout(offerInstall, 2500); });
addEventListener('appinstalled', () => { deferred = null; $('#inst').hidden = true; instText(); });
if (isIOS) setTimeout(offerInstall, 2500);

const stale = () => { if (!document.hidden && (net !== 'on' || Date.now() - live.at > REFRESH_MS)) update(); };
setInterval(stale, 60e3);
document.addEventListener('visibilitychange', stale);
addEventListener('online', () => update());
addEventListener('offline', () => { net = 'off'; stat(); });
wide.addEventListener('change', placeDetail);
matchMedia('(prefers-color-scheme:light)').addEventListener('change', applyTheme);
let resizeRaf;
new ResizeObserver(() => { cancelAnimationFrame(resizeRaf); resizeRaf = requestAnimationFrame(() => { if (chartData && $('#chart').clientWidth) paintChart(); }); }).observe($('#detail'));

/* Экранная клавиатура: сжимаем приложение до видимой области (iOS не меняет dvh) */
const vv = window.visualViewport;
if (vv) {
  const full = {};
  vv.addEventListener('resize', () => {
    if (vv.scale > 1.01) return;
    const w = Math.round(vv.width); full[w] = Math.max(full[w] || 0, innerHeight, vv.height);
    const open = full[w] - vv.height > 140 && matchMedia('(pointer:coarse)').matches;
    document.documentElement.style.setProperty('--vvh', open ? vv.height + 'px' : '');
    document.body.classList.toggle('kbd', open);
    if (open) focusedInput()?.closest('.row').scrollIntoView({ block: 'nearest' });
  });
}

/* ---------- запуск ---------- */
const linkDate = readLink();
computeRates(); applyTheme(); applyLang(); placeDetail(); update();
if (linkDate) showDate(linkDate);
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
