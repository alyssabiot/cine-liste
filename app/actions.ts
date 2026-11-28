'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getFriends, requireMe } from '@/lib/data'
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
  const friendIds = new Set((await getFriends(supabase, me.id)).map((f) => f.id))
  const watchedWith = formData.getAll('watched_with').map(String).filter((id) => friendIds.has(id))
  await ensureMovie(supabase, tmdbId)
  const { error } = await supabase.from('user_movies').upsert(
    { user_id: me.id, tmdb_id: tmdbId, status: 'watched', rating, watched_at: watchedAt, watched_with: watchedWith },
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
    .update({ status: 'to_watch', rating: null, watched_at: null, watched_with: [] })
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
    redirect(`/compte?erreur=${encodeURIComponent(FRIEND_ERRORS.invalid_username)}`)
  }

  const { data, error } = await supabase.rpc('add_friend_by_username', { requested_username: username })
  if (error) {
    const key = Object.keys(FRIEND_ERRORS).find((k) => error.message.includes(k))
    redirect(`/compte?erreur=${encodeURIComponent(key ? FRIEND_ERRORS[key] : "Impossible d'ajouter cet ami.")}`)
  }
  refresh()
  redirect(`/compte?ajout=${encodeURIComponent(String(data))}`)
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
  const color = String(formData.get('color') ?? '')
  if (!/^[a-z0-9_]{3,20}$/.test(username)) {
    redirect(`/compte?erreur=${encodeURIComponent(FRIEND_ERRORS.invalid_username)}`)
  }
  const { error } = await supabase
    .from('profiles')
    .update({
      username,
      color: /^#[0-9a-f]{6}$/i.test(color) ? color : me.color,
    })
    .eq('id', me.id)
  if (error?.code === '23505') {
    redirect(`/compte?erreur=${encodeURIComponent('Ce username est déjà utilisé.')}`)
  }
  if (error) throw error
  refresh()
}

// --- Auth ------------------------------------------------------------------

const AUTH_ERRORS: Record<string, string> = {
  invalid_credentials: 'Email ou mot de passe incorrect.',
  user_already_exists: 'Un compte existe déjà avec cet email.',
  email_exists: 'Un compte existe déjà avec cet email.',
  weak_password: 'Mot de passe trop court (6 caractères minimum).',
  validation_failed: 'Email invalide.',
}

function safeNext(value: FormDataEntryValue | null) {
  const next = String(value || '/')
  return next.startsWith('/') && !next.startsWith('//') ? next : '/'
}

function credentialsFrom(formData: FormData) {
  return {
    email: String(formData.get('email') ?? '').trim(),
    password: String(formData.get('password') ?? ''),
  }
}

function loginError(message: string, params: Record<string, string>): never {
  redirect(`/login?${new URLSearchParams({ ...params, erreur: message })}`)
}

export async function signIn(formData: FormData) {
  const next = safeNext(formData.get('next'))
  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword(credentialsFrom(formData))
  if (error) loginError(AUTH_ERRORS[error.code ?? ''] ?? 'Connexion impossible, réessaie.', { next })
  redirect(next)
}

export async function signUp(formData: FormData) {
  const next = safeNext(formData.get('next'))
  const supabase = await createClient()
  const { data, error } = await supabase.auth.signUp(credentialsFrom(formData))
  if (error) loginError(AUTH_ERRORS[error.code ?? ''] ?? 'Inscription impossible, réessaie.', { next, mode: 'inscription' })
  if (!data.session) {
    loginError('Compte créé, mais la confirmation par email est activée dans Supabase : désactive « Confirm email ».', { next })
  }
  redirect('/compte')
}

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/login')
}
