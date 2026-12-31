/**
 * MahoraPeak — Özel Yazı Tipleri (Font Efektleri) Kataloğu
 * Tüm fontlar Türkçe karakterleri (İ, Ş, Ç, Ğ, Ü, Ö, ı, ş, ç, ğ, ü, ö)
 * latin-ext üzerinden eksiksiz destekler.
 */

export const NAME_FONTS = [
  // ── Yaygın (Common) ───────────────────────────────────────────
  {
    id: 'font_cyber_terminal',
    label: 'Siber Terminal',
    category: 'name_fonts',
    rarity: 'common',
    price: 15000,
    fontFamily: "'Chakra Petch', 'Inter', sans-serif",
    commentFontFamily: "'Chakra Petch', 'Inter', sans-serif",
    letterSpacing: '0.04em',
    commentLetterSpacing: '0.02em',
    effectClass: 'mp-font-fx-cyber',
    commentEffectClass: 'mp-comment-fx-cyber',
    elitePlans: [],
    previewNote: 'Keskin teknolojik manga başlık stili',
  },
  {
    id: 'font_sokak_imza',
    label: 'Sokak İmza',
    category: 'name_fonts',
    rarity: 'common',
    price: 20000,
    fontFamily: "'Caveat', cursive",
    commentFontFamily: "'Caveat', cursive",
    letterSpacing: '0.02em',
    commentLetterSpacing: '0.01em',
    commentScale: 1.18,
    effectClass: 'mp-font-fx-hand',
    commentEffectClass: 'mp-comment-fx-hand',
    elitePlans: [],
    previewNote: 'Samimi el yazısı imza stili',
  },

  // ── Sıradışı (Uncommon) ───────────────────────────────────────
  {
    id: 'font_neon_futur',
    label: 'Neon Fütürist',
    category: 'name_fonts',
    rarity: 'uncommon',
    price: 35000,
    fontFamily: "'Orbitron', 'Inter', sans-serif",
    commentFontFamily: "'Chakra Petch', 'Inter', sans-serif",
    letterSpacing: '0.07em',
    commentLetterSpacing: '0.03em',
    effectClass: 'mp-font-fx-neon',
    commentEffectClass: 'mp-comment-fx-neon',
    elitePlans: [],
    previewNote: 'Siberpunk neon parıltılı geometrik font',
  },
  {
    id: 'font_retro_piksel',
    label: 'Retro Piksel',
    category: 'name_fonts',
    rarity: 'uncommon',
    price: 45000,
    fontFamily: "'Silkscreen', monospace",
    commentFontFamily: "'Silkscreen', monospace",
    letterSpacing: '0.02em',
    commentLetterSpacing: '0.01em',
    commentScale: 0.9,
    effectClass: 'mp-font-fx-pixel',
    commentEffectClass: 'mp-comment-fx-pixel',
    elitePlans: [],
    previewNote: '8-bit isekai oyun arayüzü stili',
  },
  {
    id: 'font_el_yazisi',
    label: 'Karanlık Kalem',
    category: 'name_fonts',
    rarity: 'uncommon',
    price: 50000,
    fontFamily: "'Marck Script', cursive",
    commentFontFamily: "'Marck Script', cursive",
    letterSpacing: '0.03em',
    commentLetterSpacing: '0.02em',
    commentScale: 1.18,
    effectClass: 'mp-font-fx-script',
    commentEffectClass: 'mp-comment-fx-script',
    elitePlans: [],
    previewNote: 'Zarif gotik-romantik kaligrafi',
  },

  // ── Nadir (Rare) ──────────────────────────────────────────────
  {
    id: 'font_imparator_serif',
    label: 'İmparator Serif',
    category: 'name_fonts',
    rarity: 'rare',
    price: 95000,
    fontFamily: "'Cinzel Decorative', Georgia, serif",
    commentFontFamily: "'Cinzel', Georgia, serif",
    letterSpacing: '0.06em',
    commentLetterSpacing: '0.03em',
    effectClass: 'mp-font-fx-imperial',
    commentEffectClass: 'mp-comment-fx-imperial',
    elitePlans: [],
    previewNote: 'Soylu krallık ve fantastik manhwa tacı',
  },
  {
    id: 'font_karanlik_gotik',
    label: 'Karanlık Gotik',
    category: 'name_fonts',
    rarity: 'rare',
    price: 125000,
    fontFamily: "'Grenze Gotisch', Georgia, serif",
    commentFontFamily: "'Grenze Gotisch', Georgia, serif",
    letterSpacing: '0.04em',
    commentLetterSpacing: '0.02em',
    commentScale: 1.08,
    effectClass: 'mp-font-fx-gothic',
    commentEffectClass: 'mp-comment-fx-gothic',
    elitePlans: [],
    previewNote: 'Berserk tarzı karanlık fantezi gotik harfler',
  },
  {
    id: 'font_cizgi_roman',
    label: 'Shonen Aksiyon',
    category: 'name_fonts',
    rarity: 'rare',
    price: 150000,
    fontFamily: "'Bangers', Impact, sans-serif",
    commentFontFamily: "'Chakra Petch', sans-serif",
    letterSpacing: '0.08em',
    commentLetterSpacing: '0.03em',
    effectClass: 'mp-font-fx-shonen',
    commentEffectClass: 'mp-comment-fx-shonen',
    elitePlans: [],
    previewNote: 'Yüksek enerjili shonen kapak tipografisi',
  },

  // ── Efsanevi (Legendary — Elite Gölge/Hükümdar/Aethe dahil) ───
  {
    id: 'font_samuray_fircasi',
    label: 'Samuray Fırçası',
    category: 'name_fonts',
    rarity: 'legendary',
    price: 300000,
    fontFamily: "'Rubik Wet Paint', Impact, sans-serif",
    commentFontFamily: "'Grenze Gotisch', Georgia, serif",
    letterSpacing: '0.05em',
    commentLetterSpacing: '0.02em',
    effectClass: 'mp-font-fx-samurai',
    commentEffectClass: 'mp-comment-fx-samurai',
    elitePlans: ['shadow', 'ruler', 'aethe'],
    eliteLabel: 'Gölge+ Ücretsiz',
    previewNote: 'Mürekkep darbeleri + canlı kızıl aura parıltısı',
  },
  {
    id: 'font_glitch_evren',
    label: 'Bozulmuş Gerçeklik',
    category: 'name_fonts',
    rarity: 'legendary',
    price: 450000,
    fontFamily: "'Rubik Glitch', 'Orbitron', sans-serif",
    commentFontFamily: "'Chakra Petch', sans-serif",
    letterSpacing: '0.06em',
    commentLetterSpacing: '0.03em',
    effectClass: 'mp-font-fx-glitch',
    commentEffectClass: 'mp-comment-fx-glitch',
    elitePlans: ['ruler', 'aethe'],
    eliteLabel: 'Hükümdar+ Ücretsiz',
    previewNote: 'Animasyonlu RGB glitch bozulma efekti',
  },

  // ── Gizemli (Mythic — Hükümdar & Aethe prestij serisi) ────────
  {
    id: 'font_kizil_hukumdar',
    label: 'Kızıl Hükümdar',
    category: 'name_fonts',
    rarity: 'mythic',
    price: 750000,
    fontFamily: "'Cinzel Decorative', Georgia, serif",
    commentFontFamily: "'Cinzel', Georgia, serif",
    letterSpacing: '0.08em',
    commentLetterSpacing: '0.03em',
    effectClass: 'mp-font-fx-sovereign',
    commentEffectClass: 'mp-comment-fx-sovereign',
    elitePlans: ['ruler', 'aethe'],
    eliteLabel: 'Hükümdar+ Ücretsiz',
    previewNote: 'Nefes alan kan kırmızısı & altın hükümdar aurası',
  },
  {
    id: 'font_kozmik_aethe',
    label: 'Kozmik Aethe',
    category: 'name_fonts',
    rarity: 'mythic',
    price: 950000,
    fontFamily: "'Syncopate', 'Orbitron', sans-serif",
    commentFontFamily: "'Chakra Petch', sans-serif",
    letterSpacing: '0.12em',
    commentLetterSpacing: '0.04em',
    effectClass: 'mp-font-fx-cosmic',
    commentEffectClass: 'mp-comment-fx-cosmic',
    elitePlans: ['aethe'],
    eliteLabel: 'Aethe Ücretsiz',
    previewNote: 'Geniş kozmik harfler + mor-kızıl yıldız titreşimi',
  },
];

