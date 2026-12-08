import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { CHAT } from '@/lib/rules'
import { Icon } from '@/components/ui/Icon'
import styles from './Composer.module.css'

type ComposerProps = {
  /** Gửi một tin chữ (đã bỏ khoảng trắng hai đầu) */
  onSend: (text: string) => void
  /** Không cho gửi: lý do hiện thay ô nhập (bị chặn, tài khoản đã xóa...) */
  blockedText?: string | null
  /** Nút kèm theo lý do (ví dụ "Bỏ chặn") */
  blockedAction?: { label: string; onClick: () => void } | null
}

// Ô soạn tin (BR-31: tối đa 2.000 ký tự). Enter để gửi, Shift + Enter xuống dòng.
// Đang gõ dấu tiếng Việt bằng bộ gõ (Telex, VNI qua IME) thì Enter chỉ chốt chữ, không gửi.
export function Composer({ onSend, blockedText, blockedAction }: ComposerProps) {
  const { t } = useTranslation()
  const [text, setText] = useState('')
  const ref = useRef<HTMLTextAreaElement>(null)
  const trimmed = text.trim()
  const tooLong = trimmed.length > CHAT.contentMax

  // Ô nhập tự cao theo nội dung, tối đa khoảng 6 dòng
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`
  }, [text])

  function submit() {
    if (!trimmed || tooLong) return
    onSend(trimmed)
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

  return (
    <form
      className={styles.composer}
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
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
        />
        <span id="composer-hint" className={tooLong ? styles.error : styles.hint}>
          {tooLong ? t('messages.composer.tooLong', { max: CHAT.contentMax.toLocaleString() }) : t('messages.composer.hint')}
          {trimmed.length > CHAT.contentMax - 200 && (
            <span className={styles.counter}>
              {' '}
              · {trimmed.length}/{CHAT.contentMax}
            </span>
          )}
        </span>
      </div>
      <button type="submit" className={styles.send} disabled={!trimmed || tooLong} aria-label={t('messages.composer.send')}>
        <Icon name="send" size={18} strokeWidth={2.2} />
      </button>
    </form>
  )
}
