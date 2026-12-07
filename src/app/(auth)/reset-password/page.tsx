'use client'

import { useState } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase/client'
import { useAuthStore } from '@/store/auth.store'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

// Reached from the reset email: the link signs the user in, then they choose a new password.
export default function ResetPasswordPage() {
  const user = useAuthStore(s => s.user)
  const [saving, setSaving] = useState(false)

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const password = String(form.get('password'))
    if (password !== form.get('confirm')) return void toast.error('The two passwords do not match')
    setSaving(true)
    const { error } = await createClient().auth.updateUser({ password })
    if (error) {
      toast.error(error.message)
      setSaving(false)
    } else {
      window.location.assign('/dashboard')
    }
  }

  return (
    <Card className="glass-card">
      <CardHeader className="text-center">
        <CardTitle className="text-2xl">New password</CardTitle>
        <CardDescription>{user ? user.email : 'Open this page from the link in your reset email.'}</CardDescription>
      </CardHeader>
      <CardContent>
        {user ? (
          <form onSubmit={onSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="password">New password</Label>
              <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm">Type it again</Label>
              <Input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} required />
            </div>
            <Button type="submit" className="w-full gradient-primary border-0" disabled={saving}>
              {saving ? 'Saving...' : 'Save password'}
            </Button>
          </form>
        ) : (
          <Link href="/forgot-password" className="block text-center text-sm font-semibold text-primary">Send a new link</Link>
        )}
      </CardContent>
    </Card>
  )
}
