import Link from 'next/link'
import { addFriend } from '@/app/actions'
import { requireMe } from '@/lib/data'

export default async function Invite({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  const { supabase, me } = await requireMe()
  const { data: name } = await supabase.rpc('profile_name_by_code', { code })
  const isMine = me.friend_code === code.toUpperCase()

  return (
    <main className="page">
      <header className="head">
        <h1 className="title">Invitation</h1>
      </header>
      <div className="stack" style={{ paddingTop: 0 }}>
        {isMine ? (
          <p className="notice">C&apos;est ton propre lien d&apos;invitation. Envoie-le à un ami pour qu&apos;il t&apos;ajoute.</p>
        ) : name ? (
          <form action={addFriend} className="field">
            <p style={{ margin: 0, fontSize: 18, lineHeight: 1.4 }}>
              <b>{name}</b> t&apos;invite sur Ciné-liste. Vous verrez vos listes et les films que vous voulez voir tous les deux.
            </p>
            <input type="hidden" name="code" value={code} />
            <button className="btn btn-gold" type="submit">
              Ajouter {name} comme ami
            </button>
          </form>
        ) : (
          <p className="notice notice-error">Ce lien d&apos;invitation n&apos;est pas valide.</p>
        )}
        <Link href="/" className="btn">
          Aller à ma liste
        </Link>
      </div>
    </main>
  )
}
