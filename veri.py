"""data.js dosyasını yeniler: altın, gümüş, kur ve BIST 100 Yahoo Finance'ten, mevduat faizi ve
Konut Fiyat Endeksi TCMB EVDS'den baştan alınır; TÜFE serisine hesapca.net'teki TÜİK tablosundan yeni aylar eklenir."""
import datetime as dt, html, json, re, statistics, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

START, AYLAR = 2015, 'Ocak Şubat Mart Nisan Mayıs Haziran Temmuz Ağustos Eylül Ekim Kasım Aralık'.split()


# TL hesaplarda 6 aya kadar vadede stopaj: hangi aydan itibaren yüzde kaç. Oran değişince buraya satır ekle.
# 2019 - Eylül 2020 arası için resmî metne ulaşılamadı, genel oran olan %15 varsayıldı.
STOPAJ = [('2015-01', 15), ('2018-09', 5), ('2019-01', 15), ('2020-10', 5), ('2024-05', 7.5), ('2024-11', 10), ('2025-02', 15), ('2025-07', 17.5)]
FAIZ = 'TP.TRYTAS.MT01'  # gerçek kişi, 1 aya kadar vadeli
KONUT = 'TP.KFE.TR'  # Türkiye geneli Konut Fiyat Endeksi


def get(url, body=None):
    req = urllib.request.Request(url, data=body and json.dumps(body).encode(), headers={'User-Agent': 'Mozilla/5.0', 'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=20) as r:
        return r.read().decode('utf-8')


def daily(symbol):
    p1 = int(dt.datetime(START, 1, 1, tzinfo=dt.UTC).timestamp())
    r = json.loads(get(f'https://query1.finance.yahoo.com/v8/finance/chart/{urllib.parse.quote(symbol)}?period1={p1}&period2={int(time.time())}&interval=1d'))['chart']['result'][0]
    return {dt.datetime.fromtimestamp(t + 21600, dt.UTC).strftime('%Y-%m-%d'): c for t, c in zip(r['timestamp'], r['indicators']['quote'][0]['close']) if c}


def evds(freq, code=None):  # 3 haftalık, 5 aylık
    return json.loads(get('https://evds3.tcmb.gov.tr/igmevdsms-dis/fe', {
        'type': 'json', 'series': code or FAIZ, 'aggregationTypes': 'avg', 'formulas': '0', 'startDate': f'01-01-{START}', 'endDate': now.strftime('%d-%m-%Y'),
        'frequency': str(freq), 'decimalSeperator': '.', 'decimal': '2', 'dateFormat': '0', 'lang': 'tr', 'yon': 'asc', 'sira': 'asc', 'ozelFormuller': [], 'groupSeperator': False, 'isRaporSayfasi': False}))['items']


def tax(m):
    return [p for since, p in STOPAJ if since <= m][-1]


def account(code):  # aylık yenilenen hesabın stopaj sonrası değeri; ilk veri ayı 100
    rate = {i['Tarih']: float(i[code.replace('.', '_')]) for i in rates if i[code.replace('.', '_')]}
    out, value, last = [], None, None
    for m in months:
        if value is not None:
            value *= 1 + last / 1200
        elif m in rate:
            value = 100
        if value is not None:
            last = rate[m] * (1 - tax(m) / 100) if m in rate else last
        out.append(value and round(value, 3))
    return out


def monthly(days):
    m = {}
    for d, v in days.items():
        if d >= f'{START}-01':
            m.setdefault(d[:7], []).append(v)
    return [round(statistics.mean(m[k]), 2) for k in months if k in m]


now = dt.date.today()
months = [f'{y}-{m:02}' for y in range(START, now.year + 1) for m in range(1, 13) if (y, m) <= (now.year, now.month)]
with ThreadPoolExecutor() as pool:
    page = pool.submit(get, 'https://hesapca.net/enflasyon-oranlari/')
    rates, weekly = pool.submit(evds, 5), pool.submit(evds, 3)
    house = pool.submit(evds, 5, KONUT)
    usd, eur, ons, silver, bist = pool.map(daily, ['TRY=X', 'EURTRY=X', 'GC=F', 'SI=F', 'XU100.IS'])
    rates, weekly = rates.result(), weekly.result()
    page = page.result()

with open('data.js', encoding='utf-8') as f:
    cpi = dict(zip(months, json.loads(re.search(r'tufe: (\[.*?\])', f.read())[1])))
page = re.sub(r'<[^>]+>', ' ', re.sub(r'</t[dh]>', '|', html.unescape(page)))
rate = {f'{y}-{AYLAR.index(a) + 1:02}': float(x.replace(',', '.')) for a, y, x in re.findall(r'(\w+) (20\d\d)\s*\|\s*%(-?\d+,\d+)\s*\|\s*%\d+,\d+\s*\|\s*%\d', page) if a in AYLAR}
for prev, m in zip(months, months[1:]):
    if m not in cpi and m in rate and prev in cpi:
        cpi[m] = cpi[prev] * (1 + rate[m] / 100)

series = {
    'altin': monthly({d: ons[d] * usd[d] / 31.1035 for d in ons if d in usd}), 'dolar': monthly(usd), 'euro': monthly(eur),
    'gumus': monthly({d: silver[d] * usd[d] / 31.1035 for d in silver if d in usd}), 'bist': monthly(bist), 'faiz': account(FAIZ),
    'konut': [float(i[KONUT.replace('.', '_')]) for i in house.result() if i[KONUT.replace('.', '_')]],
    'tufe': [round(cpi[m], 2) for m in months if m in cpi],
}
assert all(len(series[k]) == len(months) for k in series if k not in ('tufe', 'konut')), 'eksik ay var'
assert len(months) - len(series['konut']) <= 4, 'konut verisi eski'
assert len(months) - len(series['tufe']) <= 3, 'enflasyon verisi eski'
week = [i for i in weekly if i[FAIZ.replace('.', '_')]][-1]
oran = {'faiz': float(week[FAIZ.replace('.', '_')]), 'stopaj': tax(months[-1]), 'hafta': '-'.join(reversed(week['Tarih'].split('-')))}
assert (now - dt.date.fromisoformat(oran['hafta'])).days < 30, 'faiz verisi eski'
with open('data.js', 'w', encoding='utf-8', newline='\n') as f:
    f.write("// Aylık ortalamalar, Ocak 2015'ten başlar. Gram altın: ons altın × dolar / 31,1035. veri.py üretir.\n")
    f.write("// faiz: her ay yenilenen 1 aylık hesabın stopaj düşülmüş değeri (TCMB EVDS, gerçek kişi).\n// Kaynak: Yahoo Finance (altın, gümüş, kur, BIST 100), TCMB, TÜİK TÜFE (2025 Nisan'a kadar OECD/FRED, sonrası TÜİK bültenleri).\n")
    f.write(f"export const START = '{months[0]}';\nexport const SERIES = {{\n" + ''.join(f'  {k}: {json.dumps(v)},\n' for k, v in series.items()) + '};\n// Güncel yıllık brüt oranlar (%) ve stopaj\n' + f'export const ORAN = {json.dumps(oran)};\n// BIST 100 son kapanış (canlı kaynak yoksa)\nexport const BIST_SON = {round(bist[max(bist)], 2)};\n')
print('Tamam:', months[-1], {k: v[-1] for k, v in series.items()})
