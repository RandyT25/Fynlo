import { Utensils, Motorbike, Gamepad2, Package } from 'lucide-react'

// Same icons and tints as the Android widget.
export const CHOICES = [
  { key: 'food', label: 'Food', icon: Utensils, category: 'Food & Dining', tint: 'bg-amber-500/15 text-amber-600 dark:text-amber-300' },
  { key: 'transport', label: 'Transport', icon: Motorbike, category: 'Transport', tint: 'bg-teal-500/15 text-teal-600 dark:text-teal-300' },
  { key: 'fun', label: 'Fun', icon: Gamepad2, category: 'Entertainment', tint: 'bg-pink-500/15 text-pink-600 dark:text-pink-300' },
  { key: 'other', label: 'Other', icon: Package, category: 'Other', tint: 'bg-violet-500/15 text-violet-600 dark:text-violet-300' },
]
