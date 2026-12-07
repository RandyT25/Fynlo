import { createBrowserClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'
import { useAuthStore } from '@/store/auth.store'

export function createAnyClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !key) throw new Error('NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY must be set')
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return createBrowserClient(url, key) as any
}

// Convenience wrapper: returns a data client that reads the stored token on every request,
// so a client created before sign-in has loaded (or before a token refresh) still works.
// Safe to call anywhere — reads from the Zustand store, not React context.
// Returns any to maintain same ergonomics as the old createBrowserClient as any.
export function getDataClient() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return createDataClient(() => useAuthStore.getState().accessToken) as any
}

// A data-only Supabase client that uses a stored access token directly.
// Setting the `accessToken` option makes _getAccessToken() call our function
// instead of auth.getSession() — so it never triggers a token refresh network
// request and can never hang, even if the Supabase auth endpoint is unreachable.
export function createDataClient(accessToken: string | (() => string | null)) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !key) throw new Error('NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY must be set')
  return createClient<Database>(url, key, {
    accessToken: async () => (typeof accessToken === 'function' ? accessToken() : accessToken),
    auth: { persistSession: false, autoRefreshToken: false },
  })
}
