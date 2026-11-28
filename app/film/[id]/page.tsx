import { Fragment } from 'react'
import { notFound } from 'next/navigation'
import { addToList, backToWatch, markWatched, removeFromList, saveNote } from '@/app/actions'
import { Avatar, BackButton, StarIcon } from '@/components/ui'
import { formatRuntime, getFriends, requireMe, type UserMovie } from '@/lib/data'
import { getMovie, logoUrl, posterUrl, yearOf } from '@/lib/tmdb'

export default async function Fiche({ params }: { params: Promise<{ id: string }> }) {
  const tmdbId = Number((await params).id)
  if (!Number.isInteger(tmdbId) || tmdbId <= 0) notFound()

  const { supabase, me } = await requireMe()
  const movie = await getMovie(tmdbId).catch(() => null)
  if (!movie) notFound()

  const friends = await getFriends(supabase, me.id)
  const { data } = await supabase
    .from('user_movies')
    .select('user_id, tmdb_id, status, rating, note, watched_at, watched_with, added_at')
    .eq('tmdb_id', tmdbId)
  const rows = (data ?? []) as UserMovie[]
  const mine = rows.find((r) => r.user_id === me.id)
  const theirs = rows.filter((r) => r.user_id !== me.id)

  const director = movie.credits?.crew.find((c) => c.job === 'Director')?.name
  const meta = [yearOf(movie.release_date), formatRuntime(movie.runtime), movie.genres[0]?.name, director].filter(Boolean).join(' · ')
  const providers = movie['watch/providers']?.results?.FR
  const backdrop = posterUrl(movie.poster_path, 'w780')
  const today = new Date().toISOString().slice(0, 10)
  const watchedWith = friends.filter((f) => mine?.watched_with.includes(f.id))

  return (
    <main className="page">
      <div className="hero" style={backdrop ? { backgroundImage: `url(${backdrop})` } : undefined}>
        <BackButton href={mine?.status === 'watched' ? '/vus' : '/'} />
      </div>

      <div className="stack">
        <div>
          <h1 className="film-title">{movie.title}</h1>
          <p className="muted" style={{ margin: '8px 0 0', fontSize: 14 }}>
            {meta}
          </p>
          {movie.overview && <p style={{ margin: '12px 0 0', lineHeight: 1.5, color: '#d9d6cf' }}>{movie.overview}</p>}
        </div>

        {theirs.length > 0 && (
          <section className="field">
            <h2 className="label" style={{ margin: 0 }}>
              En commun avec
            </h2>
            {theirs.map((r) => {
              const f = friends.find((x) => x.id === r.user_id)
              if (!f) return null
              return (
                <div key={r.user_id} className="card">
                  <Avatar profile={f} />
                  <div style={{ fontSize: 14 }}>
                    <div style={{ fontWeight: 600 }}>{f.username}</div>
                    <div className="muted small">
                      {r.status === 'watched' ? `L'a vu${r.rating ? ` · ${r.rating}/5` : ''}` : 'Dans sa liste à voir'}
                    </div>
                  </div>
                </div>
              )
            })}
          </section>
        )}

        {providers?.flatrate?.length ? (
          <section className="field">
            <h2 className="label" style={{ margin: 0 }}>
              Où le voir en streaming
            </h2>
            <div className="row">
              {providers.flatrate.map((p) => (
                <a key={p.provider_name} className="provider" href={providers.link} target="_blank" rel="noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={logoUrl(p.logo_path)} alt="" />
                  {p.provider_name}
                </a>
              ))}
            </div>
            <span className="muted small">Données JustWatch via TMDB</span>
          </section>
        ) : null}

        {mine?.status === 'watched' && (
          <section className="card" style={{ justifyContent: 'space-between' }}>
            <span>
              Vu{mine.watched_at ? ` le ${new Date(mine.watched_at).toLocaleDateString('fr-FR')}` : ''}
              {watchedWith.length > 0 && ` avec ${watchedWith.map((f) => `@${f.username}`).join(', ')}`}
            </span>
            <b style={{ color: 'var(--gold)' }}>{mine.rating ? `${mine.rating}/5` : 'Pas de note'}</b>
          </section>
        )}

        {mine && (
          <form action={saveNote} className="field">
            <input type="hidden" name="tmdb_id" value={tmdbId} />
            <label htmlFor="note" className="label">
              Note perso
            </label>
            <textarea id="note" name="note" className="input" rows={2} defaultValue={mine.note ?? ''} placeholder="Ex. conseillé par un collègue" maxLength={500} />
            <button className="btn btn-sm" type="submit" style={{ alignSelf: 'flex-start' }}>
              Enregistrer la note
            </button>
          </form>
        )}

        <section className="field">
          {!mine && (
            <form action={addToList}>
              <input type="hidden" name="tmdb_id" value={tmdbId} />
              <button className="btn btn-gold btn-block" type="submit">
                Ajouter à ma liste
              </button>
            </form>
          )}

          <details>
            <summary className={`btn btn-block ${mine?.status === 'to_watch' ? 'btn-gold' : ''}`} style={{ listStyle: 'none' }}>
              {mine?.status === 'watched' ? 'Modifier ma note' : mine ? 'On l’a vu' : 'Je l’ai déjà vu'}
            </summary>
            <form action={markWatched} className="sheet">
              <input type="hidden" name="tmdb_id" value={tmdbId} />
              <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
                <legend className="label" style={{ marginBottom: 6 }}>
                  Ta note
                </legend>
                <div className="stars">
                  {[5, 4, 3, 2, 1].map((n) => (
                    <Fragment key={n}>
                      <input type="radio" id={`r${n}`} name="rating" value={n} defaultChecked={mine?.rating === n} />
                      <label htmlFor={`r${n}`}>
                        <StarIcon />
                        <span className="sr-only">{n} sur 5</span>
                      </label>
                    </Fragment>
                  ))}
                </div>
              </fieldset>
              <div className="field">
                <label htmlFor="watched_at" className="label">
                  Vu le
                </label>
                <input id="watched_at" name="watched_at" type="date" className="input" defaultValue={mine?.watched_at ?? today} max={today} />
              </div>
              {friends.length > 0 && (
                <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
                  <legend className="label" style={{ marginBottom: 6 }}>
                    Avec qui ?
                  </legend>
                  {friends.map((f) => (
                    <label key={f.id} className="menu-row">
                      <Avatar profile={f} />@{f.username}
                      <input type="checkbox" name="watched_with" value={f.id} defaultChecked={mine?.watched_with.includes(f.id)} />
                    </label>
                  ))}
                </fieldset>
              )}
              <button className="btn btn-gold" type="submit">
                Enregistrer
              </button>
            </form>
          </details>

          {mine?.status === 'watched' && (
            <form action={backToWatch}>
              <input type="hidden" name="tmdb_id" value={tmdbId} />
              <button className="btn btn-block" type="submit">
                Remettre dans « À voir »
              </button>
            </form>
          )}
          {mine && (
            <form action={removeFromList}>
              <input type="hidden" name="tmdb_id" value={tmdbId} />
              <button className="btn btn-block" type="submit" style={{ color: 'var(--muted)' }}>
                Retirer de ma liste
              </button>
            </form>
          )}
        </section>
      </div>
    </main>
  )
}
