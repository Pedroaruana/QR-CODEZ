import jsQR from 'jsqr'
import type { CodeImage } from './render'

// puts the code on a dark background, which is how it shows up on the site
export const readCode = (image: CodeImage) => {
  const padding = Math.round(image.width * 0.1)
  const width = image.width + padding * 2
  const data = new Uint8ClampedArray(width * width * 4)

  for (let i = 0; i < data.length; i += 4) data.set([3, 4, 6, 255], i)

  for (let y = 0; y < image.width; y++) {
    for (let x = 0; x < image.width; x++) {
      const from = (y * image.width + x) * 4
      const to = ((y + padding) * width + x + padding) * 4
      const alpha = (image.data[from + 3] ?? 0) / 255

      for (let channel = 0; channel < 3; channel++) {
        data[to + channel] = (image.data[from + channel] ?? 0) * alpha + (data[to + channel] ?? 0) * (1 - alpha)
      }
    }
  }

  return jsQR(data, width, width)?.data
}
