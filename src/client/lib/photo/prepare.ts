export const MAX_BYTES = 15 * 1024 * 1024
export const MIN_SIDE = 700
export const PHOTO_SIDE = 1024

export type PreparedPhoto = {
  canvas: HTMLCanvasElement
  small: boolean
}

export class PhotoError extends Error {}

export const validateFile = (file: Blob) => {
  if (!file.type.startsWith('image/')) return 'Esse arquivo não é uma imagem.'
  if (file.size > MAX_BYTES) return 'Essa imagem passa de 15 MB.'

  return null
}

export const squareCrop = (width: number, height: number) => {
  const side = Math.min(width, height)

  return { x: (width - side) / 2, y: (height - side) / 2, side }
}

// redrawing the photo on a canvas also drops the camera data, like the location
export const preparePhoto = async (file: Blob): Promise<PreparedPhoto> => {
  const problem = validateFile(file)

  if (problem) throw new PhotoError(problem)

  let bitmap: ImageBitmap

  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch (error) {
    console.error('could not decode the photo', error)
    throw new PhotoError('Não deu para abrir essa imagem. Tente JPG, PNG ou WebP.')
  }

  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = PHOTO_SIDE
  const context = canvas.getContext('2d')

  if (!context) throw new PhotoError('Este navegador não consegue preparar a imagem.')

  const { x, y, side } = squareCrop(bitmap.width, bitmap.height)
  context.drawImage(bitmap, x, y, side, side, 0, 0, PHOTO_SIDE, PHOTO_SIDE)
  bitmap.close()

  return { canvas, small: side < MIN_SIDE }
}
