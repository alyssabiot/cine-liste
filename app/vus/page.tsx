import Link from 'next/link'
import { Avatar, Header, Poster, Tabs } from '@/components/ui'
import { DAY_FMT, getFriends, MONTH_FMT, requireMe, type Movie, type UserMovie } from '@/lib/data'
import { posterUrl } from '@/lib/tmdb'

type Row = Pick<UserMovie, 'tmdb_id' | 'status' | 'rating' | 'watched_at' | 'watched_with' | 'added_at'> & { movies: Movie }

export default async function Vus() {
  const { supabase, me } = await requireMe()
  const friends = await getFriends(supabase, me.id)

  const { data } = await supabase
    .from('user_movies')
    .select('tmdb_id, status, rating, watched_at, watched_with, added_at, movies(*)')
    .eq('user_id', me.id)
  const rows = (data ?? []) as unknown as Row[]
  const watched = rows
    .filter((r) => r.status === 'watched')
    .sort((a, b) => (b.watched_at ?? b.added_at).localeCompare(a.watched_at ?? a.added_at))

  // Notes des amis qui ont vu les mêmes films
  const friendRatings = new Map<number, { friendId: string; rating: number }[]>()
  if (friends.length && watched.length) {
    const { data: theirs } = await supabase
      .from('user_movies')
      .select('user_id, tmdb_id, rating')
      .in('user_id', friends.map((f) => f.id))
      .in('tmdb_id', watched.map((r) => r.tmdb_id))
      .eq('status', 'watched')
      .not('rating', 'is', null)
    for (const t of theirs ?? [])
      friendRatings.set(t.tmdb_id, [...(friendRatings.get(t.tmdb_id) ?? []), { friendId: t.user_id, rating: t.rating }])
  }

  const groups = new Map<string, Row[]>()
  for (const r of watched) {
    const d = new Date(r.watched_at ?? r.added_at)
    const key = MONTH_FMT.format(d)
    groups.set(key, [...(groups.get(key) ?? []), r])
  }
  for (const items of groups.values()) items.sort((a, b) => a.movies.title.localeCompare(b.movies.title, 'fr', { sensitivity: 'base' }))

  return (
    <main className="page">
      <Header me={me} />
      <Tabs current="watched" toWatch={rows.length - watched.length} watched={watched.length} />

      {[...groups].map(([month, items]) => (
        <section key={month}>
          <h2 className="section-label" style={{ margin: 0 }}>
            {month}
          </h2>
          <div className="list" style={{ paddingTop: 0 }}>
            {items.map(({ tmdb_id, rating, watched_at, watched_with, movies: m }) => {
              const others = friendRatings.get(tmdb_id) ?? []
              const all = [rating, ...others.map((o) => o.rating)].filter((x): x is number => !!x)
              const companions = friends.filter((f) => watched_with.includes(f.id))
              const avg = all.length ? (all.reduce((s, x) => s + x, 0) / all.length).toFixed(1).replace('.', ',') : null
              return (
                <Link key={tmdb_id} href={`/film/${tmdb_id}`} className="ticket">
                  <Poster src={posterUrl(m.poster_path, 'w154')} alt="" small />
                  <div className="ticket-body">
                    <div className="ticket-title" style={{ fontSize: 15 }}>
                      {m.title}
                    </div>
                    <div className="ticket-meta">
                      {watched_at ? `Vu le ${DAY_FMT.format(new Date(watched_at))}` : 'Vu'}
                      {companions.length > 0 && ` avec ${companions.map((f) => `@${f.username}`).join(', ')}`}
                    </div>
                    <div className="ratings">
                      <span>
                        <Avatar profile={me} size="sm" />
                        {rating ? `${rating}/5` : '–'}
                      </span>
                      {others.map((o) => {
                        const f = friends.find((x) => x.id === o.friendId)
                        return f ? (
                          <span key={o.friendId}>
                            <Avatar profile={f} size="sm" />
                            {o.rating}/5
                          </span>
                        ) : null
                      })}
                    </div>
                  </div>
                  {avg && others.length > 0 && (
                    <div className="score">
                      <b>{avg}</b>
                      <small>moyenne</small>
                    </div>
                  )}
                </Link>
              )
            })}
          </div>
        </section>
      ))}

      {watched.length === 0 && <p className="empty">Aucun film vu pour l&apos;instant. Marque un film comme vu depuis sa fiche.</p>}
    </main>
  )
}
