'use client'

import Link from 'next/link'
import { PiggyBank, Wallet, Target, Settings, LogOut, ChevronRight } from 'lucide-react'
import { useAuthStore } from '@/store/auth.store'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'

// Subscriptions, calendar, family, tasks and wishlist still exist at their addresses; they are just not listed.
const ITEMS = [
  { href: '/accounts', icon: Wallet, label: 'Wallet', subtitle: 'Your accounts' },
  { href: '/budgets', icon: PiggyBank, label: 'Budgets', subtitle: 'Your monthly plan' },
  { href: '/goals', icon: Target, label: 'Goals', subtitle: 'Emergency fund and other targets' },
  { href: '/settings', icon: Settings, label: 'Settings', subtitle: 'Profile and preferences' },
]

export function MoreContent() {
  const { profile } = useAuthStore()

  const initials = profile?.full_name
    ? profile.full_name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
    : profile?.email?.[0]?.toUpperCase() ?? 'U'

  return (
    <div className="px-4 pt-4 pb-6 space-y-6">
      {/* Profile card */}
      <div className="relative overflow-hidden flex items-center gap-4 p-4 gradient-hero rounded-3xl">
        <div className="absolute top-0 right-0 w-32 h-32 rounded-full bg-white/5 -translate-y-12 translate-x-8 pointer-events-none" />
        <Avatar className="w-14 h-14 ring-2 ring-white/30 shrink-0">
          <AvatarImage src={profile?.avatar_url ?? undefined} />
          <AvatarFallback className="bg-white/20 text-white text-lg font-bold">{initials}</AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <p className="font-bold text-white truncate">{profile?.full_name ?? 'Your Name'}</p>
          <p className="text-sm text-white/70 truncate">{profile?.email}</p>
        </div>
      </div>

      <div className="rounded-3xl bg-card card-elevated divide-y divide-border/60">
        {ITEMS.map(item => (
          <Link key={item.href} href={item.href} className="flex items-center gap-3 p-4 active:bg-muted/50">
            <span className="w-11 h-11 rounded-2xl flex items-center justify-center bg-primary/10 text-primary"><item.icon className="w-5 h-5" /></span>
            <span className="flex-1">
              <span className="block text-sm font-semibold">{item.label}</span>
              <span className="block text-xs text-muted-foreground">{item.subtitle}</span>
            </span>
            <ChevronRight className="w-5 h-5 text-muted-foreground" />
          </Link>
        ))}
      </div>

      <a href="/auth/signout" className="flex items-center justify-center gap-2 h-12 text-sm font-semibold text-destructive">
        <LogOut className="w-4 h-4" /> Sign out
      </a>
    </div>
  )
}
