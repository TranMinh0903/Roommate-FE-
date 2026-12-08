import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react'
import { Link } from '@/components/nav/AppLink'
import { Icon, type IconName } from './Icon'
import styles from './Button.module.css'

/** danger: nút xác nhận việc không hoàn tác được (gỡ, xóa) */
type Variant = 'dark' | 'light' | 'glass' | 'outline' | 'ghost' | 'danger'
type Size = 'sm' | 'md' | 'lg'

type BaseProps = {
  variant?: Variant
  size?: Size
  iconLeft?: IconName
  iconRight?: IconName
  className?: string
  /** Đang gửi: hiện vòng xoay thay cho icon, khóa nút */
  loading?: boolean
  children: ReactNode
}

// Có `to`: chuyển trang trong app (react-router). Có `href`: link ra ngoài hoặc tới #mục.
// Không có cả hai: nút bấm bình thường.
type AsRouterLink = BaseProps & { to: string } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href' | 'className' | 'children'>
type AsAnchor = BaseProps & { href: string; to?: never } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'className' | 'children'>
type AsButton = BaseProps & { to?: never; href?: never } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'children'>

export type ButtonProps = AsRouterLink | AsAnchor | AsButton

export function Button(props: ButtonProps) {
  const { variant = 'dark', size = 'md', iconLeft, iconRight, className, loading = false, children, ...rest } = props
  const cls = [styles.btn, styles[variant], styles[size], loading && styles.loading, className].filter(Boolean).join(' ')
  const iconSize = size === 'sm' ? 15 : 17
  const content = (
    <>
      {loading ? <span className={styles.spinner} aria-hidden="true" /> : iconLeft && <Icon name={iconLeft} size={iconSize} strokeWidth={2.2} />}
      {children}
      {iconRight && <Icon name={iconRight} size={iconSize} strokeWidth={2.2} />}
    </>
  )

  if ('to' in rest && rest.to !== undefined) {
    const { to, ...linkProps } = rest as AsRouterLink
    return (
      <Link to={to} className={cls} {...linkProps}>
        {content}
      </Link>
    )
  }
  if ('href' in rest && rest.href !== undefined) {
    return (
      <a className={cls} {...(rest as AsAnchor)}>
        {content}
      </a>
    )
  }
  const { type = 'button', disabled, ...buttonProps } = rest as AsButton
  return (
    <button type={type} className={cls} disabled={disabled || loading} aria-busy={loading || undefined} {...buttonProps}>
      {content}
    </button>
  )
}
