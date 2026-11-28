import Link from 'next/link'
import { signIn, signUp } from '@/app/actions'

const fieldLabel = { fontSize: 13, fontWeight: 600, color: 'var(--ticket-muted)' }
const fieldInput = { background: '#fff', borderColor: 'var(--ticket-line)', color: 'var(--ticket-text)' }

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; mode?: string; erreur?: string }>
}) {
  const { next = '/', mode, erreur } = await searchParams
  const isSignUp = mode === 'inscription'
  const switchParams = new URLSearchParams({ next })
  if (!isSignUp) switchParams.set('mode', 'inscription')

  return (
    <main className="page" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
      <div className="ticket" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 16, padding: '28px 24px' }}>
        <h1 className="title" style={{ color: 'var(--ticket-gold)', textAlign: 'center' }}>
          Ciné-liste
        </h1>
        <p style={{ margin: 0, textAlign: 'center', color: 'var(--ticket-muted)', lineHeight: 1.5 }}>
          Ta liste de films à voir, et ceux que tu veux voir avec tes amis.
        </p>

        <form action={isSignUp ? signUp : signIn} className="field">
          <input type="hidden" name="next" value={next} />
          <label htmlFor="email" style={fieldLabel}>
            Email
          </label>
          <input id="email" name="email" type="email" required autoComplete="email" className="input" style={fieldInput} />
          <label htmlFor="password" style={fieldLabel}>
            Mot de passe
          </label>
          <input
            id="password"
            name="password"
            type="password"
            required
            minLength={isSignUp ? 6 : undefined}
            autoComplete={isSignUp ? 'new-password' : 'current-password'}
            className="input"
            style={fieldInput}
          />
          <button className="btn btn-gold" type="submit">
            {isSignUp ? 'Créer mon compte' : 'Se connecter'}
          </button>
        </form>

        {erreur && <p style={{ margin: 0, color: '#9a2e20', textAlign: 'center' }}>{erreur}</p>}

        <p style={{ margin: 0, textAlign: 'center', color: 'var(--ticket-muted)', fontSize: 14 }}>
          {isSignUp ? 'Déjà un compte ? ' : 'Pas encore de compte ? '}
          <Link href={`/login?${switchParams}`} style={{ color: 'var(--ticket-text)', fontWeight: 600 }}>
            {isSignUp ? 'Se connecter' : 'Créer un compte'}
          </Link>
        </p>
      </div>
    </main>
  )
}
