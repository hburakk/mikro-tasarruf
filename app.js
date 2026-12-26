import { parse, literal, fold, iso } from './parse.js';
import { settings, saveSettings, items, put, remove, learn, removeCat, uid, catList, catName, isSpend, sum, tripName, addTrip, removeTrip, backup, restore, csv } from './store.js';
import { $, el, button, num, tl, round, monthName, MONTHS, toast, columns } from './ui.js';
import { canListen, listen, stop, cancel } from './voice.js';
import { prices, refresh } from './live.js';
import { renderSavings, saveUp } from './savings.js';

const today = () => iso(new Date());
let month = today().slice(0, 7), page = 'home', openTrip = '', openCat = null, openedOn = today();
const shift = (ym, n) => iso(new Date(+ym.slice(0, 4), ym.slice(5) - 1 + n, 1)).slice(0, 7);
const inMonth = (ym) => items().filter((i) => i.date.startsWith(ym));
const newest = (a, b) => (a.date === b.date ? (a.id < b.id ? 1 : -1) : a.date < b.date ? 1 : -1);
const daysIn = (ym) => new Date(+ym.slice(0, 4), +ym.slice(5), 0).getDate();

// ---- Üst bölüm ----
function renderTop() {
  $('#top').classList.toggle('slim', page === 'savings' || page === 'trip');
  $('#title').textContent = page === 'trip' ? tripName(openTrip) : 'Birikim';
  const now = today(), current = month === now.slice(0, 7), spent = inMonth(month).filter(isSpend), total = sum(spent);
  $('#month').textContent = monthName(month);
  $('#next').disabled = current;
  $('#total').replaceChildren(num(total), el('small', { textContent: 'TL' }));
  $('#sub').textContent = current ? `Bugün ${tl(sum(spent.filter((i) => i.date === now)))}` : `Günde ortalama ${round(total / daysIn(month))}`;
  const box = $('#limit');
  box.hidden = !settings.limit;
  if (settings.limit) {
    const left = settings.limit - total, days = daysIn(month) - now.slice(8) + 1;
    box.firstElementChild.value = Math.min(1, total / settings.limit);
    box.lastElementChild.textContent = left < 0 ? `Sınırı ${round(-left)} aştın` : `Sınıra ${round(left)} kaldı` + (current ? `, günde ${round(left / days)}` : '');
  }
}

// ---- Harcamalar ----
function dayName(d) {
  const now = new Date();
  if (d === iso(now)) return 'Bugün';
  if (d === iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1))) return 'Dün';
  return new Date(d + 'T12:00').toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', ...(d.slice(0, 4) === iso(now).slice(0, 4) ? { weekday: 'long' } : { year: 'numeric' }) });
}
function row(i, sub = [catName(i.cat), page !== 'trip' && tripName(i.trip)].filter(Boolean).join(', ')) {
  return el('li', {}, el('button', { type: 'button', className: 'row', onclick: () => openEdit(i) },
    el('div', {}, el('b', { textContent: i.note || catName(i.cat) }), el('span', { className: 'muted', textContent: sub })),
    el('span', { className: 'amt' + (i.cat === 'gelir' ? ' plus' : ''), textContent: (i.cat === 'gelir' ? '+' : '') + tl(i.amount) })));
}
function dayList(list) {
  const days = Map.groupBy ? Map.groupBy(list, (i) => i.date) : list.reduce((m, i) => m.set(i.date, [...(m.get(i.date) ?? []), i]), new Map());
  return [...days].flatMap(([d, l]) => {
    const s = sum(l.filter(isSpend));
    return [el('div', { className: 'day' }, el('span', { textContent: dayName(d) }), el('span', { textContent: s ? tl(s) : '' })), el('ul', { className: 'rows' }, ...l.map((i) => row(i)))];
  });
}
function renderHome() {
  const list = inMonth(month).sort(newest);
  $('#list').replaceChildren(...dayList(list));
  if (!list.length) $('#list').append(el('div', { className: 'card empty' },
    items().length ? el('p', { textContent: `${monthName(month)} için kayıt yok.` }) : el('p', {}, 'Mikrofona dokun ve söyle: ', el('q', { textContent: 'Markette 450 lira, kahveye 85 lira' })),
    items().length ? null : el('p', { className: 'muted', textContent: 'Tutarı, tarihi ve kategoriyi kendisi ayırır. “Dün taksi 200 lira” da diyebilirsin.' })));

  // Son 90 günde en az iki kez girilenler, son tutarıyla tek dokunuşta eklenir
  const since = iso(new Date(Date.now() - 90 * 864e5)), seen = new Map();
  for (const i of items().filter((x) => x.note && isSpend(x) && x.date >= since).sort(newest)) {
    const k = fold(i.note), g = seen.get(k);
    g ? g.n++ : seen.set(k, { ...i, n: 1 });
  }
  $('#quick').replaceChildren(...[...seen.values()].filter((g) => g.n > 1).sort((a, b) => b.n - a.n).slice(0, 8).map((g) =>
    el('button', { type: 'button', onclick: () => commit([{ amount: g.amount, note: g.note, cat: g.cat, date: today() }]) }, g.note, el('span', { textContent: tl(g.amount) }))));
  renderTrips(list);
}

