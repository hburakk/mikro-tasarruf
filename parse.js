// Konuşma ya da yazıdan kayıt çıkarır: "dün markette 450 lira, kahveye 85" -> iki kayıt.
// Bütün eşleştirme Türkçe harfler sadeleştirilerek yapılır (dün = dun).

export const CATS = {
  market: 'Market', yeme: 'Yeme içme', ulasim: 'Ulaşım', ev: 'Ev ve fatura', saglik: 'Sağlık', giyim: 'Giyim', cocuk: 'Çocuk',
  egitim: 'Eğitim', eglence: 'Eğlence', bakim: 'Kişisel bakım', hediye: 'Hediye ve bağış', banka: 'Banka ve borç', diger: 'Diğer',
  gelir: 'Gelir', birikim: 'Birikim',
};

const WORDS = {
  market: 'market,migros,bim,a101,a 101,şok,carrefour,metro market,file,macrocenter,hakmar,getir,bakkal,manav,kasap,şarküteri,pazar,ekmek,fırın,süt,yoğurt,peynir,yumurta,et,kıyma,tavuk,balık,sebze,meyve,kiraz,domates,patates,elma,muz,su,damacana,deterjan,peçete,tuvalet kağıdı,yağ,zeytin,zeytinyağı,şeker,çay paketi,makarna,pirinç,un,bal,kuruyemiş,çerez',
  yeme: 'yemek,yemeğ,yeme,kahve,starbucks,espressolab,latte,çay,cafe,kafe,restoran,restaurant,lokanta,kebap,döner,dürüm,lahmacun,pide,pizza,burger,burger king,hamburger,mcdonalds,yemeksepeti,trendyol yemek,getir yemek,simit,poğaça,börek,tatlı,baklava,dondurma,pasta,pastane,kahvaltı,tost,çorba,köfte,atıştırmalık,çikolata,içecek,kola,sigara',
  ulasim: 'ulaşım,taksi,uber,bitaksi,otobüs,metro,metrobüs,marmaray,vapur,minibüs,dolmuş,tramvay,istanbulkart,akbil,benzin,mazot,motorin,yakıt,lpg,shell,opet,petrol ofisi,otopark,park,ispark,hgs,ogs,köprü,otoyol,uçak,tren,araba,araç,oto,lastik,muayene,kasko,trafik sigortası,trafik cezası,servis',
  ev: 'ev,kira,aidat,fatura,elektrik,doğalgaz,doğal gaz,su faturası,internet,telefon,turkcell,vodafone,türk telekom,mobilya,ikea,tamir,tamirci,tadilat,temizlik,temizlikçi,beyaz eşya,koçtaş,bauhaus,züccaciye,nalbur,kombi,perde,emlak vergisi',
  saglik: 'sağlık,eczane,ilaç,doktor,hastane,muayenehane,diş,dişçi,diş hekimi,gözlük,lens,tahlil,vitamin,psikolog,fizik tedavi,doktor muayene',
  giyim: 'giyim,kıyafet,ayakkabı,elbise,pantolon,gömlek,tişört,kazak,mont,ceket,çorap,çanta,zara,mango,lcw,lc waikiki,defacto,koton,boyner,terzi,kuru temizleme,saat',
  cocuk: 'çocuk,bebek,bez,mama,oyuncak,kreş,bakıcı',
  egitim: 'eğitim,okul,kurs,kitap,kırtasiye,defter,kalem,dershane,özel ders,üniversite,udemy,okul servisi',
  eglence: 'eğlence,sinema,tiyatro,konser,netflix,spotify,youtube,disney,exxen,blutv,oyun,steam,playstation,maç,müze,tatil,otel,gezi,bilet,uçak bileti,hobi,abonelik',
  bakim: 'kuaför,berber,kozmetik,parfüm,makyaj,gratis,watsons,rossmann,şampuan,cilt,spor,spor salonu,bakım,masaj',
  hediye: 'hediye,bağış,sadaka,zekat,fitre,kurban,çiçek,düğün,takı,harçlık,yardım',
  banka: 'banka,kredi,kredi kartı,taksit,borç,faiz,komisyon,vergi,ceza,sigorta,noter',
  gelir: 'maaş,ikramiye,gelir,kira geliri,kazandım,kazanç,yattı,burs,prim,avans',
  birikim: 'birikim,biriktirdim,biriktir,kenara,tasarruf,altın,gram altın,çeyrek altın,altın hesabı,mevduat,yatırım,kumbara,fon',
  diger: 'diğer',
};

