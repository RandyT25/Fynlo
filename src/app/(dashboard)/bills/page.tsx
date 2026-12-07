import { Metadata } from 'next'
import { AppLayout } from '@/components/layout/app-layout'
import { BillsContent } from '@/features/bills/bills-content'

export const metadata: Metadata = { title: 'Monthly bills' }

export default function BillsPage() {
  return <AppLayout title="Monthly bills" showBack><BillsContent /></AppLayout>
}
