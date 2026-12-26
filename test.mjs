// node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { parse, guess, literal } from './parse.js';
import { NET, yearly, project, buyPast, monthIndex, monthAt, seriesTo } from './finance.js';
import { SERIES, ORAN } from './data.js';

const now = new Date(2026, 11, 26, 14); // cumartesi
const p = (s, o) => parse(s, { now, ...o }).map((e) => [e.amount, e.note, e.cat, e.date.slice(5)]);
const T = '12-26';
const cases = {
  'markette 450 lira': [[450, 'Market', 'market', T]],
  'Markette 450 lira harcadım, kahveye 85 lira verdim.': [[450, 'Market', 'market', T], [85, 'Kahve', 'yeme', T]],
  'market 450 lira kahve 85 lira': [[450, 'Market', 'market', T], [85, 'Kahve', 'yeme', T]],
  '450 lira market 85 lira kahve': [[450, 'Market', 'market', T], [85, 'Kahve', 'yeme', T]],
  'kahve 85': [[85, 'Kahve', 'yeme', T]],
  '85 kahve': [[85, 'Kahve', 'yeme', T]],
  '2 kahve 170 lira': [[170, '2 kahve', 'yeme', T]],
  '2 kahve, 170 lira': [[170, '2 kahve', 'yeme', T]],
  'dört yüz elli lira benzin': [[450, 'Benzin', 'ulasim', T]],
  'bin iki yüz lira elektrik faturası': [[1200, 'Elektrik faturası', 'ev', T]],
  'yüz yirmi beş buçuk lira ekmek': [[125.5, 'Ekmek', 'market', T]],
  '2 bin 500 lira kira': [[2500, 'Kira', 'ev', T]],
  'iki buçuk bin lira kira': [[2500, 'Kira', 'ev', T]],
  '₺1.250,50 Migros': [[1250.5, 'Migros', 'market', T]],
  "Migros'tan 1.250 TL'lik alışveriş": [[1250, 'Migros alışveriş', 'market', T]],
  '450tl market': [[450, 'Market', 'market', T]],
  '12 lira 50 kuruş simit': [[12.5, 'Simit', 'yeme', T]],
  'dün taksi 320 lira': [[320, 'Taksi', 'ulasim', '12-25']],
  'dun taksi 320': [[320, 'Taksi', 'ulasim', '12-25']],
  'dün akşam yemeği 900 lira': [[900, 'Akşam yemeği', 'yeme', '12-25']],
  'dün akşam taksi 200 lira': [[200, 'Taksi', 'ulasim', '12-25']],
  '3 gün önce eczane 240 lira': [[240, 'Eczane', 'saglik', '12-23']],
  'cuma günü sinema 400 lira': [[400, 'Sinema', 'eglence', '12-25']],
  'pazardan 300 lira sebze': [[300, 'Pazar sebze', 'market', T]],
  'geçen pazar 300 lira sinema': [[300, 'Sinema', 'eglence', '12-20']],
  '15 aralık kasko 9.000 lira': [[9000, 'Kasko', 'ulasim', '12-15']],
  '30 aralık kasko 9.000 lira': [[9000, 'Kasko', 'ulasim', '12-30']],
  'et ve süt 300 lira': [[300, 'Et ve süt', 'market', T]],
  'market 500 lira ve kahve 90 lira': [[500, 'Market', 'market', T], [90, 'Kahve', 'yeme', T]],
  'dün market 500 lira, bugün kahve 90 lira': [[500, 'Market', 'market', '12-25'], [90, 'Kahve', 'yeme', T]],
  'kiraz 80 lira': [[80, 'Kiraz', 'market', T]],
  'maaş yattı 60 bin lira': [[60000, 'Maaş', 'gelir', T]],
  'kenara 1000 lira koydum': [[1000, 'Kenara', 'birikim', T]],
  '2 kilo elma 120 lira': [[120, '2 kilo elma', 'market', T]],
  'elma 2 kilo 120': [[120, 'Elma 2 kilo', 'market', T]],
  '300': [[300, '', 'diger', T]],
  'taksi 1 250 lira': [[1250, 'Taksi', 'ulasim', T]],
  'A 101 135 lira': [[135, 'A 101', 'market', T]],
  'spora 1200 lira': [[1200, 'Spor', 'bakim', T]],
  'iki yüz elli liraya döner yedim': [[250, 'Döner', 'yeme', T]],
  'market 450 kahve 85': [[450, 'Market', 'market', T], [85, 'Kahve', 'yeme', T]],
  'market 450 kahve 85 l': [[450, 'Market', 'market', T], [85, 'Kahve', 'yeme', T]],
  'Markete 500 kahveye 85': [[500, 'Market', 'market', T], [85, 'Kahve', 'yeme', T]],
  'market 500 kahve 85 lira': [[500, 'Market', 'market', T], [85, 'Kahve', 'yeme', T]],
  'market 500 lira kahve 85': [[500, 'Market', 'market', T], [85, 'Kahve', 'yeme', T]],
  '450 market 85 kahve': [[450, 'Market', 'market', T], [85, 'Kahve', 'yeme', T]],
  'market dört yüz elli kahve seksen beş': [[450, 'Market', 'market', T], [85, 'Kahve', 'yeme', T]],
  'dün market 450 kahve 85 benzin 1200': [[450, 'Market', 'market', '12-25'], [85, 'Kahve', 'yeme', '12-25'], [1200, 'Benzin', 'ulasim', '12-25']],
  'market 450 2 kahve 170': [[450, 'Market', 'market', T], [170, '2 kahve', 'yeme', T]],
  '3 ekmek 45 kahve 85': [[45, '3 ekmek', 'market', T], [85, 'Kahve', 'yeme', T]],
  '2024 model lastik 6000': [[6000, '2024 model lastik', 'ulasim', T]],
  'A 101 135 kahve 85': [[135, 'A 101', 'market', T], [85, 'Kahve', 'yeme', T]],
  '200 gram peynir 90': [[90, '200 gram peynir', 'market', T]],
  '2000 ayakkabı': [[2000, 'Ayakkabı', 'giyim', T]],
  'su 15 kahve 85': [[15, 'Su', 'market', T], [85, 'Kahve', 'yeme', T]],
  '12 yumurta 90 kahve 85': [[90, '12 yumurta', 'market', T], [85, 'Kahve', 'yeme', T]],
  'merhaba nasılsın': [],
  '': [],
};
for (const [s, want] of Object.entries(cases)) test(s || '(boş)', () => assert.deepEqual(p(s), want));

