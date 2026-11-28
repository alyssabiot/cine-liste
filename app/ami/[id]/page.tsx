import Link from 'next/link'
import { notFound } from 'next/navigation'
import { addToList } from '@/app/actions'
import { Avatar, BackButton, Poster } from '@/components/ui'
import { getFriends, movieMeta, relativeAdded, requireMe, type Movie, type UserMovie } from '@/lib/data'
import { posterUrl } from '@/lib/tmdb'

type Row = Pick<UserMovie, 'tmdb_id' | 'added_at'> & { movies: Movie }

export default async function ListeAmi({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { supabase, me } = await requireMe()
  const friends = await getFriends(supabase, me.id)
  const friend = friends.find((f) => f.id === id)
  if (!friend) notFound()

  const { data } = await supabase
    .from('user_movies')
    .select('tmdb_id, added_at, movies(*)')
    .eq('user_id', friend.id)
    .eq('status', 'to_watch')
    .order('added_at', { ascending: false })
  const rows = (data ?? []) as unknown as Row[]

  // Films de sa liste déjà présents dans la mienne
  const mine = new Map<number, UserMovie['status']>()
  if (rows.length) {
    const { data: myRows } = await supabase
      .from('user_movies')
      .select('tmdb_id, status')
      .eq('user_id', me.id)
      .in('tmdb_id', rows.map((r) => r.tmdb_id))
    for (const r of myRows ?? []) mine.set(r.tmdb_id, r.status)
  }

  return (
    <main className="page">
      <header className="head" style={{ justifyContent: 'flex-start' }}>
        <BackButton href="/compte" />
        <Avatar profile={friend} size="lg" />
        <h1 className="title title-sm">@{friend.username}</h1>
      </header>

      <p className="muted small" style={{ margin: 0 }}>
        À voir · {rows.length}
      </p>

      <div className="list">
        {rows.map(({ tmdb_id, added_at, movies: m }) => {
          const status = mine.get(tmdb_id)
          return (
            <div key={tmdb_id} className="ticket">
              <Link
                href={`/film/${tmdb_id}`}
                style={{ flex: 1, minWidth: 0, display: 'flex', gap: 14, alignItems: 'center', color: 'inherit' }}
              >
                <Poster src={posterUrl(m.poster_path, 'w154')} alt="" />
                <div className="ticket-body">
                  <div className="ticket-title">{m.title}</div>
                  <div className="ticket-meta">{movieMeta(m)}</div>
                  <div className="ticket-row">{relativeAdded(added_at)}</div>
                </div>
              </Link>
              {status ? (
                <span className="ticket-meta" style={{ flex: 'none' }}>
                  {status === 'watched' ? 'Déjà vu' : 'Dans ta liste'}
                </span>
              ) : (
                <form action={addToList} style={{ flex: 'none' }}>
                  <input type="hidden" name="tmdb_id" value={tmdb_id} />
                  <button className="btn btn-sm btn-gold" type="submit" aria-label={`Ajouter ${m.title} à ma liste`}>
                    Ajouter
                  </button>
                </form>
              )}
            </div>
          )
        })}
      </div>

      {rows.length === 0 && <p className="empty">@{friend.username} n&apos;a aucun film à voir pour le moment.</p>}
    </main>
  )
}
