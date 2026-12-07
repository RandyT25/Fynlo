'use client'

import { useState, useCallback, useRef, useEffect } from 'react'
import { Plus, Search, X, BarChart2, PencilLine } from 'lucide-react'
import { format, startOfMonth, endOfMonth, subMonths, isSameMonth, parseISO, isToday, isYesterday } from 'date-fns'
import { motion, AnimatePresence } from 'framer-motion'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { useTransactions } from '@/hooks/use-transactions'
import { useAuth } from '@/hooks/use-auth'
import { useCurrency } from '@/hooks/use-currency'
import { TransactionForm } from './transaction-form'
import { EmptyState } from '@/components/shared/empty-state'
import { DynamicIcon } from '@/components/shared/dynamic-icon'
import { formatCurrency, groupByDate } from '@/lib/utils/format'
import { cn } from '@/lib/utils'
import type { TransactionWithRelations } from '@/types/database'

const MONTHS = Array.from({ length: 12 }, (_, i) => subMonths(new Date(), 11 - i))

function dateLabel(date: string) {
  const d = parseISO(date)
  if (isToday(d)) return `Today · ${format(d, 'MMM d')}`
  if (isYesterday(d)) return `Yesterday · ${format(d, 'MMM d')}`
  return format(d, 'EEE, MMM d')
}

