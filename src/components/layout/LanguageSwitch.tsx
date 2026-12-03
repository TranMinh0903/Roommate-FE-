import { flushSync } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { currentLanguage, LANGUAGES, setLanguage, type Language } from '@/i18n'
import { runLanguageTransition } from '@/lib/viewTransition'
import styles from './LanguageSwitch.module.css'

/**
 * Nút VI | EN. Bấm thì viên trắng gạt sang bên kia (mép trước đi trước, mép sau theo sau nên viên hơi dãn ra
 * rồi thu lại), còn chữ ngôn ngữ mới loang ra từ chính nút này.
 * Chọn xong lưu ở trình duyệt, lần sau mở lại vẫn giữ (NFR-16).
 */
export function LanguageSwitch({ className }: { className?: string }) {
  const { t } = useTranslation() // đổi ngôn ngữ thì nút vẽ lại
  const lang = currentLanguage()

  function pick(code: Language, button: HTMLElement) {
    if (code === lang) return
    // flushSync: trang phải đổi xong chữ ngay trong lúc trình duyệt chụp ảnh trạng thái mới
    runLanguageTransition(button, () => flushSync(() => setLanguage(code)))
  }

  return (
    <div className={className ? `${styles.lang} ${className}` : styles.lang} data-on={lang} role="group" aria-label={t('header.language')}>
      <span className={styles.thumb} aria-hidden="true" />
      {LANGUAGES.map((code) => (
        <button
          key={code}
          type="button"
          lang={code}
          aria-pressed={lang === code}
          aria-label={t(`header.languageName.${code}`)}
          className={lang === code ? styles.on : undefined}
          onClick={(e) => pick(code, e.currentTarget.parentElement ?? e.currentTarget)}
        >
          {code.toUpperCase()}
        </button>
      ))}
    </div>
  )
}
