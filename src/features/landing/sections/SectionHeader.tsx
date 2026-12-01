import type { ReactNode } from 'react'
import styles from './SectionHeader.module.css'

type SectionHeaderProps = {
  eyebrow?: string
  title: ReactNode
  lead?: ReactNode
  /** split: tiêu đề bên trái, đoạn dẫn bên phải. stack: xếp dọc. */
  layout?: 'split' | 'stack'
  id?: string
  children?: ReactNode
}

export function SectionHeader({ eyebrow, title, lead, layout = 'split', id, children }: SectionHeaderProps) {
  return (
    <div className={`reveal ${layout === 'split' ? styles.split : styles.stack}`}>
      <div className={styles.titles}>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h2 id={id} className="section-title">
          {title}
        </h2>
        {children}
      </div>
      {lead && <p className={styles.lead}>{lead}</p>}
    </div>
  )
}
