import 'server-only'
import { createClient } from '@supabase/supabase-js'

// The one way the site reaches Supabase. Server only: the 'server-only' import fails the build if a
// client component ever pulls this in, so the secret key can't end up in browser code again.
// SUPABASE_SERVICE_ROLE_KEY is the secret (sb_secret_) key, set in Vercel and in .env.local.
export function serverDb() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } },
  )
}
