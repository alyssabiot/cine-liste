import Link from 'next/link'
import { initial, inkOn, type Profile } from '@/lib/format'

export function Avatar({ profile, size = 'md' }: { profile: Pick<Profile, 'display_name' | 'color'>; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <span className={`avatar avatar-${size}`} style={{ background: profile.color, color: inkOn(profile.color) }} aria-hidden="true">
      {initial(profile.display_name)}
    </span>
  )
}

export function Header({ me }: { me: Profile }) {
  return (
    <header className="head">
      <h1 className="title">Ma liste</h1>
      <Link href="/amis" aria-label="Mes amis et mon profil">
        <Avatar profile={me} size="lg" />
      </Link>
    </header>
  )
}

export function Tabs({ current, toWatch, watched }: { current: 'to_watch' | 'watched'; toWatch: number; watched: number }) {
  return (
    <nav className="tabs" aria-label="Listes">
      <Link href="/" className="tab" aria-current={current === 'to_watch' ? 'page' : undefined}>
        À voir · {toWatch}
      </Link>
      <Link href="/vus" className="tab" aria-current={current === 'watched' ? 'page' : undefined}>
        Vus · {watched}
      </Link>
    </nav>
  )
}

export function BackButton({ href = '/' }: { href?: string }) {
  return (
    <Link href={href} className="icon-btn" aria-label="Retour">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M15 18l-6-6 6-6" />
      </svg>
    </Link>
  )
}

export function PlusIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  )
}

export function StarIcon({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z" />
    </svg>
  )
}

export function Poster({ src, alt, small }: { src: string | null; alt: string; small?: boolean }) {
  const cls = small ? 'poster poster-sm' : 'poster'
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img className={cls} src={src} alt={alt} loading="lazy" /> : <span className={cls} aria-hidden="true" />
}
