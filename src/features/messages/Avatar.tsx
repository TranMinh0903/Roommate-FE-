import type { PersonSummary } from '@/types/roomDetail'
import { isDeletedUser } from '@/lib/chat'
import { initials } from '@/lib/format'
import { Icon } from '@/components/ui/Icon'
import styles from './Avatar.module.css'

type AvatarProps = {
  /** null: thành viên đã rời nhóm hoặc không rõ */
  person?: PersonSummary | null
  /** Chat nhóm của phòng đang ở: hiện biểu tượng nhóm */
  group?: boolean
  size?: 'sm' | 'md' | 'lg'
}

/** Ảnh đại diện; chưa có ảnh thì hiện chữ cái đầu của tên (tài khoản đã xóa hiện biểu tượng người) */
export function Avatar({ person, group = false, size = 'md' }: AvatarProps) {
  const cls = `${styles.avatar} ${styles[size]}`
  if (group)
    return (
      <span className={`${cls} ${styles.group}`} aria-hidden="true">
        <Icon name="users" size={size === 'sm' ? 14 : 18} />
      </span>
    )
  if (person?.avatarUrl) return <img className={cls} src={person.avatarUrl} alt="" loading="lazy" />
  const deleted = !person || isDeletedUser(person)
  return (
    <span className={cls} aria-hidden="true">
      {deleted ? <Icon name="user" size={size === 'sm' ? 14 : 18} /> : initials(person.fullName)}
    </span>
  )
}
