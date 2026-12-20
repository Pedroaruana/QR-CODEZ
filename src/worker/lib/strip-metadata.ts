import type { PhotoKind } from './photo-file'

const join = (parts: Uint8Array[]) => {
  const result = new Uint8Array(parts.reduce((total, part) => total + part.length, 0))
  let offset = 0

  for (const part of parts) {
    result.set(part, offset)
    offset += part.length
  }

  return result
}

const ascii = (bytes: Uint8Array, start: number, length: number) =>
  String.fromCharCode(...bytes.subarray(start, start + length))

// a number that does not fit in the file reads as 0, and the callers check the end against the file size
const readUint32 = (bytes: Uint8Array, offset: number, littleEndian: boolean) =>
  offset + 4 > bytes.length
    ? 0
    : new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(offset, littleEndian)

// the image keeps what draws it (APP0, the color profile and Adobe, which says how the colors are stored)
const keepJpegSegment = (marker: number, payload: Uint8Array) => {
  if (marker === 0xe0 || marker === 0xee) return true

  return marker === 0xe2 && ascii(payload, 0, 12) === 'ICC_PROFILE\0'
}

const isDroppedJpegMarker = (marker: number) => marker === 0xfe || (marker >= 0xe1 && marker <= 0xef)

const stripJpeg = (bytes: Uint8Array) => {
  const parts: Uint8Array[] = [bytes.subarray(0, 2)]
  let offset = 2

  while (offset < bytes.length) {
    if (bytes[offset] !== 0xff) return null

    const marker = bytes[offset + 1]

    if (marker === undefined) return null

    // fill bytes between segments
    if (marker === 0xff) {
      offset += 1
      continue
    }

    // these markers have no length
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd9)) {
      parts.push(bytes.subarray(offset, offset + 2))
      offset += 2

      if (marker === 0xd9) break
      continue
    }

    const length = ((bytes[offset + 2] ?? 0) << 8) | (bytes[offset + 3] ?? 0)
    const end = offset + 2 + length

    if (length < 2 || end > bytes.length) return null

    const segment = bytes.subarray(offset, end)

    // after the scan header comes the image data until the end of the file, there is nothing else to look at
    if (marker === 0xda) {
      parts.push(bytes.subarray(offset))
      return join(parts)
    }

    if (!isDroppedJpegMarker(marker) || keepJpegSegment(marker, segment.subarray(4))) parts.push(segment)

    offset = end
  }

  return join(parts)
}

const DROPPED_PNG_CHUNKS = new Set(['eXIf', 'tEXt', 'zTXt', 'iTXt', 'tIME'])

const stripPng = (bytes: Uint8Array) => {
  const parts: Uint8Array[] = [bytes.subarray(0, 8)]
  let offset = 8

  while (offset < bytes.length) {
    // length, type and the check value take 12 bytes besides the data
    const end = offset + 12 + readUint32(bytes, offset, false)

    if (end > bytes.length) return null

    const type = ascii(bytes, offset + 4, 4)

    if (!DROPPED_PNG_CHUNKS.has(type)) parts.push(bytes.subarray(offset, end))

    offset = end

    if (type === 'IEND') return join(parts)
  }

  return null
}

const DROPPED_WEBP_CHUNKS = new Set(['EXIF', 'XMP '])
const VP8X_FLAGS = 0x08 | 0x04

const stripWebp = (bytes: Uint8Array) => {
  const parts: Uint8Array[] = []
  let offset = 12

  while (offset < bytes.length) {
    const size = readUint32(bytes, offset + 4, true)
    // chunks are padded to an even size
    const end = offset + 8 + size + (size % 2)

    if (offset + 8 > bytes.length || end > bytes.length) return null

    const type = ascii(bytes, offset, 4)

    if (!DROPPED_WEBP_CHUNKS.has(type)) {
      const chunk = bytes.slice(offset, end)

      // the extended header says which extra data the file has, and we are removing two of them
      if (type === 'VP8X') chunk[8] = (chunk[8] ?? 0) & ~VP8X_FLAGS

      parts.push(chunk)
    }

    offset = end
  }

  const body = join(parts)
  const header = new Uint8Array(12)
  header.set(bytes.subarray(0, 4))
  new DataView(header.buffer).setUint32(4, body.length + 4, true)
  header.set(bytes.subarray(8, 12), 8)

  return join([header, body])
}

// the browser already redraws the photo, but nothing says the request came from our page
// returns null when the file is cut or broken, so we never keep something we could not read
export const stripMetadata = (bytes: Uint8Array, kind: PhotoKind) => {
  if (kind.type === 'image/jpeg') return stripJpeg(bytes)
  if (kind.type === 'image/png') return stripPng(bytes)

  return stripWebp(bytes)
}
