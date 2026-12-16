import qrcode from 'qrcode-generator'

export type Matrix = {
  size: number
  isDark: (row: number, col: number) => boolean
}

// the default only keeps one byte per character, which breaks accented links
qrcode.stringToBytes = text => Array.from(new TextEncoder().encode(text))

export const createMatrix = (text: string): Matrix => {
  const code = qrcode(0, 'H')
  code.addData(text)
  code.make()

  return {
    size: code.getModuleCount(),
    isDark: (row, col) => code.isDark(row, col),
  }
}
