// Song ngữ Việt - Anh (NFR-16) bằng react-i18next.
// Chữ nằm trong src/i18n/locales/vi.ts (bản gốc) và en.ts (bản dịch, TypeScript bắt buộc đủ khóa như vi.ts).
// Trong component: const { t } = useTranslation(); t('search.title'). Ngoài component: import i18n from '@/i18n'; i18n.t(...).
//
// Ngôn ngữ chọn được lưu ở trình duyệt. Lần đầu vào: theo ngôn ngữ của trình duyệt (SRS: "mặc định theo ngôn ngữ thiết bị"),
// trình duyệt không có tiếng Việt thì dùng tiếng Anh. Backend chưa lưu ngôn ngữ của tài khoản nên chưa đồng bộ giữa các máy.

import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { en } from './locales/en'
import { vi } from './locales/vi'

export const LANGUAGES = ['vi', 'en'] as const
export type Language = (typeof LANGUAGES)[number]

const STORAGE_KEY = 'roommate.lang'

function readStored(): Language | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return value === 'vi' || value === 'en' ? value : null
  } catch {
    return null
  }
}

function fromBrowser(): Language {
  const list = navigator.languages?.length ? navigator.languages : [navigator.language]
  return list.some((l) => l?.toLowerCase().startsWith('vi')) ? 'vi' : 'en'
}

function applyToDocument(lang: Language) {
  document.documentElement.lang = lang
}

void i18n.use(initReactI18next).init({
  resources: { vi: { translation: vi }, en: { translation: en } },
  lng: readStored() ?? fromBrowser(),
  fallbackLng: 'vi',
  supportedLngs: LANGUAGES,
  // React tự chống chèn mã HTML khi hiển thị chữ, không cần i18next làm thêm
  interpolation: { escapeValue: false },
  returnNull: false,
})

applyToDocument(currentLanguage())
i18n.on('languageChanged', (lng) => applyToDocument(lng === 'en' ? 'en' : 'vi'))

export function currentLanguage(): Language {
  return i18n.resolvedLanguage === 'en' ? 'en' : 'vi'
}

/** Mã vùng cho Intl (định dạng số, ngày) theo ngôn ngữ đang dùng */
export function currentLocale(): string {
  return currentLanguage() === 'en' ? 'en-US' : 'vi-VN'
}

export function setLanguage(lang: Language) {
  try {
    localStorage.setItem(STORAGE_KEY, lang)
  } catch {
    // Trình duyệt chặn lưu (chế độ riêng tư): vẫn đổi ngôn ngữ cho lần xem này
  }
  void i18n.changeLanguage(lang)
}

export default i18n
