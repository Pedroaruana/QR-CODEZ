export const DESTINATIONS = ['photo', 'link'] as const
export type Destination = (typeof DESTINATIONS)[number]

export const REPORT_REASONS = ['intimate', 'violence', 'scam', 'rights'] as const
export type ReportReason = (typeof REPORT_REASONS)[number]

export const MAX_MESSAGE = 280
export const MAX_LINK = 2000
export const MAX_REPORT_DETAIL = 500
export const RETENTION_MONTHS = 12

// the browser already shrinks the photo to a square, so anything bigger than this is not ours
export const MAX_PHOTO_BYTES = 3 * 1024 * 1024

export const isHttpLink = (value: string) => {
  try {
    const { protocol } = new URL(value)

    return protocol === 'http:' || protocol === 'https:'
  } catch {
    return false
  }
}