export const fold = (s) => s.toLocaleLowerCase('tr').replace(/[çğıöşüâîû’]/g, (c) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u', '’': "'" })[c]);
const KEYS = Object.entries(WORDS).flatMap(([cat, list]) => list.split(',').map((w) => ({ cat, w, f: fold(w) })));
const SUFFIX = /^('.*|y?[aeiu]|[dt][ae]n?|n?[iu]n|l[ae]r.*|s[iu]|s[iu]n.*|[iu]?m|l[iu]k|c[iu])$/;
// Kısa kelimeler yalnızca ek almış hâliyle eşleşir (et -> etten evet, etek hayır)
const hits = (word, f) => word === f || (word.startsWith(f) && (f.length > 4 || SUFFIX.test(word.slice(f.length))));

// learned: { "sadeleştirilmiş not": kategori }, custom: { anahtar: ad }
export function guess(note, learned = {}, custom = {}) {
  const text = fold(note).trim();
  if (Object.hasOwn(learned, text)) return learned[text];
  const words = text.split(/\s+/);
  for (const [k, name] of Object.entries(custom)) if (` ${text} `.includes(` ${fold(name)}`)) return k;
  let best = null;
  for (const k of KEYS) {
    const ok = k.f.includes(' ') ? ` ${text}`.includes(' ' + k.f) : words.some((w) => hits(w, k.f));
    if (ok && (!best || k.f.length >= best.f.length)) best = k;
  }
  if (best) return best.cat;
  const w = words.find((x) => x.length > 2 && Object.hasOwn(learned, x));
  return w ? learned[w] : 'diger';
}

// ---- Sayılar ----
const UNITS = { sifir: 0, bir: 1, iki: 2, uc: 3, dort: 4, bes: 5, alti: 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10, yirmi: 20, otuz: 30, kirk: 40, elli: 50, altmis: 60, yetmis: 70, seksen: 80, doksan: 90 };

export function literal(s) {
  s = s.trim();
  if (/^\d{1,3}([.,]\d{3})+$/.test(s)) return +s.replace(/[.,]/g, '');
  if (/^\d{1,3}(\.\d{3})+,\d+$/.test(s)) return +s.replace(/\./g, '').replace(',', '.');
  if (/^\d+([.,]\d+)?$/.test(s)) return +s.replace(',', '.');
  return NaN;
}

// i konumundan başlayan sayıyı okur: { value, end } ya da null
function readNumber(t, i) {
  let total = 0, cur = 0, room = Infinity, n = i, any = false;
  for (; n < t.length; n++) {
    const w = t[n].f, lit = literal(w);
    if (!Number.isNaN(lit)) {
      if (room < 1000 || cur) break;
      cur = lit; room = 0;
    } else if (Object.hasOwn(UNITS, w)) {
      const v = UNITS[w];
      if (v >= room) break;
      cur += v; room = v >= 10 ? 10 : 0;
    } else if (w === 'yuz') {
      if (cur > 9 || (any && cur === 0 && room < 1000)) break;
      cur = (cur || 1) * 100; room = 100;
    } else if (w === 'bin' || w === 'milyon') {
      const k = w === 'bin' ? 1000 : 1e6;
      total += (cur || (any ? 0 : 1)) * k; cur = 0; room = k;
    } else if (w === 'bucuk' && any) cur += 0.5;
    else break;
    any = true;
    if (t[n].sep) { n++; break; }
  }
  return any ? { value: total + cur, end: n } : null;
}

// ---- Tarih ----
export const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const back = (now, days) => iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - days));
const DAYS = ['pazar', 'pazartesi', 'sali', 'carsamba', 'persembe', 'cuma', 'cumartesi'];
const MONTHS = ['ocak', 'subat', 'mart', 'nisan', 'mayis', 'haziran', 'temmuz', 'agustos', 'eylul', 'ekim', 'kasim', 'aralik'];

