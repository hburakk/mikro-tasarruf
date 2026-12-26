// Birikim hesapları. Oranlar yüzde, süre ay.
import { START, SERIES, ORAN } from './data.js';

const monthly = (annual) => (1 + annual / 100) ** (1 / 12) - 1;

// İleri hesap: her ay sonunda para eklenir, kazanç yeniden yatırılır.
// raise: aylık tutarın her yıl artış yüzdesi. Dönen dizi: ay 0..n için { paid, total, real }
export function project({ start = 0, add = 0, rate = 0, inflation = 0, raise = 0, months }) {
  const r = monthly(rate), f = 1 + monthly(inflation);
  let total = start, paid = start;
  const out = [{ paid, total, real: total }];
  for (let m = 1; m <= months; m++) {
    const a = add * (1 + raise / 100) ** Math.floor((m - 1) / 12);
    total = total * (1 + r) + a;
    paid += a;
    out.push({ paid, total, real: total / f ** m });
  }
  return out;
}

// TL hesaplar her ay yenilenir: yıllık net oran, 12'ye bölünüp her ay ana paraya eklenir
export const NET = Math.round(ORAN.faiz * (1 - ORAN.stopaj / 100) * 10) / 10;
export const yearly = (net) => ((1 + net / 1200) ** 12 - 1) * 100;

export const monthIndex = (ym) => (ym.slice(0, 4) - START.slice(0, 4)) * 12 + (ym.slice(5, 7) - START.slice(5, 7));
export const monthAt = (i) => {
  const n = +START.slice(5, 7) - 1 + i;
  return `${+START.slice(0, 4) + Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, '0')}`;
};
export const LAST_CPI = monthAt(SERIES.tufe.length - 1);
export const LAST_PRICE = monthAt(SERIES.altin.length - 1);

// Seriyi bu aya kadar uzatır. Aradaki eksik aylar düz çizgiyle doldurulur; enflasyonda son açıklanan ay geçerli kalır, faiz son oranla büyür.
export function seriesTo(key, end, live) {
  const s = SERIES[key].slice(0, end + 1), last = s.at(-1), n = end + 1 - s.length;
  for (let i = 1; i <= n; i++) s.push(key === 'faiz' ? last * (1 + NET / 1200) ** i : live ? last + ((live - last) * i) / n : last);
  return s;
}

// Geçmişte alsaydım: n ay önce başlayıp her ay (toplam n kez) ya da bir kez alır, bugünkü fiyatla değerler.
export function buyPast({ key, amount, every, from, end, live }) {
  const s = seriesTo(key, end, live), now = live || s[end], out = [];
  let units = 0, paid = 0;
  for (let i = from; i <= end; i++) {
    if (every ? i < end : i === from) { units += amount / s[i]; paid += amount; }
    out.push({ i, units, paid, value: units * (i === end ? now : s[i]) });
  }
  return out;
}
