import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { currentLocale } from '@/i18n'
import { estimateMonthlyCost } from '@/lib/cost'
import { formatVnd } from '@/lib/format'
import styles from './CostCalculator.module.css'

const MAX_PEOPLE = 6

export function CostCalculator() {
  const { t } = useTranslation()
  const [rentMillions, setRentMillions] = useState(2.8)
  const [people, setPeople] = useState(2)
  const [kwh, setKwh] = useState(100)
  const [pricePerKwh, setPricePerKwh] = useState(3800)
  const [water, setWater] = useState(100_000)
  const [hasSharedFees, setHasSharedFees] = useState(true)

  const cost = estimateMonthlyCost({
    rentVnd: rentMillions * 1_000_000,
    people,
    kwhPerMonth: kwh,
    pricePerKwh,
    waterPerPersonVnd: water,
    sharedFeesPerRoomVnd: hasSharedFees ? 100_000 : 0,
  })

  return (
    <section id="tinh-tien" className={styles.section} aria-labelledby="cost-title">
      <div className={`glass reveal container ${styles.card}`}>
        <div className={styles.left}>
          <div className="eyebrow">{t('landing.cost.eyebrow')}</div>
          <h2 id="cost-title" className={styles.title}>
            {t('landing.cost.title1')} <span className="grad-text">{t('landing.cost.title2')}</span>
          </h2>
          <p className={styles.lead}>
            {t('landing.cost.lead')}
          </p>
          <div className={`glass-cap ${styles.result}`} aria-live="polite">
            <span>{t('landing.cost.perPerson')}</span>
            <span className={`grad-text ${styles.amount}`}>{formatVnd(cost.perPerson)}</span>
            <span>{t('landing.cost.perMonthTotal', { total: formatVnd(cost.total) })}</span>
          </div>
        </div>

        <form className={styles.form} aria-label={t('landing.cost.formLabel')} onSubmit={(e) => e.preventDefault()}>
          <label className={styles.row}>
            <span className={styles.top}>
              <span>{t('landing.cost.rent')}</span>
              <b>{t('format.millions', { value: rentMillions.toLocaleString(currentLocale()) })}</b>
            </span>
            <input className={styles.range} type="range" min={1} max={6} step={0.1} value={rentMillions} onChange={(e) => setRentMillions(Number(e.target.value))} />
          </label>

          <div className={styles.row}>
            <span className={styles.top}>
              <span id="people-label">{t('landing.cost.people')}</span>
              <b>{t('room.info.maxPeople', { count: people })}</b>
            </span>
            <span className={styles.stepper} role="group" aria-labelledby="people-label">
              <button type="button" aria-label={t('room.cost.less')} disabled={people <= 1} onClick={() => setPeople(people - 1)}>
                −
              </button>
              <button type="button" aria-label={t('room.cost.more')} disabled={people >= MAX_PEOPLE} onClick={() => setPeople(people + 1)}>
                +
              </button>
            </span>
          </div>

          <label className={styles.row}>
            <span className={styles.top}>
              <span>{t('room.cost.electricity')}</span>
              <b>{kwh} kWh</b>
            </span>
            <input className={styles.range} type="range" min={0} max={300} step={10} value={kwh} onChange={(e) => setKwh(Number(e.target.value))} />
          </label>

          <div className={styles.pair}>
            <label className={styles.row}>
              <span>{t('landing.cost.kwhPrice')}</span>
              <select className={styles.select} value={pricePerKwh} onChange={(e) => setPricePerKwh(Number(e.target.value))}>
                {[3000, 3500, 3800, 4000].map((v) => (
                  <option key={v} value={v}>
                    {formatVnd(v)}
                  </option>
                ))}
              </select>
            </label>
            <label className={styles.row}>
              <span>{t('landing.cost.water')}</span>
              <select className={styles.select} value={water} onChange={(e) => setWater(Number(e.target.value))}>
                {[80_000, 100_000, 120_000].map((v) => (
                  <option key={v} value={v}>
                    {formatVnd(v)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className={styles.check}>
            <input type="checkbox" checked={hasSharedFees} onChange={(e) => setHasSharedFees(e.target.checked)} />
            {t('landing.cost.shared', { amount: formatVnd(100_000) })}
          </label>

          <div className={styles.breakdown}>
            <span className={styles.top}>
              <span>{t('landing.cost.lines.rent')}</span>
              <b>{formatVnd(cost.lines.rent)}</b>
            </span>
            <span className={styles.top}>
              <span>{t('landing.cost.lines.electricity')}</span>
              <b>{formatVnd(cost.lines.electricity)}</b>
            </span>
            <span className={styles.top}>
              <span>{t('landing.cost.lines.water')}</span>
              <b>{formatVnd(cost.lines.water)}</b>
            </span>
            <span className={styles.top}>
              <span>{t('landing.cost.lines.shared')}</span>
              <b>{formatVnd(cost.lines.sharedFees)}</b>
            </span>
          </div>
          <p className={styles.note}>{t('landing.cost.note')}</p>
        </form>
      </div>
    </section>
  )
}
