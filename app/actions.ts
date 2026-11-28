'use server'

import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { requireMe } from '@/lib/data'
import { getMovie, yearOf } from '@/lib/tmdb'

type Supabase = Awaited<ReturnType<typeof createClient>>

function tmdbIdFrom(formData: FormData) {
  const id = Number(formData.get('tmdb_id'))
  if (!Number.isInteger(id) || id <= 0) throw new Error('Film invalide')
  return id
}

/** Met en cache les infos TMDB du film dans la table movies. */
async function ensureMovie(supabase: Supabase, tmdbId: number) {
  const m = await getMovie(tmdbId)
  const { error } = await supabase.from('movies').upsert({
    tmdb_id: m.id,
    title: m.title,
    original_title: m.original_title,
    release_year: yearOf(m.release_date),
    runtime: m.runtime,
    genres: m.genres.map((g) => g.name),
    director: m.credits?.crew.find((c) => c.job === 'Director')?.name ?? null,
    overview: m.overview || null,
    poster_path: m.poster_path,
    updated_at: new Date().toISOString(),
  })
  if (error) throw error
}

function refresh() {
  revalidatePath('/', 'layout')
}

// --- Liste -----------------------------------------------------------------

export async function addToList(formData: FormData) {
  const { supabase, me } = await requireMe()
  const tmdbId = tmdbIdFrom(formData)
  await ensureMovie(supabase, tmdbId)
  // Ne rétrograde pas un film déjà vu.
  const { error } = await supabase
    .from('user_movies')
    .upsert({ user_id: me.id, tmdb_id: tmdbId, status: 'to_watch' }, { onConflict: 'user_id,tmdb_id', ignoreDuplicates: true })
  if (error) throw error
  refresh()
}

export async function markWatched(formData: FormData) {
  const { supabase, me } = await requireMe()
  const tmdbId = tmdbIdFrom(formData)
  const rating = Number(formData.get('rating')) || null
  const watchedAt = String(formData.get('watched_at') || new Date().toISOString().slice(0, 10))
  await ensureMovie(supabase, tmdbId)
  const { error } = await supabase.from('user_movies').upsert(
    { user_id: me.id, tmdb_id: tmdbId, status: 'watched', rating, watched_at: watchedAt },
    { onConflict: 'user_id,tmdb_id' },
  )
  if (error) throw error
  refresh()
  redirect('/vus')
}

export async function backToWatch(formData: FormData) {
  const { supabase, me } = await requireMe()
  const tmdbId = tmdbIdFrom(formData)
  await supabase
    .from('user_movies')
    .update({ status: 'to_watch', rating: null, watched_at: null })
    .match({ user_id: me.id, tmdb_id: tmdbId })
  refresh()
}

export async function removeFromList(formData: FormData) {
  const { supabase, me } = await requireMe()
  await supabase.from('user_movies').delete().match({ user_id: me.id, tmdb_id: tmdbIdFrom(formData) })
  refresh()
  redirect('/')
}

export async function saveNote(formData: FormData) {
  const { supabase, me } = await requireMe()
  const note = String(formData.get('note') ?? '').trim().slice(0, 500) || null
  await supabase.from('user_movies').update({ note }).match({ user_id: me.id, tmdb_id: tmdbIdFrom(formData) })
  refresh()
}

// --- Amis ------------------------------------------------------------------

const FRIEND_ERRORS: Record<string, string> = {
  invalid_username: 'Un username doit contenir 3 à 20 lettres, chiffres ou tirets bas.',
  unknown_username: 'Aucun compte ne correspond à ce username.',
  own_username: "C'est ton propre username.",
  already_friends: 'Cette personne fait déjà partie de tes amis.',
}

export async function addFriendByUsername(formData: FormData) {
  const { supabase } = await requireMe()
  const username = String(formData.get('username') ?? '').trim().replace(/^@/, '').toLowerCase()
  if (!/^[a-z0-9_]{3,20}$/.test(username)) {
    redirect(`/amis?erreur=${encodeURIComponent(FRIEND_ERRORS.invalid_username)}`)
  }

  const { data, error } = await supabase.rpc('add_friend_by_username', { requested_username: username })
  if (error) {
    const key = Object.keys(FRIEND_ERRORS).find((k) => error.message.includes(k))
    redirect(`/amis?erreur=${encodeURIComponent(key ? FRIEND_ERRORS[key] : "Impossible d'ajouter cet ami.")}`)
  }
  refresh()
  redirect(`/amis?ajout=${encodeURIComponent(String(data))}`)
}

export async function removeFriend(formData: FormData) {
  const { supabase, me } = await requireMe()
  const friendId = String(formData.get('friend_id'))
  const [a, b] = [me.id, friendId].sort()
  await supabase.from('friendships').delete().match({ user_a: a, user_b: b })
  refresh()
}

export async function updateProfile(formData: FormData) {
  const { supabase, me } = await requireMe()
  const username = String(formData.get('username') ?? '').trim().replace(/^@/, '').toLowerCase()
  const display_name = String(formData.get('display_name') ?? '').trim().slice(0, 40)
  const color = String(formData.get('color') ?? '')
  if (!/^[a-z0-9_]{3,20}$/.test(username)) {
    redirect(`/amis?erreur=${encodeURIComponent(FRIEND_ERRORS.invalid_username)}`)
  }
  const { error } = await supabase
    .from('profiles')
    .update({
      username,
      display_name: display_name || me.display_name,
      color: /^#[0-9a-f]{6}$/i.test(color) ? color : me.color,
    })
    .eq('id', me.id)
  if (error?.code === '23505') {
    redirect(`/amis?erreur=${encodeURIComponent('Ce username est déjà utilisé.')}`)
  }
  if (error) throw error
  refresh()
}

// --- Auth ------------------------------------------------------------------

export async function sendMagicLink(formData: FormData) {
  const email = String(formData.get('email') ?? '').trim()
  const next = String(formData.get('next') || '/')
  const h = await headers()
  const origin = h.get('origin') ?? `${h.get('x-forwarded-proto') ?? 'https'}://${h.get('host')}`

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}` },
  })
  const params = new URLSearchParams({ next })
  params.set(error ? 'erreur' : 'envoye', error ? error.message : email)
  redirect(`/login?${params}`)
}

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/login')
}
