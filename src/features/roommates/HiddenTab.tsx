import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { getHiddenRoommates, unhideRoommate } from '@/api/roommates'
import { useUser } from '@/auth/session'
import { useAsync } from '@/hooks/useAsync'
import { personName } from '@/lib/chat'
import { timeAgo } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { toast } from '@/components/ui/toast'
import { PersonPhoto } from './Bits'
import styles from './HiddenTab.module.css'
import page from './RoommatesPage.module.css'

// Những người mình đã ẩn khỏi gợi ý (FR-RM-07). Bỏ ẩn thì họ có thể xuất hiện lại trong gợi ý nếu vẫn hợp lọc cứng.
export function HiddenTab({ onChanged }: { onChanged: () => void }) {
  const { t } = useTranslation()
  const user = useUser()
  const list = useAsync(() => getHiddenRoommates(), [user?.id])
  const [restored, setRestored] = useState<string[]>([])
  const [busy, setBusy] = useState<string | null>(null)

  async function unhide(id: string, name: string) {
    setBusy(id)
    try {
      await unhideRoommate(id)
      setRestored((prev) => [...prev, id])
      toast(t('roommates.hidden.restored', { name }), { tone: 'success' })
      onChanged()
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), { tone: 'error' })
    } finally {
      setBusy(null)
    }
  }

  const items = (list.data ?? []).filter((h) => !restored.includes(h.user.id))

  if (list.error)
    return (
      <div className={`glass ${page.state}`} role="alert">
        <strong>{list.error.message}</strong>
        <Button variant="outline" size="sm" onClick={list.reload}>
          {t('common.retry')}
        </Button>
      </div>
    )
  if (!list.data)
    return (
      <div className={`glass ${page.state}`} aria-busy="true">
        {t('common.loading')}
      </div>
    )
  if (items.length === 0)
    return (
      <div className={`glass ${page.state}`}>
        <span className={page.stateIcon}>
          <Icon name="eyeOff" size={26} />
        </span>
        <strong>{t('roommates.hidden.emptyTitle')}</strong>
        <span>{t('roommates.hidden.emptyText')}</span>
      </div>
    )

  return (
    <div className={page.tab}>
      <p className={page.tabHint}>{t('roommates.hidden.hint')}</p>
      <ul className={`glass ${styles.list}`}>
        {items.map((h) => {
          const name = personName(h.user, t)
          return (
            <li key={h.user.id} className={styles.row}>
              <PersonPhoto name={name} url={h.user.avatarUrl} size="sm" />
              <div className={styles.text}>
                <strong>{name}</strong>
                <span>{t('roommates.hidden.at', { time: timeAgo(h.hiddenAt) })}</span>
              </div>
              <Button size="sm" variant="outline" iconLeft="eye" onClick={() => unhide(h.user.id, name)} loading={busy === h.user.id}>
                {t('roommates.hidden.unhide')}
              </Button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