export function TransactionsContent() {
  const [currentMonth, setCurrentMonth] = useState(new Date())
  const [search, setSearch] = useState('')
  const [showSearch, setShowSearch] = useState(false)
  const [showAdd, setShowAdd] = useState(false)
  const [editTxn, setEditTxn] = useState<TransactionWithRelations | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  useAuth()
  const currency = useCurrency()

  const dateFrom = format(startOfMonth(currentMonth), 'yyyy-MM-dd')
  const dateTo = format(endOfMonth(currentMonth), 'yyyy-MM-dd')

  const { transactions, isLoading, refetch, deleteTransaction } = useTransactions({
    dateFrom,
    dateTo,
    search: search || undefined,
  })

  const txns = transactions as TransactionWithRelations[]
  const monthIncome = txns.filter(t => t.type === 'income' || t.type === 'refund').reduce((s, t) => s + t.amount, 0)
  const monthExpense = txns.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0)
  const netBalance = monthIncome - monthExpense
  const grouped = groupByDate(txns)

  // Scroll selected month tab into view
  useEffect(() => {
    const el = scrollRef.current?.querySelector('[data-active="true"]')
    el?.scrollIntoView({ inline: 'center', behavior: 'smooth', block: 'nearest' })
  }, [currentMonth])

  const handleDelete = useCallback(async (id: string) => {
    await deleteTransaction(id)
  }, [deleteTransaction])

  return (
    <div>
      {/* Header */}
      <div className="bg-background px-4 pt-4 pb-1 sticky top-0 z-20 border-b border-border/50">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-9 shrink-0" />
          <div className="flex-1 text-center">
            <p className="text-xs text-muted-foreground">{format(currentMonth, 'MMMM yyyy')} Balance</p>
            <p className={cn('text-2xl font-bold leading-tight', netBalance >= 0 ? 'text-green-500' : 'text-destructive')}>
              {isLoading ? '—' : `${netBalance >= 0 ? '+' : ''}${formatCurrency(netBalance, currency)}`}
            </p>
          </div>
          <button className="w-9 h-9 bg-muted rounded-full flex items-center justify-center shrink-0" onClick={() => setShowSearch(v => !v)}>
            <Search className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>

        {/* Month scroll tabs */}
        <div ref={scrollRef} className="flex gap-2 overflow-x-auto scrollbar-hide pb-3 -mx-4 px-4">
          {MONTHS.map(m => {
            const active = isSameMonth(m, currentMonth)
            return (
              <button
                key={m.toISOString()}
                data-active={active}
                onClick={() => setCurrentMonth(m)}
                className={cn(
                  'shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold transition-all',
                  active ? 'gradient-primary text-white shadow-sm' : 'bg-muted text-muted-foreground'
                )}
              >
                {format(m, 'MMM yy')}
              </button>
            )
          })}
        </div>

        {/* Search */}
        <AnimatePresence>
          {showSearch && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden pb-3"
            >
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  autoFocus
                  placeholder="Search transactions…"
                  className="pl-9 pr-9 rounded-xl"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                />
                {search && (
                  <button className="absolute right-3 top-1/2 -translate-y-1/2" onClick={() => setSearch('')}>
                    <X className="w-4 h-4 text-muted-foreground" />
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Income / Outcome summary */}
      <div className="px-4 py-3 flex gap-3">
        <div className="flex-1 bg-card card-elevated rounded-2xl px-4 py-3 border-l-2 border-emerald-500">
          <p className="text-[10.5px] text-muted-foreground/70 font-medium mb-0.5 tracking-wide uppercase">Income</p>
          <p className="text-emerald-600 dark:text-emerald-400 font-bold text-[15px] tracking-tight">+{formatCurrency(monthIncome, currency)}</p>
        </div>
        <div className="flex-1 bg-card card-elevated rounded-2xl px-4 py-3 border-l-2 border-destructive">
          <p className="text-[10.5px] text-muted-foreground/70 font-medium mb-0.5 tracking-wide uppercase">Expenses</p>
          <p className="text-destructive font-bold text-[15px] tracking-tight">−{formatCurrency(monthExpense, currency)}</p>
        </div>
      </div>

      {/* Transaction list */}
      <div className="px-4 pb-4">
        {isLoading ? (
          <div className="space-y-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="space-y-2">
                <Skeleton className="h-3 w-28" />
                {[0, 1].map(j => (
                  <div key={j} className="flex items-center gap-3 py-2">
                    <Skeleton className="w-10 h-10 rounded-2xl shrink-0" />
                    <div className="flex-1"><Skeleton className="h-4 w-36 mb-1" /><Skeleton className="h-3 w-20" /></div>
                    <Skeleton className="h-4 w-16" />
                  </div>
                ))}
              </div>
            ))}
          </div>
        ) : grouped.length === 0 ? (
          <EmptyState
            icon={Plus}
            title="No transactions"
            description={search ? 'No results match your search' : `Nothing recorded in ${format(currentMonth, 'MMMM')}`}
            action={{ label: 'Add Transaction', onClick: () => setShowAdd(true) }}
          />
        ) : (
          <div className="space-y-5">
            {grouped.map(group => (
              <div key={group.date}>
                <p className="text-[11px] font-semibold text-muted-foreground/70 uppercase tracking-wide mb-2.5">{dateLabel(group.date)}</p>
                <div className="bg-card card-elevated rounded-2xl overflow-hidden">
                  {group.transactions.map((txn, i) => {
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    const cat = (txn as any).category
                    const isCredit = txn.type === 'income' || txn.type === 'refund'
                    return (
                      <motion.div
                        key={txn.id}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: Math.min(i * 0.02, 0.2) }}
                        className={cn(
                          'flex items-center gap-3 px-4 py-3 active:bg-muted/40 cursor-pointer transition-colors',
                          i > 0 && 'border-t border-border/30'
                        )}
                        onClick={() => setEditTxn(txn)}
                      >
                        <div
                          className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
                          style={{ backgroundColor: cat?.color ? `${cat.color}18` : '#6B728018' }}
                        >
                          <DynamicIcon
                            name={cat?.icon ?? 'credit-card'}
                            className="w-[1.1rem] h-[1.1rem]"
                            style={{ color: cat?.color ?? '#6B7280' }}
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-[13.5px] tracking-tight truncate">{txn.description}</p>
                          <p className="text-[11.5px] text-muted-foreground/70">{cat?.name ?? 'Uncategorized'}</p>
                        </div>
                        <p className={cn('font-bold text-sm shrink-0 tracking-tight', isCredit ? 'text-emerald-500 dark:text-emerald-400' : 'text-foreground')}>
                          {isCredit ? '+' : '−'}{formatCurrency(txn.amount, txn.currency)}
                        </p>
                      </motion.div>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* FAB */}
      <button
        className="fixed z-40 h-12 px-5 gap-2 rounded-full bg-card text-foreground border text-sm font-semibold flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
        style={{
          bottom: 'calc(6.25rem + env(safe-area-inset-bottom, 0px))',
          right: 'max(1rem, calc(50% - 199px))',
          boxShadow: '0 6px 20px rgba(0,0,0,0.14)',
        }}
        onClick={() => setShowAdd(true)}
      >
        <PencilLine className="w-4 h-4" /> Full entry
      </button>

      {/* Add sheet */}
      <Sheet open={showAdd} onOpenChange={setShowAdd}>
        <SheetContent side="bottom" className="h-[92dvh] w-full max-w-[430px] mx-auto rounded-t-3xl flex flex-col gap-0 p-0">
          <SheetHeader className="px-4 pt-4 pb-3 shrink-0 border-b border-border/30">
            <SheetTitle>Add Transaction</SheetTitle>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto overscroll-contain px-4 pt-4">
            <TransactionForm onSuccess={() => { setShowAdd(false); refetch() }} onCancel={() => setShowAdd(false)} />
          </div>
        </SheetContent>
      </Sheet>

      {/* Edit sheet */}
      <Sheet open={!!editTxn} onOpenChange={open => !open && setEditTxn(null)}>
        <SheetContent side="bottom" className="h-[92dvh] w-full max-w-[430px] mx-auto rounded-t-3xl flex flex-col gap-0 p-0">
          <SheetHeader className="px-4 pt-4 pb-3 shrink-0 border-b border-border/30">
            <SheetTitle>Edit Transaction</SheetTitle>
          </SheetHeader>
          {editTxn && (
            <div className="flex-1 overflow-y-auto overscroll-contain px-4 pt-4">
              <TransactionForm
                transaction={editTxn}
                onSuccess={() => { setEditTxn(null); refetch() }}
                onCancel={() => setEditTxn(null)}
              />
              <button
                className="w-full py-3 text-destructive text-sm font-medium"
                onClick={() => { handleDelete(editTxn.id); setEditTxn(null) }}
              >
                Delete Transaction
              </button>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}
