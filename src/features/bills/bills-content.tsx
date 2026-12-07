'use client'

import { useCallback, useEffect, useState } from 'react'
import { format, startOfMonth, endOfMonth } from 'date-fns'
import { toast } from 'sonner'
import { AmountInput } from '@/components/ui/amount-input'
import { LoadingPage } from '@/components/shared/loading-spinner'
import { useCurrency } from '@/hooks/use-currency'
import { useCurrencySymbol } from '@/hooks/use-currency-symbol'
import { getDataClient } from '@/lib/supabase/any-client'
import { useAuthStore } from '@/store/auth.store'
import { formatCurrency } from '@/lib/utils/format'

type Bill = {
  id: string; account_id: string; to_account_id: string | null; category_id: string | null
  type: 'income' | 'expense' | 'transfer'; amount: number; currency: string; description: string
}

export function BillsContent() {
  const { user } = useAuthStore()
  const currency = useCurrency()
  const symbol = useCurrencySymbol()
  const [bills, setBills] = useState<Bill[] | null>(null)
  const [paid, setPaid] = useState<Set<string>>(new Set())
  const [skipped, setSkipped] = useState<Set<string>>(new Set())
  const [amounts, setAmounts] = useState<Record<string, number>>({})
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    const db = getDataClient()
    const now = new Date()
    const [r, t] = await Promise.all([
      db.from('recurring_transactions').select('*').eq('auto_create', false).eq('frequency', 'monthly')
        .eq('is_active', true).is('deleted_at', null).order('amount', { ascending: false }),
      db.from('transactions').select('recurring_id').not('recurring_id', 'is', null).is('deleted_at', null)
        .gte('date', format(startOfMonth(now), 'yyyy-MM-dd')).lte('date', format(endOfMonth(now), 'yyyy-MM-dd')),
    ])
    if (r.error || t.error) return void toast.error((r.error ?? t.error).message)
    setPaid(new Set(t.data.map((x: { recurring_id: string }) => x.recurring_id)))
    setBills(r.data)
  }, [])

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { if (user) load() }, [user, load])

  if (!bills) return <LoadingPage />

  const due = bills.filter(b => !paid.has(b.id) && !skipped.has(b.id))
  const amountOf = (b: Bill) => amounts[b.id] ?? Number(b.amount)

  const record = async () => {
    if (!user) return
    if (due.some(b => amountOf(b) <= 0)) return void toast.error('Every ticked item needs an amount')
    setSaving(true)
    // One insert, so it saves all or nothing. A unique index blocks a second copy in the same month.
    const { error } = await getDataClient().from('transactions').insert(due.map(b => ({
      user_id: user.id, recurring_id: b.id, account_id: b.account_id, to_account_id: b.to_account_id,
      category_id: b.category_id, type: b.type, amount: amountOf(b), currency: b.currency,
      description: b.description, date: format(new Date(), 'yyyy-MM-dd'), tags: [], is_reconciled: false,
    })))
    if (error) toast.error(error.message)
    else toast.success(`${due.length} recorded`)
    await load()
    setSaving(false)
  }

  const toggle = (id: string) => setSkipped(prev => {
    const next = new Set(prev)
    if (!next.delete(id)) next.add(id)
    return next
  })

  return (
    <div className="px-4 py-4 space-y-3">
      <p className="text-sm text-muted-foreground">{format(new Date(), 'MMMM yyyy')}. Untick anything not paid yet.</p>
      {bills.length === 0 && <p className="text-sm">No monthly items yet.</p>}
      {bills.map(b => (
        <div key={b.id} className="rounded-2xl border bg-card p-3 space-y-2">
          <label className="flex items-center gap-3 text-sm font-semibold">
            <input type="checkbox" className="w-5 h-5" disabled={paid.has(b.id)}
              checked={paid.has(b.id) || !skipped.has(b.id)} onChange={() => toggle(b.id)} />
            <span className="flex-1">{b.description}</span>
            {paid.has(b.id) && <span className="text-green-600">Recorded ✓</span>}
          </label>
          {!paid.has(b.id) && (
            <AmountInput value={amountOf(b)} onChange={v => setAmounts(a => ({ ...a, [b.id]: v }))} currency={currency} currencySymbol={symbol} />
          )}
        </div>
      ))}
      {due.length > 0 && (
        <button onClick={record} disabled={saving} className="w-full rounded-2xl gradient-primary text-white font-semibold py-4">
          Record {due.length} · {formatCurrency(due.filter(b => b.type !== 'income').reduce((s, b) => s + amountOf(b), 0), currency)} out
        </button>
      )}
    </div>
  )
}
