'use client'

import Link from 'next/link'
import { PiggyBank, Wallet, ReceiptText, Target, CreditCard, Repeat2, Calendar, Users, ListChecks, ShoppingCart, Settings, Bell, LogOut } from 'lucide-react'
import { useAuthStore } from '@/store/auth.store'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'

const SECTIONS = [
  {
    title: 'Finance',
    items: [
      { href: '/accounts', icon: Wallet, label: 'Wallet', subtitle: 'Your accounts', color: '#2563EB', bg: '#2563EB20' },
      { href: '/bills', icon: ReceiptText, label: 'Monthly bills', subtitle: 'Record in one tap', color: '#0D9488', bg: '#0D948820' },
      { href: '/budgets', icon: PiggyBank, label: 'Budgets', subtitle: 'Monthly limits', color: '#22C55E', bg: '#22C55E20' },
      { href: '/goals', icon: Target, label: 'Goals', subtitle: 'Save towards targets', color: '#3B82F6', bg: '#3B82F620' },
      { href: '/subscriptions', icon: CreditCard, label: 'Subscriptions', subtitle: 'Recurring bills', color: '#8B5CF6', bg: '#8B5CF620' },
      { href: '/recurring', icon: Repeat2, label: 'Recurring', subtitle: 'Auto transactions', color: '#F59E0B', bg: '#F59E0B20' },
    ],
  },
  {
    title: 'Tools',
    items: [
      { href: '/calendar', icon: Calendar, label: 'Calendar', subtitle: 'Bills by date', color: '#EF4444', bg: '#EF444420' },
      { href: '/family', icon: Users, label: 'Family', subtitle: 'Shared finances', color: '#EC4899', bg: '#EC489920' },
      { href: '/tasks', icon: ListChecks, label: 'Tasks', subtitle: 'Financial to-dos', color: '#14B8A6', bg: '#14B8A620' },
      { href: '/wishlist', icon: ShoppingCart, label: 'Wishlist', subtitle: 'Items to save for', color: '#F97316', bg: '#F9731620' },
    ],
  },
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
        <Link href="/settings" className="text-white/90 text-sm font-semibold bg-white/15 px-3 py-1.5 rounded-full active:bg-white/25 transition-colors shrink-0">Edit</Link>
      </div>

      {/* Feature sections */}
      {SECTIONS.map(section => (
        <div key={section.title}>
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">{section.title}</p>
          <div className="grid grid-cols-2 gap-3">
            {section.items.map(item => (
              <Link
                key={item.href}
                href={item.href}
                className="flex flex-col items-start gap-3 p-4 rounded-2xl bg-card border border-border/50 shadow-sm active:scale-[0.97] transition-all duration-150 cursor-pointer"
              >
                <div className="w-10 h-10 rounded-2xl flex items-center justify-center" style={{ backgroundColor: item.bg }}>
                  <item.icon className="w-5 h-5" style={{ color: item.color }} />
                </div>
                <div>
                  <p className="font-medium text-sm">{item.label}</p>
                  <p className="text-[11px] text-muted-foreground">{item.subtitle}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      ))}

      {/* Settings + Notifications */}
      <div>
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">Account</p>
        <div className="space-y-1">
          <Link href="/notifications" className="flex items-center gap-3 p-3.5 rounded-2xl bg-card border border-border/50 shadow-sm active:bg-muted/50 transition-colors cursor-pointer">
            <Bell className="w-5 h-5 text-muted-foreground" />
            <span className="font-medium text-sm">Notifications</span>
          </Link>
          <Link href="/settings" className="flex items-center gap-3 p-3.5 rounded-2xl bg-card border border-border/50 shadow-sm active:bg-muted/50 transition-colors cursor-pointer">
            <Settings className="w-5 h-5 text-muted-foreground" />
            <span className="font-medium text-sm">Settings</span>
          </Link>
          <a
            href="/auth/signout"
            className="flex items-center gap-3 p-3.5 rounded-2xl bg-card border border-border/50 shadow-sm active:bg-muted/50 transition-colors cursor-pointer"
          >
            <LogOut className="w-5 h-5 text-destructive" />
            <span className="font-medium text-sm text-destructive">Sign Out</span>
          </a>
        </div>
      </div>
    </div>
  )
}
