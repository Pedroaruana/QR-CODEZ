type Level = 'info' | 'warn' | 'error'

// one json line per event, so the logs can be searched by request id
export const log = (level: Level, event: string, fields: Record<string, unknown> = {}) => {
  const line = JSON.stringify({ level, event, ...fields })

  if (level === 'error') console.error(line)
  else if (level === 'warn') console.warn(line)
  else console.log(line)
}

export const describeError = (error: unknown) =>
  error instanceof Error
    ? { name: error.name, message: error.message, stack: error.stack }
    : { name: 'NonError', message: String(error) }
