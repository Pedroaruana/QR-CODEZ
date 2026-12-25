import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { PrepareProgress } from '../components/prepare-progress'
import { preparePhoto } from '../lib/photo/prepare'
import { usePhotoPipeline } from '../lib/photo/use-photo-pipeline'
import { createMatrix } from '../lib/qr/matrix'
import { createScene, supportsWebgl, type Scene } from '../lib/scene/scene'
import { usePageTitle } from '../lib/use-page-title'

const SAMPLE = '/sample.jpg'

const STEPS = [
  {
    title: 'Você escolhe uma foto.',
    text: 'Ela é aberta no seu navegador. Nada é enviado neste momento.',
    depth: 0,
    life: 0,
    code: false,
  },
  {
    title: 'Ela ganha profundidade.',
    text: 'O que está perto avança, o fundo recua e a luz projeta sombra entre os dois.',
    depth: 1,
    life: 0,
    code: false,
  },
  {
    title: 'Depois, vida.',
    text: 'O vento mexe a vegetação, o assunto respira e a luz passa pela cena.',
    depth: 1,
    life: 1,
    code: false,
  },
  {
    title: 'E vira código.',
    text: 'A imagem se desmonta e volta como um QR nas cores da própria foto.',
    depth: 1,
    life: 1,
    code: true,
  },
]

export const HowItWorks = () => {
  usePageTitle('Como funciona')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const stepsRef = useRef<HTMLOListElement>(null)
  const sceneRef = useRef<Scene | null>(null)
  const [supported] = useState(supportsWebgl)
  const [step, setStep] = useState(0)
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  const { process, steps: progress, downloads, notes } = usePhotoPipeline(sceneRef)

  useEffect(() => {
    const canvas = canvasRef.current
    const stage = stageRef.current

    if (!canvas || !stage || !supported) return

    sceneRef.current = createScene(canvas, stage)
    sceneRef.current?.setCode(createMatrix(window.location.origin))

    return () => {
      sceneRef.current?.dispose()
      sceneRef.current = null
    }
  }, [supported])

  useEffect(() => {
    if (!supported) return

    let active = true

    fetch(SAMPLE)
      .then(response => {
        if (!response.ok) throw new Error(`sample photo answered ${response.status}`)

        return response.blob()
      })
      .then(preparePhoto)
      .then(({ canvas }) => {
        if (!active) return

        // the photo is on the scene as soon as this is called, the models keep running after it
        void process(canvas, false)
        setLoaded(true)
      })
      .catch((error: unknown) => {
        console.error('could not load the sample photo', error)
        if (active) setFailed(true)
      })

    return () => {
      active = false
    }
  }, [supported, process])

  useEffect(() => {
    const current = STEPS[step]

    if (!current) return

    sceneRef.current?.setStage(current.depth, current.life)
    sceneRef.current?.showCode(current.code)
  }, [step, loaded])

  useEffect(() => {
    // the step crossing the middle of the screen is the current one
    const observer = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          if (entry.isIntersecting) setStep(Number(entry.target.getAttribute('data-step')))
        }
      },
      { rootMargin: '-50% 0px -50% 0px' },
    )

    stepsRef.current?.querySelectorAll('[data-step]').forEach(element => observer.observe(element))

    return () => observer.disconnect()
  }, [])

  return (
    <article className="flex flex-col lg:flex-row-reverse">
      <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none fixed inset-0 -z-5 h-screen w-screen" />
      <div className="sticky top-0 flex h-[55vh] flex-col items-center justify-center gap-3 self-stretch px-6 max-lg:pt-14 lg:h-screen lg:flex-1 lg:self-start">
        <div ref={stageRef} className="aspect-square w-[min(72vw,38vh)] lg:w-[min(70vh,40vw)]">
          {(!supported || failed) && (
            <img src={SAMPLE} alt="Cachorro enrolado num cobertor" className="size-full object-cover" />
          )}
        </div>
        <a
          href="https://unsplash.com/photos/U5rMrSI7Pn4"
          target="_blank"
          rel="noreferrer"
          className="font-mono text-xs text-muted hover:text-ink"
        >
          Foto de exemplo: Matthew Wiebe, no Unsplash
        </a>
        {progress ? (
          <PrepareProgress steps={progress} downloads={downloads} />
        ) : (
          <p className="min-h-5 text-center font-mono text-xs text-muted">{notes.join(' ')}</p>
        )}
      </div>
      <ol ref={stepsRef} className="relative px-6 max-lg:-mt-[55vh] lg:w-[42%] lg:px-10">
        {STEPS.map(({ title, text }, index) => (
          <li key={title} data-step={index} className="flex min-h-screen flex-col justify-center max-lg:justify-end">
            <div className="max-w-md max-lg:bg-night/80 max-lg:py-6">
              <p className="mb-3 font-mono text-xs text-muted">
                {index + 1} de {STEPS.length}
              </p>
              <h2 className="mb-4 text-[clamp(30px,3.6vw,56px)] leading-none font-medium tracking-tight">{title}</h2>
              <p className="text-muted">{text}</p>
              {index === STEPS.length - 1 && (
                <Link
                  to="/"
                  className="mt-8 inline-block border border-accent px-6 py-3 transition-colors hover:bg-accent/10"
                >
                  Fazer com a minha
                </Link>
              )}
            </div>
          </li>
        ))}
      </ol>
    </article>
  )
}
