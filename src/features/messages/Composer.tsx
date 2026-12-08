import { useEffect, useLayoutEffect, useRef, useState, type ChangeEvent, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { UploadSignature } from '@/types/upload'
import { getUploadSignature, uploadImage } from '@/api/uploads'
import { CHAT, UPLOAD } from '@/lib/rules'
import { Icon } from '@/components/ui/Icon'
import styles from './Composer.module.css'

type ComposerProps = {
  /** Gửi một tin: chữ (đã bỏ khoảng trắng hai đầu, có thể rỗng) và link các ảnh đã tải lên */
  onSend: (text: string, imageUrls: string[]) => void
  /** Không cho gửi: lý do hiện thay ô nhập (bị chặn, tài khoản đã xóa...) */
  blockedText?: string | null
  /** Nút kèm theo lý do (ví dụ "Bỏ chặn") */
  blockedAction?: { label: string; onClick: () => void } | null
}

/** Ảnh đính kèm: tải lên Cloudinary ngay khi chọn, gửi tin thì chỉ gửi link */
type Attachment = {
  key: string
  preview: string
  progress: number
  url: string | null
  error: string | null
}

// Ô soạn tin (BR-31: tối đa 2.000 ký tự và 5 ảnh, cần chữ hoặc ảnh). Enter để gửi, Shift + Enter xuống dòng.
// Đang gõ dấu tiếng Việt bằng bộ gõ (Telex, VNI qua IME) thì Enter chỉ chốt chữ, không gửi.
// Ảnh: chọn hoặc dán ảnh → nén về 1.600 px → tải thẳng lên Cloudinary (src/api/uploads.ts); nút Gửi chờ ảnh tải xong.
export function Composer({ onSend, blockedText, blockedAction }: ComposerProps) {
  const { t } = useTranslation()
  const [text, setText] = useState('')
  const [attachments, setAttachments] = useState<Attachment[]>([])
  const [limitHit, setLimitHit] = useState(false)
  const ref = useRef<HTMLTextAreaElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const signature = useRef<UploadSignature | null>(null)
  const previews = useRef(new Set<string>())
  const trimmed = text.trim()
  const tooLong = trimmed.length > CHAT.contentMax
  const uploading = attachments.some((a) => !a.url && !a.error)
  const failed = attachments.some((a) => a.error)
  const ready = attachments.filter((a) => a.url).map((a) => a.url!)
  const canSend = (trimmed.length > 0 || ready.length > 0) && !tooLong && !uploading && !failed

  // Ô nhập tự cao theo nội dung, tối đa khoảng 6 dòng
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`
  }, [text])

  // Rời hội thoại: thu hồi các ảnh xem trước còn giữ
  useEffect(() => {
    const urls = previews.current
    return () => urls.forEach((u) => URL.revokeObjectURL(u))
  }, [])

  function release(preview: string) {
    URL.revokeObjectURL(preview)
    previews.current.delete(preview)
  }

  function patch(key: string, change: Partial<Attachment>) {
    setAttachments((list) => list.map((a) => (a.key === key ? { ...a, ...change } : a)))
  }

  async function addFiles(files: File[]) {
    if (!files.length) return
    const room = CHAT.imagesMax - attachments.length
    setLimitHit(files.length > room)
    const taken = files.slice(0, Math.max(room, 0))
    if (!taken.length) return
    const added = taken.map((file) => {
      const preview = URL.createObjectURL(file)
      previews.current.add(preview)
      return { file, item: { key: crypto.randomUUID(), preview, progress: 0, url: null, error: null } satisfies Attachment }
    })
    setAttachments((list) => [...list, ...added.map((a) => a.item)])
    // Một chữ ký dùng cho mọi ảnh chat trong 1 giờ: xin một lần rồi dùng lại
    let sig: UploadSignature
    try {
      sig = signature.current && Date.parse(signature.current.expiresAt) - Date.now() > 60_000 ? signature.current : await getUploadSignature('Chat')
      signature.current = sig
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      for (const { item } of added) patch(item.key, { error: message })
      return
    }
    await Promise.all(
      added.map(async ({ file, item }) => {
        try {
          const image = await uploadImage(file, 'Chat', { signature: sig, onProgress: (f) => patch(item.key, { progress: f }) })
          patch(item.key, { url: image.url, progress: 1 })
        } catch (err) {
          patch(item.key, { error: err instanceof Error ? err.message : String(err) })
        }
      }),
    )
  }

  function remove(key: string) {
    const item = attachments.find((a) => a.key === key)
    if (item) release(item.preview)
    setAttachments((list) => list.filter((a) => a.key !== key))
    setLimitHit(false)
  }

  function onPick(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    void addFiles(files)
  }

  function submit() {
    if (!canSend) return
    onSend(trimmed, ready)
    attachments.forEach((a) => release(a.preview))
    setAttachments([])
    setLimitHit(false)
    setText('')
    ref.current?.focus()
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
    e.preventDefault()
    submit()
  }

  if (blockedText)
    return (
      <div className={styles.blocked} role="status">
        <Icon name="lock" size={16} />
        <span>{blockedText}</span>
        {blockedAction && (
          <button type="button" className={styles.blockedAction} onClick={blockedAction.onClick}>
            {blockedAction.label}
          </button>
        )}
      </div>
    )

  const firstError = attachments.find((a) => a.error)?.error
  const hint = tooLong
    ? t('messages.composer.tooLong', { max: CHAT.contentMax.toLocaleString() })
    : firstError
      ? firstError
      : limitHit
        ? t('messages.composer.tooManyPhotos', { max: CHAT.imagesMax })
        : uploading
          ? t('messages.composer.uploading')
          : t('messages.composer.hint')
  const hintIsError = tooLong || !!firstError || limitHit

  return (
    <form
      className={styles.composer}
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      {attachments.length > 0 && (
        <ul className={styles.attachments} aria-label={t('messages.composer.photos', { count: attachments.length })}>
          {attachments.map((a, i) => (
            <li key={a.key} className={a.error ? `${styles.thumb} ${styles.thumbFailed}` : styles.thumb}>
              <img src={a.preview} alt={t('messages.photoAlt', { n: i + 1 })} />
              {!a.url && !a.error && (
                <span className={styles.thumbProgress} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(a.progress * 100)}>
                  {Math.round(a.progress * 100)}%
                </span>
              )}
              {a.error && (
                <span className={styles.thumbProgress} aria-hidden="true">
                  <Icon name="info" size={16} strokeWidth={2.2} />
                </span>
              )}
              <button type="button" className={styles.thumbRemove} onClick={() => remove(a.key)} aria-label={t('messages.composer.removePhoto', { n: i + 1 })}>
                <Icon name="x" size={12} strokeWidth={2.6} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className={styles.row}>
        <button
          type="button"
          className={styles.attach}
          onClick={() => fileInput.current?.click()}
          disabled={attachments.length >= CHAT.imagesMax}
          aria-label={t('messages.composer.attach', { max: CHAT.imagesMax })}
          title={t('messages.composer.attach', { max: CHAT.imagesMax })}
        >
          <Icon name="photo" size={19} />
        </button>
        <input ref={fileInput} type="file" accept={UPLOAD.accept} multiple hidden onChange={onPick} />
        <div className={styles.field}>
          <textarea
            ref={ref}
            rows={1}
            value={text}
            placeholder={t('messages.composer.placeholder')}
            aria-label={t('messages.composer.label')}
            aria-describedby="composer-hint"
            aria-invalid={tooLong || undefined}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKeyDown}
            onPaste={(e) => {
              const files = Array.from(e.clipboardData.files).filter((f) => f.type.startsWith('image/'))
              if (!files.length) return
              e.preventDefault()
              void addFiles(files)
            }}
          />
          <span id="composer-hint" className={hintIsError ? styles.error : styles.hint} role={hintIsError ? 'alert' : undefined}>
            {hint}
            {trimmed.length > CHAT.contentMax - 200 && (
              <span className={styles.counter}>
                {' '}
                · {trimmed.length}/{CHAT.contentMax}
              </span>
            )}
          </span>
        </div>
        <button type="submit" className={styles.send} disabled={!canSend} aria-label={t('messages.composer.send')}>
          <Icon name="send" size={18} strokeWidth={2.2} />
        </button>
      </div>
    </form>
  )
}
