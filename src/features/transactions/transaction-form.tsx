'use client'

import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { format } from 'date-fns'
import { toast } from 'sonner'
import { getDataClient } from '@/lib/supabase/any-client'
import { useAuthStore } from '@/store/auth.store'
import { transactionSchema, type TransactionInput } from '@/lib/validations/transaction'
import { AlertTriangle, ChevronDown, Ellipsis } from 'lucide-react'
import { DynamicIcon } from '@/components/shared/dynamic-icon'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { AmountInput } from '@/components/ui/amount-input'
import { useAccounts } from '@/hooks/use-accounts'
import { useCategories } from '@/hooks/use-categories'
import { useCurrency } from '@/hooks/use-currency'
import { useCurrencySymbol } from '@/hooks/use-currency-symbol'
import { cn } from '@/lib/utils'
import type { Transaction } from '@/types/database'

const TRANSACTION_TYPES = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
  { value: 'transfer', label: 'Transfer' },
]

// Everyday categories come first in the grid.
const FIRST = ['Food & Dining', 'Transport', 'Entertainment']
const rank = (name: string) => (FIRST.indexOf(name) + 1) || FIRST.length + 1

interface TransactionFormProps {
  transaction?: Transaction
  initialValues?: Partial<TransactionInput>
  onSuccess?: () => void
  onCancel?: () => void
}

