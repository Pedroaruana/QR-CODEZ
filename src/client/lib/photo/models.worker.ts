import { pipeline, RawImage } from '@huggingface/transformers'
import type { ModelKind, ModelMessage, ModelRequest } from './models.types'

type Model = (images: RawImage | RawImage[]) => Promise<unknown>

const MODELS: Record<ModelKind, { task: string; name: string }> = {
  depth: { task: 'depth-estimation', name: 'onnx-community/depth-anything-v2-small' },
  cutout: { task: 'background-removal', name: 'onnx-community/ormbg-ONNX' },
}

const loaded = new Map<ModelKind, Promise<Model>>()
let queue = Promise.resolve()

const send = (message: ModelMessage) => postMessage(message)

const load = (kind: ModelKind) => {
  const existing = loaded.get(kind)

  if (existing) return existing

  const { task, name } = MODELS[kind]
  const model = pipeline(task as 'depth-estimation', name, {
    dtype: 'q8',
    progress_callback: (progress: { status: string; file?: string; progress?: number }) => {
      if (progress.status === 'progress' && progress.file?.endsWith('.onnx')) {
        send({ type: 'progress', kind, percent: Math.round(progress.progress ?? 0) })
      }
    },
  }) as unknown as Promise<Model>

  loaded.set(kind, model)
  model.catch(() => loaded.delete(kind))

  return model
}

const alphaOf = (image: RawImage) => {
  const alpha = new Uint8Array(image.width * image.height)

  for (let i = 0; i < alpha.length; i++) alpha[i] = image.data[i * image.channels + image.channels - 1] ?? 0

  return alpha
}

const run = async ({ id, kind, pixels, size }: ModelRequest) => {
  try {
    const model = await load(kind)
    const image = new RawImage(pixels, size, size, 4).rgb()

    if (kind === 'depth') {
      const { depth } = (await model(image)) as { depth: RawImage }

      return send({
        type: 'result',
        id,
        kind,
        data: new Uint8Array(depth.data),
        width: depth.width,
        height: depth.height,
      })
    }

    const output = (await model([image])) as RawImage | RawImage[]
    const cut = Array.isArray(output) ? output[0] : output

    if (!cut) throw new Error('the cutout model returned nothing')

    send({ type: 'result', id, kind, data: alphaOf(cut), width: cut.width, height: cut.height })
  } catch (error) {
    send({ type: 'error', id, kind, message: String(error) })
  }
}

self.onmessage = ({ data }: MessageEvent<ModelRequest>) => {
  queue = queue.then(() => run(data))
}
