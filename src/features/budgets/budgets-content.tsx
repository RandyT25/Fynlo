'use client'

import { useState, useEffect, useCallback } from 'react'
import { Plus, PiggyBank, AlertCircle, CheckCircle2, ChevronRight, Pencil } from 'lucide-react'
import { motion } from 'framer-motion'
import { format, startOfMonth, endOfMonth } from 'date-fns'
import { toast } from 'sonner'
import { useCurrency } from '@/hooks/use-currency'
import { useCurrencySymbol } from '@/hooks/use-currency-symbol'
import { useCategories } from '@/hooks/use-categories'
import { useAccounts } from '@/hooks/use-accounts'
import { getDataClient } from '@/lib/supabase/any-client'
import { useAuthStore } from '@/store/auth.store'
import { budgetSchema, type BudgetInput } from '@/lib/validations/budget'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { AmountInput } from '@/components/ui/amount-input'
import { EmptyState } from '@/components/shared/empty-state'
import { LoadingPage } from '@/components/shared/loading-spinner'
import { formatCurrency } from '@/lib/utils/format'
import { cn } from '@/lib/utils'
import { spentFor } from '@/lib/budget'
import type { Budget, Category } from '@/types/database'

interface BudgetWithMeta extends Budget {
  category?: Category
  spent: number
  utilization: number
}

