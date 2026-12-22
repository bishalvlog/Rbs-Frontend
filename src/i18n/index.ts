import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { useAuthStore } from '@/stores/authStore';
import { isLanguage, useUiStore } from '@/stores/uiStore';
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

// Each user keeps their own language: apply it on sign-in, PIN switch and sign-out.
useAuthStore.subscribe((s, prev) => {
  const lang = s.user?.language;
  if (s.user?.userId === prev.user?.userId && lang === prev.user?.language) return;
  const ui = useUiStore.getState();
  ui.setLanguage(isLanguage(lang) ? lang : ui.deviceLanguage);
});

export default i18n;
