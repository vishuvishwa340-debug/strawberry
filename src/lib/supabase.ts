import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
export const ownerEmail = import.meta.env.VITE_SUPABASE_OWNER_EMAIL as string | undefined

const hasAnyConfiguration = Boolean(url || anonKey || ownerEmail)
export const isSupabaseConfigured = Boolean(url && anonKey && ownerEmail)
export const hasPartialSupabaseConfiguration = hasAnyConfiguration && !isSupabaseConfigured
export const supabase = url && anonKey
  ? createClient(url!, anonKey!)
  : null
