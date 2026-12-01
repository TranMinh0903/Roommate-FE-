import { useId, type ReactNode, type SelectHTMLAttributes } from 'react'
import { Icon } from './Icon'
import styles from './FieldSelect.module.css'

type FieldSelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'className'> & {
  label: string
  /** inline: nhãn và ô chọn nằm cùng một hàng (ví dụ ô Sắp xếp) */
  inline?: boolean
  className?: string
  children: ReactNode
}

// Ô chọn có nhãn nhỏ viết hoa phía trên, nằm trong khối kính (giống thiết kế "TRƯỜNG", "MỨC GIÁ").
export function FieldSelect({ label, inline = false, className, children, ...selectProps }: FieldSelectProps) {
  const id = useId()
  return (
    <div className={[styles.field, inline && styles.inline, className].filter(Boolean).join(' ')}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      <span className={styles.wrap}>
        <select id={id} className={styles.select} {...selectProps}>
          {children}
        </select>
        <Icon name="chevD" size={14} strokeWidth={2.4} className={styles.chev} />
      </span>
    </div>
  )
}
