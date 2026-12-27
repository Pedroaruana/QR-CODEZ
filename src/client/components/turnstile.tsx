import { useEffect, useRef, useState } from 'react'

type TurnstileApi = {
  render: (
    element: HTMLElement,
    options: {
      sitekey: string
      theme: 'dark'
      callback: (token: string) => void
      'expired-callback': () => void
      'error-callback': () => void
    },
  ) => string
  remove: (widget: string) => void
}

declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

// in development we fall back to the test key Cloudflare publishes, a production build needs the real one
const SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY ?? (import.meta.env.DEV ? '1x00000000000000000000AA' : '')

let loading: Promise<TurnstileApi> | null = null

// the script is only loaded on the screen that needs it, and only once
const load = () => {
  loading ??= new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement('script')
    const fail = () => {
      // lets the next visit to the screen try again
      loading = null
      script.remove()
      reject(new Error('could not load turnstile'))
    }

    script.src = SCRIPT
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : fail())
    script.onerror = fail
    document.head.append(script)
  })

  return loading
}

// onToken gets null when the answer expires or fails, it has to be a stable function
export const Turnstile = ({ onToken }: { onToken: (token: string | null) => void }) => {
  const ref = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(() => typeof window !== 'undefined' && !SITE_KEY)

  useEffect(() => {
    const element = ref.current

    if (!element || !SITE_KEY) return

    let active = true
    let widget: string | null = null

    load()
      .then(api => {
        if (!active) return

        widget = api.render(element, {
          sitekey: SITE_KEY,
          theme: 'dark',
          callback: onToken,
          'expired-callback': () => onToken(null),
          'error-callback': () => onToken(null),
        })
      })
      .catch((error: unknown) => {
        console.error(error)
        if (active) setFailed(true)
      })

    return () => {
      active = false
      if (widget) window.turnstile?.remove(widget)
    }
  }, [onToken])

  if (failed) {
    return (
      <p role="alert" className="text-sm">
        Não deu para carregar a verificação contra robôs. Recarregue a página ou desligue o bloqueador.
      </p>
    )
  }

  return <div ref={ref} className="min-h-16" />
}
