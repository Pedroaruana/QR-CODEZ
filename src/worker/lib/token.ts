// 32 symbols, so a random byte maps to a symbol without favoring any of them
const ID_ALPHABET = 'abcdefghjklmnpqrstuvwxyz23456789'
const ID_LENGTH = 10

export const newId = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(ID_LENGTH))

  return Array.from(bytes, byte => ID_ALPHABET.charAt(byte % ID_ALPHABET.length)).join('')
}

// the token is the key to the panel, so it only goes back to the person once and we keep its hash
export const newToken = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(32))

  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')
}

export const hashToken = async (token: string) => {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))

  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
}
