'use client'

import { useState, useEffect } from 'react'
import { createDataClient } from '@/lib/supabase/any-client'
import { startOfMonth, endOfMonth, format } from 'date-fns'
import type { Account, Transaction, Budget, Goal, BillReminder } from '@/types/database'
import { calculateNetBalance } from '@/lib/utils/index'
import { useAuthStore } from '@/store/auth.store'
import { spentFor } from '@/lib/budget'

interface DashboardData {
  accounts: Account[]
  recentTransactions: Transaction[]
  budgets: Budget[]
  goals: Goal[]
  upcomingBills: BillReminder[]
  totalBalance: number
  monthlyIncome: number
  monthlyExpenses: number
  savingsRate: number
  netWorth: number
  flexBudget: number | null
  flexSpent: number
  billsTotal: number
  billsDone: number
}


export function useDashboard() {
  const { user, isLoading: authLoading } = useAuthStore()
  const [data, setData] = useState<DashboardData | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (authLoading) return; if (!user) { setIsLoading(false); return }

    // Hard fallback: if nothing below resolves in 10s, unblock the skeleton.
    const timer = setTimeout(() => {
      setIsLoading(false)
      setError('Data loading timed out. Please refresh.')
    }, 10_000)

    fetchDashboardData().finally(() => clearTimeout(timer))
  }, [authLoading, user?.id])

  async function fetchDashboardData() {
    setIsLoading(true)
    setError(null)
    try {
      // Use the access token stored in the auth store instead of calling
      // supabase.auth.getSession(). getSession() can hang indefinitely if
      // the browser intercepts the refresh-token network request (the
      // "listener indicated async response but channel closed" error).
      // createDataClient uses the accessToken option so _getAccessToken()
      // returns the stored token directly — no network call, no hang.
      const accessToken = useAuthStore.getState().accessToken
      if (!accessToken) {
        setError('Session expired. Please log in again.')
        return
      }
      const supabase = createDataClient(accessToken)

      const now = new Date()
      const monthStart = format(startOfMonth(now), 'yyyy-MM-dd')
      const monthEnd = format(endOfMonth(now), 'yyyy-MM-dd')

      const signal = AbortSignal.timeout(8_000)

      const [
        { data: accounts, error: acctErr },
        { data: recentTxn, error: recentErr },
        { data: monthlyTxn, error: monthlyErr },
        { data: budgets, error: budgetsErr },
        { data: goals, error: goalsErr },
        { data: bills, error: billsErr },
        { data: cats, error: catsErr },
        { data: monthlyBills },
      ] = await Promise.all([
        supabase.from('accounts').select('*').is('deleted_at', null).eq('is_active', true).abortSignal(signal),
        supabase.from('transactions').select('*, account:accounts!account_id(id,name,color,icon,type)').is('deleted_at', null).order('date', { ascending: false }).limit(10).abortSignal(signal),
        supabase.from('transactions').select('type,amount,category_id,recurring_id').is('deleted_at', null).gte('date', monthStart).lte('date', monthEnd).abortSignal(signal),
        supabase.from('budgets').select('*, category:categories(id,name,icon,color)').is('deleted_at', null).eq('is_active', true).abortSignal(signal),
        supabase.from('goals').select('*').is('deleted_at', null).eq('is_completed', false).order('priority', { ascending: false }).limit(6).abortSignal(signal),
        supabase.from('bill_reminders').select('*').is('deleted_at', null).eq('is_completed', false).gte('due_date', format(now, 'yyyy-MM-dd')).order('due_date', { ascending: true }).limit(5).abortSignal(signal),
        supabase.from('categories').select('id,name,icon,color,parent_id').is('deleted_at', null).abortSignal(signal),
        supabase.from('recurring_transactions').select('id').eq('auto_create', false).eq('frequency', 'monthly').eq('is_active', true).eq('is_paused', false).is('deleted_at', null).abortSignal(signal),
      ])

      // Accounts is the critical query — without it we can't compute balance
      if (acctErr) {
        setError(acctErr.message)
        return
      }
      // Non-critical query errors: surface as a warning but continue with partial data
      const sideErr = recentErr ?? monthlyErr ?? budgetsErr ?? goalsErr ?? billsErr ?? catsErr
      if (sideErr) setError(sideErr.message)

      type CatInfo = { id: string; name: string; icon: string | null; color: string | null }
      const catById: Record<string, CatInfo> = {}
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      for (const c of (cats ?? []) as any[]) catById[c.id] = c as CatInfo
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const recentWithCats = (recentTxn ?? []).map((t: any) => ({
        ...t,
        category: t.category_id ? (catById[t.category_id] ?? null) : null,
      }))

      const accts = (accounts ?? []) as Account[]
      const totalBalance = calculateNetBalance(accts)

      const txns = (monthlyTxn ?? []) as Array<{ type: string; amount: number; category_id: string | null; recurring_id: string | null }>
      const monthlyIncome = txns.filter(t => t.type === 'income' || t.type === 'refund').reduce((s, t) => s + t.amount, 0)
      const monthlyExpenses = txns.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0)
      const savingsRate = monthlyIncome > 0 ? ((monthlyIncome - monthlyExpenses) / monthlyIncome) * 100 : 0

      const allBudgets = (budgets as Budget[]) ?? []
      const flexible = allBudgets.find(b => !b.category_id)
      const recorded = new Set(txns.map(t => t.recurring_id))

      setData({
        accounts: accts,
        recentTransactions: recentWithCats as Transaction[],
        budgets: (budgets as Budget[]) ?? [],
        goals: (goals as Goal[]) ?? [],
        upcomingBills: (bills as BillReminder[]) ?? [],
        totalBalance,
        monthlyIncome,
        monthlyExpenses,
        savingsRate,
        netWorth: totalBalance,
        flexBudget: flexible ? Number(flexible.amount) : null,
        flexSpent: flexible ? spentFor(flexible, allBudgets, txns.filter(t => t.type === 'expense'), cats ?? []) : 0,
        billsTotal: monthlyBills?.length ?? 0,
        billsDone: (monthlyBills ?? []).filter((b: { id: string }) => recorded.has(b.id)).length,
      })
    } catch (err) {
      console.error('[dashboard] fetch error:', err)
      setError(err instanceof Error ? err.message : 'Failed to load dashboard data')
    } finally {
      setIsLoading(false)
    }
  }

  return { data, isLoading, error, refetch: fetchDashboardData }
}
