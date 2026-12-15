import { Outlet } from 'react-router'
import { CookieNotice } from './cookie-notice'
import { Footer } from './footer'
import { Header } from './header'
import { ScrollToTop } from './scroll-to-top'
import { Smoke } from './smoke'

export const Layout = () => (
  <div className="flex min-h-screen flex-col">
    <Smoke />
    <ScrollToTop />
    <Header />
    <main className="flex-1">
      <Outlet />
    </main>
    <Footer />
    <CookieNotice />
  </div>
)
