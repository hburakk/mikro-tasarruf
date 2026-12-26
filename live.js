// Güncel gram altın, gümüş, dolar, euro ve BIST 100. Hiçbir kişisel bilgi gönderilmez; bağlantı yoksa son bilinen değer kullanılır.
import { SERIES, BIST_SON } from './data.js';
import { LAST_PRICE } from './finance.js';

const get = async (url) => { const r = await fetch(url, { signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error(r.status); return r.json(); };
const sane = (p) => ['altin', 'gumus', 'dolar', 'euro', 'bist'].every((k) => Number.isFinite(p[k]) && p[k] > 0) && p.altin > p.dolar;

let cached = null;
try { cached = JSON.parse(localStorage.getItem('mt-fiyat')); } catch { /* boş */ }

const known = { ...Object.fromEntries(['altin', 'gumus', 'dolar', 'euro'].map((k) => [k, SERIES[k].at(-1)])), bist: BIST_SON, at: null, month: LAST_PRICE };
export const prices = () => ({ ...known, ...cached });

export async function refresh() {
  if (cached?.bist && Date.now() - cached.at < 15 * 60e3) return cached;
  const sources = [
    async () => { const t = await get('https://finans.truncgil.com/v4/today.json'); return { altin: t.GRA.Buying, gumus: t.GUMUS.Buying, bist: t.XU100.Selling, dolar: t.USD.Buying, euro: t.EUR.Buying }; },
    async () => {
      const [g, s, r] = await Promise.all([get('https://api.gold-api.com/price/XAU'), get('https://api.gold-api.com/price/XAG'), get('https://open.er-api.com/v6/latest/USD')]);
      return { altin: (g.price * r.rates.TRY) / 31.1035, gumus: (s.price * r.rates.TRY) / 31.1035, bist: cached?.bist ?? BIST_SON, dolar: r.rates.TRY, euro: r.rates.TRY / r.rates.EUR };
    },
  ];
  for (const s of sources) {
    try {
      const p = await s();
      if (!sane(p)) continue;
      cached = { ...p, at: Date.now() };
      localStorage.setItem('mt-fiyat', JSON.stringify(cached));
      return cached;
    } catch { /* sıradaki kaynak */ }
  }
  return prices();
}
