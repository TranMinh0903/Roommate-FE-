import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { RoomImage } from '@/types/roomDetail'
import { Dialog } from '@/components/ui/Dialog'
import { Icon } from '@/components/ui/Icon'
import { Photo } from '@/components/ui/Photo'
import { photoTransitionName } from '@/lib/viewTransition'
import styles from './Gallery.module.css'

// Ảnh phòng (thiết kế ChiTietPhong): một ảnh lớn và 4 ảnh nhỏ; bấm ảnh nào mở xem lớn ảnh đó.
// Màn hẹp: các ảnh nằm thành dải vuốt ngang.
// Ảnh lớn đầu tiên nhận ảnh bay từ thẻ phòng vừa bấm (tên "room-photo", src/lib/viewTransition.ts).
// `pending`: đang tải chi tiết, mới có ảnh bìa từ thẻ phòng; các ô còn lại hiện khung chờ.
/** `roomId`: để ảnh đầu tiên nhận ảnh bay từ thẻ phòng vừa bấm (xem src/lib/viewTransition.ts) */
export function Gallery({ roomId, images, title, pending = false }: { roomId: string; images: RoomImage[]; title: string; pending?: boolean }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState<number | null>(null)
  const shown = images.slice(0, 5)
  const more = images.length - shown.length

  if (pending)
    return (
      <div className={styles.grid} data-count={5} aria-busy="true">
        <div className={styles.cell} data-vt-photo style={{ viewTransitionName: photoTransitionName(roomId) }}>
          {shown[0] && <Photo src={shown[0].url} alt={title} eager />}
        </div>
        {[1, 2, 3, 4].map((i) => (
          <span key={i} className={`${styles.cell} ${styles.wait}`} />
        ))}
      </div>
    )

  if (images.length === 0)
    return (
      <div className={`${styles.grid} ${styles.empty}`}>
        <Icon name="photo" size={28} />
      </div>
    )

  return (
    <>
      <div className={styles.grid} data-count={shown.length}>
        {shown.map((img, i) => (
          <button
            key={img.publicId}
            type="button"
            className={styles.cell}
            onClick={() => setOpen(i)}
            aria-label={t('room.gallery.open', { n: i + 1, total: images.length })}
            {...(i === 0 ? { 'data-vt-photo': true, style: { viewTransitionName: photoTransitionName(roomId) } } : {})}
          >
            <Photo src={img.url} alt={i === 0 ? title : ''} eager={i === 0} />
            {i === shown.length - 1 && images.length > 1 && (
              <span className={styles.all}>
                <Icon name="photo" size={16} /> {t('room.gallery.all', { count: images.length })}
                {more > 0 ? ` (+${more})` : ''}
              </span>
            )}
          </button>
        ))}
      </div>
      <Lightbox images={images} index={open} title={title} onIndex={setOpen} />
    </>
  )
}

function Lightbox({ images, index, title, onIndex }: { images: RoomImage[]; index: number | null; title: string; onIndex: (i: number | null) => void }) {
  const { t } = useTranslation()
  const open = index !== null
  const go = (delta: number) => index !== null && onIndex((index + delta + images.length) % images.length)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(1)
      if (e.key === 'ArrowLeft') go(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <Dialog open={open} onClose={() => onIndex(null)} size="full" title={title} sub={open ? t('room.gallery.counter', { n: index + 1, total: images.length }) : ''}>
      {open && (
        <div className={styles.lightbox}>
          <img src={images[index].url} alt={t('room.gallery.photoAlt', { n: index + 1, title })} className={styles.big} />
          {images.length > 1 && (
            <>
              <button type="button" className={`${styles.nav} ${styles.prev}`} aria-label={t('room.gallery.prev')} onClick={() => go(-1)}>
                <Icon name="chevL" size={22} strokeWidth={2.2} />
              </button>
              <button type="button" className={`${styles.nav} ${styles.next}`} aria-label={t('room.gallery.next')} onClick={() => go(1)}>
                <Icon name="chevR" size={22} strokeWidth={2.2} />
              </button>
            </>
          )}
          <div className={styles.thumbs}>
            {images.map((img, i) => (
              <button key={img.publicId} type="button" className={i === index ? `${styles.thumb} ${styles.thumbOn}` : styles.thumb} aria-label={t('room.gallery.open', { n: i + 1, total: images.length })} aria-current={i === index} onClick={() => onIndex(i)}>
                <Photo src={img.url} alt="" />
              </button>
            ))}
          </div>
        </div>
      )}
    </Dialog>
  )
}
