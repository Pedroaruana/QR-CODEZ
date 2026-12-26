import { useEffect } from 'react'
import { useLocation } from 'react-router'

export const ScrollToTop = () => {
  // the key changes on every navigation, even to the same address, like the result of a new code
  const { key } = useLocation()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [key])

  return null
}
