import { at, boxBlur, clamp01, dilate, erode } from '../image/filters'
import { pushPull } from '../image/push-pull'

export const CUTOUT_SIZE = 512

const SIZE = CUTOUT_SIZE
const GRID = 128

export type Cutout = {
  mask: Uint8Array
  plate: Uint8ClampedArray
  anchor: [number, number]
}

const labelGroups = (inside: Uint8Array) => {
  const labels = new Int16Array(GRID * GRID)
  const sizes = [0]

  for (let start = 0; start < GRID * GRID; start++) {
    if (!inside[start] || labels[start]) continue

    const label = sizes.length
    const stack = [start]
    let count = 0

    labels[start] = label

    while (stack.length) {
      const i = stack.pop() ?? 0
      const x = i % GRID
      const y = Math.floor(i / GRID)
      const neighbours = [
        x > 0 ? i - 1 : -1,
        x < GRID - 1 ? i + 1 : -1,
        y > 0 ? i - GRID : -1,
        y < GRID - 1 ? i + GRID : -1,
      ]

      count++

      for (const next of neighbours) {
        if (next < 0 || !inside[next] || labels[next]) continue

        labels[next] = label
        stack.push(next)
      }
    }

    sizes.push(count)
  }

  return { labels, sizes }
}

const coarse = (values: Float32Array, test: (value: number) => boolean) =>
  new Uint8Array(GRID * GRID).map((_, i) =>
    test(at(values, (Math.floor(i / GRID) * 4 + 2) * SIZE + (i % GRID) * 4 + 2)) ? 1 : 0,
  )

const coarseIndex = (i: number) => Math.floor(i / SIZE / 4) * GRID + Math.floor((i % SIZE) / 4)

// returns null when there is no clear subject, so the photo keeps only the depth effect
export const prepareCutout = (
  pixels: Uint8ClampedArray,
  alpha: ArrayLike<number>,
  width: number,
  height: number,
): Cutout | null => {
  let mask: Float32Array = new Float32Array(SIZE * SIZE).map((_, i) => {
    const x = Math.floor((((i % SIZE) + 0.5) / SIZE) * width)
    const y = Math.floor(((Math.floor(i / SIZE) + 0.5) / SIZE) * height)

    return at(alpha, y * width + x) / 255
  })

  const { labels, sizes } = labelGroups(coarse(mask, value => value > 0.5))
  const total = sizes.reduce((sum, size) => sum + size, 0)
  const largest = Math.max(...sizes)

  let firm = 0
  let doubtful = 0

  for (const value of mask) {
    if (value >= 0.85) firm++
    else if (value > 0.15) doubtful++
  }

  const covered = total / (GRID * GRID)

  if (covered < 0.03 || covered > 0.72 || largest < total * 0.6 || doubtful > firm * 0.35) return null

  const keep = new Uint8Array(GRID * GRID).map((_, i) =>
    at(sizes, at(labels, i)) > largest * 0.12 && at(labels, i) ? 1 : 0,
  )
  const near = new Uint8Array(GRID * GRID)
  let sumX = 0
  let sumY = 0
  let count = 0

  keep.forEach((kept, i) => {
    if (!kept) return

    const x = i % GRID
    const y = Math.floor(i / GRID)

    sumX += (x + 0.5) / GRID
    sumY += (y + 0.5) / GRID
    count++

    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        near[Math.min(GRID - 1, Math.max(0, y + dy)) * GRID + Math.min(GRID - 1, Math.max(0, x + dx))] = 1
      }
    }
  })

  mask = mask.map((value, i) => clamp01((value * at(near, coarseIndex(i)) - 0.2) / 0.6))
  mask = erode(dilate(mask, SIZE, 6), SIZE, 6)

  const empty = labelGroups(coarse(mask, value => value <= 0.5))
  const open = new Set<number>()

  for (let i = 0; i < GRID; i++) {
    for (const edge of [i, (GRID - 1) * GRID + i, i * GRID, i * GRID + GRID - 1]) open.add(at(empty.labels, edge))
  }

  mask = mask.map((value, i) => {
    const label = at(empty.labels, coarseIndex(i))
    return label && !open.has(label) && at(empty.sizes, label) < GRID * GRID * 0.03 ? 1 : value
  })

  return {
    mask: Uint8Array.from(mask, value => value * 255),
    plate: buildPlate(pixels, mask),
    anchor: [sumX / count, sumY / count],
  }
}

// the photo without the subject, so moving the subject never shows a hole behind it
const buildPlate = (pixels: Uint8ClampedArray, mask: Float32Array) => {
  const hole = boxBlur(
    mask.map(value => (value > 0.35 ? 1 : 0)),
    SIZE,
    5,
  ).map(value => (value > 0.01 ? 1 : 0))
  const colors = new Float32Array(SIZE * SIZE * 3).map((_, i) => at(pixels, Math.floor(i / 3) * 4 + (i % 3)))
  const filled = pushPull(
    colors,
    hole.map(value => 1 - value),
    SIZE,
  )
  const softness = boxBlur(hole, SIZE, 3)

  const channels = [0, 1, 2].map(k => {
    const channel = new Float32Array(SIZE * SIZE).map((_, i) => at(filled, i * 3 + k))
    const strong = boxBlur(boxBlur(channel, SIZE, 4), SIZE, 4)

    return channel.map((value, i) => value + (at(strong, i) - value) * at(softness, i))
  })

  const plate = new Uint8ClampedArray(SIZE * SIZE * 4)

  for (let i = 0; i < SIZE * SIZE; i++) {
    plate.set([at(channels[0] ?? [], i), at(channels[1] ?? [], i), at(channels[2] ?? [], i), 255], i * 4)
  }

  return plate
}
