import Link from 'next/link'
import { CommonFilter } from '@/components/CommonFilter'
import { Avatar, Header, PlusIcon, Poster, Tabs } from '@/components/ui'
import { getFriends, movieMeta, relativeAdded, requireMe, type Movie, type UserMovie } from '@/lib/data'
import { posterUrl } from '@/lib/tmdb'

type Row = Pick<UserMovie, 'tmdb_id' | 'status' | 'added_at'> & { movies: Movie }

export default async function MaListe({ searchParams }: { searchParams: Promise<{ avec?: string }> }) {
  const { supabase, me } = await requireMe()
  const { avec } = await searchParams
  const friends = await getFriends(supabase, me.id)
  const selected = (avec ?? '').split(',').filter((id) => friends.some((f) => f.id === id))

  const { data } = await supabase
    .from('user_movies')
    .select('tmdb_id, status, added_at, movies(*)')
    .eq('user_id', me.id)
  const rows = (data ?? []) as unknown as Row[]
  const toWatch = rows
    .filter((r) => r.status === 'to_watch')
    .sort((a, b) => a.movies.title.localeCompare(b.movies.title, 'fr', { sensitivity: 'base' }))
  const watchedCount = rows.length - toWatch.length

  // Quels amis ont aussi ces films dans leur liste « à voir » ?
  const mates = new Map<number, string[]>()
  if (friends.length && toWatch.length) {
    const { data: theirs } = await supabase
      .from('user_movies')
      .select('user_id, tmdb_id')
      .in('user_id', friends.map((f) => f.id))
      .in('tmdb_id', toWatch.map((r) => r.tmdb_id))
      .eq('status', 'to_watch')
    for (const t of theirs ?? []) mates.set(t.tmdb_id, [...(mates.get(t.tmdb_id) ?? []), t.user_id])
  }

  const shown = toWatch.filter((r) => selected.every((id) => mates.get(r.tmdb_id)?.includes(id)))

  return (
    <main className="page">
      <Header me={me} />
      <Tabs current="to_watch" toWatch={toWatch.length} watched={watchedCount} />
      <CommonFilter friends={friends} selected={selected} />

      <div className="list">
        {shown.map(({ tmdb_id, added_at, movies: m }) => {
          const common = friends.filter((f) => mates.get(tmdb_id)?.includes(f.id))
          return (
            <Link key={tmdb_id} href={`/film/${tmdb_id}`} className="ticket">
              <Poster src={posterUrl(m.poster_path, 'w154')} alt="" />
              <div className="ticket-body">
                <div className="ticket-title">{m.title}</div>
                <div className="ticket-meta">{movieMeta(m)}</div>
                <div className="ticket-row">
                  <span>{relativeAdded(added_at)}</span>
                  {common.length > 0 && (
                    <span className="badge">
                      <span style={{ display: 'inline-flex' }}>
                        {common.map((f) => (
                          <Avatar key={f.id} profile={f} size="sm" />
                        ))}
                      </span>
                      {common.length === 1 ? `${common[0].username} aussi` : `${common.length} amis`}
                    </span>
                  )}
                </div>
              </div>
            </Link>
          )
        })}
      </div>

      {shown.length === 0 && (
        <p className="empty">
          {toWatch.length === 0
            ? 'Ta liste est vide. Ajoute un premier film avec le bouton en bas.'
            : 'Aucun film en commun avec cette sélection pour le moment.'}
        </p>
      )}

      <Link href="/ajouter" className="fab">
        <PlusIcon />
        Ajouter un film
      </Link>
    </main>
  )
}
