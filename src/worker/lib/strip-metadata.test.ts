import { describe, expect, it } from 'vitest'
import { detectPhoto } from './photo-file'
import { stripMetadata } from './strip-metadata'

const text = (value: string) => Uint8Array.from(value, character => character.charCodeAt(0))

const join = (...parts: ArrayLike<number>[]) => Uint8Array.from(parts.flatMap(part => Array.from(part)))

const contains = (bytes: Uint8Array, value: string) => String.fromCharCode(...bytes).includes(value)

const strip = (bytes: Uint8Array) => {
  const kind = detectPhoto(bytes)

  if (!kind) throw new Error('fixture is not an image')

  return stripMetadata(bytes, kind)
}

const jpegSegment = (marker: number, payload: Uint8Array) => join([0xff, marker, 0, payload.length + 2], payload)

const SCAN = join([0xff, 0xda, 0, 4, 0, 0], [0x12, 0x34, 0xff, 0xd9])

describe('jpeg', () => {
  const jfif = jpegSegment(0xe0, text('JFIF\0'))
  const exif = jpegSegment(0xe1, text('Exif\0\0GPSLatitude'))
  const comment = jpegSegment(0xfe, text('shot with my phone'))
  const icc = jpegSegment(0xe2, text('ICC_PROFILE\0color data'))
  const mpf = jpegSegment(0xe2, text('MPF\0other data'))

  it('drops the camera data and the comment', () => {
    const cleaned = strip(join([0xff, 0xd8], jfif, exif, comment, SCAN))

    expect(cleaned).not.toBeNull()
    expect(contains(cleaned!, 'GPSLatitude')).toBe(false)
    expect(contains(cleaned!, 'shot with my phone')).toBe(false)
  })

  it('keeps what draws the photo: the header, the color profile and the image data', () => {
    const cleaned = strip(join([0xff, 0xd8], jfif, exif, icc, mpf, SCAN))

    expect(contains(cleaned!, 'JFIF')).toBe(true)
    expect(contains(cleaned!, 'color data')).toBe(true)
    expect(contains(cleaned!, 'other data')).toBe(false)
    expect([...cleaned!.subarray(-4)]).toEqual([0x12, 0x34, 0xff, 0xd9])
  })

  it('does not change a file that has nothing to remove', () => {
    const original = join([0xff, 0xd8], jfif, SCAN)

    expect(strip(original)).toEqual(original)
  })

  it('refuses a file that is cut in the middle of a segment', () => {
    expect(strip(join([0xff, 0xd8], exif.subarray(0, 8)))).toBeNull()
  })
})

const crc = [0, 0, 0, 0]
const pngChunk = (type: string, data: number[] = []) => join([0, 0, 0, data.length], text(type), data, crc)

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

describe('png', () => {
  const header = pngChunk('IHDR', new Array<number>(13).fill(1))
  const pixels = pngChunk('IDAT', [1, 2, 3])
  const end = pngChunk('IEND')

  it('drops text, exif and the save time, keeps the rest', () => {
    const original = join(
      PNG_SIGNATURE,
      header,
      pngChunk('tEXt', [...text('Location\0Rio')]),
      pngChunk('eXIf', [...text('GPSLatitude')]),
      pngChunk('tIME', [7, 234, 12, 20, 1, 2, 3]),
      pngChunk('gAMA', [0, 1, 134, 160]),
      pixels,
      end,
    )

    const cleaned = strip(original)

    expect(cleaned).toEqual(join(PNG_SIGNATURE, header, pngChunk('gAMA', [0, 1, 134, 160]), pixels, end))
  })

  it('refuses a file that ends before the end chunk', () => {
    expect(strip(join(PNG_SIGNATURE, header, pixels))).toBeNull()
  })

  it('refuses a chunk that says it is bigger than the file', () => {
    expect(strip(join(PNG_SIGNATURE, header, [0xff, 0xff, 0xff, 0xff], text('IDAT')))).toBeNull()
  })
})

const littleEndian = (value: number) => [value & 255, (value >> 8) & 255, (value >> 16) & 255, (value >>> 24) & 255]

const webpChunk = (type: string, data: number[]) =>
  join(text(type), littleEndian(data.length), data, data.length % 2 ? [0] : [])

const webp = (...chunks: Uint8Array[]) => {
  const body = join(text('WEBP'), ...chunks)

  return join(text('RIFF'), littleEndian(body.length), body)
}

describe('webp', () => {
  const flags = (bytes: Uint8Array) => bytes[20]
  const riffSize = (bytes: Uint8Array) => new DataView(bytes.buffer, bytes.byteOffset).getUint32(4, true)

  it('drops exif and xmp, clears their flags and fixes the size', () => {
    const original = webp(
      webpChunk('VP8X', [0x2c, 0, 0, 0, 9, 0, 0, 9, 0, 0]),
      webpChunk('EXIF', [...text('GPSLatitude')]),
      webpChunk('XMP ', [...text('<x:xmpmeta>')]),
      webpChunk('VP8 ', [1, 2, 3]),
    )

    const cleaned = strip(original)!

    expect(contains(cleaned, 'GPSLatitude')).toBe(false)
    expect(contains(cleaned, 'xmpmeta')).toBe(false)
    expect(contains(cleaned, 'VP8 ')).toBe(true)
    expect(flags(cleaned)).toBe(0x20)
    expect(riffSize(cleaned)).toBe(cleaned.length - 8)
  })

  it('refuses a chunk that goes past the end of the file', () => {
    const cut = webp(webpChunk('VP8 ', [1, 2, 3, 4, 5, 6]))

    expect(strip(cut.subarray(0, cut.length - 3))).toBeNull()
  })
})

describe('detectPhoto', () => {
  it('knows the three types by the first bytes', () => {
    expect(detectPhoto(join([0xff, 0xd8, 0xff, 0xe0]))?.type).toBe('image/jpeg')
    expect(detectPhoto(join(PNG_SIGNATURE))?.type).toBe('image/png')
    expect(detectPhoto(webp())?.type).toBe('image/webp')
  })

  it('does not trust a name or a type, only the content', () => {
    expect(detectPhoto(text('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBeNull()
    expect(detectPhoto(text('GIF89a'))).toBeNull()
    expect(detectPhoto(new Uint8Array())).toBeNull()
  })
})