export const NAME_FONT_MAP = Object.fromEntries(NAME_FONTS.map((f) => [f.id, f]));

/**
 * Verilen font ID'sine karşılık gelen font objesini döner.
 */
export function getNameFont(fontId) {
  if (!fontId || fontId === 'none') return null;
  return NAME_FONT_MAP[fontId] || null;
}

/**
 * Kullanıcının bu özel yazı tipini kullanıp kullanamayacağını kontrol eder:
 * 1) Aura Market'ten satın alınmışsa (unlocked_effects)
 * 2) Kullanıcının aktif Elite paketi (shadow / ruler / aethe) bu fontu içeriyorsa
 */
export function isFontUnlockedForUser(fontId, user) {
  if (!user || !fontId || fontId === 'none') return false;
  if (Array.isArray(user.unlocked_effects) && user.unlocked_effects.includes(fontId)) {
    return true;
  }
  const font = NAME_FONT_MAP[fontId];
  if (!font || !font.elitePlans?.length) return false;
  if (user.is_elite && user.active_plan_id && font.elitePlans.includes(user.active_plan_id)) {
    return true;
  }
  return false;
}

/**
 * Kullanıcı adı için font sınıfı ve inline stil döner.
 * Mevcut nametag (doku/GIF) efektiyle çakışmadan birlikte çalışır.
 */
export function getNameFontStyle(mix, baseStyle = {}) {
  const font = getNameFont(mix?.name_font);
  if (!font) return { className: '', style: baseStyle };
  return {
    className: font.effectClass || '',
    style: {
      ...baseStyle,
      fontFamily: font.fontFamily,
      letterSpacing: font.letterSpacing,
    },
  };
}

/**
 * Yorum metni için okunaklı özel yazı tipi sınıfı ve inline stil döner.
 * Kullanıcı profil ayarlarından "Yorum Metninde Göster" seçeneğini kapatmadıysa uygulanır.
 */
export function getCommentTextFontStyle(mix) {
  if (!mix || mix.comment_font_enabled === false) {
    return { className: '', style: {} };
  }
  const font = getNameFont(mix.name_font);
  if (!font) return { className: '', style: {} };
  return {
    className: `mp-comment-font-text ${font.commentEffectClass || ''}`.trim(),
    style: {
      fontFamily: font.commentFontFamily || font.fontFamily,
      letterSpacing: font.commentLetterSpacing || '0.02em',
      ...(font.commentScale ? { fontSize: `${font.commentScale}em` } : {}),
    },
  };
}

