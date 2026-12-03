import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/Badge'
import { Icon } from '@/components/ui/Icon'
import { Photo } from '@/components/ui/Photo'
import { formatMillions } from '@/lib/format'
import { STEP_KEYS } from '../content'
import { SectionHeader } from './SectionHeader'
import styles from './HowItWorks.module.css'

export function HowItWorks() {
  const { t } = useTranslation()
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
          <div className={styles.phone} role="img" aria-label={t('landing.how.phoneLabel', { n: active + 1, step: t(`landing.how.steps.${STEP_KEYS[active]}.title`) })}>
            <PhoneScreen step={active} />
          </div>
        </div>

        <div className={styles.steps}>
          <SectionHeader
            layout="stack"
            eyebrow={t('landing.how.eyebrow')}
            id="how-title"
            title={
              <>
                {t('landing.how.title1')} <span className="grad-text">{t('landing.how.title2')}</span>
              </>
            }
          />
          <div className={styles.list}>
            {STEP_KEYS.map((key, i) => (
              <button
                key={key}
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
                  <span className={styles.stepTitle}>{t(`landing.how.steps.${key}.title`)}</span>
                  <span className={styles.stepDesc}>{t(`landing.how.steps.${key}.text`)}</span>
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
  const { t } = useTranslation()
  if (step === 0)
    return (
      <div key={step} className={styles.screen}>
        <div className={styles.screenTitle}>{t('landing.how.phone.where')}</div>
        <div className={styles.fakeSearch}>
          <Icon name="search" size={16} />
          {t('landing.how.phone.findCampus')}
        </div>
        {SCHOOLS.map((s, i) => (
          <div key={s} className={i === 0 ? `${styles.opt} ${styles.optOn}` : styles.opt}>
            <span>{s}</span>
            <span className={i === 0 ? styles.dotOn : styles.dot} />
          </div>
        ))}
        <div className={styles.fakeBtn}>{t('common.continue')}</div>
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
            <b>{t('landing.how.phone.radius')}</b>
            <b className={styles.accent}>2 km</b>
          </div>
          <div className={styles.track}>
            <div className={styles.fill} />
            <div className={styles.knob} />
          </div>
          <div className={styles.muted}>{t('landing.how.phone.inRadius', { count: 4 })}</div>
        </div>
      </div>
    )

  if (step === 2)
    return (
      <div key={step} className={styles.screen}>
        <div className={styles.screenTitle}>{t('landing.how.phone.saved')}</div>
        {(
          [
            ['room-1', 2_800_000, '1,2 km'],
            ['room-3', 1_900_000, '1,6 km'],
            ['room-4', 3_200_000, '0,8 km'],
          ] as const
        ).map(([photo, rent, km]) => (
          <div key={photo} className={styles.savedRow}>
            <span className={styles.savedPhoto}>
              <Photo src={`/images/rooms/${photo}.jpg`} alt="" />
            </span>
            <span className={styles.savedText}>
              <b>
                {formatMillions(rent)}
                <span className={styles.per}>{t('common.perMonth')}</span>
              </b>
              <span className={styles.muted}>{t('card.fromCampus', { km })}</span>
            </span>
            <span className={styles.savedHeart}>
              <Icon name="heart" size={14} fill="currentColor" />
            </span>
          </div>
        ))}
        <div className={styles.fakeBtn}>{t('landing.how.phone.book')}</div>
      </div>
    )

  return (
    <div key={step} className={`${styles.screen} ${styles.flush}`}>
      <div className={styles.detailPhoto}>
        <Photo src="/images/rooms/room-2.jpg" alt={t('landing.how.phone.studio')} />
        <Badge tone="white" className={styles.detailBadge}>
          {t('room.approved')}
        </Badge>
      </div>
      <div className={styles.detailBody}>
        <div className={styles.screenTitle}>{t('landing.how.phone.studio')}</div>
        <div className={styles.muted}>25 m² · {t('card.fromCampus', { km: '800 m' })}</div>
        <div className={styles.screenTitle}>
          {formatMillions(3_500_000)}
          <span className={styles.per}>{t('common.perMonth')}</span>
        </div>
        <div className={styles.host}>
          <span className={styles.hostAv}>CT</span>
          <span>{t('landing.how.phone.host')}</span>
        </div>
        <div className={styles.phoneHint}>{t('landing.how.phone.loginForPhone')}</div>
        <div className={styles.twoBtns}>
          <div className={styles.fakeBtnLight}>{t('room.contact.chatShort')}</div>
          <div className={styles.fakeBtn}>{t('room.contact.bookShort')}</div>
        </div>
      </div>
    </div>
  )
}
