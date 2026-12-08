import { useEffect, useRef, useState, type DragEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { RoomImage } from '@/types/roomDetail'
import type { UploadSignature } from '@/types/upload'
import { writeListingDescription } from '@/api/ai'
import { ApiError } from '@/api/client'
import { getUploadSignature, uploadImage } from '@/api/uploads'
import { Icon } from '@/components/ui/Icon'
import { Photo } from '@/components/ui/Photo'
import { toast } from '@/components/ui/toast'
import { currentLocale } from '@/i18n'
import { LISTING, UPLOAD } from '@/lib/rules'
import type { RoomDraft, RoomErrors } from './roomDraft'
import styles from './ListingPage.module.css'

type Uploading = { id: string; preview: string; progress: number }

type StepPhotosProps = {
  room: RoomDraft
  errors: RoomErrors
  /** Dãy trọ đã có trên server (AI cần mã dãy để lấy giá điện nước, khu vực) */
  propertyId: string | null
  onChange: (update: (room: RoomDraft) => RoomDraft) => void
  /** Số ảnh đang tải lên: Tiếp tục và Gửi duyệt chờ tải xong */
  onUploading: (count: number) => void
}

/** Đưa phần tử ở vị trí `from` tới vị trí `to` */
function move<T>(list: T[], from: number, to: number): T[] {
  const next = [...list]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

// Bước 3 (thiết kế DangTin): ảnh phòng (3-15 ảnh, tải thẳng lên Cloudinary, ảnh đầu là ảnh bìa, kéo thả hoặc dùng nút để đổi thứ tự)
// và mô tả (50-3.000 ký tự, không số điện thoại hay link; nút AI viết giúp gọi FR-AI-03, bản nháp tiếng Anh để chủ trọ sửa).
export function StepPhotos({ room, errors, propertyId, onChange, onUploading }: StepPhotosProps) {
  const { t } = useTranslation()
  const input = useRef<HTMLInputElement>(null)
  const signature = useRef<UploadSignature | null>(null)
  const [uploading, setUploading] = useState<Uploading[]>([])
  const [dragFrom, setDragFrom] = useState<number | null>(null)
  const [ai, setAi] = useState<{ busy: boolean; used: boolean; remaining: number | null; error: string | null; warn: boolean; out: boolean }>({
    busy: false,
    used: false,
    remaining: null,
    error: null,
    warn: false,
    out: false,
  })

  useEffect(() => onUploading(uploading.length), [uploading.length, onUploading])

  async function add(files: File[]) {
    const free = LISTING.photosMax - room.images.length - uploading.length
    if (files.length > free) toast(t('listing.photos.tooMany', { max: LISTING.photosMax }), { tone: 'error' })
    const chosen = files.slice(0, Math.max(0, free))
    if (!chosen.length) return
    const items: Uploading[] = chosen.map((file) => ({ id: crypto.randomUUID(), preview: URL.createObjectURL(file), progress: 0 }))
    setUploading((prev) => [...prev, ...items])
    try {
      const usable = signature.current && Date.parse(signature.current.expiresAt) - Date.now() > 60_000 ? signature.current : null
      signature.current = usable ?? (await getUploadSignature('Room'))
    } catch (error) {
      toast(error instanceof Error ? error.message : String(error), { tone: 'error' })
      setUploading((prev) => prev.filter((u) => !items.includes(u)))
      for (const item of items) URL.revokeObjectURL(item.preview)
      return
    }
    // Tải lần lượt để thứ tự ảnh giữ đúng thứ tự đã chọn
    for (const [i, file] of chosen.entries()) {
      const item = items[i]
      try {
        const done = await uploadImage(file, 'Room', {
          signature: signature.current ?? undefined,
          onProgress: (f) => setUploading((prev) => prev.map((u) => (u.id === item.id ? { ...u, progress: f } : u))),
        })
        onChange((r) => ({ ...r, images: [...r.images, { publicId: done.publicId, url: done.url }] }))
      } catch (error) {
        toast(t('listing.photos.failed', { name: file.name, reason: error instanceof Error ? error.message : String(error) }), { tone: 'error' })
      } finally {
        setUploading((prev) => prev.filter((u) => u.id !== item.id))
        URL.revokeObjectURL(item.preview)
      }
    }
  }

  const setImages = (update: (images: RoomImage[]) => RoomImage[]) => onChange((r) => ({ ...r, images: update(r.images) }))

  function onDrop(e: DragEvent, to: number) {
    e.preventDefault()
    if (e.dataTransfer.files.length) {
      void add([...e.dataTransfer.files])
      return
    }
    if (dragFrom !== null && dragFrom !== to) setImages((list) => move(list, dragFrom, to))
    setDragFrom(null)
  }

  async function writeWithAi() {
    const area = Number(room.areaM2)
    const rent = Number(room.monthlyRent)
    if (!propertyId || !room.areaM2 || !room.monthlyRent || !(area > 0) || !(rent > 0)) {
      setAi((a) => ({ ...a, warn: true, error: null }))
      return
    }
    setAi((a) => ({ ...a, busy: true, warn: false, error: null }))
    try {
      const result = await writeListingDescription({
        propertyId,
        roomType: room.roomType,
        areaM2: area,
        floor: room.floor === '' ? null : Number(room.floor),
        maxOccupants: room.maxOccupants,
        genderRestriction: room.genderRestriction,
        monthlyRent: rent,
        deposit: room.deposit === '' ? null : Number(room.deposit),
        amenityIds: room.amenityIds,
      })
      onChange((r) => ({ ...r, description: result.description }))
      setAi({ busy: false, used: true, remaining: result.remainingToday, error: null, warn: false, out: result.remainingToday <= 0 })
    } catch (error) {
      const out = error instanceof ApiError && error.code === 'AI_QUOTA_EXCEEDED'
      setAi((a) => ({ ...a, busy: false, out, remaining: out ? 0 : a.remaining, error: error instanceof Error ? error.message : String(error) }))
    }
  }

  const count = room.images.length
  const descriptionLength = room.description.trim().length

  return (
    <>
      <div className={styles.block}>
        <div className={styles.blockHead}>
          <h2 className={styles.blockTitle}>{t('listing.photos.title')}</h2>
          <span className={count >= LISTING.photosMin ? styles.countOk : styles.countBad}>
            {t('listing.photos.count', { count, max: LISTING.photosMax, min: LISTING.photosMin })}
          </span>
        </div>
        <p className={styles.help}>{t('listing.photos.help')}</p>
        <ul className={styles.photos}>
          {room.images.map((img, i) => (
            <li
              key={img.publicId}
              className={dragFrom === i ? `${styles.tile} ${styles.dragging}` : styles.tile}
              draggable
              onDragStart={(e) => {
                setDragFrom(i)
                e.dataTransfer.effectAllowed = 'move'
              }}
              onDragEnd={() => setDragFrom(null)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => onDrop(e, i)}
            >
              <Photo src={img.url} alt={t('listing.photos.alt', { n: i + 1 })} />
              {i === 0 && <span className={styles.cover}>{t('listing.photos.cover')}</span>}
              <span className={styles.tileActions}>
                <button type="button" aria-label={t('listing.photos.left', { n: i + 1 })} disabled={i === 0} onClick={() => setImages((l) => move(l, i, i - 1))}>
                  <Icon name="chevL" size={16} />
                </button>
                <button type="button" aria-label={t('listing.photos.right', { n: i + 1 })} disabled={i === count - 1} onClick={() => setImages((l) => move(l, i, i + 1))}>
                  <Icon name="chevR" size={16} />
                </button>
                <button type="button" aria-label={t('listing.photos.makeCover', { n: i + 1 })} disabled={i === 0} onClick={() => setImages((l) => move(l, i, 0))}>
                  <Icon name="starO" size={16} />
                </button>
                <button type="button" aria-label={t('listing.photos.remove', { n: i + 1 })} onClick={() => setImages((l) => l.filter((_, j) => j !== i))}>
                  <Icon name="trash" size={16} />
                </button>
              </span>
            </li>
          ))}
          {uploading.map((u) => (
            <li key={u.id} className={`${styles.tile} ${styles.pending}`} aria-busy="true">
              <img src={u.preview} alt="" />
              <span className={styles.progress} role="progressbar" aria-label={t('listing.photos.uploading')} aria-valuenow={Math.round(u.progress * 100)} aria-valuemin={0} aria-valuemax={100}>
                <span style={{ width: `${Math.round(u.progress * 100)}%` }} />
              </span>
            </li>
          ))}
          {count + uploading.length < LISTING.photosMax && (
            <li onDragOver={(e) => e.preventDefault()} onDrop={(e) => onDrop(e, count)}>
              <button type="button" className={styles.addPhoto} onClick={() => input.current?.click()}>
                <Icon name="photo" size={22} />
                <span>{t('listing.photos.add')}</span>
              </button>
            </li>
          )}
        </ul>
        <input
          ref={input}
          type="file"
          accept={UPLOAD.accept}
          multiple
          hidden
          onChange={(e) => {
            void add([...(e.target.files ?? [])])
            e.target.value = ''
          }}
        />
        {errors.images && <span className={styles.error}>{errors.images}</span>}
      </div>

      <div className={styles.block}>
        <div className={styles.blockHead}>
          <label className={styles.blockTitle} htmlFor="room-description">
            {t('listing.description.title')}
          </label>
          <span className={styles.aiBox}>
            {ai.remaining !== null && (
              <span className={styles.aiLeft}>{ai.out ? t('listing.description.aiOut') : t('listing.description.aiLeft', { count: ai.remaining, max: 10 })}</span>
            )}
            <button type="button" className={styles.aiButton} disabled={ai.busy || ai.out} onClick={writeWithAi}>
              <Icon name="spark" size={16} />
              {ai.busy ? t('listing.description.aiBusy') : ai.used ? t('listing.description.aiAgain') : t('listing.description.ai')}
            </button>
          </span>
        </div>
        {ai.used && !ai.error && <p className={styles.aiNote}>{t('listing.description.aiNote')}</p>}
        {ai.warn && <p className={styles.error}>{propertyId ? t('listing.description.aiNeeds') : t('listing.description.aiNeedsProperty')}</p>}
        {ai.error && (
          <p className={styles.error} role="alert">
            {ai.error}
          </p>
        )}
        <textarea
          id="room-description"
          className={errors.description ? `${styles.textarea} ${styles.invalid}` : styles.textarea}
          rows={9}
          maxLength={LISTING.descriptionMax + 200}
          value={room.description}
          placeholder={t('listing.description.placeholder')}
          aria-invalid={errors.description ? true : undefined}
          aria-describedby="room-description-foot"
          onChange={(e) => {
            const value = e.target.value
            onChange((r) => ({ ...r, description: value }))
          }}
        />
        <span id="room-description-foot" className={styles.foot}>
          <span className={styles.error}>{errors.description}</span>
          <span className={styles.counter}>
            {t('listing.description.count', { count: descriptionLength.toLocaleString(currentLocale()), max: LISTING.descriptionMax.toLocaleString(currentLocale()) })}
          </span>
        </span>
      </div>
    </>
  )
}
