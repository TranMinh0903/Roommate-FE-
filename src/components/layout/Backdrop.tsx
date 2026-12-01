import styles from './Backdrop.module.css'

// Các mảng màu mờ phía sau để lớp kính có thứ để làm nhòe.
// Vị trí tính theo px từ đầu trang; trang ngắn thì các mảng phía dưới tự bị cắt.
const BLOBS = [
  { top: -260, left: '-120px', size: [820, 820], color: '140,160,255', alpha: 0.55 },
  { top: -120, right: '-160px', size: [760, 760], color: '206,160,255', alpha: 0.45 },
  { top: 520, right: '20%', size: [560, 460], color: '255,190,150', alpha: 0.42 },
  { top: 1200, left: '4%', size: [700, 600], color: '120,220,200', alpha: 0.3 },
  { top: 1800, right: '2%', size: [700, 620], color: '140,160,255', alpha: 0.36 },
  { top: 2300, left: '20%', size: [600, 500], color: '255,190,150', alpha: 0.3 },
  { top: 2900, right: '-120px', size: [760, 700], color: '206,160,255', alpha: 0.4 },
  { top: 3700, left: '-160px', size: [800, 700], color: '140,160,255', alpha: 0.45 },
  { top: 4500, right: '10%', size: [700, 620], color: '255,190,150', alpha: 0.4 },
  { top: 5300, left: '8%', size: [720, 640], color: '120,220,200', alpha: 0.32 },
  { top: 6100, right: '-80px', size: [760, 700], color: '140,160,255', alpha: 0.42 },
  { top: 6800, left: '24%', size: [640, 560], color: '206,160,255', alpha: 0.36 },
]

export function Backdrop() {
  return (
    <div className={styles.backdrop} aria-hidden="true">
      {BLOBS.map((b, i) => (
        <div
          key={i}
          className={styles.blob}
          style={{
            top: b.top,
            left: b.left,
            right: b.right,
            width: b.size[0],
            height: b.size[1],
            background: `radial-gradient(circle, rgba(${b.color},${b.alpha}) 0%, rgba(${b.color},0) 65%)`,
          }}
        />
      ))}
    </div>
  )
}
