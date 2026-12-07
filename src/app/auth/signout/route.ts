import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

// Clears the Supabase session by deleting all sb-* cookies directly on the
// redirect response. Previously we called supabase.auth.signOut() which writes
// cookie-clearing headers to a different response object than the redirect,
// so the browser never received the deletion — causing a loop where the
// middleware still saw a valid session and kept redirecting away from /login.
export async function GET(request: NextRequest) {
  const response = NextResponse.redirect(new URL('/login', request.url))

  // Delete every Supabase auth cookie on the redirect itself
  for (const cookie of request.cookies.getAll()) {
    if (cookie.name.startsWith(`sb-${new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).hostname.split('.')[0]}-`)) {
      response.cookies.set(cookie.name, '', { maxAge: 0, path: '/' })
    }
  }

  return response
}
