import { Hero } from '../components/home/hero'
import { PrintGuide } from '../components/home/print-guide'
import { Questions } from '../components/home/questions'
import { Uses } from '../components/home/uses'
import { usePageTitle } from '../lib/use-page-title'

export const Home = () => {
  usePageTitle()

  return (
    <>
      <Hero />
      <Uses />
      <PrintGuide />
      <Questions />
    </>
  )
}
