import { PAGE_SIZE } from '@/lib/rules'
import { Icon } from '@/components/ui/Icon'
import styles from './Pager.module.css'

type PagerProps = {
  page: number
  totalCount: number
  onPage: (page: number) => void
}

/**
 * Các ô số trang. Nhiều trang thì luôn đủ 7 ô (1 … 4 5 6 … 12) để thanh phân trang không co giãn khi bấm.
 * null là dấu "…".
 */
function pageSlots(page: number, pages: number): (number | null)[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1)
  if (page <= 4) return [1, 2, 3, 4, 5, null, pages]
  if (page >= pages - 3) return [1, null, pages - 4, pages - 3, pages - 2, pages - 1, pages]
  return [1, null, page - 1, page, page + 1, null, pages]
}

// Thanh phân trang dính ở đáy danh sách (thiết kế: "Trang 1 / 5 · 20 phòng mỗi trang").
export function Pager({ page, totalCount, onPage }: PagerProps) {
  const pages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE))
  const current = Math.min(page, pages)

  return (
    <nav aria-label="Phân trang" className={styles.pager}>
      <span className={styles.text}>
        {pages > 1 ? `Trang ${current} / ${pages} · ${PAGE_SIZE} phòng mỗi trang` : `Đã hiện tất cả ${totalCount} phòng khớp bộ lọc`}
      </span>
      {pages > 1 && (
        <div className={styles.buttons}>
          <button type="button" className={styles.pg} aria-label="Trang trước" disabled={current <= 1} onClick={() => onPage(current - 1)}>
            <Icon name="chevL" size={16} strokeWidth={2.4} />
          </button>
          {pageSlots(current, pages).map((n, i) =>
            n === null ? (
              <span key={`gap-${i}`} className={`${styles.pg} ${styles.gap}`} aria-hidden="true">
                …
              </span>
            ) : (
              <button
                key={n}
                type="button"
                className={n === current ? `${styles.pg} ${styles.on}` : styles.pg}
                aria-current={n === current ? 'page' : undefined}
                aria-label={`Trang ${n}`}
                onClick={() => n !== current && onPage(n)}
              >
                {n}
              </button>
            ),
          )}
          <button type="button" className={styles.pg} aria-label="Trang sau" disabled={current >= pages} onClick={() => onPage(current + 1)}>
            <Icon name="chevR" size={16} strokeWidth={2.4} />
          </button>
        </div>
      )}
    </nav>
  )
}
