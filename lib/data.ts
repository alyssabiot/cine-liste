import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import type { Profile } from '@/lib/format'

export * from '@/lib/format'

/** Client Supabase + profil de l'utilisateur connecté (redirige vers /login sinon). */
export async function requireMe() {
  const supabase = await createClient()
  const { data: claims } = await supabase.auth.getClaims()
  const userId = claims?.claims?.sub
  if (!userId) redirect('/login')

  const { data: me } = await supabase
    .from('profiles')
    .select('id, display_name, color, friend_code')
    .eq('id', userId)
    .single<Profile>()
  if (!me) redirect('/login')

  return { supabase, me }
}

type Supabase = Awaited<ReturnType<typeof createClient>>

export async function getFriends(supabase: Supabase, myId: string): Promise<Profile[]> {
  const { data: links } = await supabase.from('friendships').select('user_a, user_b')
  const ids = (links ?? []).map((l) => (l.user_a === myId ? l.user_b : l.user_a))
  if (!ids.length) return []

  const { data } = await supabase
    .from('profiles')
    .select('id, display_name, color, friend_code')
    .in('id', ids)
    .order('display_name')
  return (data ?? []) as Profile[]
}

