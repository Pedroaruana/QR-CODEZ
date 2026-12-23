export type ApiErrorBody = {
  error: {
    code: string
    message: string
    requestId: string
  }
}

export type CreateCodeResponse = {
  id: string
  token: string
  expiresAt: string
}

export type CodeView = {
  id: string
  destination: 'photo' | 'link'
  link: string | null
  message: string | null
}

export type ReadStats = {
  total: number
  lastAt: string | null
  // the last seven days, oldest first, with the days nobody opened as 0
  days: { day: string; total: number }[]
}

export type PanelView = CodeView & {
  createdAt: string
  expiresAt: string
  reads: ReadStats
}
