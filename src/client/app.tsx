import { Route, Routes } from 'react-router'
import { Layout } from './components/layout'
import { Cookies } from './routes/cookies'
import { Home } from './routes/home'
import { HowItWorks } from './routes/how-it-works'
import { NotFound } from './routes/not-found'
import { Panel } from './routes/panel'
import { Photo } from './routes/photo'
import { Print } from './routes/print'
import { Privacy } from './routes/privacy'
import { Ready } from './routes/ready'
import { Report } from './routes/report'
import { Terms } from './routes/terms'

export const App = () => (
  <Routes>
    <Route element={<Layout />}>
      <Route index element={<Home />} />
      <Route path="como-funciona" element={<HowItWorks />} />
      <Route path="codigo" element={<Ready />} />
      <Route path="cartao" element={<Print />} />
      <Route path="painel/:id" element={<Panel />} />
      <Route path="f/:id" element={<Photo />} />
      <Route path="f/:id/denunciar" element={<Report />} />
      <Route path="termos" element={<Terms />} />
      <Route path="privacidade" element={<Privacy />} />
      <Route path="cookies" element={<Cookies />} />
      <Route path="*" element={<NotFound />} />
    </Route>
  </Routes>
)
