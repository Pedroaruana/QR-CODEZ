export const DESTINATIONS = ['photo', 'link'] as const
export type Destination = (typeof DESTINATIONS)[number]

export const REPORT_REASONS = ['intimate', 'violence', 'scam', 'rights'] as const
export type ReportReason = (typeof REPORT_REASONS)[number]
