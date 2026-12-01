import { useState } from 'react'
import { estimateMonthlyCost } from '@/lib/cost'
import { formatVnd } from '@/lib/format'
import styles from './CostCalculator.module.css'

const MAX_PEOPLE = 6

export function CostCalculator() {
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
          <div className="eyebrow">Tính tiền</div>
          <h2 id="cost-title" className={styles.title}>
            Mỗi tháng <span className="grad-text">thật sự hết bao nhiêu tiền?</span>
          </h2>
          <p className={styles.lead}>
            Giá phòng chưa phải tất cả. Cộng thêm điện, nước, wifi rồi chia cho số người ở cùng, mới ra con số bạn trả mỗi tháng.
          </p>
          <div className={`glass-cap ${styles.result}`} aria-live="polite">
            <span>Mỗi người khoảng</span>
            <span className={`grad-text ${styles.amount}`}>{formatVnd(cost.perPerson)}</span>
            <span>mỗi tháng · cả phòng {formatVnd(cost.total)}</span>
          </div>
        </div>

        <form className={styles.form} aria-label="Tính tổng tiền mỗi tháng" onSubmit={(e) => e.preventDefault()}>
          <label className={styles.row}>
            <span className={styles.top}>
              <span>Tiền phòng</span>
              <b>{rentMillions.toLocaleString('vi-VN')} triệu</b>
            </span>
            <input className={styles.range} type="range" min={1} max={6} step={0.1} value={rentMillions} onChange={(e) => setRentMillions(Number(e.target.value))} />
          </label>

          <div className={styles.row}>
            <span className={styles.top}>
              <span id="people-label">Số người ở</span>
              <b>{people} người</b>
            </span>
            <span className={styles.stepper} role="group" aria-labelledby="people-label">
              <button type="button" aria-label="Bớt một người" disabled={people <= 1} onClick={() => setPeople(people - 1)}>
                −
              </button>
              <button type="button" aria-label="Thêm một người" disabled={people >= MAX_PEOPLE} onClick={() => setPeople(people + 1)}>
                +
              </button>
            </span>
          </div>

          <label className={styles.row}>
            <span className={styles.top}>
              <span>Điện dùng mỗi tháng</span>
              <b>{kwh} kWh</b>
            </span>
            <input className={styles.range} type="range" min={0} max={300} step={10} value={kwh} onChange={(e) => setKwh(Number(e.target.value))} />
          </label>

          <div className={styles.pair}>
            <label className={styles.row}>
              <span>Giá mỗi số điện</span>
              <select className={styles.select} value={pricePerKwh} onChange={(e) => setPricePerKwh(Number(e.target.value))}>
                {[3000, 3500, 3800, 4000].map((v) => (
                  <option key={v} value={v}>
                    {formatVnd(v)}
                  </option>
                ))}
              </select>
            </label>
            <label className={styles.row}>
              <span>Nước mỗi người</span>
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
            Wifi và rác 100.000 đ/phòng
          </label>

          <div className={styles.breakdown}>
            <span className={styles.top}>
              <span>Tiền phòng chia đều</span>
              <b>{formatVnd(cost.lines.rent)}</b>
            </span>
            <span className={styles.top}>
              <span>Điện chia đều</span>
              <b>{formatVnd(cost.lines.electricity)}</b>
            </span>
            <span className={styles.top}>
              <span>Nước</span>
              <b>{formatVnd(cost.lines.water)}</b>
            </span>
            <span className={styles.top}>
              <span>Wifi, rác chia đều</span>
              <b>{formatVnd(cost.lines.sharedFees)}</b>
            </span>
          </div>
          <p className={styles.note}>Số ước tính để bạn hình dung. Giá thật xem trên từng tin đăng.</p>
        </form>
      </div>
    </section>
  )
}
