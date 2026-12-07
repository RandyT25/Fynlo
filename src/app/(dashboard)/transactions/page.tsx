import { Metadata } from 'next'
import { AppLayout } from '@/components/layout/app-layout'
import { TransactionsContent } from '@/features/transactions/transactions-content'

export const metadata: Metadata = { title: 'History' }

export default function TransactionsPage() {
  return (
    <AppLayout title="History">
      <TransactionsContent />
    </AppLayout>
  )
}
