import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { CUTOUT_SIZE, prepareCutout } from '../lib/photo/cutout'
import { createModelClient, type ModelClient } from '../lib/photo/models'
import { pixelsOf } from '../lib/photo/pixels'
import { PhotoError, preparePhoto, type PreparedPhoto } from '../lib/photo/prepare'
import { flatRelief, RELIEF_SIZE, reliefFromDepth } from '../lib/photo/relief'
import { createMatrix } from '../lib/qr/matrix'
import { useFileDrop } from '../lib/use-file-drop'
import { createScene, type Scene } from '../lib/scene/scene'
import { PhotoPicker } from './photo-picker'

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
  const dialogRef = useRef<HTMLDialogElement>(null)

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

  const openPhoto = useCallback(async (file: File) => {
    let prepared: PreparedPhoto

    try {
      prepared = await preparePhoto(file)
    } catch (error) {
      return setMessage(error instanceof PhotoError ? error.message : 'Não deu para abrir essa imagem.')
    }

    const { canvas: photo, small } = prepared

    const token = ++photoToken.current

    sceneRef.current?.setPhoto(photo)
    sceneRef.current?.setRelief(flatRelief(pixelsOf(photo, RELIEF_SIZE)))
    setHasPhoto(true)
    setMessage(
      small ? 'Foto pequena: ela pode ficar sem nitidez. Lendo a profundidade' : 'Lendo a profundidade da foto',
    )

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
  }, [])

  const dragging = useFileDrop(openPhoto)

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
          <button
            type="button"
            disabled={!supported}
            onClick={() => dialogRef.current?.showModal()}
            onPointerDown={event => event.stopPropagation()}
            className="flex size-full items-center justify-center border border-dashed border-accent/60 text-lg transition-colors hover:bg-accent/10"
          >
            Escolher foto
          </button>
        )}
      </div>
      {hasPhoto && (
        <button
          type="button"
          onClick={() => dialogRef.current?.showModal()}
          className="border-b border-line pb-0.5 text-sm text-muted transition-colors hover:border-accent hover:text-ink"
        >
          Trocar foto
        </button>
      )}
      <PhotoPicker dialogRef={dialogRef} onPick={openPhoto} />
      {dragging && (
        <div className="pointer-events-none fixed inset-3 z-50 grid place-items-center border border-dashed border-accent bg-night/80 text-3xl">
          Solte a foto
        </div>
      )}
      <p role="status" className="min-h-5 font-mono text-xs text-muted">
        {supported ? message : 'Este navegador não tem WebGL2, necessário para o 3D.'}
      </p>
    </div>
  )
}
