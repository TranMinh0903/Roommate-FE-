import { useEffect, useRef, useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Icon } from '@/components/ui/Icon'
import { Photo } from '@/components/ui/Photo'
import { STEPS } from '../content'
import { SectionHeader } from './SectionHeader'
import styles from './HowItWorks.module.css'

export function HowItWorks() {
  const [active, setActive] = useState(0)
  const stepRefs = useRef<(HTMLButtonElement | null)[]>([])

  // Bước nào đang nằm giữa màn hình thì điện thoại hiện màn của bước đó.
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.step))
        }
      },
      { rootMargin: '-45% 0px -45% 0px' },
    )
    stepRefs.current.forEach((el) => el && observer.observe(el))
    return () => observer.disconnect()
  }, [])

  return (
    <section id="cach-dung" className={styles.section} aria-labelledby="how-title">
      <div className={`container ${styles.inner}`}>
        <div className={styles.phoneCol}>
          <div className={styles.phone} role="img" aria-label={`Màn hình ứng dụng ở bước ${active + 1}: ${STEPS[active].title}`}>
            <PhoneScreen step={active} />
          </div>
        </div>

        <div className={styles.steps}>
          <SectionHeader
            layout="stack"
            eyebrow="Cách dùng"
            id="how-title"
            title={
              <>
                Từ lúc tìm tới lúc <span className="grad-text">dọn vào</span>
              </>
            }
          />
          <div className={styles.list}>
            {STEPS.map((step, i) => (
              <button
                key={step.title}
                ref={(el) => {
                  stepRefs.current[i] = el
                }}
                type="button"
                data-step={i}
                aria-pressed={active === i}
                className={active === i ? `${styles.step} ${styles.stepOn}` : styles.step}
                onClick={() => setActive(i)}
              >
                <span className={styles.no}>0{i + 1}</span>
                <span className={styles.stepText}>
                  <span className={styles.stepTitle}>{step.title}</span>
                  <span className={styles.stepDesc}>{step.text}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

const SCHOOLS = ['ĐH FPT TP.HCM', 'ĐH Bách Khoa', 'ĐH Kinh tế (UEH)', 'ĐH Khoa học Tự nhiên', 'ĐH Tôn Đức Thắng']

function PhoneScreen({ step }: { step: number }) {
  if (step === 0)
    return (
      <div key={step} className={styles.screen}>
        <div className={styles.screenTitle}>Bạn học ở đâu?</div>
        <div className={styles.fakeSearch}>
          <Icon name="search" size={16} />
          Tìm trường
        </div>
        {SCHOOLS.map((s, i) => (
          <div key={s} className={i === 0 ? `${styles.opt} ${styles.optOn}` : styles.opt}>
            <span>{s}</span>
            <span className={i === 0 ? styles.dotOn : styles.dot} />
          </div>
        ))}
        <div className={styles.fakeBtn}>Tiếp tục</div>
      </div>
    )

  if (step === 1)
    return (
      <div key={step} className={`${styles.screen} ${styles.flush}`}>
        <div className={styles.miniMap}>
          <svg aria-hidden="true" viewBox="0 0 300 420" preserveAspectRatio="xMidYMid slice">
            <rect width="300" height="420" fill="#EEF1F8" />
            <path d="M-10 330 C 60 300, 140 350, 210 320 S 290 270, 320 290" stroke="#CFDDF4" strokeWidth="22" fill="none" />
            <g stroke="#FFFFFF" strokeWidth="4" fill="none">
              <path d="M0 60 L300 40" />
              <path d="M0 200 L300 180" />
              <path d="M70 0 L85 420" />
              <path d="M220 0 L210 420" />
            </g>
            <g stroke="#FFFFFF" strokeWidth="9" fill="none">
              <path d="M0 130 L300 110" />
              <path d="M150 0 L160 420" />
            </g>
            <circle cx="150" cy="190" r="96" fill="#3E47C4" fillOpacity="0.08" stroke="#3E47C4" strokeOpacity="0.6" strokeWidth="1.5" strokeDasharray="5 5" />
            <circle cx="150" cy="190" r="8" fill="#0E1222" />
          </svg>
          {[
            ['room-1', '40%', '32%'],
            ['room-2', '70%', '38%'],
            ['room-3', '58%', '62%'],
            ['room-4', '30%', '56%'],
          ].map(([photo, left, top]) => (
            <span key={photo} className={styles.miniPin} style={{ left, top }}>
              <Photo src={`/images/rooms/${photo}.jpg`} alt="" />
            </span>
          ))}
        </div>
        <div className={styles.sliderBox}>
          <div className={styles.row}>
            <b>Bán kính</b>
            <b className={styles.accent}>2 km</b>
          </div>
          <div className={styles.track}>
            <div className={styles.fill} />
            <div className={styles.knob} />
          </div>
          <div className={styles.muted}>4 phòng trong vòng 2 km</div>
        </div>
      </div>
    )

  if (step === 2)
    return (
      <div key={step} className={styles.screen}>
        <div className={styles.screenTitle}>So sánh 2 phòng</div>
        <div className={styles.cmpPhotos}>
          <Photo src="/images/rooms/room-1.jpg" alt="Phòng sáng" />
          <Photo src="/images/rooms/room-3.jpg" alt="Phòng 2 giường" />
        </div>
        {[
          ['Giá', '2,8tr', '1,9tr'],
          ['Diện tích', '20 m²', '16 m²'],
          ['Tới trường', '1,2 km', '1,6 km'],
          ['Điện', '3.800đ', '3.500đ'],
          ['Cọc', '1 tháng', '1 tháng'],
        ].map(([label, a, b]) => (
          <div key={label} className={styles.cmp}>
            <span>{label}</span>
            <b>{a}</b>
            <b>{b}</b>
          </div>
        ))}
        <div className={styles.fakeBtn}>Chọn phòng bên trái</div>
      </div>
    )

  return (
    <div key={step} className={`${styles.screen} ${styles.flush}`}>
      <div className={styles.detailPhoto}>
        <Photo src="/images/rooms/room-2.jpg" alt="Studio có bếp riêng" />
        <Badge tone="white" className={styles.detailBadge}>
          Đã duyệt
        </Badge>
      </div>
      <div className={styles.detailBody}>
        <div className={styles.screenTitle}>Studio có bếp riêng</div>
        <div className={styles.muted}>25 m² · cách ĐH FPT 800 m</div>
        <div className={styles.screenTitle}>
          3,5 triệu<span className={styles.per}>/tháng</span>
        </div>
        <div className={styles.host}>
          <span className={styles.hostAv}>CT</span>
          <span>Chủ trọ · 4,6★ · 3 tin đang đăng</span>
        </div>
        <div className={styles.phoneHint}>Đăng nhập để hiện số điện thoại</div>
        <div className={styles.twoBtns}>
          <div className={styles.fakeBtnLight}>Chat</div>
          <div className={styles.fakeBtn}>Đặt lịch xem</div>
        </div>
      </div>
    </div>
  )
}
