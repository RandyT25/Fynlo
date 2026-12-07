'use client'

import Link from 'next/link'
import { Bell, ArrowLeft } from 'lucide-react'
import { useRouter } from 'next/navigation'

interface MobileHeaderProps {
  title: string
  right?: React.ReactNode
  showBack?: boolean
}

export function MobileHeader({ title, right, showBack }: MobileHeaderProps) {
  const router = useRouter()

  return (
    <header className="flex items-center gap-1 h-16 px-3 sticky top-0 z-30 bg-background/90 backdrop-blur-xl shrink-0">
      {showBack ? (
        <button
          onClick={() => router.back()}
          aria-label="Back"
          className="w-11 h-11 flex items-center justify-center rounded-full hover:bg-muted transition-colors shrink-0"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
      ) : (
        <div className="w-2 shrink-0" />
      )}
      <h1 className="flex-1 text-xl font-bold tracking-tight">{title}</h1>
      {right ?? (
        <Link href="/notifications" aria-label="Notifications" className="w-11 h-11 flex items-center justify-center rounded-full hover:bg-muted/70 transition-colors cursor-pointer">
          <Bell className="w-[1.05rem] h-[1.05rem] text-muted-foreground" />
        </Link>
      )}
    </header>
  )
}
