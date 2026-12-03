import { useTranslation } from 'react-i18next'
import { paths } from '@/routes'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Photo } from '@/components/ui/Photo'
import { formatRentShort } from '@/lib/format'
import { SectionHeader } from './SectionHeader'
import styles from './Features.module.css'

const MAP_PINS = [
  { photo: '/images/rooms/room-1.jpg', rent: 2_800_000, left: '34%', top: '30%', active: true },
  { photo: '/images/rooms/room-2.jpg', rent: 3_500_000, left: '70%', top: '26%' },
  { photo: '/images/rooms/room-3.jpg', rent: 1_900_000, left: '68%', top: '56%' },
  { photo: '/images/rooms/room-4.jpg', rent: 4_200_000, left: '30%', top: '58%' },
]

export function Features() {
  const { t } = useTranslation()
  return (
    <section className={styles.section} aria-labelledby="features">
      <div className={`container ${styles.inner}`}>
        <SectionHeader
          id="features"
          title={
            <>
              {t('landing.features.title1')} <span className="grad-text">{t('landing.features.title2')}</span>
            </>
          }
          lead={t('landing.features.lead')}
        />

        <div className={styles.bento}>
          <article className={`glass reveal ${styles.tile} ${styles.span2} ${styles.row2} ${styles.mapTile}`}>
            <MapIllustration />
            {MAP_PINS.map((pin) => (
              <div key={pin.photo} className={pin.active ? `${styles.pin} ${styles.pinOn}` : styles.pin} style={{ left: pin.left, top: pin.top }}>
                <span className={styles.pinImg}>
                  <Photo src={pin.photo} alt="" />
                </span>
                <span className={styles.pinPrice}>{formatRentShort(pin.rent)}</span>
              </div>
            ))}
            <div className={`glass-cap ${styles.cap} ${styles.capLarge}`}>
              <div className="eyebrow">{t('landing.features.map.eyebrow')}</div>
              <h3>{t('landing.features.map.title')}</h3>
            </div>
          </article>

          <article className={`glass reveal ${styles.tile} ${styles.span2} ${styles.photoTile}`}>
            <Photo src="/images/rooms/room-6.jpg" alt={t('landing.features.approved.alt')} className={styles.bg} />
            <Badge tone="white" className={styles.corner}>
              <Icon name="check" size={12} strokeWidth={3} /> {t('room.approved')}
            </Badge>
            <div className={`glass-cap ${styles.cap} ${styles.capNarrow}`}>
              <h3>{t('landing.features.approved.title')}</h3>
              <p>{t('landing.features.approved.text')}</p>
            </div>
          </article>

          <article className={`glass reveal ${styles.tile} ${styles.photoTile}`}>
            <Photo src="/images/areas/ly-thuong-kiet.jpg" alt={t('landing.features.travel.alt')} className={styles.bg} />
            <div className={`glass-cap ${styles.cap} ${styles.capSmall}`}>
              <div className={`grad-text ${styles.big}`}>{t('room.travel.minutes', { count: 6 })}</div>
              <p>{t('landing.features.travel.text')}</p>
            </div>
          </article>

          <article className={`glass reveal ${styles.tile} ${styles.photoTile}`}>
            <Photo src="/images/rooms/room-5.jpg" alt={t('landing.features.roommates.alt')} className={styles.bg} />
            <div className={`glass-cap ${styles.cap} ${styles.capSmall}`}>
              <h3 className={styles.h3Small}>{t('landing.features.roommates.title')}</h3>
              <p>{t('landing.features.roommates.text')}</p>
            </div>
          </article>

          <article className={`glass reveal ${styles.tile} ${styles.span2} ${styles.saveTile}`}>
            <div className={styles.saveText}>
              <h3>{t('landing.features.saved.title')}</h3>
              <p>{t('landing.features.saved.text')}</p>
              <Button to={paths.saved} size="sm">
                {t('landing.features.saved.cta')}
              </Button>
            </div>
            <div className={styles.stack} aria-hidden="true">
              <span className={`${styles.stackCard} ${styles.s1}`}>
                <Photo src="/images/rooms/room-3.jpg" alt="" />
              </span>
              <span className={`${styles.stackCard} ${styles.s2}`}>
                <Photo src="/images/rooms/room-4.jpg" alt="" />
              </span>
              <span className={`${styles.stackCard} ${styles.s3}`}>
                <Photo src="/images/rooms/room-1.jpg" alt="" />
                <span className={styles.heart}>
                  <Icon name="heart" size={14} fill="currentColor" />
                </span>
              </span>
            </div>
          </article>

          <article className={`reveal ${styles.tile} ${styles.span2} ${styles.photoTile} ${styles.hostTile}`}>
            <Photo src="/images/areas/trung-tam.jpg" alt={t('landing.features.host.alt')} className={styles.bg} />
            <div className={styles.hostCap}>
              <div className={styles.hostText}>
                <div className={`eyebrow ${styles.hostEyebrow}`}>{t('header.nav.landlords')}</div>
                <h3>{t('landing.features.host.title')}</h3>
              </div>
              <Button to={`${paths.register}?vai-tro=chu-tro`} variant="light">
                {t('landing.features.host.cta')}
              </Button>
            </div>
          </article>
        </div>
      </div>
    </section>
  )
}

function MapIllustration() {
  return (
    <svg className={styles.map} aria-hidden="true" viewBox="0 0 560 520" preserveAspectRatio="xMidYMid slice">
      <rect width="560" height="520" fill="#EEF1F8" />
      <path d="M-20 400 C 120 360, 220 440, 330 400 S 480 340, 600 380" stroke="#CFDDF4" strokeWidth="30" fill="none" strokeLinecap="round" />
      <ellipse cx="460" cy="90" rx="70" ry="40" fill="#DCEFE3" />
      <g stroke="#FFFFFF" strokeWidth="5" fill="none">
        <path d="M0 70 L560 40" />
        <path d="M0 250 L560 220" />
        <path d="M0 330 L560 310" />
        <path d="M80 0 L100 520" />
        <path d="M200 0 L215 520" />
        <path d="M380 0 L370 520" />
        <path d="M490 0 L470 520" />
      </g>
      <g stroke="#FFFFFF" strokeWidth="12" fill="none" strokeLinecap="round">
        <path d="M0 160 L560 130" />
        <path d="M290 0 L316 520" />
      </g>
      <circle cx="290" cy="200" r="150" fill="#3E47C4" fillOpacity="0.06" stroke="#3E47C4" strokeOpacity="0.45" strokeWidth="1.5" strokeDasharray="6 6" />
      <circle cx="290" cy="200" r="10" fill="#0E1222" />
    </svg>
  )
}
