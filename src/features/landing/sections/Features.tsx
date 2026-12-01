import { paths } from '@/routes'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Photo } from '@/components/ui/Photo'
import { SectionHeader } from './SectionHeader'
import styles from './Features.module.css'

const MAP_PINS = [
  { photo: '/images/rooms/room-1.jpg', price: '2,8tr', left: '34%', top: '30%', active: true },
  { photo: '/images/rooms/room-2.jpg', price: '3,5tr', left: '70%', top: '26%' },
  { photo: '/images/rooms/room-3.jpg', price: '1,9tr', left: '68%', top: '56%' },
  { photo: '/images/rooms/room-4.jpg', price: '4,2tr', left: '30%', top: '58%' },
]

export function Features() {
  return (
    <section className={styles.section} aria-labelledby="features">
      <div className={`container ${styles.inner}`}>
        <SectionHeader
          id="features"
          title={
            <>
              Đỡ phải chạy đi xem phòng <span className="grad-text">uổng công</span>
            </>
          }
          lead="Những điều sinh viên hay phải hỏi đi hỏi lại, giờ nằm sẵn trên từng tin đăng."
        />

        <div className={styles.bento}>
          <article className={`glass reveal ${styles.tile} ${styles.span2} ${styles.row2} ${styles.mapTile}`}>
            <MapIllustration />
            {MAP_PINS.map((pin) => (
              <div key={pin.photo} className={pin.active ? `${styles.pin} ${styles.pinOn}` : styles.pin} style={{ left: pin.left, top: pin.top }}>
                <span className={styles.pinImg}>
                  <Photo src={pin.photo} alt="" />
                </span>
                <span className={styles.pinPrice}>{pin.price}</span>
              </div>
            ))}
            <div className={`glass-cap ${styles.cap} ${styles.capLarge}`}>
              <div className="eyebrow">Bản đồ quanh trường</div>
              <h3>Kéo bán kính 1–10 km, ảnh từng phòng hiện ngay trên bản đồ</h3>
            </div>
          </article>

          <article className={`glass reveal ${styles.tile} ${styles.span2} ${styles.photoTile}`}>
            <Photo src="/images/rooms/room-6.jpg" alt="Góc học tập bên cửa sổ" className={styles.bg} />
            <Badge tone="white" className={styles.corner}>
              <Icon name="check" size={12} strokeWidth={3} /> Đã duyệt
            </Badge>
            <div className={`glass-cap ${styles.cap} ${styles.capNarrow}`}>
              <h3>Ảnh thật, tin được duyệt</h3>
              <p>Admin xem từng tin trước khi hiển thị. Tin sai sự thật có thể bị báo cáo; nhiều người cùng báo cáo thì tin tạm ẩn chờ admin xem.</p>
            </div>
          </article>

          <article className={`glass reveal ${styles.tile} ${styles.photoTile}`}>
            <Photo src="/images/areas/ly-thuong-kiet.jpg" alt="Đường vào khu trọ" className={styles.bg} />
            <div className={`glass-cap ${styles.cap} ${styles.capSmall}`}>
              <div className={`grad-text ${styles.big}`}>6 phút</div>
              <p>đi xe máy tới ĐH FPT (ước tính)</p>
            </div>
          </article>

          <article className={`glass reveal ${styles.tile} ${styles.photoTile}`}>
            <Photo src="/images/rooms/room-5.jpg" alt="Phòng ký túc xá giường tầng" className={styles.bg} />
            <div className={`glass-cap ${styles.cap} ${styles.capSmall}`}>
              <h3 className={styles.h3Small}>Tìm bạn ở ghép</h3>
              <p>Chấm điểm hợp nhau theo giờ ngủ, mức sạch sẽ, ngân sách</p>
            </div>
          </article>

          <article className={`glass reveal ${styles.tile} ${styles.span2} ${styles.saveTile}`}>
            <div className={styles.saveText}>
              <h3>Lưu tin để so sánh</h3>
              <p>Thả tim những phòng ưng ý, đặt cạnh nhau rồi mới chọn.</p>
              <Button to={paths.saved} size="sm">
                Xem tin đã lưu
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
            <Photo src="/images/areas/trung-tam.jpg" alt="Dãy nhà trọ nhìn từ bên ngoài" className={styles.bg} />
            <div className={styles.hostCap}>
              <div className={styles.hostText}>
                <div className={`eyebrow ${styles.hostEyebrow}`}>Dành cho chủ trọ</div>
                <h3>Đăng tin miễn phí, đánh dấu hết phòng chỉ một chạm</h3>
              </div>
              <Button to={paths.login} variant="light">
                Đăng tin cho thuê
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
