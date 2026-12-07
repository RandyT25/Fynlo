import { Metadata } from 'next'
import { AppLayout } from '@/components/layout/app-layout'
import { AnalyticsContent } from '@/features/analytics/analytics-content'

export const metadata: Metadata = { title: 'Insights' }

export default function AnalyticsPage() {
  return (
    <AppLayout title="Insights">
      <AnalyticsContent />
    </AppLayout>
  )
}
