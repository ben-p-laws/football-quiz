import 'server-only'
import { createClient } from '@supabase/supabase-js'

// The one way the site reaches Supabase. Server only: the 'server-only' import fails the build if a
// client component ever pulls this in, so the secret key can't end up in browser code again.
// SUPABASE_SERVICE_ROLE_KEY is the server-only secret. The NEXT_PUBLIC_ fallback only keeps the site
// up until that variable is set in Vercel; remove it once the old key is revoked.
export function serverDb() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    (process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)!,
    { auth: { persistSession: false } },
  )
}
