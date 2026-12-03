import { Link } from '@/components/nav/AppLink'
import { useTranslation } from 'react-i18next'
import { Icon } from './Icon'
import { dismissToast, useToasts } from './toast'
import styles from './Toaster.module.css'

export function Toaster() {
  const toasts = useToasts()
  const { t } = useTranslation()
  return (
    <div className={styles.stack} role="status" aria-live="polite">
      {toasts.map((item) => (
        <div key={item.id} className={`${styles.toast} ${styles[item.tone]}`}>
          <Icon name={item.tone === 'error' ? 'info' : 'check'} size={16} strokeWidth={2.4} className={styles.icon} />
          <span className={styles.text}>{item.text}</span>
          {item.action && (
            <Link to={item.action.to} className={styles.action} onClick={() => dismissToast(item.id)}>
              {item.action.label}
            </Link>
          )}
          <button type="button" className={styles.close} aria-label={t('common.close')} onClick={() => dismissToast(item.id)}>
            <Icon name="x" size={14} strokeWidth={2.4} />
          </button>
        </div>
      ))}
    </div>
  )
}
