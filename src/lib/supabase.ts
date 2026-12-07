import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const apiKey = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
  || import.meta.env.VITE_SUPABASE_ANON_KEY
) as string | undefined

const hasAnyConfiguration = Boolean(url || apiKey)
export const isSupabaseConfigured = Boolean(url && apiKey)
export const hasPartialSupabaseConfiguration = hasAnyConfiguration && !isSupabaseConfigured
export const supabase = url && apiKey
  ? createClient(url, apiKey, { auth: { persistSession: false } })
  : null
