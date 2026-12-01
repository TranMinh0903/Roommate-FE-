import styles from './Photo.module.css'

type PhotoProps = {
  src: string
  alt: string
  className?: string
  /** Ảnh đầu trang thì tải ngay, còn lại để trình duyệt tải khi cuộn tới */
  eager?: boolean
}

// Ảnh phủ kín khung chứa (object-fit: cover), có nền gradient trong lúc chờ tải.
export function Photo({ src, alt, className, eager = false }: PhotoProps) {
  return (
    <img
      src={src}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      className={[styles.photo, className].filter(Boolean).join(' ')}
    />
  )
}
