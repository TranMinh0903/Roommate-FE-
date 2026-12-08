import { useTranslation } from 'react-i18next'
import type { Profile } from '@/types/auth'
import { paths } from '@/routes'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import styles from './RoommatesPage.module.css'

// Chưa đủ điều kiện tạo hồ sơ ở ghép (BR-40, 409 PROFILE_INCOMPLETE): thiếu ảnh đại diện hoặc giới tính ở trang Tài khoản.
// Hiện từng mục còn thiếu và nút sang trang Tài khoản, nơi có ô giới tính và ô chọn ảnh đại diện.
export function ProfileGate({ account }: { account: Profile | null }) {
  const { t } = useTranslation()
  const items = [
    { key: 'avatar', done: Boolean(account?.avatarUrl?.trim()) },
    { key: 'gender', done: Boolean(account?.gender) },
  ] as const
  return (
    <div className={`glass ${styles.state}`}>
      <span className={styles.stateIcon}>
        <Icon name="user" size={26} />
      </span>
      <strong>{t('roommates.gate.title')}</strong>
      <span>{t('roommates.gate.text')}</span>
      <ul className={styles.checklist}>
        {items.map((i) => (
          <li key={i.key} className={i.done ? styles.done : undefined}>
            <span className={styles.tick} aria-hidden="true">
              <Icon name={i.done ? 'check' : 'x'} size={12} strokeWidth={3} />
            </span>
            {t(`roommates.gate.${i.key}`)}
            <span className="sr-only">{i.done ? t('roommates.gate.done') : t('roommates.gate.missing')}</span>
          </li>
        ))}
      </ul>
      <Button to={paths.changePassword} iconRight="arrow">
        {t('roommates.gate.cta')}
      </Button>
    </div>
  )
}
