import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { currentLanguage, LANGUAGES } from '@/i18n'
import styles from './StableText.module.css'

/**
 * Chữ giữ nguyên bề rộng khi đổi VI | EN: xếp chồng chữ của mọi ngôn ngữ vào cùng một ô, chỉ hiện chữ đang chọn,
 * nên ô luôn rộng bằng chữ dài nhất. Dùng cho thanh menu và nút cạnh nút đổi ngôn ngữ, để bấm đổi thì
 * không có gì xô lệch (ví dụ "Đăng nhập" dài hơn "Log in").
 *
 *   <StableText text={(t) => t('header.login')} />
 */
export function StableText({ text }: { text: (t: TFunction) => string }) {
  const { i18n } = useTranslation()
  const current = currentLanguage()
  return (
    <span className={styles.stack}>
      {LANGUAGES.map((lng) =>
        lng === current ? (
          <span key={lng}>{text(i18n.getFixedT(lng))}</span>
        ) : (
          <span key={lng} lang={lng} className={styles.ghost} aria-hidden="true">
            {text(i18n.getFixedT(lng))}
          </span>
        ),
      )}
    </span>
  )
}
