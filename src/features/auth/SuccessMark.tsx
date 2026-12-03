import styles from './Auth.module.css'

/** Dấu tích tự vẽ ra khi tài khoản kích hoạt xong */
export function SuccessMark() {
  return (
    <svg className={styles.mark} viewBox="0 0 72 72" aria-hidden="true">
      <circle className={styles.markRing} cx="36" cy="36" r="33" />
      <path className={styles.markTick} d="M23 37.5 32 46l17.5-19" />
    </svg>
  )
}
