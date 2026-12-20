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
