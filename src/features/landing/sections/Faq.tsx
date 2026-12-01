import { Accordion } from '@/components/ui/Accordion'
import { FAQS } from '../content'
import styles from './Faq.module.css'

export function Faq() {
  return (
    <section id="hoi-dap" className={styles.section} aria-labelledby="faq-title">
      <div className={`container ${styles.inner}`}>
        <div className={`reveal ${styles.head}`}>
          <div className="eyebrow">Hỏi đáp</div>
          <h2 id="faq-title" className="section-title">
            Câu hỏi <span className="grad-text">hay gặp</span>
          </h2>
          <p>Chưa thấy câu trả lời? Gửi câu hỏi cho nhóm qua mục Liên hệ ở cuối trang.</p>
        </div>
        <div className={styles.list}>
          <Accordion items={FAQS} />
        </div>
      </div>
    </section>
  )
}
