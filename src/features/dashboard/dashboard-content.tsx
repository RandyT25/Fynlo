'use client'

import Link from 'next/link'
import { ChevronRight, Bell, ArrowLeftRight, ShieldCheck, ReceiptText } from 'lucide-react'
import { format, parseISO, isToday, isYesterday, getDaysInMonth } from 'date-fns'
import { motion } from 'framer-motion'
import { Skeleton } from '@/components/ui/skeleton'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { useDashboard } from '@/hooks/use-dashboard'
import { useAuth } from '@/hooks/use-auth'
import { useCurrency } from '@/hooks/use-currency'
import { formatCurrency, groupByDate } from '@/lib/utils/format'
import { cn } from '@/lib/utils'
import { DynamicIcon } from '@/components/shared/dynamic-icon'
import type { TransactionWithRelations } from '@/types/database'

function dateLabel(date: string) {
  const d = parseISO(date)
  if (isToday(d)) return `Today, ${format(d, 'MMMM d')}`
  if (isYesterday(d)) return `Yesterday, ${format(d, 'MMMM d')}`
  return format(d, 'EEEE, MMMM d')
}

export function DashboardContent() {
  const { data, isLoading, error, refetch } = useDashboard()
  const { profile } = useAuth()
  const currency = useCurrency()

  const initials = profile?.full_name
    ? profile.full_name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
    : profile?.email?.[0]?.toUpperCase() ?? 'U'

  const now = new Date()
  const budget = data?.flexBudget ?? null
  const left = budget === null ? null : budget - (data?.flexSpent ?? 0)
  const usedPct = budget ? Math.min(100, Math.round(((data?.flexSpent ?? 0) / budget) * 100)) : 0
  const daysLeft = getDaysInMonth(now) - now.getDate() + 1
  const emergency = data?.accounts.find(a => /emergency/i.test(a.name))
  const target = Number(data?.goals.find(g => /emergency/i.test(g.name))?.target_amount ?? 0)
  const savedPct = target ? Math.min(100, Math.max(0, Math.round((Number(emergency?.balance ?? 0) / target) * 100))) : 0
  const grouped = groupByDate((data?.recentTransactions ?? []) as TransactionWithRelations[])

  return (
    <div className="flex flex-col min-h-full">
      {error && !isLoading && (
        <div className="mx-4 mt-3 px-3 py-2 rounded-xl bg-red-500/15 border border-red-500/30 text-red-400 text-xs font-medium">
          {error} — <button className="underline" onClick={refetch}>retry</button>
        </div>
      )}

      {/* ── Hero: the one number that matters ── */}
      <div className="relative gradient-hero text-white overflow-hidden rounded-b-[2.5rem]">
        <div aria-hidden className="absolute -top-28 -right-20 w-72 h-72 rounded-full opacity-25 pointer-events-none" style={{ background: 'radial-gradient(circle, #A5B4FC 0%, transparent 70%)' }} />
        <div className="relative px-5 pt-5 pb-6">
          <div className="flex items-center justify-between mb-6">
            <Link href="/settings" className="flex items-center gap-3">
              <Avatar className="w-10 h-10 ring-2 ring-white/25">
                <AvatarImage src={profile?.avatar_url ?? undefined} />
                <AvatarFallback className="bg-white/20 text-white text-sm font-bold">{initials}</AvatarFallback>
              </Avatar>
              <span className="text-[15px] font-semibold truncate max-w-[180px]">Hi, {profile?.full_name?.split(' ')[0] ?? 'there'}</span>
            </Link>
            <Link href="/notifications" aria-label="Notifications" className="w-11 h-11 rounded-full flex items-center justify-center bg-white/10 border border-white/15 active:bg-white/20">
              <Bell className="w-[1.15rem] h-[1.15rem]" />
            </Link>
          </div>

          <p className="text-white/75 text-[13px] font-medium">
            {left === null ? 'Total balance' : left < 0 ? `Over budget in ${format(now, 'MMMM')}` : `Left to spend in ${format(now, 'MMMM')}`}
          </p>
          {isLoading ? <Skeleton className="h-12 w-56 bg-white/15 rounded-xl mt-2" /> : (
            <p className={cn('text-[2.75rem] font-bold tracking-tight leading-tight tabular-nums', left !== null && left < 0 && 'text-rose-300')}>
              {formatCurrency(left === null ? data?.totalBalance ?? 0 : Math.abs(left), currency)}
            </p>
          )}
          {left !== null && !isLoading && (
            <>
              <div className="mt-3 h-2.5 rounded-full bg-white/15 overflow-hidden" role="progressbar" aria-label="Budget used" aria-valuenow={usedPct} aria-valuemin={0} aria-valuemax={100}>
                <div className={cn('h-full rounded-full transition-all duration-500', left < 0 ? 'bg-rose-400' : usedPct > 80 ? 'bg-amber-300' : 'bg-emerald-300')} style={{ width: `${usedPct}%` }} />
              </div>
              <div className="mt-2 flex justify-between gap-3 text-xs text-white/75 tabular-nums">
                <span>Food, transport, fun · {usedPct}% used</span>
                <span>{left > 0 ? `${formatCurrency(Math.floor(left / daysLeft), currency)} a day · ${daysLeft} days` : `${daysLeft} days left`}</span>
              </div>
            </>
          )}

          <dl className="mt-5 grid grid-cols-3 rounded-2xl glass-hero-card divide-x divide-white/15">
            {([['Balance', data?.totalBalance], ['In', data?.monthlyIncome], ['Out', data?.monthlyExpenses]] as const).map(([label, value]) => (
              <div key={label} className="px-3 py-2.5 min-w-0">
                <dt className="text-[11px] text-white/70">{label}</dt>
                <dd className="text-[13px] font-semibold tabular-nums truncate">{isLoading ? '…' : formatCurrency(value ?? 0, currency)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      <div className="px-4 pt-4 space-y-3">
        {emergency && (
          <Link href="/goals" className="rise block rounded-3xl bg-card card-elevated p-4">
            <div className="flex items-center gap-3">
              <span className="w-11 h-11 rounded-2xl flex items-center justify-center bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"><ShieldCheck className="w-5 h-5" /></span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold">Emergency fund</p>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {formatCurrency(Number(emergency.balance), currency)}{target ? ` of ${formatCurrency(target, currency)}` : ' · set a target'}
                </p>
              </div>
              {target > 0 && <span className="text-lg font-bold tabular-nums">{savedPct}%</span>}
            </div>
            {target > 0 && (
              <div className="mt-3 h-2 rounded-full bg-muted overflow-hidden">
                <div className="h-full rounded-full bg-emerald-500" style={{ width: `${savedPct}%` }} />
              </div>
            )}
          </Link>
        )}
        {!!data?.billsTotal && (
          <Link href="/bills" className="rise flex items-center gap-3 rounded-3xl bg-card card-elevated p-4" style={{ animationDelay: '60ms' }}>
            <span className="w-11 h-11 rounded-2xl flex items-center justify-center bg-blue-500/15 text-blue-600 dark:text-blue-300"><ReceiptText className="w-5 h-5" /></span>
            <div className="flex-1">
              <p className="text-sm font-semibold">Monthly bills</p>
              <p className="text-xs text-muted-foreground">
                {data.billsDone === data.billsTotal ? `All ${data.billsTotal} recorded` : `${data.billsDone} of ${data.billsTotal} recorded`}
              </p>
            </div>
            <ChevronRight className="w-5 h-5 text-muted-foreground" />
          </Link>
        )}
      </div>

      {/* ── Recent transactions ── */}
      <div className="flex-1 px-4 pt-6 pb-24">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-[15px] tracking-tight">Recent Transactions</h2>
          <Link href="/transactions" className="flex items-center gap-0.5 text-primary text-[13px] font-semibold cursor-pointer">
            See all <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {isLoading ? (
          <div className="space-y-2.5">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 px-3.5 py-3 rounded-2xl bg-card card-elevated">
                <Skeleton className="w-10 h-10 rounded-2xl shrink-0" />
                <div className="flex-1"><Skeleton className="h-3.5 w-36 mb-2" /><Skeleton className="h-3 w-20" /></div>
                <Skeleton className="h-4 w-16" />
              </div>
            ))}
          </div>
        ) : grouped.length === 0 ? (
          <div className="text-center py-14 text-muted-foreground">
            <div className="w-16 h-16 rounded-3xl bg-muted/60 flex items-center justify-center mx-auto mb-4">
              <ArrowLeftRight className="w-7 h-7 text-muted-foreground/40" />
            </div>
            <p className="text-sm font-medium">No transactions yet</p>
            <p className="text-xs mt-1 text-muted-foreground">Tap the + button to add your first one</p>
          </div>
        ) : (
          <div className="space-y-5">
            {grouped.map(group => (
              <div key={group.date}>
                <p className="text-[11px] font-semibold text-muted-foreground tracking-wide uppercase mb-2.5">{dateLabel(group.date)}</p>
                <div className="rounded-3xl bg-card card-elevated divide-y divide-border/60">
                  {group.transactions.map((txn, i) => {
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    const cat = (txn as any).category
                    const isCredit = txn.type === 'income' || txn.type === 'refund'
                    return (
                      <motion.div
                        key={txn.id}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.03, duration: 0.2 }}
                        className="flex items-center gap-3 px-3.5 py-3"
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
                          <p className="text-[11.5px] text-muted-foreground truncate">{cat?.name ?? 'Uncategorized'}</p>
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
    </div>
  )
}