export function TransactionForm({ transaction, initialValues, onSuccess, onCancel }: TransactionFormProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [selectedParentId, setSelectedParentId] = useState<string | null>(null)
  const [showDetails, setShowDetails] = useState(!!transaction)
  const [showAll, setShowAll] = useState(false)
  const { accounts } = useAccounts()
  const { categories } = useCategories()
  const userCurrency = useCurrency()
  const currencySymbol = useCurrencySymbol()
  const supabase = getDataClient()

  const { register, handleSubmit, watch, setValue, getValues, formState: { errors } } = useForm<TransactionInput>({
    resolver: zodResolver(transactionSchema),
    defaultValues: transaction
      ? {
          account_id: transaction.account_id,
          to_account_id: transaction.to_account_id ?? undefined,
          category_id: transaction.category_id ?? undefined,
          type: transaction.type,
          amount: transaction.amount,
          currency: transaction.currency,
          description: transaction.description,
          notes: transaction.notes ?? '',
          date: transaction.date,
          tags: transaction.tags,
          is_reconciled: transaction.is_reconciled,
        }
      : {
          type: 'expense' as const,
          date: format(new Date(), 'yyyy-MM-dd'),
          currency: userCurrency,
          tags: [] as string[],
          is_reconciled: false,
          ...initialValues,
        },
  })

  const type = watch('type')
  const accountId = watch('account_id')
  const toAccountId = watch('to_account_id')
  const categoryId = watch('category_id') ?? transaction?.category_id ?? undefined
  const isTransfer = type === 'transfer'

  // Parent categories matching the current transaction type
  const parentCategories = categories.filter(c =>
    c.parent_id === null &&
    (type === 'income' ? c.type === 'income' : c.type === 'expense')
  ).sort((a, b) => rank(a.name) - rank(b.name))
  const collapsed = !showAll && parentCategories.length > 8 && !parentCategories.slice(7).some(c => c.id === selectedParentId)
  const shownCategories = collapsed ? parentCategories.slice(0, 7) : parentCategories

  // Children of the selected parent
  const subcategories = selectedParentId
    ? categories.filter(c => c.parent_id === selectedParentId)
    : []

  // Tapping a category is enough; a subcategory is an optional refinement.
  const handleParentSelect = (parentId: string) => {
    const next = parentId === selectedParentId ? null : parentId
    setSelectedParentId(next)
    setValue('category_id', next)
  }

  const handleSubcategorySelect = (childId: string) => {
    setValue('category_id', categoryId === childId ? selectedParentId : childId)
  }

  // Preselect the usual accounts so most entries need no extra tap.
  useEffect(() => {
    if (transaction || !accounts.length) return
    const main = accounts.find(a => a.name === 'Main') ?? accounts[0]
    if (!getValues('account_id')) setValue('account_id', main.id)
    if (!getValues('to_account_id')) setValue('to_account_id', accounts.find(a => a.id !== main.id && a.type === 'savings')?.id ?? accounts.find(a => a.id !== main.id)?.id)
  }, [accounts, transaction, getValues, setValue])

  // The name is optional on screen: fall back to the category or type.
  const submit = (e: React.FormEvent) => {
    if (!getValues('description')?.trim()) {
      const name = categories.find(c => c.id === getValues('category_id'))?.name
      setValue('description', name ?? TRANSACTION_TYPES.find(x => x.value === type)?.label ?? 'Transaction')
    }
    return handleSubmit(onSubmit, () => setShowDetails(true))(e)
  }

  // Initialise selectedParentId when editing or when initialValues provides a category
  useEffect(() => {
    const catId = transaction?.category_id ?? initialValues?.category_id
    if (!catId || !categories.length) return
    const cat = categories.find(c => c.id === catId)
    if (!cat) return
    if (cat.parent_id) {
      setSelectedParentId(cat.parent_id)
    } else {
      setSelectedParentId(cat.id)
    }
  }, [transaction?.category_id, initialValues?.category_id, categories])

  const onSubmit = async (data: TransactionInput) => {
    setIsLoading(true)
    const user = useAuthStore.getState().user
    if (!user) { toast.error('Not authenticated'); setIsLoading(false); return }

    const payload = { ...data, user_id: user.id, to_account_id: isTransfer ? data.to_account_id : null }

    if (transaction) {
      const { error } = await supabase.from('transactions').update(payload).eq('id', transaction.id)
      if (error) { toast.error(error.message); setIsLoading(false); return }
      toast.success('Transaction updated')
    } else {
      const { error } = await supabase.from('transactions').insert(payload)
      if (error) { toast.error(error.message); setIsLoading(false); return }
      toast.success('Transaction added')
    }

    onSuccess?.()
    setIsLoading(false)
  }

  const date = watch('date')
  const from = accounts.find(a => a.id === accountId)?.name

  const accountPills = (field: 'account_id' | 'to_account_id', label: string, selected: string | null | undefined) => (
    <div role="group" aria-label={label}>
      <p className="mb-1.5 text-xs font-semibold text-muted-foreground">{label}</p>
      <div className="flex gap-2 flex-wrap">
        {accounts.map(acc => (
          <button key={acc.id} type="button" aria-pressed={selected === acc.id} onClick={() => setValue(field, acc.id)}
            className={cn('h-11 px-4 rounded-full text-sm font-semibold border transition-colors',
              selected === acc.id ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted-foreground')}>
            {acc.name}
          </button>
        ))}
      </div>
    </div>
  )

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-muted">
        {TRANSACTION_TYPES.map(t => (
          <button key={t.value} type="button" aria-pressed={type === t.value}
            onClick={() => {
              setValue('type', t.value as TransactionInput['type'])
              setSelectedParentId(null)
              setValue('category_id', null)
            }}
            className={cn('h-10 rounded-xl text-sm font-semibold transition-colors',
              type === t.value ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground')}>
            {t.label}
          </button>
        ))}
      </div>

      <div>
        <AmountInput
          value={watch('amount') || 0}
          onChange={v => setValue('amount', v, { shouldValidate: true })}
          currency={watch('currency') || userCurrency}
          currencySymbol={currencySymbol}
          autoFocus={!transaction}
          className="rounded-2xl [&_input]:!text-3xl [&_input]:!py-3 [&_input]:tabular-nums"
        />
        {errors.amount && <p className="mt-1 text-xs text-destructive">{errors.amount.message}</p>}
      </div>

      {accounts.length === 0 && (
        <a href="/accounts" className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 text-sm text-amber-700 dark:text-amber-400">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          No accounts yet — tap here to add one first
        </a>
      )}

      {isTransfer ? (
        <div className="space-y-3">
          {accountPills('account_id', 'From', accountId)}
          {accountPills('to_account_id', 'To', toAccountId)}
        </div>
      ) : parentCategories.length > 0 && (
        <div role="group" aria-label="Category">
          <div className="grid grid-cols-4 gap-2">
            {shownCategories.map(cat => (
              <button key={cat.id} type="button" aria-pressed={selectedParentId === cat.id} onClick={() => handleParentSelect(cat.id)}
                className={cn('flex flex-col items-center gap-1.5 rounded-2xl border py-2.5 px-1 transition-colors',
                  selectedParentId === cat.id ? 'border-primary bg-primary/10' : 'border-transparent')}>
                <span className="w-11 h-11 rounded-2xl flex items-center justify-center" style={{ backgroundColor: `${cat.color}22`, color: cat.color }}>
                  <DynamicIcon name={cat.icon ?? 'tag'} className="w-5 h-5" />
                </span>
                <span className="text-[11px] font-medium leading-tight text-center line-clamp-2">{cat.name}</span>
              </button>
            ))}
            {collapsed && (
              <button type="button" onClick={() => setShowAll(true)} className="flex flex-col items-center gap-1.5 py-2.5 px-1">
                <span className="w-11 h-11 rounded-2xl flex items-center justify-center bg-muted text-muted-foreground"><Ellipsis className="w-5 h-5" /></span>
                <span className="text-[11px] font-medium">More</span>
              </button>
            )}
          </div>
          {subcategories.length > 0 && (
            <div className="mt-2 flex gap-2 flex-wrap">
              {subcategories.map(sub => (
                <button key={sub.id} type="button" aria-pressed={categoryId === sub.id} onClick={() => handleSubcategorySelect(sub.id)}
                  className={cn('h-9 px-3 rounded-full text-xs font-semibold border transition-colors',
                    categoryId === sub.id ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted-foreground')}>
                  {sub.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="rounded-2xl border border-border">
        <button type="button" aria-expanded={showDetails} onClick={() => setShowDetails(s => !s)}
          className="w-full h-12 px-4 flex items-center gap-2 text-sm">
          <span className="flex-1 text-left font-semibold truncate">
            {date === format(new Date(), 'yyyy-MM-dd') ? 'Today' : date}
            {!isTransfer && from ? ` · ${from}` : ''}
          </span>
          <span className="text-muted-foreground">Date, note</span>
          <ChevronDown className={cn('w-4 h-4 text-muted-foreground transition-transform', showDetails && 'rotate-180')} />
        </button>
        {showDetails && (
          <div className="px-4 pb-4 space-y-3">
            {!isTransfer && accountPills('account_id', 'Account', accountId)}
            <div className="space-y-1.5">
              <Label htmlFor="txn-date">Date</Label>
              <Input id="txn-date" type="date" {...register('date')} />
              {errors.date && <p className="text-xs text-destructive">{errors.date.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="txn-name">Name</Label>
              <Input id="txn-name" placeholder="Optional, e.g. Dinner" {...register('description')} />
              {errors.description && <p className="text-xs text-destructive">{errors.description.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="txn-notes">Notes</Label>
              <Textarea id="txn-notes" placeholder="Optional" rows={2} {...register('notes')} />
            </div>
          </div>
        )}
      </div>
      {errors.account_id && <p className="text-xs text-destructive">{errors.account_id.message}</p>}

      <div className="sticky bottom-0 bg-background/98 backdrop-blur-sm flex gap-2 pt-3 pb-6">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel} className="h-12 rounded-2xl px-5">
            Cancel
          </Button>
        )}
        <Button type="submit" className="flex-1 h-12 rounded-2xl gradient-primary border-0 font-semibold" disabled={isLoading}>
          {isLoading ? 'Saving…' : transaction ? 'Update' : `Save ${type}`}
        </Button>
      </div>
    </form>
  )
}