function readDate(t, i, now) {
  const w = (k) => t[i + k]?.f ?? '';
  const part = (k) => (/^(sabah|aksam|gece|ogle|oglen)$/.test(w(k)) && !/^yeme/.test(w(k + 1)) ? k + 1 : k);
  if (/^bugun(ku)?$/.test(w(0))) return { date: back(now, 0), end: i + 1 };
  if (/^dun(ku)?$/.test(w(0))) return { date: back(now, 1), end: i + part(1) };
  if (/^(evvelsi|onceki)$/.test(w(0)) && w(1) === 'gun') return { date: back(now, 2), end: i + 2 };
  if (w(0) === 'gecen' && w(1) === 'hafta') return { date: back(now, 7), end: i + 2 };
  const n = readNumber(t, i);
  if (n && t[n.end]?.f === 'gun' && t[n.end + 1]?.f === 'once') return { date: back(now, Math.round(n.value)), end: n.end + 2 };
  const past = w(0) === 'gecen' ? 1 : 0, day = DAYS.indexOf(w(past)), named = /^gun/.test(w(past + 1));
  // "pazar" tek başına semt pazarıdır; "salı pazarı" da gün değildir
  if (day >= 0 && !/^pazar/.test(w(past + 1)) && (past || named || day > 0))
    return { date: back(now, (now.getDay() - day + 7) % 7 || (past ? 7 : 0)), end: i + past + 1 + (named ? 1 : 0) };
  const dom = parseInt(w(0), 10), mon = MONTHS.findIndex((m) => new RegExp(`^${m}('?[dt][ae])?$`).test(w(1)));
  if (/^\d{1,2}$/.test(w(0)) && dom >= 1 && dom <= 31 && mon >= 0) {
    const y = now.getFullYear() - (new Date(now.getFullYear(), mon, dom) > now ? 1 : 0);
    return { date: iso(new Date(y, mon, dom)), end: i + 2 };
  }
  if (w(0) === 'ayin' && parseInt(w(1), 10) >= 1 && parseInt(w(1), 10) <= 31) {
    const d = parseInt(w(1), 10), prev = d > now.getDate() ? 1 : 0;
    return { date: iso(new Date(now.getFullYear(), now.getMonth() - prev, d)), end: i + 2 };
  }
  return null;
}