function commit(entries, trip = target()) {
  const added = entries.map((e) => ({ id: uid(), ...e, ...(trip && { trip }) }));
  try { put(added); } catch { return toast('Kaydedilemedi, telefonun hafızası dolu olabilir.'); }
  navigator.storage?.persist?.();
  month = added[0].date.slice(0, 7);
  render();
  const one = added.length === 1 && added[0];
  toast((one ? `${one.note || catName(one.cat)} ${tl(one.amount)}` : `${added.length} kayıt, ${tl(sum(added))}`) + (trip ? `, ${tripName(trip)}` : ''),
    ...(one ? [['Düzelt', () => openEdit(one)]] : []), ['Geri al', () => { remove(added.map((i) => i.id)); render(); }]);
}

// ---- Gruplar: seyahat, düğün, tadilat… ----
let cameFrom = 'home';
// Grup sayfasındayken o gruba, değilse açık bırakılan gruba yazılır
const target = () => (page === 'trip' ? openTrip : settings.trip);
const span = (l) => {
  if (!l.length) return '';
  const d = l.map((i) => i.date).sort(), show = (x, o) => new Date(x + 'T12:00').toLocaleDateString('tr-TR', o), full = { day: 'numeric', month: 'long', year: 'numeric' };
  return d[0] === d.at(-1) ? show(d[0], full) : `${show(d[0], d[0].slice(0, 4) === d.at(-1).slice(0, 4) ? { day: 'numeric', month: 'long' } : full)} - ${show(d.at(-1), full)}`;
};
const tripTotals = () => Object.keys(settings.trips).map((k) => { const l = items().filter((i) => i.trip === k).sort(newest); return { k, l, total: sum(l.filter(isSpend)) }; })
  .sort((a, b) => ((b.l[0]?.date ?? '9') > (a.l[0]?.date ?? '9') ? 1 : -1));
