import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useAppNavigate } from '@/components/nav/useAppNavigate'
import { useTranslation } from 'react-i18next'
import type { RoomDetail } from '@/types/roomDetail'
import { paths } from '@/routes'
import { revealPhone, startConversation } from '@/api/rooms'
import { loginPath } from '@/auth/redirect'
import { useUser } from '@/auth/session'
import { formatArea, formatRating, formatVnd, initials } from '@/lib/format'
import { capitalize, travelModeLabel } from '@/lib/labels'
import { formatPhone } from '@/lib/validate'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { toast } from '@/components/ui/toast'
import { depositText, joinedText, statusText } from './roomText'
import styles from './RoomDetail.module.css'

type ContactCardProps = {
  room: RoomDetail
  onBook: () => void
}

/** Giá, tóm tắt và các nút liên hệ (cột phải, dính khi cuộn). Hiện số, chat, đặt lịch chỉ dành cho Người thuê (BR-25) */
export function ContactCard({ room, onBook }: ContactCardProps) {
  const { t } = useTranslation()
  const contact = useContact(room)
  const nearest = room.travelTimes[0]

  return (
    <aside className={`glass ${styles.contact}`} aria-label={t('room.contact.label')}>
      <div>
        <span className={styles.bigPrice}>
          {formatVnd(room.monthlyRent)}
          <span>{t('common.perMonth')}</span>
        </span>
        <p className={styles.muted}>
          {depositText(room)} · {statusText(room)}
        </p>
      </div>
      <ul className={styles.quick}>
        <li>
          <Icon name="sliders" size={15} /> {formatArea(room.areaM2)} m²
        </li>
        <li>
          <Icon name="users" size={15} /> {capitalize(t('card.maxOccupants', { count: room.maxOccupants }))}
        </li>
        {nearest && nearest.motorbikeMinutes !== null && (
          <li>
            <Icon name="cap" size={15} /> {t('room.contact.toCampus', { time: t('travel.minutes', { count: nearest.motorbikeMinutes, mode: travelModeLabel('motorbike') }), school: nearest.schoolShortName ?? nearest.schoolName })}
          </li>
        )}
      </ul>
      <a href="#chu-tro" className={styles.hostRow}>
        <span className={styles.avatar}>{initials(room.landlord.fullName)}</span>
        <span className={styles.hostText}>
          <b>{room.landlord.fullName}</b>
          <span>
            {room.landlord.ratingCount > 0 && <>★ {formatRating(room.landlord.ratingAverage)} · </>}
            {joinedText(room.landlord.joinedAt)} · {t('room.landlord.listings', { count: room.landlord.activeListings })}
          </span>
        </span>
        <Icon name="chevR" size={16} />
      </a>
      {contact.ownerNote ? (
        <p className={styles.ownerNote}>
          <Icon name="info" size={15} /> {contact.ownerNote}
        </p>
      ) : (
        <>
          <Button size="lg" iconLeft="chat" className={styles.wide} onClick={contact.chat} disabled={contact.chatting}>
            {t('room.contact.chat')}
          </Button>
          <Button size="lg" variant="outline" iconLeft="cal" className={styles.wide} onClick={() => contact.requireTenant(onBook)}>
            {t('room.contact.book')}
          </Button>
          <div className={styles.phone}>
            <Icon name="phone" size={16} />
            {contact.phone ? (
              <a href={`tel:${contact.phone}`} className={styles.phoneNumber}>
                {formatPhone(contact.phone)}
              </a>
            ) : (
              <span className={styles.phoneMask} aria-label={t('room.contact.phoneHidden')}>
                09•• ••• •••
              </span>
            )}
            {contact.phone ? (
              <Button href={`tel:${contact.phone}`} size="sm">
                {t('room.contact.call')}
              </Button>
            ) : (
              <Button size="sm" onClick={contact.reveal} disabled={contact.revealing}>
                {t('room.contact.reveal')}
              </Button>
            )}
          </div>
          <p className={styles.small}>{t('room.contact.phoneNote')}</p>
        </>
      )}
    </aside>
  )
}

/** Thanh dưới cùng trên điện thoại: giá và hai nút chính */
export function MobileBar({ room, onBook }: ContactCardProps) {
  const { t } = useTranslation()
  const contact = useContact(room)
  if (contact.ownerNote) return null
  return (
    <div className={`glass ${styles.mobileBar}`}>
      <span className={styles.mobilePrice}>
        {formatVnd(room.monthlyRent)}
        <span>{t('common.perMonth')}</span>
      </span>
      <Button variant="outline" size="sm" iconLeft="chat" onClick={contact.chat} disabled={contact.chatting} aria-label={t('room.contact.chat')}>
        {t('room.contact.chatShort')}
      </Button>
      <Button size="sm" iconLeft="cal" onClick={() => contact.requireTenant(onBook)}>
        {t('room.contact.bookShort')}
      </Button>
    </div>
  )
}

function useContact(room: RoomDetail) {
  const { t } = useTranslation()
  const user = useUser()
  const navigate = useAppNavigate()
  const location = useLocation()
  const [phone, setPhone] = useState<string | null>(null)
  const [revealing, setRevealing] = useState(false)
  const [chatting, setChatting] = useState(false)

  // Chủ trọ, Admin xem tin: không có nút liên hệ (backend chỉ cho Người thuê)
  const ownerNote = !user || user.role === 'Tenant' ? null : user.id === room.landlord.id ? t('room.contact.yourListing') : t('room.contact.tenantOnly')

  function requireTenant(action: () => void) {
    if (!user) navigate(loginPath(location.pathname + location.search))
    else action()
  }

  return {
    phone,
    revealing,
    chatting,
    ownerNote,
    requireTenant,
    reveal: () =>
      requireTenant(async () => {
        setRevealing(true)
        try {
          setPhone(await revealPhone(room.id))
        } catch (e) {
          toast(e instanceof Error ? e.message : String(e), { tone: 'error' })
        } finally {
          setRevealing(false)
        }
      }),
    chat: () =>
      requireTenant(async () => {
        setChatting(true)
        try {
          const conversation = await startConversation(room.id)
          navigate(`${paths.messages}?hoi-thoai=${conversation.id}`)
        } catch (e) {
          toast(e instanceof Error ? e.message : String(e), { tone: 'error' })
          setChatting(false)
        }
      }),
  }
}
