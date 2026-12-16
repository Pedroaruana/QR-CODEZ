import type { PhotoPixels } from '../qr/render'

export const readSquarePixels = async (file: Blob, size: number): Promise<PhotoPixels> => {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const context = canvas.getContext('2d', { willReadFrequently: true })

  if (!context) throw new Error('canvas is not available')

  const side = Math.min(bitmap.width, bitmap.height)
  context.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size)
  bitmap.close()

  return { size, data: context.getImageData(0, 0, size, size).data }
}
