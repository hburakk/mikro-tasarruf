# Mikro Tasarruf
Harcamayı söyleyerek ya da yazarak kaydeden, telefonda çalışan web uygulaması. Kayıtlar yalnızca cihazda (localStorage) durur.

- `parse.js` cümleyi kayda çevirir: "dün markette 450 lira, kahveye 85". Kategori kelimeleri de burada.
- `voice.js` sesle giriş. iPhone'da ana ekrandan açılınca Apple doğrudan dinlemeyi engeller, klavyenin mikrofonu kullanılır.
- Gruplar (seyahat, düğün…): adları `settings.trips`, kayıttaki bağ `trip` alanı. Açık grup `settings.trip`.
- `savings.js`, `finance.js` birikim ve "geçmişte alsaydım" hesapları.
- `data.js` 2015'ten bu yana aylık altın, gümüş, dolar, euro, BIST 100, mevduat faizi, konut ve TÜFE; güncel net faiz oranları. Stopaj değişirse `veri.py` içindeki `STOPAJ` listesine satır ekle. Yenilemek için: `python veri.py`
- `live.js` güncel fiyat: finans.truncgil.com, olmazsa gold-api.com ve open.er-api.com.

Test: `node --test`. Dosya değiştirince `sw.js` içindeki `CACHE` sürümünü artır, yoksa telefonlar eski sürümde kalır.

iPhone: Safari'de aç, Paylaş, Ana Ekrana Ekle. Android: Chrome'da aç, Ana ekrana ekle.
Yazı tipi: Onest (SIL OFL, `font-LICENSE.txt`).
