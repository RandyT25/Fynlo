'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { format, startOfMonth, endOfMonth } from 'date-fns'
import { toast } from 'sonner'
import { CircleCheck } from 'lucide-react'
import { AmountInput } from '@/components/ui/amount-input'
import { LoadingPage } from '@/components/shared/loading-spinner'
import { useCurrency } from '@/hooks/use-currency'
import { useCurrencySymbol } from '@/hooks/use-currency-symbol'
import { getDataClient } from '@/lib/supabase/any-client'
import { useAuthStore } from '@/store/auth.store'
import { formatCurrency } from '@/lib/utils/format'
import { cn } from '@/lib/utils'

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
        .eq('is_active', true).eq('is_paused', false).is('deleted_at', null).order('amount', { ascending: false }),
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
    else {
      toast.success(`${due.length} recorded`)
      // A changed amount becomes next month's starting amount.
      const changed = due.filter(b => amountOf(b) !== Number(b.amount))
      const results = await Promise.all(changed.map(b => getDataClient().from('recurring_transactions').update({ amount: amountOf(b) }).eq('id', b.id)))
      if (results.some(r => r.error)) toast.error('Recorded, but the new amounts were not remembered')
    }
    await load()
    setSaving(false)
  }

  const toggle = (id: string) => setSkipped(prev => {
    const next = new Set(prev)
    if (!next.delete(id)) next.add(id)
    return next
  })

  const GROUPS = [['income', 'Income'], ['expense', 'Bills'], ['transfer', 'Savings']] as const
  const out = due.filter(b => b.type !== 'income').reduce((s, b) => s + amountOf(b), 0)
  const done = bills.filter(b => paid.has(b.id)).length

  return (
    <div className="px-4 pb-4 space-y-4">
      <div>
        <p className="text-sm text-muted-foreground">{format(new Date(), 'MMMM yyyy')} · {done} of {bills.length} recorded</p>
        <div className="mt-2 h-1.5 rounded-full bg-muted overflow-hidden">
          <div className="h-full rounded-full bg-emerald-500 transition-all duration-500" style={{ width: `${bills.length ? (done / bills.length) * 100 : 0}%` }} />
        </div>
      </div>
      {bills.length === 0 && <p className="text-sm">No monthly items yet.</p>}

      {GROUPS.map(([type, title]) => {
        const rows = bills.filter(b => b.type === type)
        if (!rows.length) return null
        return (
          <section key={type}>
            <h2 className="mb-1.5 flex justify-between text-xs font-semibold text-muted-foreground">
              <span>{title}</span>
              <span className="tabular-nums">{formatCurrency(rows.reduce((s, b) => s + amountOf(b), 0), currency)}</span>
            </h2>
            <ul className="rounded-3xl bg-card card-elevated divide-y divide-border/60">
              {rows.map(b => (
                <li key={b.id} className="flex items-center gap-2 pl-1 pr-3 min-h-14">
                  <label className="flex flex-1 min-w-0 items-center cursor-pointer">
                    <span className="w-11 h-11 flex items-center justify-center shrink-0">
                      {paid.has(b.id)
                        ? <CircleCheck className="w-5 h-5 text-emerald-500" aria-label="Recorded" />
                        : <input type="checkbox" className="w-5 h-5 accent-blue-600" checked={!skipped.has(b.id)} onChange={() => toggle(b.id)} />}
                    </span>
                    <span className={cn('truncate text-sm font-semibold', (paid.has(b.id) || skipped.has(b.id)) && 'text-muted-foreground')}>{b.description}</span>
                  </label>
                  {paid.has(b.id)
                    ? <span className="text-xs font-semibold text-emerald-600">Recorded</span>
                    : <AmountInput value={amountOf(b)} onChange={v => setAmounts(a => ({ ...a, [b.id]: v }))} currency={currency} currencySymbol={symbol}
                        className="w-36 shrink-0 !border-transparent !bg-muted/60 [&>span]:hidden [&_input]:!text-sm [&_input]:text-right [&_input]:tabular-nums" />}
                </li>
              ))}
            </ul>
          </section>
        )
      })}

      <Link href="/recurring" className="flex items-center justify-center h-11 text-sm font-semibold text-primary">Edit, add or remove bills</Link>

      {due.length > 0 && (
        <div className="sticky z-20 -mx-1" style={{ bottom: 'calc(6rem + env(safe-area-inset-bottom, 0px))' }}>
          <button onClick={record} disabled={saving} className="w-full rounded-2xl gradient-primary text-white py-3 shadow-xl shadow-blue-900/25 disabled:opacity-60">
            <span className="block font-semibold">{saving ? 'Saving…' : `Record ${due.length} ${due.length === 1 ? 'item' : 'items'}`}</span>
            <span className="block text-xs text-white/80 tabular-nums">{formatCurrency(out, currency)} bills and savings</span>
          </button>
        </div>
      )}
    </div>
  )
}
