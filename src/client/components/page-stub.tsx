import { usePageTitle } from '../lib/use-page-title'

type PageStubProps = {
  title: string
  text: string
}

export const PageStub = ({ title, text }: PageStubProps) => {
  usePageTitle(title)

  return (
    <section className="px-10 pt-36">
      <h1 className="mb-4 text-5xl leading-none font-medium tracking-tight">{title}</h1>
      <p className="text-muted">{text}</p>
    </section>
  )
}
