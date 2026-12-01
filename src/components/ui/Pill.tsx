import type { ButtonHTMLAttributes, ReactNode } from 'react'
import styles from './Pill.module.css'

type PillProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className'> & {
  /** Đang chọn: nền đen chữ trắng */
  on?: boolean
  className?: string
  children: ReactNode
}

// Nút dạng viên thuốc bật/tắt được (chọn bán kính, loại phòng, tiện ích...). Báo trạng thái qua aria-pressed.
export function Pill({ on = false, className, children, type = 'button', ...rest }: PillProps) {
  return (
    <button type={type} aria-pressed={on} className={[styles.pill, on && styles.on, className].filter(Boolean).join(' ')} {...rest}>
      {children}
    </button>
  )
}

type SegmentedProps<T extends string> = {
  label: string
  value: T
  options: readonly { value: T; label: string }[]
  onChange: (value: T) => void
}

// Hai, ba lựa chọn loại trừ nhau đặt trong một rãnh xám (ví dụ "Bán kính | Thời gian đi").
export function Segmented<T extends string>({ label, value, options, onChange }: SegmentedProps<T>) {
  return (
    <div className={styles.seg} role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} className={o.value === value ? styles.segOn : undefined} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}
