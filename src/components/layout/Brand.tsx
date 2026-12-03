import { Link } from '@/components/nav/AppLink'
import { paths } from '@/routes'
import { Icon } from '@/components/ui/Icon'
import styles from './Brand.module.css'

export function Brand() {
  return (
    <Link to={paths.home} className={styles.brand}>
      <span className={styles.mark}>
        <Icon name="home" size={18} strokeWidth={2.2} />
      </span>
      <span className={styles.name}>RoomMate</span>
    </Link>
  )
}
