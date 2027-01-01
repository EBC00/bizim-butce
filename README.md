# Bizim Bütçe

Aile gelir ve gider takibi. Türkçe, TL, GG.AA.YYYY tarih biçimi; telefonda rahat kullanılır.

- **Yönetici (sen).** PIN ile girer; gelir ve gider ekler, düzenler, siler. PIN düz metin saklanmaz (PBKDF2-SHA256 özeti).
- **Görüntüleme linki.** Linki açan kişi PIN ya da kurulum görmeden kayıtları sadece görür. Yeni kayıtlar linke kendiliğinden gider.
- **Ayrı sunucu yok.** Site GitHub Pages'te durur. Kayıtlar yönetici cihazında saklanır; link açıksa şifreli bir kopyası (AES-256-GCM) deponun `veri` dalına yazılır. Anahtar yalnızca linkin içindedir.

## Ekranlar

| Ekran | Ne var |
|---|---|
| Özet | Kalan bakiye, toplam ve bu ayki gelir/gider, son 6 ay grafiği, kategorilere göre gider, son 10 işlem |
| İşlemler | Tarihe göre liste; arama (Türkçe harf duyarsız), tür / dönem / kategori / kişi filtreleri; düzenle, onaylı sil, geri al |
| Yeni kayıt | Hızlı giriş: tutar → kategori → Kaydet. Son seçilen kişi ve ödeme yöntemi hatırlanır |
| Raporlar | Aylık gelir/gider/bakiye, önceki ayla karşılaştırma, günlük gider grafiği, kategori analizi, kişilere göre, yıllık özet |
| Ayarlar | Kategoriler, kişiler, PIN değiştirme, görüntüleme linki, yedek al / birleştir / geri yükle, iPhone'a ekleme |

## Görüntüleme linkini açma (bir kerelik)

Yayındaki sitede **Ayarlar → Görüntüleme linki**:

1. **GitHub anahtar sayfasını aç**'a dokun.
2. *Repository access* → **Only select repositories** → bu sitenin deposu.
3. *Contents: Read and write* seçili olsun → **Generate token**.
4. Anahtarı yapıştır → **Linki oluştur** → linki gönder.

- Anahtar yalnızca senin cihazında durur; süresi dolunca uygulama uyarır, **Anahtarı değiştir** ile yenilersin.
- Kendi ikinci cihazında da kayıt girmek için kurulumdan sonra aynı bölümde anahtarla birlikte **Mevcut link**'i yapıştır. Cihazlar birbirinin kayıtlarını birleştirir.
- Linki kim alırsa kayıtları görür. Yanlış kişiye gittiyse **Yeni link oluştur**; eskisi uygulamada açılmaz. Eski şifreli sürümler GitHub geçmişinde kalır, eski linki bilen teknik biri o günkü kayıtları yine çözebilir.

## iPhone'da uygulama gibi kullanma

1. Safari'de sitenin **Yeni kayıt** sayfasını aç (alttaki **+**).
2. **Paylaş → Ana Ekrana Ekle → Ekle**.
3. Simgeden aç, kurulumu orada yap. (iPhone, ana ekran uygulamasının verilerini Safari'den ayrı tutar.)
4. PIN girerken **Bu cihazda hatırla**'yı işaretle; her kayıtta PIN sorulmaz.

Simgeye dokununca doğrudan hızlı kayıt ekranı açılır.

> Not: iPhone ana ekran widget'larına yazı kutusu konamaz ve widget bu sitenin verisine erişemez. Bu yüzden "tıkla, direkt veri gir" ihtiyacı ana ekran simgesiyle karşılanır.

## Verilerin güvenliği

- Haftada bir **yedek al** (Ayarlar → Yedek). Uygulama 7 günü geçince hatırlatır.
- Tarayıcı verileri silinirse veya telefon kaybolursa yedek olmadan kayıtlar geri gelmez.
- Ayarlar'daki **Kalıcı depolama** açıkken tarayıcı yer darlığında verileri kendiliğinden silmez.
- PIN'i unutursan: PIN ekranında **PIN'imi unuttum** → `SIFIRLA` yaz → yeni PIN. Kayıtlar silinmez.

## GitHub Pages'e yayınlama (bir kerelik)

1. GitHub'da yeni bir depo aç (ör. `bizim-butce`). Ücretsiz planda Pages için depo **public** olmalı. Kod herkese açık olur; kayıtların depoya yalnızca şifreli girer.
2. Bu klasörü o depoya gönder (`main` dalı).
3. `npm run deploy` çalıştır: site derlenir ve `gh-pages` dalına gönderilir.
4. Depoda **Settings → Pages → Deploy from a branch → gh-pages / (root)** seç.
5. Birkaç dakika içinde site `https://KULLANICI.github.io/bizim-butce/` adresinde açılır. Kod değişince 3. adımı yinelemek yeter.

## Bilgisayarda çalıştırma (geliştirme)

```powershell
npm install
npm run dev
```

Yayındaki hâlini denemek için:

```powershell
npm run build
npm run preview
```

Kontroller: `npm run typecheck`, `npm run lint`.

## Teknik notlar

- Next.js 16 (statik dışa aktarım, `output: 'export'`), TypeScript, Tailwind CSS 4, Recharts, Dexie (IndexedDB).
- Tutarlar kuruş cinsinden tam sayı, tarihler `YYYY-AA-GG` metni olarak saklanır; "bugün" İstanbul saatine göre hesaplanır.
- Tüm veri işlemleri `src/data/` altındaki servis katmanından geçer. İleride PostgreSQL / Supabase gibi ortak bir veritabanına geçmek için yalnızca bu katman değişir; ekranlar aynı kalır.
- Silinen kayıtlar işaretlenerek tutulur (`deletedAt`), böylece iki cihaz birleştirilirken silme de aktarılır.
- Uygulama dosyaları ilk açılışta cihaza kaydedilir (`sw.js`); sonraki açılışlar interneti beklemez, internetsizken de kayıt girilir. Dosyayı `npm run build` içinde `scripts/postbuild.mjs` üretir. Güncelleme bir sonraki açılışta görünür.
- Simgeler: `node scripts/make-icons.mjs` (ek paket gerektirmez).
