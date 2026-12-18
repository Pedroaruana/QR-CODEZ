import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import type { Scene } from '../scene/scene'
import { CUTOUT_SIZE, prepareCutout } from './cutout'
import { createModelClient, type ModelClient } from './models'
import type { ModelKind } from './models.types'
import { pixelsOf } from './pixels'
import { flatRelief, RELIEF_SIZE, reliefFromDepth } from './relief'

const DEPTH_SIZE = 518
const CUTOUT_INPUT_SIZE = 1024
const LINGER_MS = 1200

export type StepState = 'waiting' | 'active' | 'done' | 'failed'
export type Steps = Record<ModelKind, StepState>
export type Downloads = Record<ModelKind, number>

export const usePhotoPipeline = (sceneRef: RefObject<Scene | null>) => {
  const modelsRef = useRef<ModelClient | null>(null)
  const token = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const [steps, setSteps] = useState<Steps | null>(null)
  const [downloads, setDownloads] = useState<Downloads>({ depth: 0, cutout: 0 })
  const [notes, setNotes] = useState<string[]>([])

  useEffect(() => {
    modelsRef.current = createModelClient((kind, percent) => setDownloads(current => ({ ...current, [kind]: percent })))

    return () => {
      clearTimeout(timer.current)
      modelsRef.current?.dispose()
      modelsRef.current = null
    }
  }, [])

  const process = useCallback(
    async (photo: HTMLCanvasElement, small: boolean) => {
      const models = modelsRef.current
      const scene = sceneRef.current

      if (!models || !scene) return

      const current = ++token.current
      const isCurrent = () => token.current === current
      const finish = (kind: ModelKind, state: StepState, next?: ModelKind) =>
        setSteps(steps => (steps ? { ...steps, [kind]: state, ...(next && { [next]: 'active' }) } : steps))
      const note = (text: string) => setNotes(list => [...list, text])

      clearTimeout(timer.current)
      scene.setPhoto(photo)
      scene.setRelief(flatRelief(pixelsOf(photo, RELIEF_SIZE)))
      setNotes(small ? ['Foto pequena: ela pode ficar sem nitidez.'] : [])
      setDownloads({ depth: 0, cutout: 0 })
      setSteps({ depth: 'active', cutout: 'waiting' })

      const depth = models
        .run('depth', pixelsOf(photo, DEPTH_SIZE), DEPTH_SIZE)
        .then(result => {
          if (!isCurrent()) return

          scene.setRelief(reliefFromDepth(pixelsOf(photo, RELIEF_SIZE), result.data, result.width, result.height))
          finish('depth', 'done', 'cutout')
        })
        .catch(error => {
          console.error('could not read the depth', error)
          if (!isCurrent()) return

          finish('depth', 'failed', 'cutout')
          note('Sem o modelo de profundidade, a foto fica sem o 3D.')
        })

      const cutout = models
        .run('cutout', pixelsOf(photo, CUTOUT_INPUT_SIZE), CUTOUT_INPUT_SIZE)
        .then(result => {
          if (!isCurrent()) return

          const found = prepareCutout(pixelsOf(photo, CUTOUT_SIZE), result.data, result.width, result.height)

          scene.setCutout(found)
          finish('cutout', 'done')
          if (!found) note('Não achei um assunto claro nesta foto, então usei só a profundidade.')
        })
        .catch(error => {
          console.error('could not cut the subject', error)
          if (!isCurrent()) return

          finish('cutout', 'failed')
          note('Sem o modelo de recorte, a foto fica só com profundidade.')
        })

      await Promise.all([depth, cutout])

      if (isCurrent()) timer.current = setTimeout(() => setSteps(null), LINGER_MS)
    },
    [sceneRef],
  )

  return { process, steps, downloads, notes }
}
