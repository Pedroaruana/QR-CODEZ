import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { PhotoError, preparePhoto } from '../lib/photo/prepare'
import { usePhotoPipeline } from '../lib/photo/use-photo-pipeline'
import { createMatrix } from '../lib/qr/matrix'
import { createScene, type Scene } from '../lib/scene/scene'
import { useFileDrop } from '../lib/use-file-drop'
import { PhotoPicker } from './photo-picker'
import { PrepareProgress } from './prepare-progress'

const supportsWebgl = () => Boolean(document.createElement('canvas').getContext('webgl2'))

type PhotoStageProps = {
  codeText: string
}

type Drag = { x: number; y: number; yaw: number; pitch: number; moved: boolean }

export const PhotoStage = ({ codeText }: PhotoStageProps) => {
  const stageRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sceneRef = useRef<Scene | null>(null)
  const dragRef = useRef<Drag | null>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [supported] = useState(supportsWebgl)
  const [hasPhoto, setHasPhoto] = useState(false)
  const [error, setError] = useState('')
  const { process, steps, downloads, notes } = usePhotoPipeline(sceneRef)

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

  useEffect(() => {
    sceneRef.current?.setCode(createMatrix(codeText))
  }, [supported, codeText])

  const openPhoto = useCallback(
    async (file: File) => {
      try {
        const { canvas, small } = await preparePhoto(file)

        setError('')
        setHasPhoto(true)
        await process(canvas, small)
      } catch (problem) {
        setError(problem instanceof PhotoError ? problem.message : 'Não deu para abrir essa imagem.')
      }
    },
    [process],
  )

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
      {steps && <PrepareProgress steps={steps} downloads={downloads} />}
      <p className="min-h-5 text-center font-mono text-xs text-muted">
        {supported
          ? [error, ...notes].filter(Boolean).join(' ')
          : 'Este navegador não tem WebGL2, necessário para o 3D.'}
      </p>
    </div>
  )
}
