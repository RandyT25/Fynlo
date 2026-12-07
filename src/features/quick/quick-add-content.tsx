'use client'

import { useCallback, useEffect, useState } from 'react'
import { format, parseISO, startOfMonth, endOfMonth } from 'date-fns'
import { Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { AmountInput } from '@/components/ui/amount-input'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { TransactionForm } from '@/features/transactions/transaction-form'
import { useAccounts } from '@/hooks/use-accounts'
import { useCategories } from '@/hooks/use-categories'
import { useCurrency } from '@/hooks/use-currency'
import { useCurrencySymbol } from '@/hooks/use-currency-symbol'
import { getDataClient } from '@/lib/supabase/any-client'
import { useAuthStore } from '@/store/auth.store'
import { spentFor } from '@/lib/budget'
import { formatCurrency } from '@/lib/utils/format'
import { cn } from '@/lib/utils'
import { CHOICES } from './choices'

const AMOUNTS = [25_000, 50_000, 100_000, 200_000]
type Entry = { id: string; category_id: string | null; amount: number; description: string; date: string }

export function QuickAddContent({ preset }: { preset?: string }) {
  const { user } = useAuthStore()
  const { accounts } = useAccounts()
  const { categories } = useCategories()
  const currency = useCurrency()
  const symbol = useCurrencySymbol()
  const [amount, setAmount] = useState(0)
  const [saving, setSaving] = useState(false)
  const [left, setLeft] = useState<number | null>(null)
  const [recent, setRecent] = useState<Entry[]>([])
  const [full, setFull] = useState(false)
  const chosen = CHOICES.find(c => c.key === preset)
  const account = accounts.find(a => a.name === 'Main') ?? accounts.find(a => a.type !== 'savings')

  const loadLeft = useCallback(async () => {
    const db = getDataClient()
    const now = new Date()
    const [b, t] = await Promise.all([
      db.from('budgets').select('category_id,amount').is('deleted_at', null).eq('is_active', true),
      db.from('transactions').select('id,category_id,amount,description,date').eq('type', 'expense').is('deleted_at', null)
        .gte('date', format(startOfMonth(now), 'yyyy-MM-dd')).lte('date', format(endOfMonth(now), 'yyyy-MM-dd')).order('created_at', { ascending: false }),
    ])
    if (b.error || t.error) return setLeft(null)
    setRecent(t.data.slice(0, 4))
    const flexible = b.data.find((x: { category_id: string | null }) => !x.category_id)
    setLeft(flexible ? flexible.amount - spentFor(flexible, b.data, t.data, categories) : null)
  }, [categories])

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { if (user && categories.length) loadLeft() }, [user, categories, loadLeft])

  const setDeleted = async (id: string, deleted: boolean) => {
    const { error } = await getDataClient().from('transactions')
      .update({ deleted_at: deleted ? new Date().toISOString() : null }).eq('id', id)
    if (error) toast.error(error.message)
    else loadLeft()
  }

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
      action: { label: 'Undo', onClick: () => setDeleted(data.id, true) },
    })
    setAmount(0)
    loadLeft()
  }

  return (
    <>
    <form className="px-4 pb-6 space-y-4" onSubmit={e => { e.preventDefault(); if (chosen && !saving) save(chosen) }}>
      <div className="rise rounded-[2rem] gradient-hero text-white px-4 pt-5 pb-4">
        <p className="text-center text-[13px] text-white/75">How much did you spend?</p>
        <AmountInput value={amount} onChange={setAmount} currency={currency} currencySymbol={symbol} autoFocus
          className="mt-2 !border-white/20 !bg-white/10 rounded-2xl [&>span]:!bg-transparent [&>span]:!text-white/80 [&>span]:!border-0 [&_input]:!text-4xl [&_input]:!py-3 [&_input]:tabular-nums [&_input]:placeholder:!text-white/40" />
        {currency === 'IDR' && (
          <div className="mt-3 grid grid-cols-4 gap-2">
            {AMOUNTS.map(v => (
              <button key={v} type="button" onClick={() => setAmount(v)} aria-pressed={amount === v}
                className={cn('h-11 rounded-xl text-sm font-semibold transition-colors', amount === v ? 'bg-white text-indigo-950' : 'bg-white/10 active:bg-white/20')}>
                {v / 1000}k
              </button>
            ))}
          </div>
        )}
        {left !== null && (
          <p className={cn('mt-3 text-center text-xs tabular-nums', left < 0 ? 'text-rose-300 font-semibold' : 'text-white/75')}>
            {left < 0 ? `${formatCurrency(-left, currency)} over this month` : `${formatCurrency(left, currency)} left this month`}
          </p>
        )}
      </div>

      {chosen && (
        <button type="submit" disabled={saving} className="w-full h-14 rounded-2xl gradient-primary text-white font-semibold disabled:opacity-60">
          Save to {chosen.label}
        </button>
      )}

      <div>
        <p className="mb-2 text-xs font-semibold text-muted-foreground">{chosen ? 'Or save to another' : 'Tap a category to save'}</p>
        <div className="grid grid-cols-4 gap-2">
          {CHOICES.map(c => (
            <button key={c.key} type="button" disabled={saving} onClick={() => save(c)}
              className={cn('flex flex-col items-center gap-2 rounded-2xl bg-card card-elevated py-3 text-xs font-semibold active:scale-95 transition-transform disabled:opacity-60', chosen?.key === c.key && 'ring-2 ring-primary')}>
              <span className={cn('w-11 h-11 rounded-2xl flex items-center justify-center', c.tint)}><c.icon className="w-5 h-5" /></span>
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {recent.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-semibold text-muted-foreground">Latest this month</p>
          <ul className="rounded-3xl bg-card card-elevated divide-y divide-border/60">
            {recent.map(r => (
              <li key={r.id} className="flex items-center gap-3 pl-4 pr-1 py-1.5">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold truncate">{r.description}</p>
                  <p className="text-xs text-muted-foreground">{format(parseISO(r.date), 'd MMM')}</p>
                </div>
                <span className="text-sm font-semibold tabular-nums">{formatCurrency(Number(r.amount), currency)}</span>
                <button type="button" aria-label={`Delete ${r.description}`}
                  onClick={async () => {
                    await setDeleted(r.id, true)
                    toast(`${r.description} deleted`, { duration: 10_000, action: { label: 'Undo', onClick: () => setDeleted(r.id, false) } })
                  }}
                  className="w-11 h-11 flex items-center justify-center rounded-full text-muted-foreground active:bg-muted">
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <button type="button" onClick={() => setFull(true)} className="w-full h-12 rounded-2xl border bg-card text-sm font-semibold">
        Income, transfer or another date
      </button>

    </form>

      <Sheet open={full} onOpenChange={setFull}>
        <SheetContent side="bottom" className="h-[92dvh] w-full max-w-[430px] mx-auto rounded-t-3xl flex flex-col gap-0 p-0">
          <SheetHeader className="px-4 pt-4 pb-3 shrink-0 border-b border-border/30">
            <SheetTitle>Add transaction</SheetTitle>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto overscroll-contain px-4 pt-4">
            <TransactionForm initialValues={{ type: 'income' }} onSuccess={() => { setFull(false); loadLeft() }} onCancel={() => setFull(false)} />
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}
