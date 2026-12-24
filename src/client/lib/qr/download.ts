import type { CodeImage } from './render'

export const imageToCanvas = (image: CodeImage) => {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = image.width
  canvas.getContext('2d')?.putImageData(new ImageData(image.data, image.width, image.width), 0, 0)

  return canvas
}

export const saveCanvas = (canvas: HTMLCanvasElement, fileName: string) => {
  canvas.toBlob(blob => {
    if (!blob) return console.error('could not create the png file')

    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = fileName
    anchor.click()
    URL.revokeObjectURL(url)
  })
}

export const downloadCode = (image: CodeImage, fileName: string) => saveCanvas(imageToCanvas(image), fileName)
