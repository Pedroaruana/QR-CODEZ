import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { loadSquarePhoto } from '../lib/photo/load'
import { createScene, type Scene } from '../lib/scene/scene'

const supportsWebgl = () => Boolean(document.createElement('canvas').getContext('webgl2'))

export const PhotoStage = () => {
  const stageRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sceneRef = useRef<Scene | null>(null)
  const [supported] = useState(supportsWebgl)
  const [hasPhoto, setHasPhoto] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    const canvas = canvasRef.current
    const stage = stageRef.current

    if (!canvas || !stage || !supported) return

    sceneRef.current = createScene(canvas, stage)

    return () => {
      sceneRef.current?.dispose()
      sceneRef.current = null
    }
  }, [supported])

  const choosePhoto = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]

    if (!file) return
    if (!file.type.startsWith('image/')) return setMessage('Esse arquivo não é uma imagem.')

    try {
      sceneRef.current?.setPhoto(await loadSquarePhoto(file))
      setHasPhoto(true)
      setMessage('')
    } catch (error) {
      console.error('could not open the photo', error)
      setMessage('Não deu para abrir essa imagem. Tente JPG, PNG ou WebP.')
    }
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none fixed inset-0 -z-5 h-screen w-screen" />
      <div ref={stageRef} className="aspect-square w-[min(82vh,55vw)] max-lg:w-[min(92vw,70vh)]">
        {!hasPhoto && (
          <label className="flex size-full cursor-pointer items-center justify-center border border-dashed border-accent/60 text-center transition-colors hover:bg-accent/10">
            <span className="text-lg">Escolher foto</span>
            <input type="file" accept="image/*" onChange={choosePhoto} className="sr-only" disabled={!supported} />
          </label>
        )}
      </div>
      <p role="status" className="min-h-5 font-mono text-xs text-muted">
        {supported ? message : 'Este navegador não tem WebGL2, necessário para o 3D.'}
      </p>
    </div>
  )
}
