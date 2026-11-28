import Link from 'next/link'
import { addFriendByUsername, removeFriend, signOut, updateProfile } from '@/app/actions'
import { Avatar, BackButton } from '@/components/ui'
import { getFriends, requireMe } from '@/lib/data'

const COLORS = ['#E8B84A', '#7FB2E5', '#F27A7A', '#5FD3B5', '#C9A0F2', '#F2A65A']

export default async function Compte({
  searchParams,
}: {
  searchParams: Promise<{ ajout?: string; erreur?: string }>
}) {
  const { supabase, me } = await requireMe()
  const { ajout, erreur } = await searchParams
  const friends = await getFriends(supabase, me.id)

  return (
    <main className="page">
      <header className="head" style={{ justifyContent: 'flex-start' }}>
        <BackButton />
        <h1 className="title title-sm">Mon compte</h1>
      </header>

      <div className="stack" style={{ paddingTop: 0 }}>
        {ajout && <p className="notice">{ajout} fait maintenant partie de tes amis.</p>}
        {erreur && <p className="notice notice-error">{erreur}</p>}

        <form action={updateProfile} className="field">
          <h2 className="label" style={{ margin: 0 }}>
            Mon profil
          </h2>
          <label htmlFor="profile_username" className="small muted">
            Username
          </label>
          <input
            id="profile_username"
            name="username"
            className="input"
            defaultValue={me.username}
            minLength={3}
            maxLength={20}
            pattern="[A-Za-z0-9_]{3,20}"
            autoComplete="username"
            required
          />
          <span className="muted small">
            Partage-le à tes amis pour qu&apos;ils t&apos;ajoutent. 3 à 20 lettres, chiffres ou tirets bas.
          </span>
          <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="small muted" style={{ marginBottom: 8 }}>
              Couleur
            </legend>
            <div className="row">
              {COLORS.map((c) => (
                <label key={c} className="swatch" style={{ cursor: 'pointer' }}>
                  <input type="radio" name="color" value={c} defaultChecked={me.color.toLowerCase() === c.toLowerCase()} className="sr-only" />
                  <Avatar profile={{ username: me.username, color: c }} size="lg" />
                  <span className="sr-only">{c}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <button className="btn" type="submit" style={{ alignSelf: 'flex-start' }}>
            Enregistrer
          </button>
        </form>

        <form action={addFriendByUsername} className="field">
          <label htmlFor="username" className="label">
            Ajouter un ami
          </label>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              id="username"
              name="username"
              className="input"
              style={{ flex: 1 }}
              placeholder="Son username"
              required
              minLength={3}
              maxLength={21}
              pattern="@?[A-Za-z0-9_]{3,20}"
              autoComplete="off"
            />
            <button className="btn btn-gold" type="submit">
              Ajouter
            </button>
          </div>
          <span className="muted small">Vous voyez immédiatement vos listes respectives.</span>
        </form>

        <section className="field">
          <h2 className="label" style={{ margin: 0 }}>
            Mes amis · {friends.length}
          </h2>
          {friends.length === 0 && <p className="muted small">Personne pour l&apos;instant.</p>}
          {friends.map((f) => (
            <div key={f.id} className="card">
              <Link
                href={`/ami/${f.id}`}
                style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 10, color: 'inherit' }}
              >
                <Avatar profile={f} />
                <span style={{ fontWeight: 600 }}>
                  @{f.username}
                  <span className="muted small" style={{ display: 'block', fontWeight: 400 }}>
                    Voir sa liste
                  </span>
                </span>
              </Link>
              <form action={removeFriend}>
                <input type="hidden" name="friend_id" value={f.id} />
                <button className="btn btn-sm" type="submit" aria-label={`Retirer @${f.username} de mes amis`}>
                  Retirer
                </button>
              </form>
            </div>
          ))}
        </section>

        <form action={signOut}>
          <button className="btn btn-block" type="submit" style={{ color: 'var(--muted)' }}>
            Se déconnecter
          </button>
        </form>
      </div>
    </main>
  )
}
