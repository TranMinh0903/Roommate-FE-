import type { ReactNode } from 'react'
import styles from './Badge.module.css'

export type BadgeTone = 'white' | 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'boost'

type BadgeProps = {
  tone?: BadgeTone
  className?: string
  children: ReactNode
}

export function Badge({ tone = 'white', className, children }: BadgeProps) {
  return <span className={[styles.badge, styles[tone], className].filter(Boolean).join(' ')}>{children}</span>
}
