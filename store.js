// Kayıtlar yalnızca bu cihazda durur (localStorage). Silinenler iz bırakır ki iki telefon birleştirilince geri gelmesin.
import { CATS, iso, fold } from './parse.js';

const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const write = (key, v) => localStorage.setItem(key, JSON.stringify(v));
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

let all = read('mt-kayitlar', []);
// trips: gruplar (seyahat, düğün…) id -> ad; trip: yeni harcamaların yazıldığı açık grup
export const settings = { limit: 0, cats: {}, trips: {}, trip: '', learned: {}, hints: {}, ...read('mt-ayarlar', {}) };
export const saveSettings = () => write('mt-ayarlar', settings);
const saveAll = () => write('mt-kayitlar', all);

export const items = () => all.filter((i) => !i.del);
export const catList = () => {
  const { diger, gelir, birikim, ...rest } = CATS;
  return { ...rest, ...settings.cats, diger, gelir, birikim };
};
export const catName = (k) => settings.cats[k] ?? CATS[k] ?? CATS.diger;
export const isSpend = (i) => i.cat !== 'gelir' && i.cat !== 'birikim';
export const sum = (list) => Math.round(list.reduce((s, i) => s + i.amount, 0) * 100) / 100;

export function put(list) {
  const t = Date.now(), ids = new Set(list.map((i) => i.id));
  all = [...all.filter((i) => !ids.has(i.id)), ...list.map((i) => ({ ...i, t }))];
  saveAll();
}
export function remove(ids) {
  const t = Date.now();
  all = all.map((i) => (ids.includes(i.id) ? { id: i.id, t, del: true } : i));
  saveAll();
}
export function learn(note, cat) {
  if (!note.trim()) return;
  settings.learned[fold(note).trim()] = cat;
  saveSettings();
}
export function removeCat(k) {
  put(items().filter((i) => i.cat === k).map((i) => ({ ...i, cat: 'diger' })));
  delete settings.cats[k];
  for (const [n, c] of Object.entries(settings.learned)) if (c === k) delete settings.learned[n];
  saveSettings();
}

export const tripName = (k) => settings.trips[k] ?? '';
export function addTrip(name) {
  const same = Object.keys(settings.trips).find((k) => fold(settings.trips[k]) === fold(name)), k = same ?? 'g' + uid();
  if (!same) { settings.trips[k] = name; saveSettings(); }
  return k;
}
// Harcamalar kalır, yalnızca gruptan çıkar
export function removeTrip(k) {
  put(items().filter((i) => i.trip === k).map(({ trip, ...i }) => i));
  delete settings.trips[k];
  if (settings.trip === k) settings.trip = '';
  saveSettings();
}

export const backup = () => JSON.stringify({ app: 'mikro-tasarruf', date: iso(new Date()), items: all, cats: settings.cats, trips: settings.trips, learned: settings.learned });

// Yedeği mevcut kayıtlarla birleştirir; aynı kayıtta en son değişen kazanır. Yeni gelen kayıt sayısını döndürür.
export function restore(text) {
  let d;
  try { d = JSON.parse(text); } catch { throw new Error('Bu dosya okunamadı.'); }
  if (d?.app !== 'mikro-tasarruf' || !Array.isArray(d.items)) throw new Error('Bu bir Mikro Tasarruf yedeği değil.');
  for (const [k, n] of Object.entries(d.cats ?? {})) if (/^k[a-z0-9]+$/.test(k) && typeof n === 'string') settings.cats[k] ??= n.slice(0, 40);
  const known = (c) => Object.hasOwn(CATS, c) || Object.hasOwn(settings.cats, c);
  for (const [n, c] of Object.entries(d.learned ?? {})) if (known(c)) settings.learned[n] ??= c;
  const map = new Map(all.map((i) => [i.id, i]));
  let added = 0;
  for (const i of d.items) {
    if (typeof i?.id !== 'string' || !Number.isFinite(i.t) || (map.get(i.id)?.t ?? -1) >= i.t) continue;
    if (i.del === true) { map.set(i.id, { id: i.id, t: i.t, del: true }); continue; }
    if (!(Number.isFinite(i.amount) && i.amount > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(i.date)) continue;
    if (!map.has(i.id)) added++;
    // Aynı adlı grup varsa onunla birleşir
    const trip = settings.trips[i.trip] ? i.trip : /^g[a-z0-9]+$/.test(i.trip) && typeof d.trips?.[i.trip] === 'string' && d.trips[i.trip].trim() ? addTrip(d.trips[i.trip].trim().slice(0, 40)) : '';
    map.set(i.id, { id: i.id, t: i.t, amount: i.amount, date: i.date, note: String(i.note ?? '').slice(0, 200), cat: known(i.cat) ? i.cat : 'diger', ...(trip && { trip }) });
  }
  all = [...map.values()];
  saveAll();
  saveSettings();
  return added;
}

export function csv() {
  const q = (s) => `"${String(s).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const rows = items().sort((a, b) => (a.date < b.date ? -1 : 1)).map((i) => [i.date, q(i.note), q(catName(i.cat)), q(tripName(i.trip)), String(i.amount).replace('.', ',')].join(';'));
  return '\ufeff' + ['Tarih;Not;Kategori;Grup;Tutar', ...rows].join('\r\n');
}

addEventListener('storage', (e) => { if (e.key === 'mt-kayitlar') all = read('mt-kayitlar', []); });