function askTrip(old = '') {
  const name = prompt('Grubun adı (örneğin Kapadokya gezisi)', old)?.trim().slice(0, 40);
  return name || null;
}
function tripSelect(s, value = '') {
  const fill = (v) => {
    s.replaceChildren(...[['', 'Yok'], ...tripTotals().map(({ k }) => [k, tripName(k)]), ['+', '+ Yeni grup']].map(([k, t]) => el('option', { value: k, textContent: t })));
    s.value = v;
  };
  let last = tripName(value) ? value : '';
  fill(last);
  s.onchange = () => {
    if (s.value === '+') { const name = askTrip(); if (name) last = addTrip(name); fill(last); } else last = s.value;
  };
}
function setActive(k) { settings.trip = k; saveSettings(); render(); }
function renderTrips(list) {
  const seen = new Set(list.map((i) => i.trip));
  $('#trips').replaceChildren(...tripTotals().filter((g) => seen.has(g.k) || !g.l.length || g.k === settings.trip).map((g) =>
    el('button', { type: 'button', className: g.k === settings.trip ? 'on' : '', onclick: () => showTrip(g.k) }, tripName(g.k), el('span', { textContent: round(g.total) }))),
  button('+ Seyahat / grup', () => { const name = askTrip(); if (name) { settings.trip = addTrip(name); saveSettings(); showTrip(settings.trip); } }, 'new'));
  $('#active').hidden = !settings.trip;
  if (settings.trip) $('#active').replaceChildren(el('span', {}, 'Yeni harcamalar ', el('b', { textContent: tripName(settings.trip) }), ' grubuna yazılıyor.'), button('Bitir', () => setActive('')));
}
function showTrip(k) {
  openTrip = k;
  cameFrom = page === 'trip' ? cameFrom : page;
  history.pushState(null, '');
  go('trip');
}
function renderTrip() {
  const k = openTrip, list = items().filter((i) => i.trip === k).sort(newest), spent = list.filter(isSpend), total = sum(spent), cats = group(spent, (i) => i.cat), days = new Set(spent.map((i) => i.date)).size, on = settings.trip === k;
  $('#trip').replaceChildren(
    button(cameFrom === 'charts' ? '‹ Grafikler' : '‹ Harcamalar', () => history.back(), 'pill'),
    el('p', { className: 'big', textContent: round(total) }),
    el('p', { className: 'muted', textContent: list.length ? `${span(list)}, ${list.length} kayıt${days > 1 ? `, harcama yapılan günlerde ortalama ${round(total / days)}` : ''}` : 'Henüz kayıt yok. Aşağıdan yaz ya da mikrofona dokunup söyle.' }),
    el('div', { className: 'card' }, el('p', { textContent: on ? 'Açık: sen bitirene kadar bütün yeni harcamalar bu gruba yazılır.' : 'Kapalı: bu gruba yalnızca bu sayfadan eklediklerin yazılır.' }),
      button(on ? 'Bitir' : 'Yeni harcamaları buraya yaz', () => setActive(on ? '' : k), 'btn wide')),
    ...(cats.length ? [el('h2', { textContent: 'Neye harcadın?' }), el('div', { className: 'card' }, ...cats.map((c) => el('div', { className: 'hrow' },
      el('span', {}, el('span', {}, el('span', { textContent: catName(c.k) }), el('i', { textContent: `%${Math.round((c.total / total) * 100)}` })), el('span', { textContent: round(c.total) })), hbar(c.total / cats[0].total))))] : []),
    ...dayList(list),
    el('div', { className: 'actions' },
      button('Grubu sil', () => { if (confirm(`“${tripName(k)}” grubu silinsin mi? Harcamaların silinmez, yalnızca gruptan çıkar.`)) { removeTrip(k); history.back(); } }, 'btn danger'),
      button('Adını değiştir', () => {
        const name = askTrip(tripName(k));
        if (!name) return;
        if (Object.entries(settings.trips).some(([x, n]) => x !== k && fold(n) === fold(name))) return toast('Bu adda bir grup zaten var.');
        settings.trips[k] = name; saveSettings(); render();
      })));
}

// ---- Ekleme penceresi ----
const chosen = new Map(); // not -> elle seçilen kategori
let found = [], listening = false;
const read = () => parse($('#text').value, { learned: settings.learned, custom: settings.cats }).map(({ cur, ...e }) => {
  if (cur !== 'TL') Object.assign(e, { note: `${e.note} (${num(e.amount)} ${cur})`.trim(), amount: Math.round(e.amount * prices()[cur] * 100) / 100 });
  return { ...e, cat: chosen.get(e.note) ?? e.cat };
});
const catSelect = (value, onchange) => {
  const s = el('select', { ariaLabel: 'Kategori' }, ...Object.entries(catList()).map(([v, t]) => el('option', { value: v, textContent: t })));
  s.value = value;
  s.onchange = () => onchange(s.value);
  return s;
};
function preview() {
  found = read();
  $('#preview').replaceChildren(...found.map((e) => el('li', {},
    el('b', {}, e.note || 'Notsuz', e.date === today() ? null : el('span', { textContent: dayName(e.date) })),
    el('span', { className: 'amt', textContent: tl(e.amount) }),
    catSelect(e.cat, (v) => { e.cat = v; chosen.set(e.note, v); learn(e.note, v); }))));
  $('#addSave').disabled = !found.length;
}
const hint = (s) => { $('#hint').textContent = s; };
function micState(on) {
  listening = on;
  $('#micAgain').classList.toggle('live', on);
  $('#micAgain span').textContent = on ? 'Bitir' : 'Konuş';
}
function speak() {
  if (!canListen()) {
    $('#text').focus();
    return hint('Klavyedeki mikrofona dokunup konuş, sonra Kaydet’e bas.');
  }
  $('#text').value = '';
  $('#text').blur();
  preview();
  micState(true);
  hint('Dinliyorum…');
  listen({
    onText: (t) => { $('#text').value = t; preview(); },
    onEnd: () => {
      micState(false);
      if (found.length) return saveFound();
      hint($('#text').value ? 'Tutarı anlayamadım. Düzelt ya da yeniden söyle.' : 'Bir şey duyamadım. Yeniden dene.');
    },
    onFail: (m) => { micState(false); hint(m); $('#text').focus(); },
  });
}
function openAdd(voice) {
  chosen.clear();
  $('#text').value = '';
  hint('');
  micState(false);
  preview();
  tripSelect($('#addTrip'), target());
  $('#add').showModal();
  voice ? speak() : $('#text').focus();
}
function saveFound() {
  if (!found.length) return hint('Tutarı da yaz: kahve 85');
  const list = found;
  cancel();
  $('#add').close();
  commit(list, $('#addTrip').value);
}
$('#write').onclick = () => openAdd(false);
$('#speak').onclick = () => openAdd(true);
$('#micAgain').onclick = () => (listening ? stop() : speak());
$('#addSave').onclick = saveFound;
$('#text').oninput = () => { if (listening) { cancel(); micState(false); } hint(''); preview(); };
$('#text').onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); saveFound(); } };
$('#add').onclose = () => { cancel(); micState(false); };

