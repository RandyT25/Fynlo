'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Home, History, Plus, BarChart3, Grid3X3 } from 'lucide-react'
import { cn } from '@/lib/utils'

const TABS = [
  { href: '/dashboard',    icon: Home,      label: 'Home' },
  { href: '/transactions', icon: History,   label: 'History' },
  { href: '/quick',        icon: Plus,      label: 'Add' },
  { href: '/analytics',    icon: BarChart3, label: 'Insights' },
  { href: '/more',         icon: Grid3X3,   label: 'More' },
]

export function MobileNav() {
  const pathname = usePathname()

  return (
    <nav
      aria-label="Main"
      className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] z-50"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div className="mx-3 mb-3 nav-glass rounded-[1.6rem] grid grid-cols-5 px-1">
        {TABS.map(tab => {
          const active = pathname === tab.href || (tab.href !== '/dashboard' && pathname.startsWith(tab.href))
          if (tab.href === '/quick') {
            return (
              <Link key={tab.href} href={tab.href} aria-label="Quick add" className="flex justify-center">
                <span className="-mt-5 w-16 h-16 rounded-full gradient-primary text-white flex items-center justify-center ring-4 ring-background shadow-lg shadow-blue-600/30 active:scale-95 transition-transform">
                  <Plus className="w-7 h-7" strokeWidth={2.5} />
                </span>
              </Link>
            )
          }
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? 'page' : undefined}
              className={cn('flex flex-col items-center justify-center gap-1 h-16 transition-colors', active ? 'text-primary' : 'text-muted-foreground')}
            >
              <tab.icon className="w-5 h-5" strokeWidth={active ? 2.5 : 2} />
              <span className="text-[11px] font-semibold">{tab.label}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
