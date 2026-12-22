/* Линейный график на SVG: одна серия, перекрестие, клавиатура */
import { ticks, fmt, fmtFixed } from './core.js';
import { fmtDate } from './i18n.js';

const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, text) => {
  const n = document.createElementNS(NS, tag);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  if (text !== undefined) n.textContent = text;
  return n;
};

/* points: [{date, value}], минимум две точки */
export function drawChart(host, points, { lang, label }) {
  const W = Math.max(260, host.clientWidth), H = Math.max(190, host.clientHeight);
  const values = points.map(p => p.value);
  const t = ticks(Math.min(...values), Math.max(...values), 3);
  const dec = Math.min(t.decimals, 8);
  const labels = t.values.map(v => fmtFixed(v, dec, lang));
  const left = 4, top = 12, bottom = 26;
  const right = 12 + Math.max(...labels.map(l => l.length)) * 7;
  const t0 = Date.parse(points[0].date), t1 = Date.parse(points.at(-1).date);
  const lo = t.values[0], hi = t.values.at(-1);
  const x = d => left + 5 + (Date.parse(d) - t0) / (t1 - t0) * (W - left - right - 10);
  const y = v => top + (hi - v) / (hi - lo) * (H - top - bottom);

  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', tabindex: 0, 'aria-label': label });
  t.values.forEach((v, i) => {
    svg.append(el('line', { class: 'grid', x1: left, x2: W - right, y1: y(v), y2: y(v) }),
      el('text', { class: 'tick', x: W, y: y(v) + 4, 'text-anchor': 'end' }, labels[i]));
  });
  const n = points.length;
  const span = [points[0], ...(n > 4 ? [points[Math.floor(n / 2)]] : []), points[n - 1]];
  span.forEach((p, i) => svg.append(el('text', {
    class: 'tick', y: H - 6, x: i === 0 ? left : x(p.date) + (i === span.length - 1 ? 5 : 0),
    'text-anchor': i === 0 ? 'start' : i === span.length - 1 ? 'end' : 'middle',
  }, fmtDate(p.date, lang, false))));

  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)} ${y(p.value).toFixed(1)}`).join('');
  svg.append(
    el('path', { class: 'area', d: `${line}L${x(points[n - 1].date)} ${H - bottom}L${x(points[0].date)} ${H - bottom}Z` }),
    el('path', { class: 'line', d: line }));
  const cross = el('line', { class: 'cross', y1: top, y2: H - bottom, visibility: 'hidden' });
  const dot = el('circle', { class: 'pt', r: 5 });
  svg.append(cross, dot);

  const tip = document.createElement('div'), b = document.createElement('b'), s = document.createElement('span');
  tip.className = 'tip'; tip.hidden = true; tip.append(b, s);

  let cur = n - 1;
  const rest = () => {
    cur = n - 1; tip.hidden = true; cross.setAttribute('visibility', 'hidden');
    dot.setAttribute('cx', x(points[cur].date)); dot.setAttribute('cy', y(points[cur].value));
  };
  const show = i => {
    cur = Math.max(0, Math.min(n - 1, i));
    const p = points[cur], px = x(p.date);
    b.textContent = fmt(p.value, lang); s.textContent = fmtDate(p.date, lang);
    cross.setAttribute('x1', px); cross.setAttribute('x2', px); cross.setAttribute('visibility', 'visible');
    dot.setAttribute('cx', px); dot.setAttribute('cy', y(p.value));
    tip.hidden = false;
    const w = tip.offsetWidth;
    tip.style.left = Math.max(0, Math.min(W - w, px - w / 2)) + 'px';
    tip.style.top = (y(p.value) > 76 ? y(p.value) - 62 : y(p.value) + 16) + 'px';
  };
  const near = e => {
    const px = e.clientX - svg.getBoundingClientRect().left;
    let best = 0;
    points.forEach((p, i) => { if (Math.abs(x(p.date) - px) < Math.abs(x(points[best].date) - px)) best = i; });
    show(best);
  };
  svg.addEventListener('pointerdown', near);
  svg.addEventListener('pointermove', near);
  svg.addEventListener('pointerleave', rest);
  svg.addEventListener('focus', () => { if (svg.matches(':focus-visible')) show(cur); });
  svg.addEventListener('blur', rest);
  svg.addEventListener('keydown', e => {
    const to = { ArrowLeft: cur - 1, ArrowRight: cur + 1, Home: 0, End: n - 1 }[e.key];
    if (to !== undefined) { e.preventDefault(); show(to); }
  });
  host.replaceChildren(svg, tip);
  rest();
}
