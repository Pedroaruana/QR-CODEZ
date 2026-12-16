import { useEffect, useRef } from 'react'
import type { CodeImage } from '../../lib/qr/render'

type CodeCanvasProps = {
  image: CodeImage
  label: string
}

export const CodeCanvas = ({ image, label }: CodeCanvasProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')

    if (!canvas || !context) return

    canvas.width = image.width
    canvas.height = image.width
    context.putImageData(new ImageData(image.data, image.width, image.width), 0, 0)
  }, [image])

  return <canvas ref={canvasRef} role="img" aria-label={label} className="h-auto w-full max-w-[min(80vh,640px)]" />
}
