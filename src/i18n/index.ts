import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { useUiStore } from '@/stores/uiStore';
import en from './en.json';
import ne from './ne.json';

/**
 * English and Nepali (NFR-USE-03). Keys are the English text itself, so en.json is an identity map
 * kept for translators and ne.json holds the Nepali strings; a missing Nepali string falls back to English.
 */
void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, ne: { translation: ne } },
  lng: useUiStore.getState().language,
  fallbackLng: 'en',
  keySeparator: false,
  nsSeparator: false,
  returnEmptyString: false,
  interpolation: { escapeValue: false },
});

useUiStore.subscribe((s) => {
  if (i18n.language !== s.language) void i18n.changeLanguage(s.language);
  document.documentElement.lang = s.language;
});

export default i18n;
