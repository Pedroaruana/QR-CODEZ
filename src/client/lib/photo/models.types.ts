export type ModelKind = 'depth' | 'cutout'

export type ModelRequest = {
  id: number
  kind: ModelKind
  pixels: Uint8ClampedArray<ArrayBuffer>
  size: number
}

export type ModelMessage =
  | { type: 'progress'; kind: ModelKind; percent: number }
  | { type: 'result'; id: number; kind: ModelKind; data: Uint8Array; width: number; height: number }
  | { type: 'error'; id: number; kind: ModelKind; message: string }
