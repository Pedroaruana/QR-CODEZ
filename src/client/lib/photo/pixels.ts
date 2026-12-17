export const pixelsOf = (source: CanvasImageSource, size: number) => {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const context = canvas.getContext('2d', { willReadFrequently: true })

  if (!context) throw new Error('canvas is not available')

  context.drawImage(source, 0, 0, size, size)

  return context.getImageData(0, 0, size, size).data
}