// ---- Not temizliği ----
const FILLER = /^(verdim|verdik|harcadim|harcadik|odedim|odedik|aldim|aldik|tuttu|gitti|icin|yaptim|yaptik|harcama|toplam|da|de|ve|bir de|ayrica|sonra|arti|para|tane|tanesi|ekle|yaz|kaydet|bu|lira|tl|yattirdim|yatti|koydum|attim|yedim|yedik|ictim|ictik)$/;
function tidy(words) {
  const w = [...words];
  while (w.length && FILLER.test(w[0].f)) w.shift();
  while (w.length && FILLER.test(w.at(-1).f)) w.pop();
  const s = w.map(({ raw, f }) => {
    const base = raw.split(/['’]/)[0];
    const key = KEYS.find((k) => k.f !== f && !k.f.includes(' ') && f.startsWith(k.f) && /^(y?[ae]|[dt][ae]n?)$/.test(fold(base).slice(k.f.length)));
    return key ? base.slice(0, key.f.length) : base.replace(/(s[ıiuü])n[ae]$/, '$1');
  }).join(' ').trim();
  return s && s[0].toLocaleUpperCase('tr') + s.slice(1);
}

const CUR = [[/^(tl('.*)?|lira\p{L}*|turk lirasi|try)$/u, 'TL'], [/^(dolar\p{L}*|usd|\$)$/u, 'dolar'], [/^(euro\p{L}*|avro\p{L}*|eur|€)$/u, 'euro']];
const MEASURE = /^(kilo|kg|litre|lt|adet|tane|paket|gun|ay|yil|kisi|gram|gr|numara|cift|sise|kutu|koli|dilim|saat)(l[iu]k)?$/;

export function parse(text, { now = new Date(), learned, custom } = {}) {
  const spaced = text
    .replace(/([₺$€])\s*(\d[\d.,]*\d|\d)/g, '$2 $1').replace(/₺/g, ' lira ')
    .replace(/(\d)(?=(tl|lira|bin|milyon|euro|dolar|kg|gr|lt|[$€]))/gi, '$1 ')
    .replace(/(?<!\ba )\b(\d{1,3}) (\d{3})(?=\s*(tl|lira))/gi, '$1$2') // "1 250 lira"
    .replace(/(\d\s*)(l|li|lir)\s*$/i, '$1 lira') // yarım kalan "85 l"
    .replace(/türk lirası/gi, 'lira').replace(/\n/g, ' , ').replace(/,\s/g, ' , ').replace(/([.;!?])(\s|$)/g, ' , ');
  const t = [];
  for (const raw of spaced.split(/\s+/).filter(Boolean)) {
    if (/^[,;]+$/.test(raw)) { if (t.length) t.at(-1).sep = true; continue; }
    t.push({ raw: raw.replace(/^[("“]+|[)"”:,]+$/g, ''), f: fold(raw.replace(/^[("“]+|[)"”:,]+$/g, '')) });
  }

  // Kelimeleri parçalara ayır
  let segs = [{ parts: [] }];
  const cut = () => { if (segs.at(-1).parts.length) segs.push({ parts: [] }); };
  for (let i = 0; i < t.length;) {
    const start = i, d = readDate(t, i, now);
    if (d) { segs.at(-1).parts.push({ date: d.date }); i = d.end; }
    else {
      const n = readNumber(t, i);
      if (n) {
        const cur = !t[n.end - 1].sep && t[n.end] && CUR.find(([re]) => re.test(t[n.end].f));
        i = n.end + (cur ? 1 : 0);
        let value = n.value;
        const k = cur && !t[i - 1].sep && readNumber(t, i);
        if (k && t[k.end]?.f === 'kurus') { value += k.value / 100; i = k.end + 1; }
        segs.at(-1).parts.push({ value, cur: cur?.[1], unit: !cur && MEASURE.test(t[i]?.f ?? ''), words: t.slice(start, n.end) });
      } else if (/^(ve|sonra|ayrica|arti)$/.test(t[i].f)) { cut(); segs.at(-1).glue = t[i]; i++; continue; }
      else segs.at(-1).parts.push({ words: [t[i++]] });
    }
    if (t[i - 1].sep) cut();
  }

  // Hangi sayılar tutar?
  const anyCur = segs.some((s) => s.parts.some((p) => p.cur));
  for (const s of segs) {
    // "market 450 kahve 85": lira denmese de her sayı ayrı tutardır. Küçük sayılar adettir (2 kahve 170),
    // sayıyla başlayıp tutarla biten parçada baştaki sayı ada aittir (2024 model lastik 6000).
    const plain = s.parts.filter((p) => !p.date);
    const endsWithAmount = plain.at(-1)?.value > 0;
    plain.forEach((p, i) => {
      if (!p.cur && !p.unit && p.value >= 10 && !(plain[i + 1]?.value >= 10) && !(i === 0 && endsWithAmount && plain.length > 1)) p.cur = 'TL';
    });
    if (!s.parts.some((p) => p.cur)) {
      const last = s.parts.findLast((p) => p.value > 0 && !p.unit && (!anyCur || p.value >= 10));
      if (last) last.cur = 'TL';
    }
  }
  const amounts = (s) => s.parts.filter((p) => p.cur && p.value > 0);
  const hasWords = (s) => s.parts.some((p) => !p.cur && p.words?.some((w) => !FILLER.test(w.f)));

  // Tutarı ya da adı eksik parçayı komşusuyla birleştir
  const full = [];
  let open = null;
  const join = (a, b) => ({ parts: [...a.parts, ...(b.glue && hasWords(a) && hasWords(b) ? [{ words: [b.glue] }] : []), ...b.parts] });
  for (const s of segs.filter((x) => x.parts.length)) {
    open = open ? join(open, s) : s;
    if (amounts(open).length && hasWords(open)) { full.push(open); open = null; }
  }
  if (open) {
    if (amounts(open).length || !full.length) full.push(open);
    else full.push(join(full.pop(), open));
  }

  const out = [];
  let date = back(now, 0);
  for (const s of full) {
    const nAmt = amounts(s).length;
    if (!nAmt) continue;
    const first = s.parts.findIndex((p) => p.cur), before = hasWords({ parts: s.parts.slice(0, first) });
    let words = [], item = null, seen = 0;
    const flush = () => { if (item) { item.words = words; words = []; out.push(item); item = null; } };
    for (const p of s.parts) {
      if (p.date) { date = p.date; if (item && !before) item.date = date; continue; }
      if (p.cur && p.value > 0) {
        seen++;
        if (before) { if (item) { const keep = words; words = item.words; flush(); words = keep; } item = { amount: p.value, cur: p.cur, date, words }; words = []; }
        else { flush(); item = { amount: p.value, cur: p.cur, date }; }
      } else words.push(...(p.words || []));
      if (before && item && seen === nAmt) { item.words = [...item.words, ...words]; words = []; }
    }
    if (before) { words = item.words; }
    flush();
  }
  return out.map(({ words, amount, cur, date: d }) => {
    const note = tidy(words);
    // Kategori, atılan yardımcı kelimeler de görülerek tahmin edilir ("kenara koydum", "maaş yattı")
    let cat = guess(note, learned, custom);
    if (cat === 'diger') cat = guess(words.map((w) => w.raw).join(' '), learned, custom);
    return { amount: Math.round(amount * 100) / 100, cur, date: d, note, cat };
  });
}
