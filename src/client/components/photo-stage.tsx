import { useEffect, useRef, useState, type ChangeEvent, type PointerEvent } from 'react'
import { CUTOUT_SIZE, prepareCutout } from '../lib/photo/cutout'
import { loadSquarePhoto } from '../lib/photo/load'
import { createModelClient, type ModelClient } from '../lib/photo/models'
import { pixelsOf } from '../lib/photo/pixels'
import { flatRelief, RELIEF_SIZE, reliefFromDepth } from '../lib/photo/relief'
import { createMatrix } from '../lib/qr/matrix'
import { createScene, type Scene } from '../lib/scene/scene'

const DEPTH_SIZE = 518
const CUTOUT_INPUT_SIZE = 1024
const MODEL_NAMES = { depth: 'profundidade', cutout: 'recorte' }

const supportsWebgl = () => Boolean(document.createElement('canvas').getContext('webgl2'))

type PhotoStageProps = {
  codeText: string
}

type Drag = { x: number; y: number; yaw: number; pitch: number; moved: boolean }

export const PhotoStage = ({ codeText }: PhotoStageProps) => {
  const stageRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sceneRef = useRef<Scene | null>(null)
  const modelsRef = useRef<ModelClient | null>(null)
  const photoToken = useRef(0)
  const [supported] = useState(supportsWebgl)
  const [hasPhoto, setHasPhoto] = useState(false)
  const [message, setMessage] = useState('')
  const dragRef = useRef<Drag | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const stage = stageRef.current

    if (!canvas || !stage || !supported) return

    sceneRef.current = createScene(canvas, stage)
    modelsRef.current = createModelClient((kind, percent) =>
      setMessage(`Baixando o modelo de ${MODEL_NAMES[kind]} ${percent}%`),
    )

    return () => {
      sceneRef.current?.dispose()
      sceneRef.current = null
      modelsRef.current?.dispose()
      modelsRef.current = null
    }
  }, [supported])

  useEffect(() => {
    sceneRef.current?.setCode(createMatrix(codeText))
  }, [supported, codeText])

  const choosePhoto = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]

    if (!file) return
    if (!file.type.startsWith('image/')) return setMessage('Esse arquivo não é uma imagem.')

    let photo: HTMLCanvasElement

    try {
      photo = await loadSquarePhoto(file)
    } catch (error) {
      console.error('could not open the photo', error)
      return setMessage('Não deu para abrir essa imagem. Tente JPG, PNG ou WebP.')
    }

    const token = ++photoToken.current

    sceneRef.current?.setPhoto(photo)
    sceneRef.current?.setRelief(flatRelief(pixelsOf(photo, RELIEF_SIZE)))
    setHasPhoto(true)
    setMessage('Lendo a profundidade da foto')

    const models = modelsRef.current

    if (!models) return

    const reading = models
      .run('depth', pixelsOf(photo, DEPTH_SIZE), DEPTH_SIZE)
      .then(depth => {
        if (token !== photoToken.current) return

        sceneRef.current?.setRelief(
          reliefFromDepth(pixelsOf(photo, RELIEF_SIZE), depth.data, depth.width, depth.height),
        )
        setMessage('Recortando o assunto')
      })
      .catch(error => {
        console.error('could not read the depth', error)
        if (token === photoToken.current) setMessage('Sem o modelo de profundidade, a foto fica sem o 3D.')
      })

    const cutting = models
      .run('cutout', pixelsOf(photo, CUTOUT_INPUT_SIZE), CUTOUT_INPUT_SIZE)
      .then(result => {
        if (token !== photoToken.current) return

        const cutout = prepareCutout(pixelsOf(photo, CUTOUT_SIZE), result.data, result.width, result.height)

        sceneRef.current?.setCutout(cutout)
        setMessage(cutout ? '' : 'Não achei um assunto claro nesta foto, então usei só a profundidade.')
      })
      .catch(error => {
        console.error('could not cut the subject', error)
        if (token === photoToken.current) setMessage('Sem o modelo de recorte, a foto fica só com profundidade.')
      })

    await Promise.all([reading, cutting])
  }

  const startDrag = (event: PointerEvent<HTMLDivElement>) => {
    const view = sceneRef.current?.view()

    if (!view) return

    dragRef.current = { x: event.clientX, y: event.clientY, ...view, moved: false }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const moveDrag = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current

    if (!drag) return

    const dx = event.clientX - drag.x
    const dy = event.clientY - drag.y

    if (!drag.moved && Math.hypot(dx, dy) < 5) return

    drag.moved = true
    sceneRef.current?.setView(drag.yaw + dx * 0.008, drag.pitch - dy * 0.006)
  }

  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    dragRef.current = null

    if (!drag || drag.moved || event.type === 'pointercancel') return

    const rect = event.currentTarget.getBoundingClientRect()
    sceneRef.current?.toggleCode([(event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height])
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none fixed inset-0 -z-5 h-screen w-screen" />
      <div
        ref={stageRef}
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        className="aspect-square w-[min(82vh,55vw)] touch-pan-y max-lg:w-[min(92vw,70vh)]"
      >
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
