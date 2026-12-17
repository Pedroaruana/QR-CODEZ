import type { ModelKind, ModelMessage, ModelRequest } from './models.types'

export type ModelResult = {
  data: Uint8Array
  width: number
  height: number
}

type Pending = {
  resolve: (result: ModelResult) => void
  reject: (error: Error) => void
}

export type ModelClient = {
  run: (kind: ModelKind, pixels: Uint8ClampedArray<ArrayBuffer>, size: number) => Promise<ModelResult>
  dispose: () => void
}

export const createModelClient = (onProgress: (kind: ModelKind, percent: number) => void): ModelClient => {
  const worker = new Worker(new URL('./models.worker.ts', import.meta.url), { type: 'module' })
  const pending = new Map<number, Pending>()
  let nextId = 0

  worker.onmessage = ({ data }: MessageEvent<ModelMessage>) => {
    if (data.type === 'progress') return onProgress(data.kind, data.percent)

    const request = pending.get(data.id)
    pending.delete(data.id)

    if (data.type === 'error') request?.reject(new Error(data.message))
    else request?.resolve({ data: data.data, width: data.width, height: data.height })
  }

  worker.onerror = event => {
    for (const request of pending.values()) request.reject(new Error(event.message))
    pending.clear()
  }

  return {
    run: (kind, pixels, size) =>
      new Promise((resolve, reject) => {
        const id = nextId++
        const message: ModelRequest = { id, kind, pixels, size }

        pending.set(id, { resolve, reject })
        worker.postMessage(message, [pixels.buffer])
      }),
    dispose: () => worker.terminate(),
  }
}
