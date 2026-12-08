import type { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { initials } from '@/lib/format'
import { scoreLevel } from '@/lib/roommate'
import styles from './Bits.module.css'

// Mảnh giao diện dùng chung của màn Tìm bạn ở ghép: ảnh đại diện, vòng điểm hợp nhau, dòng tên kèm tuổi và giới tính.

type PersonPhotoProps = {
  name: string
  url: string | null
  size?: 'sm' | 'md' | 'lg'
}

/** Ảnh đại diện tròn; chưa có ảnh thì chữ cái đầu của tên */
export function PersonPhoto({ name, url, size = 'md' }: PersonPhotoProps) {
  const cls = `${styles.photo} ${styles[size]}`
  if (url) return <img className={cls} src={url} alt="" loading="lazy" />
  return (
    <span className={cls} aria-hidden="true">
      {initials(name)}
    </span>
  )
}

/** Vòng điểm hợp nhau 0 - 100%: từ 80 màu xanh, từ 60 màu chủ đạo, thấp hơn màu cam */
export function ScoreRing({ score, size = 'md' }: { score: number; size?: 'md' | 'lg' }) {
  const { t } = useTranslation()
  const value = Math.max(0, Math.min(100, score))
  return (
    <span
      className={`${styles.ring} ${styles[`ring_${size}`]} ${styles[scoreLevel(value)]}`}
      style={{ '--score': value } as CSSProperties}
      role="img"
      aria-label={t('roommates.scoreLabel', { score: value })}
    >
      <span className={styles.ringValue}>
        {value}
        <small>%</small>
      </span>
      {size === 'lg' && <span className={styles.ringText}>{t('roommates.match')}</span>}
    </span>
  )
}
