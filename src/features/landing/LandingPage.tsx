import { PageShell } from '@/components/layout/PageShell'
import { Areas } from './sections/Areas'
import { Checklist } from './sections/Checklist'
import { CostCalculator } from './sections/CostCalculator'
import { Faq } from './sections/Faq'
import { Features } from './sections/Features'
import { FinalCta } from './sections/FinalCta'
import { Hero } from './sections/Hero'
import { HowItWorks } from './sections/HowItWorks'
import { NewRooms } from './sections/NewRooms'

export default function LandingPage() {
  return (
    // Thanh menu của trang chủ nằm trong Hero (nổi trên ảnh) nên tắt menu mặc định.
    <PageShell header={false}>
      <Hero />
      <NewRooms />
      <Features />
      <HowItWorks />
      <Areas />
      <CostCalculator />
      <Checklist />
      <Faq />
      <FinalCta />
    </PageShell>
  )
}
