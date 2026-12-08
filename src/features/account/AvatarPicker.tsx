import { useRef, useState, type ChangeEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { uploadImage } from '@/api/uploads'
import { initials } from '@/lib/format'
import { UPLOAD } from '@/lib/rules'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import styles from './AvatarPicker.module.css'

type AvatarPickerProps = {
  fullName: string
  url: string | null
  /** Lưu link ảnh mới (null: xóa ảnh) vào hồ sơ; ném lỗi nếu không lưu được */
  onSave: (url: string | null) => Promise<void>
}

// Ảnh đại diện (FR-AUTH-06): chọn ảnh → nén về 800 px → tải thẳng lên Cloudinary (src/api/uploads.ts) → lưu link vào hồ sơ ngay,
// không chờ nút "Lưu hồ sơ" (các ô đang sửa dở bên dưới giữ nguyên).
export function AvatarPicker({ fullName, url, onSave }: AvatarPickerProps) {
  const { t } = useTranslation()
  const input = useRef<HTMLInputElement>(null)
  const [progress, setProgress] = useState<number | null>(null)
  const [removing, setRemoving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const busy = progress !== null || removing

  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setError(null)
    setProgress(0)
    try {
      const image = await uploadImage(file, 'Avatar', { onProgress: (f) => setProgress(Math.min(f, 0.95)) })
      await onSave(image.url)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setProgress(null)
    }
  }

  async function remove() {
    setError(null)
    setRemoving(true)
    try {
      await onSave(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setRemoving(false)
    }
  }

  return (
    <div className={styles.row}>
      <div className={styles.avatar} aria-busy={busy || undefined}>
        {url ? <img src={url} alt={t('account.avatar.alt', { name: fullName })} /> : <span aria-hidden="true">{initials(fullName)}</span>}
        {progress !== null && (
          <span className={styles.progress} role="progressbar" aria-label={t('account.avatar.uploading')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
            {Math.round(progress * 100)}%
          </span>
        )}
      </div>
      <div className={styles.side}>
        <span className={styles.label}>{t('account.avatar.label')}</span>
        <div className={styles.actions}>
          <Button size="sm" variant="outline" iconLeft="photo" loading={progress !== null} disabled={busy} onClick={() => input.current?.click()}>
            {progress !== null ? t('account.avatar.uploading') : url ? t('account.avatar.change') : t('account.avatar.add')}
          </Button>
          {url && (
            <Button size="sm" variant="ghost" loading={removing} disabled={busy} onClick={() => void remove()}>
              {t('account.avatar.remove')}
            </Button>
          )}
        </div>
        {error ? (
          <span className={styles.error} role="alert">
            <Icon name="info" size={14} strokeWidth={2.2} /> {error}
          </span>
        ) : (
          <span className={styles.hint}>{t('account.avatar.hint')}</span>
        )}
      </div>
      <input ref={input} type="file" accept={UPLOAD.accept} hidden onChange={(e) => void pick(e)} />
    </div>
  )
}