// ---- Düzeltme penceresi ----
let editing = null, editCat = '';
const field = (n) => (Number.isInteger(n) ? num(n) : String(n).replace('.', ','));
function editCats() {
  $('#edCats').replaceChildren(...Object.entries(catList()).map(([k, n]) => {
    const b = button(n, () => { editCat = k; editCats(); }, k === editCat ? 'on' : '');
    b.setAttribute('aria-pressed', k === editCat);
    return b;
  }), button('+ Yeni', () => { const k = newCat(); if (k) { editCat = k; editCats(); } }, ''));
}
function newCat() {
  const name = prompt('Kategorinin adı')?.trim().slice(0, 40);
  if (!name) return null;
  const same = Object.entries(catList()).find(([, n]) => fold(n) === fold(name));
  if (same) return same[0];
  const k = 'k' + uid();
  settings.cats[k] = name;
  saveSettings();
  return k;
}
function openEdit(i) {
  editing = items().find((x) => x.id === i.id);
  if (!editing) return;
  editCat = editing.cat;
  $('#edAmount').value = field(editing.amount);
  $('#edNote').value = editing.note;
  $('#edDate').value = editing.date;
  $('#edDate').max = today();
  $('#edError').textContent = '';
  editCats();
  tripSelect($('#edTrip'), editing.trip);
  $('#edit').showModal();
}
$('#edSave').onclick = () => {
  const amount = Math.round(literal($('#edAmount').value) * 100) / 100, note = $('#edNote').value.trim(), date = $('#edDate').value;
  if (!(amount > 0)) { $('#edError').textContent = 'Tutarı rakamla yaz, örneğin 85 ya da 1.250,50.'; return; }
  if (!/^\d{4}-\d\d-\d\d$/.test(date)) { $('#edError').textContent = 'Bir tarih seç.'; return; }
  if (editCat !== editing.cat) learn(note, editCat);
  put([{ ...editing, amount, note, date, cat: editCat, trip: $('#edTrip').value || undefined }]);
  $('#edit').close();
  render();
};
$('#edDelete').onclick = () => {
  const old = editing;
  remove([old.id]);
  $('#edit').close();
  render();
  toast('Kayıt silindi', ['Geri al', () => { put([old]); render(); }]);
};

// ---- Grafikler ----
const hbar = (share) => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  for (const [cls, w] of [['track', 100], ['bar-row', Math.max(1, share * 100)]]) {
    const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    r.setAttribute('class', cls); r.setAttribute('width', w + '%'); r.setAttribute('height', 10); r.setAttribute('rx', cls === 'track' ? 0 : 3);
    s.append(r);
  }
  s.setAttribute('aria-hidden', 'true');
  return s;
};
const group = (list, key) => {
  const m = new Map();
  for (const i of list) m.set(key(i), [...(m.get(key(i)) ?? []), i]);
  return [...m].map(([k, l]) => ({ k, l, total: sum(l) })).sort((a, b) => b.total - a.total);
};

