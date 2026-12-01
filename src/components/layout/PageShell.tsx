import type { ReactNode } from 'react'
import { Backdrop } from './Backdrop'
import { SiteFooter } from './SiteFooter'
import { SiteHeader } from './SiteHeader'
import styles from './PageShell.module.css'

type PageShellProps = {
  children: ReactNode
  /** Trang chủ tự đặt thanh menu trên ảnh đầu trang nên tắt ở đây */
  header?: boolean
}

// Khung chung của các trang công khai: nền màu, thanh menu, chân trang.
export function PageShell({ children, header = true }: PageShellProps) {
  return (
    <div className={styles.shell}>
      <Backdrop />
      {header && <SiteHeader />}
      <main className={styles.main}>{children}</main>
      <SiteFooter />
    </div>
  )
}
