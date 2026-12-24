import type { Palette, Rgb } from '../qr/palette'

export const FORMATS = {
  card: { label: 'Cartão', width: 1000, height: 1400 },
  story: { label: 'Story', width: 1080, height: 1920 },
  sticker: { label: 'Adesivo redondo', width: 1000, height: 1000 },
} as const

export type PieceFormat = keyof typeof FORMATS

export type PieceContent = {
  photo: ImageBitmap | null
  code: HTMLCanvasElement
  phrase: string
  palette: Palette
}

export const FONTS = ['500 72px "Schibsted Grotesk Variable"', '26px "DM Mono"']

const css = (color: Rgb) => `rgb(${color.map(Math.round).join(' ')})`

// a word wider than the line stays alone in it, and the canvas squeezes it when drawing
export const wrapLines = (text: string, fits: (line: string) => boolean) =>
  text
    .split(/\s+/)
    .filter(Boolean)
    .reduce<string[]>((lines, word) => {
      const last = lines.at(-1)

      if (last && fits(`${last} ${word}`)) return [...lines.slice(0, -1), `${last} ${word}`]

      return [...lines, word]
    }, [])

const write = (ctx: CanvasRenderingContext2D, text: string, x: number, y: number, width: number, size: number) => {
  ctx.font = `500 ${size}px "Schibsted Grotesk Variable", sans-serif`

  wrapLines(text, line => ctx.measureText(line).width <= width)
    .slice(0, 3)
    .forEach((line, index) => ctx.fillText(line, x, y + index * size * 1.05, width))
}

// fills the box with the center of the photo, like object-fit: cover
const cover = (ctx: CanvasRenderingContext2D, photo: ImageBitmap, width: number, height: number) => {
  const scale = Math.max(width / photo.width, height / photo.height)
  const w = width / scale
  const h = height / scale

  ctx.drawImage(photo, (photo.width - w) / 2, (photo.height - h) / 2, w, h, 0, 0, width, height)
}

const PIECES: Record<PieceFormat, (ctx: CanvasRenderingContext2D, content: PieceContent) => void> = {
  card: (ctx, { photo, code, phrase, palette }) => {
    ctx.fillStyle = css(palette.light)
    ctx.fillRect(0, 0, 1000, 1400)
    if (photo) cover(ctx, photo, 1000, 920)
    ctx.drawImage(code, 40, 960, 400, 400)
    ctx.fillStyle = css(palette.dark)
    write(ctx, phrase, 480, 1090, 470, 72)
    ctx.font = '26px "DM Mono", monospace'
    ctx.fillText('QR-CODEZ', 480, 1330)
  },
  story: (ctx, { photo, code, phrase }) => {
    if (photo) cover(ctx, photo, 1080, 1920)

    const shade = ctx.createLinearGradient(0, 700, 0, 1920)
    shade.addColorStop(0, 'rgb(3 4 6 / 0)')
    shade.addColorStop(0.65, 'rgb(3 4 6 / 0.9)')
    ctx.fillStyle = shade
    ctx.fillRect(0, 700, 1080, 1220)

    ctx.fillStyle = '#fff'
    ctx.textAlign = 'center'
    write(ctx, phrase, 540, 1070, 900, 78)
    ctx.drawImage(code, 270, 1290, 540, 540)
  },
  // the corners stay transparent, so it can be cut in a circle
  sticker: (ctx, { code, phrase, palette }) => {
    ctx.beginPath()
    ctx.arc(500, 500, 500, 0, Math.PI * 2)
    ctx.fillStyle = css(palette.light)
    ctx.fill()
    ctx.drawImage(code, 225, 150, 550, 550)
    ctx.fillStyle = css(palette.dark)
    ctx.textAlign = 'center'
    write(ctx, phrase, 500, 790, 560, 52)
  },
}

export const drawPiece = (canvas: HTMLCanvasElement, format: PieceFormat, content: PieceContent) => {
  // setting the size also clears the canvas and its styles
  canvas.width = FORMATS[format].width
  canvas.height = FORMATS[format].height

  const ctx = canvas.getContext('2d')

  if (ctx) PIECES[format](ctx, content)
}