function renderCharts() {
  const now = today(), current = month === now.slice(0, 7), list = inMonth(month), spent = list.filter(isSpend), total = sum(spent);
  const income = sum(list.filter((i) => i.cat === 'gelir')), saved = sum(list.filter((i) => i.cat === 'birikim'));

  // Geçen ayın aynı gününe kadar olan kısımla karşılaştır
  const prev = shift(month, -1), before = sum(inMonth(prev).filter((i) => isSpend(i) && (!current || i.date.slice(8) <= now.slice(8)))), diff = total - before;
  const flow = [];
  if (before && total) flow.push(el('p', { className: 'say', textContent: Math.abs(diff) < 1 ? 'Geçen ayla aynı harcadın.' : `${MONTHS[prev.slice(5) - 1]} ayının ${current ? 'aynı gününe' : 'tamamına'} göre ${round(Math.abs(diff))} ${diff > 0 ? 'fazla' : 'az'} harcadın.` }));
  if (income || saved) flow.push(el('div', { className: 'card flow' },
    ...[['Gelir', income], ['Harcama', total], ['Birikim', saved], ...(income ? [['Kalan', income - total - saved]] : [])].filter(([, v], n) => v || n === 1).map(([n, v]) => el('div', {}, el('span', { textContent: n }), el('b', { textContent: round(v) })))));
  $('#flow').replaceChildren(...flow);

  const none = () => el('p', { className: 'muted', textContent: 'Bu ay harcama yok.' });
  const cats = group(spent, (i) => i.cat);
  $('#cats').replaceChildren(...(cats.length ? cats.flatMap(({ k, l, total: t }) => {
    const open = openCat === k, b = el('button', { type: 'button', className: 'hrow', ariaExpanded: String(open), onclick: () => { openCat = open ? null : k; renderCharts(); } },
      el('span', {}, el('span', {}, el('span', { textContent: catName(k) }), el('i', { textContent: `%${Math.round((t / total) * 100)}` })), el('span', { textContent: round(t) })), hbar(t / cats[0].total));
    return open ? [b, el('div', { className: 'detail' }, el('ul', { className: 'rows' }, ...l.sort(newest).map((i) => row(i, dayName(i.date)))), button('Bu parayı her ay biriktirsem?', () => { saveUp(Math.round(t)); go('savings'); }, 'btn wide'))] : [b];
  }) : [none()]));

  const n = daysIn(month), perDay = Array.from({ length: n }, (_, d) => ({ value: 0, label: d === 0 || (d + 1) % 5 === 0 ? String(d + 1) : '', name: `${d + 1} ${MONTHS[month.slice(5) - 1]}` }));
  for (const i of spent) perDay[i.date.slice(8) - 1].value += i.amount;
  perDay.forEach((d) => { d.value = Math.round(d.value * 100) / 100; });
  columns($('#days'), $('#daysOut'), perDay, current ? now.slice(8) - 1 : perDay.indexOf(perDay.reduce((a, b) => (b.value > a.value ? b : a))));

  const places = group(spent.filter((i) => i.note), (i) => fold(i.note)).slice(0, 7);
  $('#places').replaceChildren(...(places.length ? places.map(({ l, total: t }) => el('div', { className: 'hrow' },
    el('span', {}, el('span', {}, el('span', { textContent: l[0].note }), el('i', { textContent: `${l.length} kez` })), el('span', { textContent: round(t) })), hbar(t / places[0].total))) : [none()]));

  const trips = tripTotals().filter((g) => g.l.length);
  $('#allTrips').replaceChildren(...(trips.length ? [el('h2', { textContent: 'Seyahat ve gruplar' }), el('div', { className: 'card' }, ...trips.map((g) => el('button', { type: 'button', className: 'hrow', onclick: () => showTrip(g.k) },
    el('span', {}, el('span', {}, el('span', { textContent: tripName(g.k) }), el('i', { textContent: span(g.l) })), el('span', { textContent: round(g.total) })), hbar(g.total / Math.max(...trips.map((x) => x.total), 1)))))] : []));

  const six = Array.from({ length: 6 }, (_, k) => shift(month, k - 5));
  columns($('#trend'), $('#trendOut'), six.map((m) => ({ value: sum(inMonth(m).filter(isSpend)), label: MONTHS[m.slice(5) - 1].slice(0, 3), name: monthName(m) })), 5);
}

