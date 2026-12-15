import { usePageTitle } from '../lib/use-page-title'

type LegalSection = {
  heading?: string
  text: string
}

type LegalPageProps = {
  title: string
  note: string
  sections: LegalSection[]
}

export const LegalPage = ({ title, note, sections }: LegalPageProps) => {
  usePageTitle(title)

  return (
    <article className="mx-auto max-w-165 px-6 pt-32 pb-24">
      <h1 className="mb-4 text-5xl leading-none font-medium tracking-tight">{title}</h1>
      <p className="mb-10 text-sm text-muted">{note}</p>
      {sections.map(({ heading, text }) => (
        <section key={text}>
          {heading && <h2 className="mt-9 mb-2 text-[17px] font-medium">{heading}</h2>}
          <p className="text-[#b8bfce]">{text}</p>
        </section>
      ))}
    </article>
  )
}
