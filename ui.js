// Ortak küçük parçalar ve grafikler (kütüphanesiz SVG)
export const $ = (s) => document.querySelector(s);
export const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter((k) => k != null)); return n; };
export const button = (textContent, onclick, className = 'btn') => el('button', { type: 'button', textContent, onclick, className });

const whole = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 });
const cents = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const num = (n) => (Number.isInteger(n) ? whole : cents).format(n);
export const tl = (n) => num(n) + ' TL';
export const round = (n) => whole.format(Math.round(n)) + ' TL';
export const short = (n) => (n >= 1e6 ? (n / 1e6).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + ' mn' : n >= 1e4 ? (n / 1e3).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + ' bin' : whole.format(n));
export const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export const monthName = (ym) => `${MONTHS[ym.slice(5, 7) - 1]} ${ym.slice(0, 4)}`;

export function toast(msg, ...actions) {
  const t = $('#toast');
  t.replaceChildren(el('span', { textContent: msg }), ...actions.map(([name, fn]) => button(name, () => { t.classList.remove('show'); fn(); }, '')));
  t.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove('show'), actions.length ? 7000 : 2000 + msg.length * 40);
}

const svg = (tag, attrs = {}, text) => {
  const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (text != null) n.textContent = text;
  return n;
};
function ticks(max) {
  const raw = max / 3, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map((k) => k * p).find((s) => s >= raw);
  const out = [];
  for (let v = 0; v < max + step * 0.999; v += step) out.push(v);
  return out;
}

// Çerçeve: ızgara, alt etiketler, parmakla ya da ok tuşlarıyla gezilen seçim. Değer, grafiğin üstündeki satırda okunur.
function frame(host, { count, max, label, height = 170, start, onPick, xAt }) {
  const W = Math.max(260, host.clientWidth), H = height, L = 54, B = 22, T = 10, t = ticks(max || 1), top = t.at(-1);
  const x = xAt === 'band' ? (i) => L + ((i + 0.5) * (W - L)) / count : (i) => L + (i * (W - L - 8)) / Math.max(1, count - 1);
  const y = (v) => T + (1 - v / top) * (H - T - B);
  const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, tabindex: 0, role: 'group', 'aria-label': host.getAttribute('aria-label') || 'Grafik' });
  for (const v of t) root.append(svg('line', { x1: L, x2: W, y1: y(v), y2: y(v), class: 'grid' }), svg('text', { x: L - 6, y: y(v) + 4, 'text-anchor': 'end' }, short(v)));
  let last = -Infinity;
  for (let i = 0; i < count; i++) {
    const s = label(i);
    if (!s) continue;
    const half = s.length * 3.5, at = Math.min(W - half, Math.max(L + (xAt === 'band' ? 0 : half), x(i)));
    if (at - half < last + 8) continue;
    root.append(svg('text', { x: at, y: H - 5, 'text-anchor': 'middle' }, s));
    last = at + half;
  }
  let cur = start;
  const pick = (i) => { cur = Math.max(0, Math.min(count - 1, i)); onPick(cur); };
  const from = (e) => {
    const px = ((e.clientX - root.getBoundingClientRect().left) / root.getBoundingClientRect().width) * W;
    pick(xAt === 'band' ? Math.floor(((px - L) / (W - L)) * count) : Math.round(((px - L) / (W - L - 8)) * (count - 1)));
  };
  root.onpointerdown = from;
  root.onpointermove = (e) => { if (e.pointerType === 'mouse' || e.pressure > 0) from(e); };
  root.onkeydown = (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); pick(cur + d); } };
  host.replaceChildren(root);
  return { root, x, y, W, base: y(0), pick };
}

// rows: [{ value, label, name }]
export function columns(host, out, rows, start, fmt = tl) {
  const bars = [];
  const f = frame(host, {
    count: rows.length, max: Math.max(...rows.map((r) => r.value)), label: (i) => rows[i].label, start, xAt: 'band',
    onPick: (i) => { bars.forEach((b, n) => b.classList.toggle('on', n === i)); out.replaceChildren(el('b', { textContent: fmt(rows[i].value) }), ' ' + rows[i].name); },
  });
  const w = Math.max(2, Math.min(24, (f.W - 54) / rows.length - 2));
  rows.forEach((r, i) => {
    const h = f.base - f.y(r.value), k = Math.min(4, h, w / 2), x = f.x(i) - w / 2;
    const b = svg('path', { class: 'col', d: h > 0 ? `M${x} ${f.base}v${-(h - k)}q0 ${-k} ${k} ${-k}h${w - 2 * k}q${k} 0 ${k} ${k}v${h - k}z` : 'M0 0' });
    bars.push(b);
    f.root.append(b);
  });
  f.pick(start);
}

// series: [{ name, cls, values }], names: her noktanın adı
export function lines(host, out, { names, labels, series, fmt = round }) {
  const n = names.length, cross = svg('line', { class: 'cross', y1: 10 }), dots = series.map((s) => svg('circle', { r: 4.5, class: 'dot ' + s.cls }));
  const f = frame(host, {
    count: n, max: Math.max(...series.flatMap((s) => s.values)), label: (i) => labels[i], start: n - 1, height: 200,
    onPick: (i) => {
      cross.setAttribute('x1', f.x(i)); cross.setAttribute('x2', f.x(i));
      dots.forEach((d, k) => { d.setAttribute('cx', f.x(i)); d.setAttribute('cy', f.y(series[k].values[i])); });
      out.replaceChildren(el('span', { className: 'when', textContent: names[i] }), ...series.map((s) => el('span', { className: 'key ' + s.cls }, s.name + ' ', el('b', { textContent: fmt(s.values[i]) }))));
    },
  });
  cross.setAttribute('y2', f.base);
  f.root.append(cross);
  series.forEach((s, k) => {
    const d = s.values.map((v, i) => `${i ? 'L' : 'M'}${f.x(i).toFixed(1)} ${f.y(v).toFixed(1)}`).join('');
    if (!k) f.root.append(svg('path', { d: `${d}L${f.x(n - 1)} ${f.base}L${f.x(0)} ${f.base}z`, class: 'area ' + s.cls }));
    f.root.append(svg('path', { d, class: 'line ' + s.cls }));
  });
  f.root.append(...dots);
  f.pick(n - 1);
}
