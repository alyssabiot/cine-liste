import { sendMagicLink } from '@/app/actions'

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; envoye?: string; erreur?: string }> }) {
  const { next = '/', envoye, erreur } = await searchParams

  return (
    <main className="page" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
      <div className="ticket" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 16, padding: '28px 24px' }}>
        <h1 className="title" style={{ color: 'var(--ticket-gold)', textAlign: 'center' }}>
          Ciné-liste
        </h1>
        <p style={{ margin: 0, textAlign: 'center', color: 'var(--ticket-muted)', lineHeight: 1.5 }}>
          Ta liste de films à voir, et ceux que tu veux voir avec tes amis.
        </p>

        {envoye ? (
          <p style={{ margin: 0, textAlign: 'center', lineHeight: 1.5 }}>
            Lien envoyé à <b>{envoye}</b>. Ouvre-le depuis cet appareil pour te connecter.
          </p>
        ) : (
          <form action={sendMagicLink} className="field">
            <input type="hidden" name="next" value={next} />
            <label htmlFor="email" style={{ fontSize: 13, fontWeight: 600, color: 'var(--ticket-muted)' }}>
              Ton email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              className="input"
              style={{ background: '#fff', borderColor: 'var(--ticket-line)', color: 'var(--ticket-text)' }}
            />
            <button className="btn btn-gold" type="submit">
              Recevoir un lien de connexion
            </button>
          </form>
        )}
        {erreur && <p style={{ margin: 0, color: '#9a2e20', textAlign: 'center' }}>{erreur}</p>}
      </div>
    </main>
  )
}
