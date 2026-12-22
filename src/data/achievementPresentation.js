const TITLE_OVERRIDES = {
  'Efsanevi Rütbe': 'Ulusal Avcı',
  Yardımsever: 'Topluluk Desteği',
  'Siber Kütüphane': 'Kişisel Koleksiyon',
  'Pazartesi Sendromu Yok': 'Pazartesi Nöbeti',
  'Teğmenin Emri': 'İlk Rütbe',
  'Elit Tabaka': 'Elit Yolculuk',
  'Apolet Sahibi': 'Rütbe Koleksiyoncusu',
  Sporcu: 'Saha Ustası',
  'Sabah Şerifleri': 'Sabah Nöbetçisi',
  'Seri Katili': 'Seri Tamamlayıcısı',
  'Dilim Hayat': 'Sakin Hikâyeler',
  Tarihçi: 'Tarih Arşivcisi',
  Gurme: 'Yazar Koleksiyoncusu',
  'Grup Lideri': 'Topluluk Kurucusu',
  'Macera Perest': 'Macera Yolcusu',
  'Kütüphane Faresi': 'Arşiv Gezgini',
  'Üstün Avcı': 'Seviye Ustası',
  'Manga Hükümdarı': 'Zirvenin Sahibi',
  '4:30 Disiplini': 'Şafak Nöbeti',
  'Masaüstü Canavarı': 'Masaüstü Okuru',
  'Manga Mühendisi': 'Seri Kaşifi',
  'Siber Şövalye': 'Günlük XP Nöbetçisi',
  'Okuma Tanrısı': 'Sayfa Ustası',
  'Siber Sosyete': 'Topluluk Gezgini',
  'KOZMİK TANRI': 'Kozmik Tamamlanış',
};

const DESCRIPTION_OVERRIDES = {
  'Efsanevi Rütbe': 'Ulusal Avcı rütbesine ulaş.',
  Yardımsever: 'Topluluktan bir kullanıcının sorusuna yardımcı bir yanıt ver.',
  'Siber Kütüphane': 'Kendi okuma listeni oluştur.',
  'Pazartesi Sendromu Yok': 'Pazartesi günü saat 08.00’de bir bölüm oku.',
  'Teğmenin Emri': 'İlk rütbe atlamanı gerçekleştir.',
  'Elit Tabaka': 'Elite üyeliğe yüksel.',
  'Apolet Sahibi': 'Üç farklı Discord rütbesi kazan.',
  Sporcu: 'Üç spor temalı seri oku.',
  'Sabah Şerifleri': 'Beş gün boyunca 06.00–09.00 arasında bölüm oku.',
  'Seri Katili': 'Beş farklı seriyi tamamla.',
  'Dilim Hayat': 'Beş Slice of Life serisi oku.',
  Tarihçi: 'Beş Historical serisi oku.',
  Gurme: 'On farklı yazarın serisini oku.',
  'Grup Lideri': 'Bir mesajlaşma grubunda yedi kişiye ulaş.',
  'Romantik Ruh': 'On Romance serisi oku.',
  'Macera Perest': 'On beş Adventure serisi oku.',
  'Kütüphane Faresi': 'Elli bölüm tamamla.',
  'Üstün Avcı': 'Seviye 50’ye ulaş.',
  'Manga Hükümdarı': 'Seviye 100’e ulaş.',
  '4:30 Disiplini': 'Saat 04.30’da bir bölüm tamamla.',
  'Masaüstü Canavarı': 'Bilgisayardan 500 sayfa oku.',
  'Manga Mühendisi': '500 farklı seriyi keşfet.',
  'Siber Şövalye': 'Bir günde 1.000 XP kazan.',
  'Okuma Tanrısı': 'Toplam 10.000 sayfa oku.',
  'Beğeni Yağmuru': 'Elli bölümü beğen.',
  'Çaylaklıktan Çıkış': 'Seviye 25’e ulaş.',
  'KOZMİK TANRI': 'Başarım koleksiyonundaki tüm mühürleri aç.',
  'GİZLİ BAŞARIM': 'Bu başarım açılana kadar ayrıntıları gizli kalır.',
};

const cleanPunctuation = value => String(value || '')
  .replace(/\s+amk\b/gi, '')
  .replace(/\bdaa\b/gi, 'da')
  .replace(/\s+([,.!?])/g, '$1')
  .trim();

export function getAchievementPresentation(achievement = {}) {
  const sourceName = String(achievement.name || 'Başarım');
  const name = TITLE_OVERRIDES[sourceName] || sourceName;
  const description = DESCRIPTION_OVERRIDES[sourceName]
    || cleanPunctuation(achievement.description)
    || 'Bu mührü açmak için belirtilen hedefi tamamla.';

  return { ...achievement, name, description };
}
