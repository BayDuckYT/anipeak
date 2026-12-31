# MahoraPeak iyileştirmeleri ve dağıtım

## Yerel doğrulama

```powershell
npm test
npm run build
npm run dev
```

Derleme artık sitemap üretmez ve yönlendirme dosyalarını silmez. Sitemap yenilemek için ayrıca `npm run sitemap` çalıştırılabilir. Bu komut izlenen sitemap dosyasını değiştirebilir.

## Veritabanı sırası

Önce veritabanının yedeğini alıp ayrı bir Supabase test projesinde doğrulayın. SQL dosyaları canlı projeye uygulanmadı. Dosyaları sırayla SQL Editor üzerinden çalıştırın.

1. `supabase/migrations/20261213000100_reader_access.sql` bölüm metadatasını ayırır, Premium içerik erişimini ve yetki alanlarını sınırlar.
2. `supabase/migrations/20261213000200_promo_redemption.sql` kupon kullanımını satır kilidiyle sunucuya taşır.
3. `supabase/migrations/20261213000300_profile_privacy.sql` özel profil alanlarını genel API erişiminden çıkarır.

İkinci dosya mevcut `promo_codes` tablosunu ve `patch_discount_coupons.sql` alanlarını gerektirir. Şema farklıysa önce test ortamında uyarlayın. 4. `supabase/migrations/20261213000400_legacy_password_rpc.sql` eski parola değiştirme RPC'lerinin istemci erişimini kapatır.

Yeni web sürümünü bu migration'larla birlikte dağıtın. Profil RPC'leri olmadan giriş ve profil ekranları tam çalışmaz. Üçüncü dosya diğer istemcilerin `profiles.*` sorgularını da etkiler. Bot, mobil ve masaüstü uygulamalarını ayrıca kontrol edin.

## Davranış değişiklikleri

- Sunucu yönetim uçları için `SUPABASE_URL` ve `SUPABASE_SERVICE_KEY` ortam değişkenleri gerekir. Anahtar yoksa yönetim uçları kapalı kalır. Anahtarı istemciye veya Git'e koymayın.
- Önceki sürümde servis anahtarı kaynak koda yazılmıştı. Supabase üzerinden anahtarı yenileyin ve ilgili servisleri yeni anahtarla yapılandırın. Git geçmişi ve varsa dağıtım kayıtlarını inceleyin.
- Yönetim sunucusundaki otomatik Git yayınlama ve geri alma uçları kapatıldı. Yayın işlemini kontrollü sürüm sürecinden yürütün.
- Giriş ve parola sıfırlama e-posta kullanır. Kullanıcı adı üzerinden e-posta sorgusu kaldırıldı.
- Premium satın alma Discord destek akışına yönlendirir. Web üzerinden ödeme doğrulaması bulunmadığından otomatik Premium açılmaz.
- Kuponlar sunucuda doğrulanır. Eski istemcinin kaydetmediği geçmiş kupon kullanımları otomatik olarak geri getirilemez.
- Genel profiller yalnızca seçilmiş görüntüleme alanlarını içerir. Yönetici profil listesi Baş Admin ve Yönetici rollerine ayrılmıştır.
- Okuyucuda dikey ve tek sayfa seçenekleri, yön ayarı, klavye gezinmesi ve sınırlı ön yükleme bulunur.

## Yayın öncesi kontrol

- Misafir, standart üye, Premium üye ve yönetici hesaplarıyla giriş ve bölüm erişimini test edin. Standart hesap doğrudan `chapters.pages` sorgusuyla Premium sayfalarını okuyamamalı.
- Standart hesap kendi rolünü, Premium durumunu veya susturma alanlarını değiştirememeli.
- Başka bir kullanıcının e-postası ve Discord doğrulama kodu genel profil sorgularında görünmemeli.
- Aynı kuponu iki kez ve eşzamanlı kullanmayı deneyin. Yalnızca bir kullanım başarılı olmalı.
- Profil düzenleme, mesajlar, yorumlar, yönetim paneli ve mevcut bot entegrasyonlarını test edin.
- Gerçek ödeme ve Aura Market işlemlerinde bakiye ve sahiplik doğrulaması hâlâ sunucuya taşınmalıdır. XP ve Aura alanları mevcut istemci akışlarında yazılabilir. Güvenilir para bakiyesi olarak kullanmayın.
- Premium sayfa adresleri herkese açık bir CDN üzerindeyse adresi bilen kişi görseli açabilir. İçerik koruması için özel depolama ve kısa süreli imzalı URL gerekir.
- Mevcut rol ve Premium kayıtlarını yayından önce denetleyin. Eski istemciyle değiştirilmiş kayıtlar migration tarafından otomatik düzeltilmez.
