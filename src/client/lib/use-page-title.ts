import { useEffect } from 'react'

const DEFAULT_TITLE = 'QR-CODEZ | sua foto vira código'

export const usePageTitle = (title?: string) => {
  useEffect(() => {
    document.title = title ? `${title} | QR-CODEZ` : DEFAULT_TITLE
  }, [title])
}
