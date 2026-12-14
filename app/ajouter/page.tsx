import Link from 'next/link'
import { addToList } from '@/app/actions'
import { BackButton, Poster } from '@/components/ui'
import { requireMe } from '@/lib/data'
import { posterUrl, searchMovies, yearOf, type TmdbSearchResult } from '@/lib/tmdb'

export default async function Ajouter({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { supabase, me } = await requireMe()
  const q = ((await searchParams).q ?? '').trim()

  let results: TmdbSearchResult[] = []
  let failed = false
  if (q) {
    try {
      results = await searchMovies(q)
    } catch {
      failed = true
    }
  }

  const status = new Map<number, string>()
  if (results.length) {
    const { data } = await supabase
      .from('user_movies')
      .select('tmdb_id, status')
      .eq('user_id', me.id)
      .in('tmdb_id', results.map((r) => r.id))
    for (const r of data ?? []) status.set(r.tmdb_id, r.status === 'watched' ? 'Déjà vu' : 'Dans ma liste')
  }

  return (
    <main className="page">
      <header className="head" style={{ justifyContent: 'flex-start' }}>
        <BackButton />
        <h1 className="title title-sm">Ajouter un film</h1>
      </header>

      <form className="field" action="/ajouter">
        <label htmlFor="q" className="small muted">
          Rechercher un titre
        </label>
        <div style={{ display: 'flex', gap: 8 }}>
          <input id="q" name="q" className="input" style={{ flex: 1 }} defaultValue={q} autoFocus={!q} enterKeyHint="search" autoComplete="off" />
          <button className="btn btn-gold" type="submit">
            Chercher
          </button>
        </div>
      </form>

      {failed && <p className="notice notice-error">La recherche TMDB a échoué. Vérifie le jeton TMDB_READ_TOKEN.</p>}
      {q && !failed && results.length === 0 && <p className="empty">Aucun film trouvé pour « {q} ».</p>}

      {results.length > 0 && <h2 className="section-label">Résultats</h2>}
      <div className="list" style={{ paddingTop: 0 }}>
        {results.map((r) => {
          const s = status.get(r.id)
          return (
            <div key={r.id} className="ticket">
              <Poster src={posterUrl(r.poster_path, 'w154')} alt="" small />
              <Link href={`/film/${r.id}`} className="ticket-body">
                <div className="ticket-title" style={{ fontSize: 15 }}>
                  {r.title}
                </div>
                <div className="ticket-meta">
                  {[yearOf(r.release_date), r.director, r.original_title !== r.title ? r.original_title : null].filter(Boolean).join(' · ')}
                </div>
              </Link>
              {s ? (
                <span className="pill">{s}</span>
              ) : (
                <form action={addToList}>
                  <input type="hidden" name="tmdb_id" value={r.id} />
                  <button className="btn btn-gold btn-sm" type="submit">
                    Ajouter
                  </button>
                </form>
              )}
            </div>
          )
        })}
      </div>
    </main>
  )
}
