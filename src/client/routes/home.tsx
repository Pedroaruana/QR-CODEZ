import { usePageTitle } from '../lib/use-page-title'

export const Home = () => {
  usePageTitle()

  return (
    <section className="flex min-h-screen flex-col justify-end px-10 pb-20">
      <h1 className="text-6xl leading-none font-medium tracking-tight">
        A sua foto
        <br />
        vira o código.
      </h1>
    </section>
  )
}
