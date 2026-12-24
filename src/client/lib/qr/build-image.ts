import type { ColorChoice } from '../../components/code/code-options'
import { createMatrix } from './matrix'
import { DEFAULT_PALETTE, PALETTES, paletteFromPixels, type Palette } from './palette'
import { renderCode, type PhotoPixels, type Shape } from './render'

export type CodeSettings = {
  link: string
  shape: Shape
  color: ColorChoice
  photo: PhotoPixels | null
}

export const paletteFor = (color: ColorChoice, photo: PhotoPixels | null): Palette => {
  if (color !== 'photo') return PALETTES[color]

  return photo ? paletteFromPixels(photo.data) : DEFAULT_PALETTE
}

export const buildImage = ({ link, shape, color, photo }: CodeSettings, scale: number) => {
  if (!link) return null

  try {
    return renderCode(createMatrix(link), {
      shape,
      scale,
      palette: paletteFor(color, photo),
      photo: color === 'photo' && photo ? photo : undefined,
    })
  } catch (error) {
    console.error('could not build the code', error)
    return null
  }
}
