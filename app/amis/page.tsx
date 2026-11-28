import { addFriend, removeFriend, signOut, updateProfile } from '@/app/actions'
import { CopyButton } from '@/components/CopyButton'
import { Avatar, BackButton } from '@/components/ui'
import { getFriends, requireMe } from '@/lib/data'

const COLORS = ['#E8B84A', '#7FB2E5', '#F27A7A', '#5FD3B5', '#C9A0F2', '#F2A65A']

export default async function Amis({ searchParams }: { searchParams: Promise<{ ajout?: string; erreur?: string }> }) {
  const { supabase, me } = await requireMe()
  const { ajout, erreur } = await searchParams
  const friends = await getFriends(supabase, me.id)

  return (
    <main className="page">
      <header className="head" style={{ justifyContent: 'flex-start' }}>
        <BackButton />
        <h1 className="title title-sm">Mes amis</h1>
      </header>

      <div className="stack" style={{ paddingTop: 0 }}>
        {ajout && <p className="notice">{ajout} fait maintenant partie de tes amis.</p>}
        {erreur && <p className="notice notice-error">{erreur}</p>}

        <section className="field">
          <h2 className="label" style={{ margin: 0 }}>
            Inviter un ami
          </h2>
          <p className="muted small" style={{ margin: 0, lineHeight: 1.5 }}>
            Envoie ce lien, ou donne ton code. La personne qui l&apos;ouvre devient ton amie et voit ta liste.
          </p>
          <div className="row">
            <span className="input" style={{ display: 'inline-flex', alignItems: 'center', fontFamily: 'var(--font-display)', fontSize: 26, letterSpacing: 3 }}>
              {me.friend_code}
            </span>
            <CopyButton text={`/invite/${me.friend_code}`} />
          </div>
        </section>

        <form action={addFriend} className="field">
          <label htmlFor="code" className="label">
            Ajouter avec un code
          </label>
          <div style={{ display: 'flex', gap: 8 }}>
            <input id="code" name="code" className="input" style={{ flex: 1, textTransform: 'uppercase' }} required minLength={8} maxLength={8} autoComplete="off" />
            <button className="btn btn-gold" type="submit">
              Ajouter
            </button>
          </div>
        </form>

        <section className="field">
          <h2 className="label" style={{ margin: 0 }}>
            Mes amis · {friends.length}
          </h2>
          {friends.length === 0 && <p className="muted small">Personne pour l&apos;instant.</p>}
          {friends.map((f) => (
            <div key={f.id} className="card">
              <Avatar profile={f} />
              <span style={{ flex: 1, fontWeight: 600 }}>{f.display_name}</span>
              <form action={removeFriend}>
                <input type="hidden" name="friend_id" value={f.id} />
                <button className="btn btn-sm" type="submit" aria-label={`Retirer ${f.display_name} de mes amis`}>
                  Retirer
                </button>
              </form>
            </div>
          ))}
        </section>

        <form action={updateProfile} className="field">
          <h2 className="label" style={{ margin: 0 }}>
            Mon profil
          </h2>
          <label htmlFor="display_name" className="small muted">
            Prénom affiché
          </label>
          <input id="display_name" name="display_name" className="input" defaultValue={me.display_name} maxLength={40} required />
          <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="small muted" style={{ marginBottom: 8 }}>
              Couleur
            </legend>
            <div className="row">
              {COLORS.map((c) => (
                <label key={c} className="swatch" style={{ cursor: 'pointer' }}>
                  <input type="radio" name="color" value={c} defaultChecked={me.color.toLowerCase() === c.toLowerCase()} className="sr-only" />
                  <Avatar profile={{ display_name: me.display_name, color: c }} size="lg" />
                  <span className="sr-only">{c}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <button className="btn" type="submit" style={{ alignSelf: 'flex-start' }}>
            Enregistrer
          </button>
        </form>

        <form action={signOut}>
          <button className="btn btn-block" type="submit" style={{ color: 'var(--muted)' }}>
            Se déconnecter
          </button>
        </form>
      </div>
    </main>
  )
}
