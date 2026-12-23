import type { ApiErrorBody } from '../../shared/api'

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
  }
}

export const api = async <T>(path: string, init?: RequestInit): Promise<T> => {
  const response = await fetch(path, init)

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ApiErrorBody | null

    throw new ApiError(response.status, body?.error.message ?? 'Algo deu errado. Tente de novo em instantes.')
  }

  return (await response.json()) as T
}

export const bearer = (token: string) => ({ authorization: `Bearer ${token}` })
