'use client'

import { useState } from 'react'

export function CopyButton({ text, label = 'Copier le lien' }: { text: string; label?: string }) {
  const [done, setDone] = useState(false)

  async function copy() {
    const url = new URL(text, window.location.origin).toString()
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Ciné-liste', text: 'Ajoute-moi sur Ciné-liste', url })
        return
      } catch {
        // partage annulé : on copie à la place
      }
    }
    await navigator.clipboard.writeText(url)
    setDone(true)
    setTimeout(() => setDone(false), 2000)
  }

  return (
    <button type="button" className="btn btn-gold" onClick={copy}>
      {done ? 'Lien copié' : label}
    </button>
  )
}
