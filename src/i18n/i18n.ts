import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { LOCALE_STORAGE_KEY } from '@/i18n/locale'
import en from '@/i18n/locales/en.json'

function storedLng(): string {
  const s = localStorage.getItem(LOCALE_STORAGE_KEY)
  if (s === 'en') return s
  return 'en'
}

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
  },
  lng: storedLng(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
})

i18n.on('languageChanged', (lng) => {
  if (lng === 'en') {
    localStorage.setItem(LOCALE_STORAGE_KEY, lng)
  }
})

export default i18n
