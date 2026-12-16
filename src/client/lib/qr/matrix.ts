import qrcode from 'qrcode-generator'

export type Matrix = {
  size: number
  isDark: (row: number, col: number) => boolean
}

qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'] ?? qrcode.stringToBytes

export const createMatrix = (text: string): Matrix => {
  const code = qrcode(0, 'H')
  code.addData(text)
  code.make()

  return {
    size: code.getModuleCount(),
    isDark: (row, col) => code.isDark(row, col),
  }
}
