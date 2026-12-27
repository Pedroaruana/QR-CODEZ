import { useState } from 'react'
import { Link } from 'react-router'

const STORAGE_KEY = 'cookie-notice-seen'

const wasSeen = () => {
  // not part of the html written at build time, or it would flash for who already closed it
  if (typeof window === 'undefined') return true

  try {
    return localStorage.getItem(STORAGE_KEY) === 'yes'
  } catch {
    return false
  }
}

export const CookieNotice = () => {
  const [hidden, setHidden] = useState(wasSeen)

  const accept = () => {
    try {
      localStorage.setItem(STORAGE_KEY, 'yes')
    } catch (error) {
      console.error('could not save the cookie notice', error)
    }
    setHidden(true)
  }

  if (hidden) return null

  return (
    <aside
      aria-label="Aviso de cookies"
      className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-4 bg-night/95 px-5 py-3 text-xs text-muted md:inset-x-auto md:right-10 md:bottom-5 md:max-w-130"
    >
      <p>
        Sem rastreamento. Guardamos só o necessário para o site funcionar.{' '}
        <Link to="/cookies" className="underline">
          Saiba mais
        </Link>
      </p>
      <button type="button" onClick={accept} className="shrink-0 border-b border-accent text-ink">
        Entendi
      </button>
    </aside>
  )
}
