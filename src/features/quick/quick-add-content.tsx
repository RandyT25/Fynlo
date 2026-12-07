'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { format, startOfMonth, endOfMonth } from 'date-fns'
import { toast } from 'sonner'
import { AmountInput } from '@/components/ui/amount-input'
import { useAccounts } from '@/hooks/use-accounts'
import { useCategories } from '@/hooks/use-categories'
import { useCurrency } from '@/hooks/use-currency'
import { useCurrencySymbol } from '@/hooks/use-currency-symbol'
import { getDataClient } from '@/lib/supabase/any-client'
import { useAuthStore } from '@/store/auth.store'
import { spentFor } from '@/lib/budget'
import { formatCurrency } from '@/lib/utils/format'
import { cn } from '@/lib/utils'

const CHOICES = [
  { key: 'food', label: 'Food', emoji: '🍜', category: 'Food & Dining' },
  { key: 'transport', label: 'Transport', emoji: '🛵', category: 'Transport' },
  { key: 'fun', label: 'Fun', emoji: '🎮', category: 'Entertainment' },
  { key: 'other', label: 'Other', emoji: '📦', category: 'Other' },
]

export function QuickAddContent({ preset }: { preset?: string }) {
  const { user } = useAuthStore()
  const { accounts } = useAccounts()
  const { categories } = useCategories()
  const currency = useCurrency()
  const symbol = useCurrencySymbol()
  const [amount, setAmount] = useState(0)
  const [saving, setSaving] = useState(false)
  const [left, setLeft] = useState<number | null>(null)
  const chosen = CHOICES.find(c => c.key === preset)
  const account = accounts.find(a => a.name === 'Main') ?? accounts.find(a => a.type !== 'savings')

  const loadLeft = useCallback(async () => {
    const db = getDataClient()
    const now = new Date()
    const [b, t] = await Promise.all([
      db.from('budgets').select('category_id,amount').is('deleted_at', null).eq('is_active', true),
      db.from('transactions').select('category_id,amount').eq('type', 'expense').is('deleted_at', null)
        .gte('date', format(startOfMonth(now), 'yyyy-MM-dd')).lte('date', format(endOfMonth(now), 'yyyy-MM-dd')),
    ])
    if (b.error || t.error) return setLeft(null)
    const flexible = b.data.find((x: { category_id: string | null }) => !x.category_id)
    setLeft(flexible ? flexible.amount - spentFor(flexible, b.data, t.data, categories) : null)
  }, [categories])

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { if (user && categories.length) loadLeft() }, [user, categories, loadLeft])

  const save = async (choice: (typeof CHOICES)[number]) => {
    if (amount <= 0) return void toast.error('Type the amount first')
    if (!user || !account) return void toast.error('Add an account first')
    setSaving(true)
    const db = getDataClient()
    const category = categories.find(c => c.name === choice.category && !c.parent_id && c.type === 'expense')
    const { data, error } = await db.from('transactions').insert({
      user_id: user.id, account_id: account.id, category_id: category?.id ?? null,
      type: 'expense', amount, currency, description: choice.label,
      date: format(new Date(), 'yyyy-MM-dd'), tags: [], is_reconciled: false,
    }).select('id').single()
    setSaving(false)
    if (error) return void toast.error(error.message)
    toast.success(`${choice.label} ${formatCurrency(amount, currency)} saved`, {
      duration: 10_000,
      action: {
        label: 'Undo',
        onClick: async () => {
          const res = await db.from('transactions').update({ deleted_at: new Date().toISOString() }).eq('id', data.id)
          if (res.error) toast.error(res.error.message)
          else loadLeft()
        },
      },
    })
    setAmount(0)
    loadLeft()
  }

  return (
    <form className="px-4 py-4 space-y-4" onSubmit={e => { e.preventDefault(); if (chosen && !saving) save(chosen) }}>
      <AmountInput value={amount} onChange={setAmount} currency={currency} currencySymbol={symbol} autoFocus />
      {chosen && (
        <button type="submit" disabled={saving} className="w-full rounded-2xl gradient-primary text-white font-semibold py-4">
          Save to {chosen.label}
        </button>
      )}
      <div className="grid grid-cols-2 gap-3">
        {CHOICES.map(c => (
          <button key={c.key} type="button" disabled={saving} onClick={() => save(c)}
            className={cn('rounded-2xl border bg-card py-5 text-sm font-semibold active:scale-95 transition', chosen?.key === c.key && 'border-primary border-2')}>
            <span className="block text-2xl" aria-hidden>{c.emoji}</span>{c.label}
          </button>
        ))}
      </div>
      {left !== null && (
        <p className={cn('text-center text-sm', left < 0 ? 'text-red-500 font-semibold' : 'text-muted-foreground')}>
          {formatCurrency(left, currency)} left for food, transport and fun this month
        </p>
      )}
      <Link href="/bills" className="block text-center text-sm font-semibold text-primary">Monthly bills →</Link>
    </form>
  )
}
