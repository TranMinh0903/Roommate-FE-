import { useEffect, useRef, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from './Icon'
import styles from './Dialog.module.css'

type DialogProps = {
  open: boolean
  onClose: () => void
  title: ReactNode
  /** Dòng phụ dưới tiêu đề */
  sub?: ReactNode
  children: ReactNode
  /** Các nút cuối hộp thoại */
  footer?: ReactNode
  size?: 'md' | 'lg' | 'full'
  className?: string
}

// Hộp thoại dùng thẻ <dialog> của trình duyệt: tự giữ focus bên trong, Esc để đóng, đọc được bằng trình đọc màn hình.
// Bấm ra ngoài vùng hộp thoại cũng đóng.
export function Dialog({ open, onClose, title, sub, children, footer, size = 'md', className }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const { t } = useTranslation()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  // Khóa cuộn trang phía sau khi đang mở
  useEffect(() => {
    if (!open) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [open])

  return (
    <dialog
      ref={ref}
      className={[styles.dialog, styles[size], className].filter(Boolean).join(' ')}
      aria-labelledby="dialog-title"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      {open && (
        <div className={styles.inner}>
          <div className={styles.head}>
            <div>
              <h2 id="dialog-title" className={styles.title}>
                {title}
              </h2>
              {sub && <p className={styles.sub}>{sub}</p>}
            </div>
            <button type="button" className={styles.close} aria-label={t('common.close')} onClick={onClose}>
              <Icon name="x" size={18} strokeWidth={2.2} />
            </button>
          </div>
          <div className={styles.body}>{children}</div>
          {footer && <div className={styles.foot}>{footer}</div>}
        </div>
      )}
    </dialog>
  )
}
