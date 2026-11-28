'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { initial, inkOn, type Profile } from '@/lib/format'

/** Menu « En commun avec… » : cocher des amis met à jour ?avec=id1,id2 */
export function CommonFilter({ friends, selected }: { friends: Profile[]; selected: string[] }) {
  const router = useRouter()
  const names = friends.filter((f) => selected.includes(f.id)).map((f) => f.display_name)

  function toggle(id: string) {
    const next = selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]
    router.push(next.length ? `/?avec=${next.join(',')}` : '/', { scroll: false })
  }

  return (
    <div className="filters">
      <Link href="/" className="chip" data-on={selected.length === 0}>
        Tous
      </Link>
      <details className="menu">
        <summary className="chip" data-on={selected.length > 0}>
          <span>{names.length ? `En commun avec ${names.join(', ')}` : 'En commun avec…'}</span>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M6 9l6 6 6-6" />
          </svg>
        </summary>
        <div className="menu-panel">
          {friends.length > 0 && <div className="menu-head">Films que vous voulez tous voir</div>}
          {friends.map((f) => (
            <label key={f.id} className="menu-row">
              <span className="avatar avatar-md" style={{ background: f.color, color: inkOn(f.color) }} aria-hidden="true">
                {initial(f.display_name)}
              </span>
              {f.display_name}
              <input type="checkbox" checked={selected.includes(f.id)} onChange={() => toggle(f.id)} />
            </label>
          ))}
          {friends.length === 0 && <div className="menu-head">Tu n'as pas encore d'amis ici.</div>}
          <Link href="/amis" className="menu-link">
            + Ajouter un ami
          </Link>
        </div>
      </details>
    </div>
  )
}
