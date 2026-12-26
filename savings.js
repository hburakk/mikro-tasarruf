// Birikim sayfası: ileriye dönük getiri hesabı ve "geçmişte alsaydım"
import { SERIES, ORAN } from './data.js';
import { project, buyPast, monthIndex, monthAt, NET, yearly, LAST_CPI, LAST_PRICE } from './finance.js';
import { literal, iso } from './parse.js';
import { items, sum } from './store.js';
import { prices } from './live.js';
import { $, el, button, num, round, monthName, MONTHS, lines } from './ui.js';

// ad, birim (faizde ve endekste birim yok)
const ASSETS = { altin: ['Gram altın', 'gram'], gumus: ['Gümüş', 'gram'], dolar: ['Dolar', 'dolar'], euro: ['Euro', 'euro'], bist: ['BIST 100'], konut: ['Konut'], faiz: ['Katılım/Faiz'] };
const lastYear = Math.round((SERIES.tufe.at(-1) / SERIES.tufe.at(-13) - 1) * 1000) / 10;
let v = { mode: 'ileri', start: 0, add: 1000, net: null, months: 60, raise: 0, asset: 'altin', every: true, amount: 2000, from: null };
try { v = { ...v, ...JSON.parse(localStorage.getItem('mt-hesap')) }; } catch { /* varsayılanlar */ }
if (!(v.asset in ASSETS)) v.asset = 'faiz';
const save = () => localStorage.setItem('mt-hesap', JSON.stringify(v));

export function saveUp(amount) { v.mode = 'ileri'; v.add = amount; v.start = 0; save(); }

// iPhone'da düğmeye basınca yazı kutusu odakta kalır; önce kapat ki form yenilensin
function redraw() { document.activeElement?.blur(); save(); renderSavings(); }

const thisMonth = () => monthIndex(iso(new Date()).slice(0, 7));
const signed = (n) => (n < 0 ? '−' : '') + round(Math.abs(n));
const pct = (n) => '%' + n.toLocaleString('tr-TR', { maximumFractionDigits: 1 });
const units = (n) => n.toLocaleString('tr-TR', { maximumFractionDigits: 2 });

const duration = (n) => [Math.floor(n / 12) && `${Math.floor(n / 12)} yıl`, n % 12 && `${n % 12} ay`].filter(Boolean).join(' ');

// Yazarken form yeniden kurulmaz; düğme ve seçimler bu işlevlerle güncel tutulur
let syncs = [];
function field(name, { get, set, max, min = 0, whole = false, empty = 0 }) {
  const show = () => (Number.isInteger(get()) ? num(get()) : String(get()).replace('.', ','));
  const i = el('input', { inputMode: whole ? 'numeric' : 'decimal', value: show() });
  i.oninput = () => {
    const n = i.value.trim() ? literal(i.value) : empty, ok = n === null || (n >= min && n <= max && (!whole || Number.isInteger(n)));
    i.setAttribute('aria-invalid', !ok);
    if (ok) { set(n); save(); result(); }
  };
  i.onblur = () => { i.value = show(); i.removeAttribute('aria-invalid'); };
  i.onfocus = () => i.select();
  syncs.push(() => { if (document.activeElement !== i) i.value = show(); });
  return el('label', { className: 'field' }, name, i);
}
const bind = (key) => ({ get: () => v[key], set: (n) => { v[key] = n; } });
const options = (list, isOn, pick) => el('div', { className: 'opts' }, ...list.map(([k, name]) => {
  const b = button(name, () => { pick(k); redraw(); }, '');
  syncs.push(() => { b.classList.toggle('on', isOn(k)); b.setAttribute('aria-pressed', isOn(k)); });
  return b;
}));

const startMonth = (end) => Math.max(0, Math.min(v.from ? monthIndex(v.from) : end - 36, end - 1));

