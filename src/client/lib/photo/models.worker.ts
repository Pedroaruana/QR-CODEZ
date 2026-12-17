import { pipeline, RawImage } from '@huggingface/transformers'
import type { ModelKind, ModelMessage, ModelRequest } from './models.types'

type DepthModel = (image: RawImage) => Promise<{ depth: RawImage }>

const MODELS: Record<ModelKind, string> = {
  depth: 'onnx-community/depth-anything-v2-small',
}

const loaded = new Map<ModelKind, Promise<DepthModel>>()
let queue = Promise.resolve()

const send = (message: ModelMessage) => postMessage(message)

const load = (kind: ModelKind) => {
  const existing = loaded.get(kind)

  if (existing) return existing

  const model = pipeline('depth-estimation', MODELS[kind], {
    dtype: 'q8',
    progress_callback: (progress: { status: string; file?: string; progress?: number }) => {
      if (progress.status === 'progress' && progress.file?.endsWith('.onnx')) {
        send({ type: 'progress', kind, percent: Math.round(progress.progress ?? 0) })
      }
    },
  }) as unknown as Promise<DepthModel>

  loaded.set(kind, model)
  model.catch(() => loaded.delete(kind))

  return model
}

const run = async ({ id, kind, pixels, size }: ModelRequest) => {
  try {
    const model = await load(kind)
    const { depth } = await model(new RawImage(pixels, size, size, 4).rgb())

    send({ type: 'result', id, kind, data: new Uint8Array(depth.data), width: depth.width, height: depth.height })
  } catch (error) {
    send({ type: 'error', id, kind, message: String(error) })
  }
}

self.onmessage = ({ data }: MessageEvent<ModelRequest>) => {
  queue = queue.then(() => run(data))
}
