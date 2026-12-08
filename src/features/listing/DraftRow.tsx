import { useTranslation } from 'react-i18next'
import { paths } from '@/routes'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Photo } from '@/components/ui/Photo'
import { formatArea, formatMillions, timeAgo } from '@/lib/format'
import { LISTING } from '@/lib/rules'
import { RowMenu } from '@/features/properties/RoomRow'
import row from '@/features/properties/RoomRow.module.css'
import { checklist } from './checklist'
import type { ListingDraft } from './drafts'

type DraftRowProps = {
  draft: ListingDraft
  onDelete: (draft: ListingDraft) => void
}

// Bản nháp trong Dãy trọ của tôi (thiết kế QuanLyPhong, phòng "Nháp"): chưa có trên server nên không có trạng thái phòng, thống kê;
// dòng nhắc nói điều kiện còn thiếu, nút Tiếp tục soạn mở lại Đăng phòng đúng bản nháp.
export function DraftRow({ draft, onDelete }: DraftRowProps) {
  const { t } = useTranslation()
  const r = draft.room
  const code = r.roomCode.trim() || '—'
  const failed = checklist(draft, t).filter((c) => !c.ok)
  const to = `${paths.host.newListing}?nhap=${draft.id}`
  let note: string
  if (draft.copiedFrom && r.images.length < LISTING.photosMin) note = t('properties.draft.copied', { code: draft.copiedFrom, min: LISTING.photosMin })
  else if (!r.images.length) note = t('properties.draft.noPhotos', { min: LISTING.photosMin })
  else if (failed.length) note = t('properties.draft.missing', { count: failed.length })
  else note = t('properties.draft.ready')

  return (
    <li className={row.row}>
      <div className={row.main}>
        <span className={row.photo}>{r.images[0] ? <Photo src={r.images[0].url} alt="" /> : <Icon name="photo" size={22} />}</span>
        <div className={row.info}>
          <div className={row.top}>
            <span className={row.code}>{code}</span>
            <Badge tone="neutral">{t('properties.draft.badge')}</Badge>
          </div>
          <span className={row.title}>{r.title.trim() || t('properties.draft.noTitle')}</span>
          <span className={row.meta}>
            {t('properties.row.meta', { area: r.areaM2 ? formatArea(Number(r.areaM2)) : '—', price: r.monthlyRent ? formatMillions(Number(r.monthlyRent)) : '—' })} ·{' '}
            <span className={row.visOff}>{t('properties.row.notShown')}</span>
          </span>
        </div>
        <div className={row.status}>
          <span className={row.lock}>{t('properties.draft.status', { time: timeAgo(draft.savedAt) })}</span>
        </div>
        <div className={row.stats} aria-hidden="true">
          <span>
            <Icon name="eye" size={15} /> –
          </span>
          <span>
            <Icon name="heart" size={15} /> –
          </span>
          <span>
            <Icon name="chat" size={15} /> –
          </span>
          <span>
            <Icon name="cal" size={15} /> –
          </span>
        </div>
        <div className={row.actions}>
          <Button to={to} variant="outline" size="sm">
            {t('properties.row.edit')}
          </Button>
          <RowMenu label={t('properties.row.more', { code })}>
            {(close) => (
              <button
                type="button"
                role="menuitem"
                className={`${row.menuItem} ${row.menuDanger}`}
                onClick={() => {
                  close()
                  onDelete(draft)
                }}
              >
                <Icon name="trash" size={16} /> {t('properties.draft.delete')}
              </button>
            )}
          </RowMenu>
        </div>
      </div>
      <div className={`${row.note} ${row.noteInfo}`}>
        <span>{note}</span>
        <Button to={to} variant="outline" size="sm">
          {t('properties.draft.continue')}
        </Button>
      </div>
    </li>
  )
}