// ---- Ayarlar ----
function setCats() {
  const own = Object.entries(settings.cats);
  $('#setCats').replaceChildren(...own.map(([k, n]) => button(`${n} sil`, () => { if (confirm(`“${n}” silinsin mi? Kayıtları Diğer’e taşınır.`)) { removeCat(k); setCats(); render(); } }, '')), button('+ Yeni', () => { newCat(); setCats(); }, ''));
}
$('#openSettings').onclick = () => {
  $('#setLimit').value = settings.limit ? field(settings.limit) : '';
  $('#voiceInfo').textContent = canListen()
    ? 'Konuşman, yazıya çevrilmesi için tarayıcının kendi hizmetine (Google ya da Apple) gider. Uygulama ses kaydı tutmaz.'
    : 'Apple, ana ekrandan açılan uygulamalarda doğrudan dinlemeye izin vermiyor. Mikrofon düğmesi klavyeyi açar; klavyedeki mikrofona dokunup konuşabilirsin.';
  setCats();
  $('#settings').showModal();
};
$('#setLimit').onchange = (e) => {
  const v = literal(e.target.value);
  if (e.target.value.trim() && !(v >= 0)) return toast('Sınırı rakamla yaz.');
  settings.limit = v || 0;
  saveSettings();
  renderTop();
};
async function share(name, type, text) {
  const file = new File([text], name, { type });
  if (navigator.canShare?.({ files: [file] }) && matchMedia('(pointer:coarse)').matches) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = el('a', { href: URL.createObjectURL(file), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60e3);
}
$('#export').onclick = () => share(`mikro-tasarruf-${today()}.json`, 'application/json', backup());
$('#csv').onclick = () => share(`harcamalar-${today()}.csv`, 'text/csv', csv());
$('#import').onchange = async (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  $('#settings').close();
  try { const n = restore(await f.text()); render(); toast(n ? `${n} yeni kayıt eklendi` : 'Yeni kayıt yoktu, her şey güncel'); } catch (err) { toast(err.message); }
};

// ---- Ana ekrana ekleme önerisi ----
const installed = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
function suggestInstall(text, action) {
  if (installed || settings.hints.install) return;
  const close = () => { settings.hints.install = true; saveSettings(); $('#install').hidden = true; };
  $('#install').replaceChildren(el('p', { textContent: text }), el('div', { className: 'actions' }, button('Kapat', close), ...(action ? [button('Ana ekrana ekle', () => { action(); close(); }, 'btn primary')] : [])));
  $('#install').hidden = false;
}
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); suggestInstall('Ana ekrana eklersen uygulama gibi tek dokunuşla açılır, internetsiz de çalışır.', () => e.prompt()); });
if (/iPhone|iPad/.test(navigator.userAgent)) suggestInstall('Kayıt girmeden önce ana ekrana ekle: Paylaş düğmesine, sonra “Ana Ekrana Ekle”ye dokun. Safari’de girilen kayıtlar ana ekrandaki uygulamaya geçmez.');

// ---- Sayfalar ----
function render() {
  renderTop();
  if (page === 'home') renderHome();
  if (page === 'trip') renderTrip();
  if (page === 'charts') renderCharts();
  if (page === 'savings') renderSavings();
}
function go(p) {
  page = p;
  document.querySelectorAll('.page').forEach((s) => { s.hidden = s.id !== p; });
  document.querySelectorAll('nav button').forEach((b) => { const on = b.dataset.page === (p === 'trip' ? 'home' : p); b.classList.toggle('on', on); b.setAttribute('aria-current', on ? 'page' : 'false'); });
  $('#entry').hidden = p !== 'home' && p !== 'trip';
  scrollTo(0, 0);
  render();
}
document.querySelectorAll('nav button').forEach((b) => { b.onclick = () => go(b.dataset.page); });
document.querySelectorAll('[data-close]').forEach((b) => { b.onclick = () => b.closest('dialog').close(); });
document.querySelectorAll('dialog').forEach((d) => { d.onclick = (e) => { if (e.target === d) d.close(); }; });
$('#prev').onclick = () => { month = shift(month, -1); openCat = null; render(); };
$('#next').onclick = () => { month = shift(month, 1); openCat = null; render(); };
addEventListener('popstate', () => { if (page === 'trip') go(cameFrom); });
let width = innerWidth;
addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; render(); } });
addEventListener('storage', render);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  if (openedOn !== today()) { openedOn = today(); month = openedOn.slice(0, 7); render(); }
  refresh().then(() => page === 'savings' && renderSavings());
});

go('home');
refresh().then(() => page === 'savings' && renderSavings());
if (new URLSearchParams(location.search).has('ses')) { history.replaceState(null, '', './'); openAdd(true); }
if ('serviceWorker' in navigator && !/^(localhost|127\.)/.test(location.hostname)) navigator.serviceWorker.register('sw.js');
