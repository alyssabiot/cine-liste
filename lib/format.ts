export type Profile = { id: string; username: string; color: string }

export type Movie = {
  tmdb_id: number
  title: string
  original_title: string | null
  release_year: number | null
  runtime: number | null
  genres: string[]
  director: string | null
  overview: string | null
  poster_path: string | null
}

export type UserMovie = {
  user_id: string
  tmdb_id: number
  status: 'to_watch' | 'watched'
  rating: number | null
  note: string | null
  watched_at: string | null
  watched_with: string[]
  added_at: string
}

export function initial(name: string) {
  return (name.trim()[0] ?? '?').toUpperCase()
}

/** Couleur de texte lisible sur une couleur d'avatar. */
export function inkOn(hex: string) {
  const n = parseInt(hex.replace('#', ''), 16)
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#17171B' : '#FFFFFF'
}

export function formatRuntime(min: number | null) {
  if (!min) return null
  return `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}`
}

export function movieMeta(m: Pick<Movie, 'release_year' | 'runtime' | 'genres'>) {
  return [m.release_year, formatRuntime(m.runtime), m.genres[0]].filter(Boolean).join(' · ')
}

export function relativeAdded(iso: string) {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)
  if (days < 1) return "Ajouté aujourd'hui"
  if (days < 7) return `Ajouté il y a ${days} j`
  if (days < 30) return `Ajouté il y a ${Math.floor(days / 7)} sem.`
  return `Ajouté il y a ${Math.floor(days / 30)} mois`
}

export const MONTH_FMT = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' })
export const DAY_FMT = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' })