test('döviz', () => assert.deepEqual(parse('20 dolar oyun', { now })[0], { amount: 20, cur: 'dolar', date: '2026-12-26', note: 'Oyun', cat: 'eglence' }));
test('gelecek tarih geçen yıla gider', () => assert.equal(parse('30 aralık kasko 9000 lira', { now })[0].date, '2025-12-30'));
test('öğrenilen kategori', () => { assert.equal(guess('Ahmet usta', { 'ahmet usta': 'ev' }), 'ev'); assert.equal(guess('Köpek maması', {}, { u1: 'Köpek' }), 'u1'); });
test('sayı biçimleri', () => { assert.equal(literal('1.250,5'), 1250.5); assert.equal(literal('1.250'), 1250); assert.equal(literal('12.5'), 12.5); assert.ok(Number.isNaN(literal('x'))); });

test('ayda 1000 TL, %30, 5 yıl', () => {
  const r = 1.3 ** (1 / 12) - 1, x = project({ add: 1000, rate: 30, inflation: 20, months: 60 }).at(-1);
  assert.equal(x.paid, 60000);
  assert.ok(Math.abs(x.total - (1000 * (1.3 ** 5 - 1)) / r) < 0.01);
  assert.ok(Math.abs(x.real - x.total / 1.2 ** 5) < 0.01);
});
test('tek seferlik para yılda oran kadar büyür', () => assert.ok(Math.abs(project({ start: 100, rate: 30, months: 12 }).at(-1).total - 130) < 1e-9));
test('geçmiş alım', () => {
  const end = monthIndex('2026-12'), from = monthIndex('2023-12');
  assert.equal(monthAt(from), '2023-12');
  const one = buyPast({ key: 'altin', amount: 10000, from, end, live: 6000 }).at(-1);
  assert.ok(Math.abs(one.value - (10000 / SERIES.altin[from]) * 6000) < 1e-6);
  const many = buyPast({ key: 'altin', amount: 2000, every: true, from, end, live: 6000 }).at(-1);
  assert.equal(many.paid, 72000);
  assert.equal(seriesTo('altin', end + 2, 9000).at(-1), 9000);
  assert.equal(seriesTo('tufe', end + 5).at(-1), SERIES.tufe.at(-1));
});

test('net oran ve aylık yenileme', () => {
  assert.ok(Math.abs(NET - ORAN.faiz * (1 - ORAN.stopaj / 100)) <= 0.05);
  const x = project({ start: 1000, rate: yearly(36), months: 1 }).at(-1).total;
  assert.ok(Math.abs(x - 1030) < 1e-6);
});
test('faiz geçmişi ve ileri uzatma', () => {
  const end = monthIndex('2026-12'), from = monthIndex('2023-12');
  const e = buyPast({ key: 'faiz', amount: 1000, from, end }).at(-1);
  assert.ok(Math.abs(e.value - (1000 * SERIES.faiz[end]) / SERIES.faiz[from]) < 1e-6);
  const s = seriesTo('faiz', end + 2);
  assert.ok(Math.abs(s.at(-1) / SERIES.faiz.at(-1) - (1 + NET / 1200) ** 2) < 1e-9);
});
test('bütün seriler aynı uzunlukta', () => { for (const [k, s] of Object.entries(SERIES)) if (k !== 'tufe' && k !== 'konut') assert.equal(s.length, SERIES.altin.length, k); });

test('gruplar: ekleme, yedekte birleşme, silme', async () => {
  const mem = {};
  globalThis.localStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); } };
  globalThis.addEventListener ??= () => {};
  const s = await import('./store.js?grup');
  const k = s.addTrip('Kapadokya');
  assert.equal(s.addTrip('kapadokya'), k);
  s.put([{ id: 'a', amount: 10, date: '2026-12-01', note: 'çay', cat: 'diger', trip: k }]);
  const other = (trip, trips) => JSON.stringify({ app: 'mikro-tasarruf', trips, items: [{ id: 'b' + trip, t: 1, amount: 5, date: '2026-12-02', note: 'su', cat: 'diger', trip }] });
  s.restore(other('gx1', { gx1: 'KAPADOKYA', gbos: 'Boş' }));
  s.restore(other('gx2', { gx2: 'Ege turu' }));
  s.restore(other('<b>', {}));
  assert.equal(s.items().find((i) => i.id === 'bgx1').trip, k);
  assert.deepEqual(Object.values(s.settings.trips), ['Kapadokya', 'Ege turu']);
  assert.equal(s.items().find((i) => i.id === 'b<b>').trip, undefined);
  assert.match(s.csv(), /"çay";"Diğer";"Kapadokya";10/);
  s.settings.trip = k;
  s.removeTrip(k);
  assert.equal(s.settings.trip, '');
  assert.equal(s.items().length, 4);
  assert.ok(s.items().every((i) => i.trip !== k));
});