export function BudgetsContent() {
  const { user, isLoading: authLoading } = useAuthStore()
  const [budgets, setBudgets] = useState<BudgetWithMeta[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const { categories } = useCategories()
  const { accounts } = useAccounts()
  const [showForm, setShowForm] = useState(false)
  const [editBudget, setEditBudget] = useState<Budget | null>(null)
  const [addToBudget, setAddToBudget] = useState<BudgetWithMeta | null>(null)
  const [addAmount, setAddAmount] = useState(0)
  const [addAccountId, setAddAccountId] = useState('')
  const [addLoading, setAddLoading] = useState(false)
  const currency = useCurrency()
  const currencySymbol = useCurrencySymbol()
  const supabase = getDataClient()

  const fetchData = useCallback(async () => {
    setIsLoading(true)
    const now = new Date()
    const start = format(startOfMonth(now), 'yyyy-MM-dd')
    const end = format(endOfMonth(now), 'yyyy-MM-dd')

    const [budgetsRes, txnsRes] = await Promise.all([
      supabase.from('budgets').select('*, category:categories(*)').is('deleted_at', null).eq('is_active', true),
      supabase.from('transactions').select('category_id,amount').eq('type', 'expense').is('deleted_at', null).gte('date', start).lte('date', end),
    ])
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const budgetsData = budgetsRes.data as any[] | null
    const txnsData = txnsRes.data as Array<{ category_id: string | null; amount: number }> | null

    const cats = (await supabase.from('categories').select('id,parent_id').is('deleted_at', null)).data ?? []
    const budgetsWithMeta: BudgetWithMeta[] = (budgetsData ?? []).map(b => {
      const spent = spentFor(b, budgetsData ?? [], txnsData ?? [], cats)
      return { ...b, spent, utilization: b.amount > 0 ? (spent / b.amount) * 100 : 0 }
    })

    setBudgets(budgetsWithMeta)
    setIsLoading(false)
  }, [])

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { if (authLoading) return; if (!user) { setIsLoading(false); return }; fetchData() }, [fetchData, authLoading, user?.id])

  const openAddToBudget = (budget: BudgetWithMeta) => {
    setAddAmount(0)
    setAddAccountId(accounts[0]?.id ?? '')
    setAddToBudget(budget)
  }

  const logSpending = async () => {
    if (!addToBudget || !addAccountId) { toast.error('Select an account'); return }
    const amount = addAmount
    if (!amount || amount <= 0) { toast.error('Enter a valid amount'); return }
    setAddLoading(true)
    const userState = useAuthStore.getState().user
    if (!userState) { setAddLoading(false); return }

    const { error } = await supabase.from('transactions').insert({
      user_id: userState.id,
      account_id: addAccountId,
      type: 'expense',
      amount,
      currency,
      description: addToBudget.category?.name ?? addToBudget.name,
      category_id: addToBudget.category_id ?? null,
      date: format(new Date(), 'yyyy-MM-dd'),
      tags: [],
      is_reconciled: false,
    })

    if (error) { toast.error(error.message); setAddLoading(false); return }
    toast.success('Spending logged')
    setAddToBudget(null)
    setAddLoading(false)
    fetchData()
  }

  const totalBudgeted = budgets.reduce((s, b) => s + b.amount, 0)
  const totalSpent = budgets.reduce((s, b) => s + b.spent, 0)
  const overBudget = budgets.filter(b => b.spent > b.amount)

  if (isLoading) return <LoadingPage />

  return (
    <div className="px-4 pt-4 pb-28">
      {/* Summary */}
      <div className="flex gap-3 mb-5">
        <div className="flex-1 gradient-hero rounded-2xl p-4 text-white">
          <p className="text-white/70 text-xs mb-1">Monthly limit</p>
          <p className="text-2xl font-bold">{formatCurrency(totalBudgeted, currency)}</p>
          <p className="text-white/70 text-[11px] mt-1">Your plan, not money spent</p>
        </div>
        <div className="flex flex-col gap-2">
          <div className="bg-card card-elevated rounded-2xl px-4 py-2.5">
            <p className="text-[11px] text-muted-foreground">Spent</p>
            <p className="font-bold text-sm text-destructive">{formatCurrency(totalSpent, currency)}</p>
          </div>
          <div className="bg-card card-elevated rounded-2xl px-4 py-2.5">
            <p className="text-[11px] text-muted-foreground">Left</p>
            <p className={cn('font-bold text-sm', totalBudgeted - totalSpent >= 0 ? 'text-green-500' : 'text-destructive')}>
              {formatCurrency(Math.abs(totalBudgeted - totalSpent), currency)}
            </p>
          </div>
        </div>
      </div>

      {overBudget.length > 0 && (
        <div className="flex items-center gap-3 bg-red-50 dark:bg-red-500/10 rounded-2xl px-4 py-3 mb-4">
          <AlertCircle className="w-4 h-4 text-destructive shrink-0" />
          <p className="text-sm text-destructive font-medium">{overBudget.length} budget{overBudget.length > 1 ? 's' : ''} over limit</p>
        </div>
      )}

      {budgets.length === 0 ? (
        <EmptyState icon={PiggyBank} title="No budgets yet" description="Tap + to create your first budget" />
      ) : (
        <div className="space-y-3">
          {budgets.map((budget, i) => {
            const isOver = budget.spent > budget.amount
            const isWarning = budget.utilization >= 80 && !isOver
            const remaining = budget.amount - budget.spent
            const barColor = isOver ? '#EF4444' : isWarning ? '#F59E0B' : '#22C55E'

            return (
              <motion.div key={budget.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
                <div className="bg-card card-elevated rounded-3xl p-4">
                  {/* Header row: icon + name + edit + add buttons */}
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0" style={{ backgroundColor: `${barColor}22` }}>
                        {isOver ? <AlertCircle className="w-5 h-5 text-destructive" /> : <CheckCircle2 className="w-5 h-5" style={{ color: barColor }} />}
                      </div>
                      <div>
                        <p className="font-semibold text-sm">{budget.category?.name ?? budget.name}</p>
                        <p className="text-xs text-muted-foreground capitalize">{budget.period}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => { setEditBudget(budget); setShowForm(true) }}
                        className="w-8 h-8 rounded-full bg-muted flex items-center justify-center active:bg-muted/70 transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5 text-muted-foreground" />
                      </button>
                      <button
                        onClick={() => openAddToBudget(budget)}
                        className="w-8 h-8 rounded-full flex items-center justify-center active:opacity-70 transition-opacity"
                        style={{ backgroundColor: barColor }}
                      >
                        <Plus className="w-4 h-4 text-white" />
                      </button>
                    </div>
                  </div>

                  {/* Amounts */}
                  <div className="flex items-center justify-between text-sm mb-2">
                    <span className="font-semibold" style={{ color: barColor }}>{formatCurrency(budget.spent, currency)}</span>
                    <span className="text-muted-foreground text-xs">
                      {Math.round(Math.min(budget.utilization, 100))}% · {formatCurrency(budget.amount, currency)}
                    </span>
                  </div>

                  {/* Progress bar */}
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(budget.utilization, 100)}%`, backgroundColor: barColor }} />
                  </div>

                  {/* Remaining label */}
                  <p className={cn('text-[11px] font-medium mt-1.5 text-right', remaining >= 0 ? 'text-green-500' : 'text-destructive')}>
                    {remaining >= 0 ? `${formatCurrency(remaining, currency)} left` : `${formatCurrency(Math.abs(remaining), currency)} over`}
                  </p>
                </div>
              </motion.div>
            )
          })}
        </div>
      )}

      {/* FAB */}
      <button
        className="fixed z-40 w-14 h-14 rounded-full gradient-primary text-white shadow-xl flex items-center justify-center active:scale-95 transition-transform"
        style={{ bottom: 'calc(5.5rem + env(safe-area-inset-bottom, 0px))', right: '1rem' }}
        onClick={() => { setEditBudget(null); setShowForm(true) }}
      >
        <Plus className="w-6 h-6" />
      </button>

      <Sheet open={showForm} onOpenChange={setShowForm}>
        <SheetContent side="bottom" className="h-[92dvh] rounded-t-3xl flex flex-col gap-0 p-0">
          <SheetHeader className="px-4 pt-4 pb-3 shrink-0 border-b border-border/30"><SheetTitle>{editBudget ? 'Edit' : 'Add'} Budget</SheetTitle></SheetHeader>
          <div className="flex-1 overflow-y-auto overscroll-contain px-4 pt-4">
            <BudgetForm
              budget={editBudget ?? undefined}
              categories={categories}
              onSuccess={() => { setShowForm(false); setEditBudget(null); fetchData() }}
              onCancel={() => { setShowForm(false); setEditBudget(null) }}
            />
          </div>
        </SheetContent>
      </Sheet>

      {/* Quick Add Budget spending sheet */}
      <Sheet open={!!addToBudget} onOpenChange={open => { if (!open) setAddToBudget(null) }}>
        <SheetContent side="bottom" className="rounded-t-3xl p-0">
          <SheetHeader className="px-4 pt-4 pb-3 border-b border-border/30">
            <SheetTitle>Add Budget — {addToBudget?.category?.name ?? addToBudget?.name}</SheetTitle>
          </SheetHeader>
          <div className="px-4 pt-5 pb-8 space-y-5">
            {addToBudget && (
              <>
                {/* Budget summary */}
                <div className="flex items-center gap-3 p-3 rounded-2xl bg-muted/50">
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm truncate">{addToBudget.category?.name ?? addToBudget.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatCurrency(addToBudget.spent, currency)} spent · {formatCurrency(addToBudget.amount - addToBudget.spent, currency)} left
                    </p>
                  </div>
                  <span className="text-sm font-bold" style={{ color: addToBudget.spent > addToBudget.amount ? '#EF4444' : addToBudget.utilization >= 80 ? '#F59E0B' : '#22C55E' }}>
                    {Math.round(Math.min(addToBudget.utilization, 100))}%
                  </span>
                </div>

                {/* Amount input */}
                <div className="space-y-2">
                  <Label>How much did you spend?</Label>
                  <AmountInput
                    value={addAmount}
                    onChange={setAddAmount}
                    currency={currency}
                    currencySymbol={currencySymbol}
                    placeholder="0"
                  />
                </div>

                {/* Account picker */}
                {accounts.length > 0 && (
                  <div className="space-y-2">
                    <Label>From account</Label>
                    <div className="flex gap-2 flex-wrap">
                      {accounts.filter(a => a.is_active && !['loan', 'credit_card'].includes(a.type)).map(acc => (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() => setAddAccountId(acc.id)}
                          className={cn(
                            'flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all',
                            addAccountId === acc.id
                              ? 'border-primary bg-primary/10 text-primary'
                              : 'border-border text-muted-foreground'
                          )}
                        >
                          <div className="w-2 h-2 rounded-full bg-current opacity-60" />
                          {acc.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <Button
                  className="w-full h-12 rounded-2xl gradient-primary border-0 font-semibold"
                  onClick={logSpending}
                  disabled={addLoading || !addAmount || !addAccountId}
                >
                  {addLoading ? 'Saving…' : 'Add Budget'}
                </Button>
              </>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}

interface BudgetFormProps {
  budget?: Budget
  categories: Category[]
  onSuccess?: () => void
  onCancel?: () => void
}

function BudgetForm({ budget, categories, onSuccess, onCancel }: BudgetFormProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [selectedParentId, setSelectedParentId] = useState<string | null>(null)
  const currency = useCurrency()
  const currencySymbol = useCurrencySymbol()
  const supabase = getDataClient()

  const { register, handleSubmit, setValue, watch, formState: { errors } } = useForm<BudgetInput>({
    resolver: zodResolver(budgetSchema),
    defaultValues: budget
      ? { name: budget.name, category_id: budget.category_id ?? undefined, amount: budget.amount, period: budget.period, start_date: budget.start_date, rollover_enabled: budget.rollover_enabled }
      : { period: 'monthly', start_date: format(startOfMonth(new Date()), 'yyyy-MM-dd'), rollover_enabled: false },
  })

  const categoryId = watch('category_id')

  // Only show expense parent categories — budgets track spending
  const parentCategories = categories.filter(c => c.parent_id === null && c.type === 'expense')
  const subcategories = selectedParentId ? categories.filter(c => c.parent_id === selectedParentId) : []

  // Initialise selection when editing an existing budget
  useEffect(() => {
    if (!budget?.category_id || !categories.length) return
    const cat = categories.find(c => c.id === budget.category_id)
    if (!cat) return
    setSelectedParentId(cat.parent_id ?? cat.id)
  }, [budget?.category_id, categories])

  const handleParentSelect = (parentId: string) => {
    const children = categories.filter(c => c.parent_id === parentId)
    if (parentId === selectedParentId) {
      setSelectedParentId(null)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      setValue('category_id', null as any)
    } else {
      setSelectedParentId(parentId)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      setValue('category_id', children.length === 0 ? parentId : null as any)
    }
  }

  const handleSubcategorySelect = (childId: string) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    setValue('category_id', categoryId === childId ? null as any : childId)
  }

  const onSubmit = async (data: BudgetInput) => {
    setIsLoading(true)
    const user = useAuthStore.getState().user
    if (!user) { toast.error('Not authenticated'); setIsLoading(false); return }

    if (budget) {
      const { error } = await supabase.from('budgets').update(data).eq('id', budget.id)
      if (error) { toast.error(error.message); setIsLoading(false); return }
      toast.success('Budget updated')
    } else {
      const { error } = await supabase.from('budgets').insert({ ...data, user_id: user.id })
      if (error) { toast.error(error.message); setIsLoading(false); return }
      toast.success('Budget created')
    }
    onSuccess?.()
    setIsLoading(false)
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="space-y-2">
        <Label>Budget Name</Label>
        <Input placeholder="e.g., Monthly Groceries" {...register('name')} />
        {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
      </div>

      {/* Category — same two-level pill picker as transaction form */}
      <div className="space-y-2">
        <Label>Category <span className="text-muted-foreground font-normal text-xs">(optional)</span></Label>

        {/* Parent categories */}
        <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-0.5">
          {parentCategories.map(cat => {
            const hasChildren = categories.some(c => c.parent_id === cat.id)
            const isSelected = selectedParentId === cat.id
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleParentSelect(cat.id)}
                className={cn(
                  'shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all',
                  isSelected
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border text-muted-foreground'
                )}
              >
                <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: cat.color }} />
                {cat.name}
                {hasChildren && (
                  <ChevronRight className={cn('w-3 h-3 transition-transform', isSelected && 'rotate-90')} />
                )}
              </button>
            )
          })}
        </div>

        {/* Subcategories */}
        {subcategories.length > 0 && (
          <div
            className="flex gap-2 overflow-x-auto scrollbar-hide pb-0.5 pl-2 border-l-2"
            style={{ borderColor: parentCategories.find(c => c.id === selectedParentId)?.color ?? '#6B7280' }}
          >
            {subcategories.map(sub => (
              <button
                key={sub.id}
                type="button"
                onClick={() => handleSubcategorySelect(sub.id)}
                className={cn(
                  'shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all',
                  categoryId === sub.id
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border/60 text-muted-foreground'
                )}
              >
                {sub.name}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-2">
        <Label>Amount</Label>
        <AmountInput
          value={watch('amount') || 0}
          onChange={v => setValue('amount', v, { shouldValidate: true })}
          currency={currency}
          currencySymbol={currencySymbol}
          placeholder="0"
        />
        {errors.amount && <p className="text-xs text-destructive">{errors.amount.message}</p>}
      </div>

      <div className="sticky bottom-0 bg-background/98 backdrop-blur-sm flex gap-2 pt-3 pb-6 border-t border-border/20 mt-4">
        {onCancel && <Button type="button" variant="outline" onClick={onCancel} className="flex-1 h-12 rounded-2xl">Cancel</Button>}
        <Button type="submit" className="flex-1 h-12 rounded-2xl gradient-primary border-0 font-semibold" disabled={isLoading}>
          {isLoading ? 'Saving…' : budget ? 'Update' : 'Create Budget'}
        </Button>
      </div>
    </form>
  )
}
