import { useEffect, useRef, useState } from 'react'

export const useFileDrop = (onFile: (file: File) => void) => {
  const [dragging, setDragging] = useState(false)
  const handler = useRef(onFile)

  useEffect(() => {
    handler.current = onFile
  }, [onFile])

  useEffect(() => {
    const over = (event: DragEvent) => {
      event.preventDefault()
      setDragging(true)
    }
    const leave = (event: DragEvent) => {
      if (!event.relatedTarget) setDragging(false)
    }
    const drop = (event: DragEvent) => {
      event.preventDefault()
      setDragging(false)

      const file = event.dataTransfer?.files[0]
      if (file) handler.current(file)
    }

    window.addEventListener('dragover', over)
    window.addEventListener('dragleave', leave)
    window.addEventListener('drop', drop)

    return () => {
      window.removeEventListener('dragover', over)
      window.removeEventListener('dragleave', leave)
      window.removeEventListener('drop', drop)
    }
  }, [])

  return dragging
}
