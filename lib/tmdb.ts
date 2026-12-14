const API = 'https://api.themoviedb.org/3'
const IMG = 'https://image.tmdb.org/t/p'

export type TmdbSearchResult = {
  id: number
  title: string
  original_title: string
  release_date?: string
  poster_path: string | null
  director?: string | null
}

export type TmdbMovie = TmdbSearchResult & {
  runtime: number | null
  overview: string
  genres: { id: number; name: string }[]
  credits?: { crew: { job: string; name: string }[] }
  'watch/providers'?: {
    results: Record<string, { link?: string; flatrate?: { provider_name: string; logo_path: string }[] }>
  }
}

async function tmdb<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const url = new URL(API + path)
  url.searchParams.set('language', 'fr-FR')
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v)

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${process.env.TMDB_READ_TOKEN}`, accept: 'application/json' },
    next: { revalidate: 60 * 60 * 24 },
  })
  if (!res.ok) throw new Error(`TMDB ${res.status} sur ${path}`)
  return res.json() as Promise<T>
}

export async function searchMovies(query: string) {
  const data = await tmdb<{ results: TmdbSearchResult[] }>('/search/movie', {
    query,
    include_adult: 'false',
    region: 'FR',
  })
  const results = data.results.slice(0, 15)
  const directors = await Promise.all(results.map((r) => getDirector(r.id).catch(() => null)))
  return results.map((r, i) => ({ ...r, director: directors[i] }))
}

async function getDirector(id: number) {
  const { crew } = await tmdb<{ crew: { job: string; name: string }[] }>(`/movie/${id}/credits`)
  return crew.find((c) => c.job === 'Director')?.name ?? null
}

export function getMovie(id: number) {
  return tmdb<TmdbMovie>(`/movie/${id}`, { append_to_response: 'credits,watch/providers' })
}

export function posterUrl(path: string | null | undefined, size: 'w154' | 'w342' | 'w780' = 'w342') {
  return path ? `${IMG}/${size}${path}` : null
}

export function logoUrl(path: string) {
  return `${IMG}/w92${path}`
}

export function yearOf(date?: string | null) {
  return date ? Number(date.slice(0, 4)) || null : null
}
