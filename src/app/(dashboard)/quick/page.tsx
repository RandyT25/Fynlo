import { Metadata } from 'next'
import { AppLayout } from '@/components/layout/app-layout'
import { QuickAddContent } from '@/features/quick/quick-add-content'

export const metadata: Metadata = { title: 'Quick add' }

export default async function QuickPage({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const { c } = await searchParams
  return <AppLayout title="Quick add" showBack><QuickAddContent preset={c} /></AppLayout>
}
