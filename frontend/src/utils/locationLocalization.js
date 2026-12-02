const PROVINCE_TRANSLATIONS = {
  // Kigali City
  'umujyi wa kigali': { rw: 'Umujyi wa Kigali', en: 'Kigali City', fr: 'Ville de Kigali' },
  'kigali city': { rw: 'Umujyi wa Kigali', en: 'Kigali City', fr: 'Ville de Kigali' },
  'ville de kigali': { rw: 'Umujyi wa Kigali', en: 'Kigali City', fr: 'Ville de Kigali' },
  'kigali': { rw: 'Umujyi wa Kigali', en: 'Kigali City', fr: 'Ville de Kigali' },

  // Northern
  'amajyaruguru': { rw: 'Amajyaruguru', en: 'Northern', fr: 'Nord' },
  'northern': { rw: 'Amajyaruguru', en: 'Northern', fr: 'Nord' },
  'northern province': { rw: 'Amajyaruguru', en: 'Northern', fr: 'Nord' },
  'nord': { rw: 'Amajyaruguru', en: 'Northern', fr: 'Nord' },
  'province du nord': { rw: 'Amajyaruguru', en: 'Northern', fr: 'Nord' },

  // Southern
  'amajyepfo': { rw: 'Amajyepfo', en: 'Southern', fr: 'Sud' },
  'southern': { rw: 'Amajyepfo', en: 'Southern', fr: 'Sud' },
  'southern province': { rw: 'Amajyepfo', en: 'Southern', fr: 'Sud' },
  'sud': { rw: 'Amajyepfo', en: 'Southern', fr: 'Sud' },
  'province du sud': { rw: 'Amajyepfo', en: 'Southern', fr: 'Sud' },

  // Eastern
  'iburasirazuba': { rw: 'Iburasirazuba', en: 'Eastern', fr: 'Est' },
  'eastern': { rw: 'Iburasirazuba', en: 'Eastern', fr: 'Est' },
  'eastern province': { rw: 'Iburasirazuba', en: 'Eastern', fr: 'Est' },
  'est': { rw: 'Iburasirazuba', en: 'Eastern', fr: 'Est' },
  "province de l'est": { rw: 'Iburasirazuba', en: 'Eastern', fr: 'Est' },

  // Western
  'iburengerazuba': { rw: 'Iburengerazuba', en: 'Western', fr: 'Ouest' },
  'western': { rw: 'Iburengerazuba', en: 'Western', fr: 'Ouest' },
  'western province': { rw: 'Iburengerazuba', en: 'Western', fr: 'Ouest' },
  'ouest': { rw: 'Iburengerazuba', en: 'Western', fr: 'Ouest' },
  "province de l'ouest": { rw: 'Iburengerazuba', en: 'Western', fr: 'Ouest' },

  // Country label
  'rwanda': { rw: 'U Rwanda', en: 'Rwanda', fr: 'Rwanda' },
};

export function localizeLocationName(name, lang = 'en') {
  if (!name) return '';
  const raw = String(name).trim();
  const key = raw.toLowerCase();
  const match = PROVINCE_TRANSLATIONS[key];
  if (match) {
    return match[lang] || match.en || raw;
  }
  return raw;
}
