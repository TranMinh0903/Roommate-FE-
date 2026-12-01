import { useId, useState } from 'react'
import styles from './Accordion.module.css'

export type AccordionItem = { question: string; answer: string }

type AccordionProps = {
  items: AccordionItem[]
  /** Mục mở sẵn lúc đầu, -1 là đóng hết */
  defaultOpen?: number
}

// Mỗi lần chỉ mở một câu; bấm lại câu đang mở thì đóng.
export function Accordion({ items, defaultOpen = 0 }: AccordionProps) {
  const [open, setOpen] = useState(defaultOpen)
  const baseId = useId()

  return (
    <div className={styles.list}>
      {items.map((item, i) => {
        const isOpen = open === i
        const panelId = `${baseId}-panel-${i}`
        return (
          <div key={item.question} className={`glass ${styles.item}`}>
            <button
              type="button"
              className={styles.question}
              aria-expanded={isOpen}
              aria-controls={panelId}
              onClick={() => setOpen(isOpen ? -1 : i)}
            >
              <span>{item.question}</span>
              <span className={styles.sign} aria-hidden="true">
                {isOpen ? '−' : '+'}
              </span>
            </button>
            {isOpen && (
              <p id={panelId} className={styles.answer}>
                {item.answer}
              </p>
            )}
          </div>
        )
      })}
    </div>
  )
}
