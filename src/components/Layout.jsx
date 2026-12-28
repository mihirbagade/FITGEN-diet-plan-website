import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Navbar from './Navbar.jsx'
import Footer from './Footer.jsx'
import PageBackdrop from './PageBackdrop.jsx'

export default function Layout() {
  const { pathname, hash } = useLocation()

  // Scroll to top on page change, or to the section when a #hash is present.
  useEffect(() => {
    if (hash) {
      const el = document.getElementById(hash.slice(1))
      if (el) {
        el.scrollIntoView()
        return
      }
    }
    window.scrollTo(0, 0)
  }, [pathname, hash])

  return (
    <>
      <a href="#main" className="skip-link">Skip to content</a>
      <Navbar />
      <main id="main" className={`has-bg${pathname === '/' ? ' no-foods' : ''}`}>
        <PageBackdrop />
        <Outlet />
      </main>
      <Footer />
    </>
  )
}
