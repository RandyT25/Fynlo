import { Metadata } from 'next'
import { AppLayout } from '@/components/layout/app-layout'
import { QuickAddContent } from '@/features/quick/quick-add-content'

export const metadata: Metadata = { title: 'Add' }

export default async function QuickPage({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const { c } = await searchParams
  return <AppLayout title="Add" showBack><QuickAddContent preset={c} /></AppLayout>
}