export function renderSavings() {
  // Yazı yazılırken formu yeniden kurma, yalnızca sonucu tazele
  if ($('#calc').contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return result();
  $('#mode').replaceChildren(...[['ileri', 'Biriktirsem'], ['gecmis', 'Geçmişte alsaydım']].map(([k, n]) => {
    const b = button(n, () => { v.mode = k; redraw(); }, v.mode === k ? 'on' : '');
    b.setAttribute('aria-pressed', v.mode === k);
    return b;
  }));
  const mine = items().filter((i) => i.cat === 'birikim'), total = sum(mine);
  $('#saved').replaceChildren(...(total && v.mode === 'ileri' ? [el('p', { className: 'say' }, `Bugüne kadar ${round(total)} birikim kaydettin.`), button('Bu parayla başlat', () => { v.start = Math.round(total); redraw(); }, 'btn wide')] : []));
  $('#calc').onsubmit = (e) => { e.preventDefault(); document.activeElement.blur(); };
  syncs = [];
  if (v.mode === 'ileri') {
    const reset = button(`TCMB oranına dön (${pct(NET)})`, () => { v.net = null; redraw(); }, '');
    syncs.push(() => { reset.hidden = v.net === null || v.net === NET; });
    $('#calc').replaceChildren(
      el('div', { className: 'two' }, field('Her ay (TL)', { ...bind('add'), max: 1e9 }), field('Elimde olan (TL)', { ...bind('start'), max: 1e12 })),
      field('Katılım/Faiz, yıllık net (%)', { get: () => v.net ?? NET, set: (n) => { v.net = n; }, max: 500, empty: null }),
      el('div', { className: 'rate' }, `TCMB ortalaması: brüt ${pct(ORAN.faiz)}, stopaj ${pct(ORAN.stopaj)}, net ${pct(NET)} (${new Date(ORAN.hafta + 'T12:00').toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })} haftası). `, reset),
      el('h3', { textContent: 'Ne kadar süre?' }), options([[12, '1 yıl'], [36, '3 yıl'], [60, '5 yıl'], [120, '10 yıl'], [240, '20 yıl']], (k) => v.months === k, (k) => { v.months = k; }),
      el('div', { className: 'two' }, field('Kaç ay?', { ...bind('months'), min: 1, max: 600, whole: true, empty: NaN }), field('Her yıl artış (%)', { ...bind('raise'), max: 500 })));
  } else {
    const end = thisMonth(), year = () => monthAt(startMonth(end)).slice(0, 4), mon = () => +monthAt(startMonth(end)).slice(5);
    const set = (y, m) => { v.from = monthAt(Math.max(0, Math.min(monthIndex(`${y}-${String(m).padStart(2, '0')}`), end - 1))); redraw(); };
    const sel = (name, list, value, on) => { const s = el('select', {}, ...list.map(([k, t]) => el('option', { value: k, textContent: t }))); syncs.push(() => { s.value = value(); }); s.onchange = () => on(s.value); return el('label', { className: 'field' }, name, s); };
    $('#calc').replaceChildren(
      el('h3', { textContent: 'Ne alsaydım?' }), options(Object.entries(ASSETS).map(([k, [n]]) => [k, n]), (k) => v.asset === k, (k) => { v.asset = k; }),
      el('h3', { textContent: 'Nasıl?' }), options([[true, 'Her ay'], [false, 'Tek seferde']], (k) => v.every === k, (k) => { v.every = k; }),
      field(v.every ? 'Her ay (TL)' : 'Tutar (TL)', { ...bind('amount'), max: 1e12 }),
      el('h3', { textContent: 'Ne zamandan beri?' }), options([[12, '1 yıl'], [36, '3 yıl'], [60, '5 yıl'], [120, '10 yıl']].filter(([k]) => end - k >= 0), (k) => end - startMonth(end) === k, (k) => { v.from = monthAt(end - k); }),
      field(v.every ? 'Kaç aydır biriktiriyorsun?' : 'Kaç ay önce?', { get: () => end - startMonth(end), set: (n) => { v.from = monthAt(end - n); }, min: 1, max: end, whole: true, empty: NaN }),
      el('div', { className: 'two' },
        sel('Başladığın ay', MONTHS.map((n, k) => [k + 1, n]), mon, (m) => set(year(), m)),
        sel('Yıl', Array.from({ length: +monthAt(end).slice(0, 4) - 2014 }, (_, k) => [2015 + k, 2015 + k]), year, (y) => set(y, mon()))));
  }
  result();
}

const facts = (rows) => el('dl', {}, ...rows.map(([a, b]) => el('div', {}, el('dt', { textContent: a }), el('dd', { textContent: b }))));
const table = (title, head, rows) => el('details', {}, el('summary', { textContent: title }), el('table', {}, el('thead', {}, el('tr', {}, ...head.map((h) => el('th', { textContent: h })))), el('tbody', {}, ...rows.map((r) => el('tr', {}, ...r.map((c) => el('td', { textContent: c })))))));

function result() { syncs.forEach((f) => f()); v.mode === 'ileri' ? forward() : past(); }

function forward() {
  const n = v.months, step = n <= 12 ? 3 : n <= 24 ? 6 : n <= 60 ? 12 : n <= 120 ? 24 : Math.ceil(n / 60) * 12;
  const run = project({ start: v.start, add: v.add, raise: v.raise, rate: yearly(v.net ?? NET), inflation: lastYear, months: n }), e = run.at(-1), gain = e.total - e.paid;
  $('#plot').hidden = !e.total;
  $('#result').replaceChildren(
    el('p', { textContent: `${duration(n)} sonra` }), el('p', { className: 'big', textContent: round(e.total) }),
    facts([['Cebinden çıkan', round(e.paid)], ['Getiri', round(gain)], ['Bugünün parasıyla değeri', round(e.real)]]));
  if (e.total) lines($('#line'), $('#lineOut'), {
    names: run.map((_, i) => (i ? `${duration(i)} sonra` : 'Bugün')),
    labels: run.map((_, i) => (i % step ? '' : !i ? 'Bugün' : n <= 24 ? `${i}. ay` : `${i / 12}. yıl`)),
    series: [{ name: 'Birikim', cls: 'c1', values: run.map((r) => r.total) }, { name: 'Cebinden çıkan', cls: 'c2', values: run.map((r) => r.paid) }],
  });
  $('#more').replaceChildren(
    table('Yıl yıl tablo', ['Süre', 'Yatan', 'Toplam', 'Bugünkü değeri'], run.map((r, i) => [i, r]).filter(([i]) => i && (i % 12 === 0 || i === n)).map(([i, r]) => [duration(i), round(r.paid), round(r.total), round(r.real)])),
    el('p', { className: 'fine', textContent: `1 aylık hesap her ay yenilenir, kazanç ana paraya eklenir. Bankan farklı oran veriyorsa stopaj düşülmüş hâlini kutuya yaz. Katılım hesabında kâr payı önceden garanti edilmez. Bugünün parasıyla değer, enflasyon ${pct(lastYear)} (${monthName(LAST_CPI)}) kalırsa geçerlidir. Bugünkü oranın yıllarca sürmesi beklenmez; uzun sürelerde sonuç fazla iyimser olabilir. Yatırım tavsiyesi değildir.` }));
}

function past() {
  const live = prices(), end = thisMonth(), from = startMonth(end), name = ASSETS[v.asset], base = { amount: v.amount, every: v.every, from, end };
  const run = buyPast({ ...base, key: v.asset, live: live[v.asset] }), e = run.at(-1), diff = e.value - e.paid;
  const tufe = buyPast({ ...base, key: 'tufe' }).at(-1).value;
  const verb = v.asset === 'faiz' ? 'yatırsaydın' : v.asset === 'konut' ? 'ile konut alsaydın' : 'ile alsaydın';
  $('#plot').hidden = !e.paid;
  const when = monthName(monthAt(from));
  $('#result').replaceChildren(
    el('p', { textContent: v.every ? `${when} ayından beri her ay ${round(v.amount)} ${verb}, bugün` : `${when} ayında ${round(v.amount)} ${verb}, bugün` }),
    el('p', { className: 'big', textContent: round(e.value) }),
    facts([...(name[1] ? [['Biriken', `${units(e.units)} ${name[1]}`]] : []), ['Cebinden çıkan', round(e.paid)], [diff < 0 ? 'Zarar' : 'Kazanç', e.paid ? `${signed(diff)} (%${Math.round((diff / e.paid) * 100)})` : round(0)], ['Enflasyona göre', `${round(Math.abs(e.value - tufe))} ${e.value < tufe ? 'geride' : 'önde'}`]]));
  if (!e.paid) return $('#more').replaceChildren();
  const step = Math.max(1, Math.ceil((end - from) / 5));
  lines($('#line'), $('#lineOut'), {
    names: run.map((r) => monthName(monthAt(r.i))),
    labels: run.map((r, k) => (k % step ? '' : `${MONTHS[monthAt(r.i).slice(5) - 1].slice(0, 3)} ${monthAt(r.i).slice(2, 4)}`)),
    series: [{ name: 'Değeri', cls: 'c1', values: run.map((r) => r.value) }, { name: 'Cebinden çıkan', cls: 'c2', values: run.map((r) => r.paid) }],
  });
  const same = [...Object.entries(ASSETS).map(([k, [n]]) => [n, buyPast({ ...base, key: k, live: live[k] }).at(-1).value]), ['Enflasyon kadar artsa', tufe], ['Yastık altında TL', e.paid]];
  const gap = end - monthIndex(LAST_PRICE);
  $('#more').replaceChildren(
    el('h2', { textContent: 'Aynı parayla ne olurdu?' }),
    el('div', { className: 'card' }, facts(same.sort((a, b) => b[1] - a[1]).map(([n, x]) => [n, round(x)]))),
    table('Yıl yıl tablo', ['Ay', 'Yatan', ...(name[1] ? [name[1][0].toLocaleUpperCase('tr') + name[1].slice(1)] : []), 'Değeri'], run.filter((_, k) => k % 12 === 0 || k === run.length - 1).map((r) => [monthName(monthAt(r.i)), round(r.paid), ...(name[1] ? [units(r.units)] : []), round(r.value)])),
    el('p', { className: 'fine', textContent: note(live, gap) }));
}

function note(live, gap) {
  const at = live.at ? new Date(live.at).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : `${monthName(live.month)}, güncel fiyat alınamadı`;
  const [title, unit] = ASSETS[v.asset], out = [];
  if (v.asset === 'faiz') out.push('O ayların TCMB ortalama mevduat faiziyle hesaplanır; katılım kâr payı biraz farklı olabilir. 1 aylık hesap her ay yenilenir, stopaj düşülür, kazanç ana paraya eklenir.');
  else if (v.asset === 'konut') out.push(`Paran Türkiye geneli konut fiyatları kadar artsaydı ne olurdu, onu gösterir (TCMB Konut Fiyat Endeksi, ${monthName(monthAt(SERIES.konut.length - 1))} ayına kadar). Şehre göre çok değişir. Kira geliri, tapu masrafı ve vergiler dâhil değildir.`);
  else out.push(unit ? `Bugünkü fiyat: 1 ${unit}${unit === 'gram' ? (v.asset === 'altin' ? ' altın' : ' gümüş') : ''} ${units(live[v.asset])} TL (${at}).` : `${title} bugün ${units(live.bist)} puan (${at}). Temettüler dâhil değildir.`, 'Geçmiş aylar aylık ortalama fiyattır.');
  if (gap > 1) out.push(`${monthName(LAST_PRICE)} sonrası yaklaşıktır.`);
  if (unit === 'gram') out.push('İşçilik ve alış satış farkı dâhil değildir; Kapalıçarşı fiyatı birkaç puan oynayabilir.');
  out.push(`Enflasyon TÜİK verisidir, ${monthName(LAST_CPI)} ayına kadar. Yatırım tavsiyesi değildir.`);
  return out.join(' ');
}
