'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import { Menu, X, User, LayoutDashboard, LogOut, Settings } from 'lucide-react'
import { CurrencySelect } from '@/components/common/CurrencySelect'
import { ThemeToggle } from '@/components/common/ThemeToggle'
import { useUser } from '@/lib/hooks/useUser'

interface NavUser {
  username?: string | null
  display_name?: string | null
  avatar_url?: string | null
}

interface BureauNavbarProps {
  /** Omit on client pages: the navbar then looks the signed-in user up itself. */
  user?: NavUser | null
}

const NAV_LINKS = [
  { href: '/morgue',   label: 'The Morgue' },
  { href: '/adoption', label: 'Adoptions' },
  { href: '/submit',   label: 'Submit' },
  { href: '/about',    label: 'About' },
]

export default function BureauNavbar({ user: serverUser }: BureauNavbarProps) {
  const pathname = usePathname()
  const { profile, loading } = useUser(serverUser === undefined)
  const user = serverUser ?? profile
  const authPending = serverUser === undefined && loading
  const [scrolled, setScrolled] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 80)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Close mobile menu on route change
  useEffect(() => { setMobileOpen(false) }, [pathname])

  // Drawer: Escape closes it, and the page behind doesn't scroll
  useEffect(() => {
    if (!mobileOpen) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMobileOpen(false) }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [mobileOpen])

  // The homepage hero is dark in both themes, so the bar over it must be too
  const overHero = pathname === '/' && !scrolled

  const initials = user
    ? (user.display_name ?? user.username ?? '?').slice(0, 2).toUpperCase()
    : null

  return (
    <>
      <header
        className={`fixed top-0 w-full z-50 transition-all duration-300 ${overHero ? 'theme-dark ' : ''}${
          scrolled
            ? 'bg-bureau-void/90 backdrop-blur-xl border-b border-bureau-ink/10 shadow-lg shadow-black/10'
            : 'bg-transparent border-b border-transparent'
        }`}
      >
        <div className="flex items-center justify-between w-full max-w-[1280px] mx-auto px-6 md:px-12 py-4">

          {/* Logo */}
          <Link href="/" className="group flex items-center gap-2 shrink-0">
            <div className="arch-sm w-5 h-6 border border-bureau-gold/45 group-hover:border-bureau-gold transition-colors" />
            <span className="font-serif text-xl italic text-bureau-gold group-hover:text-bureau-gold/80 transition-colors
                             drop-shadow-[0_0_8px_rgba(229,193,133,0.18)]">
              The Bureau
            </span>
            <span className="hidden sm:block text-bureau-dim text-xs font-sans tracking-widest mt-0.5">†</span>
          </Link>

          {/* Desktop nav links */}
          <nav className="hidden lg:flex items-center gap-1">
            {NAV_LINKS.map(({ href, label }) => {
              const active = pathname === href || pathname.startsWith(href + '/')
              return (
                <Link
                  key={href}
                  href={href}
                  className={`px-3 py-1.5 rounded text-sm font-sans tracking-wide transition-all duration-200 ${
                    active
                      ? 'text-bureau-gold border-b border-bureau-gold/60'
                      : 'text-bureau-muted hover:text-bureau-text hover:bg-bureau-ink/5'
                  }`}
                >
                  {label}
                </Link>
              )
            })}
          </nav>

          {/* Desktop right actions */}
          <div className="hidden lg:flex items-center gap-3">
            <CurrencySelect />
            <ThemeToggle />

            {user ? (
              <>
                <Link
                  href="/dashboard"
                  className="p-2 rounded text-bureau-muted hover:text-bureau-text hover:bg-bureau-ink/5 transition-all"
                  aria-label="Dashboard"
                >
                  <LayoutDashboard size={16} />
                </Link>
                <Link
                  href="/settings"
                  className="p-2 rounded text-bureau-muted hover:text-bureau-text hover:bg-bureau-ink/5 transition-all"
                  aria-label="Settings"
                >
                  <Settings size={16} />
                </Link>
                <Link
                  href={`/profile/${user.username}`}
                  aria-label="Your profile"
                  className="w-8 h-8 rounded-full bg-bureau-gold/10 border border-bureau-gold/25
                             flex items-center justify-center hover:border-bureau-gold transition-colors overflow-hidden"
                >
                  {user.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={user.avatar_url}
                      alt={`${user.display_name ?? user.username}'s avatar`}
                      className="w-full h-full object-cover"
                      loading="lazy"
                      decoding="async"
                    />
                  ) : (
                    <span className="font-serif text-xs text-bureau-gold">{initials}</span>
                  )}
                </Link>
              </>
            ) : authPending ? (
              <div className="w-8 h-8 rounded-full bg-bureau-ink/5" aria-hidden="true" />
            ) : (
              <Link href="/login" className="btn-bureau text-xs py-2 px-4">
                Enter the Bureau
              </Link>
            )}
          </div>

          {/* Mobile menu button */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="lg:hidden p-2 rounded text-bureau-muted hover:text-bureau-text transition-colors"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </header>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-black/60 z-40 lg:hidden"
              onClick={() => setMobileOpen(false)}
            />

            {/* Drawer panel */}
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
              className="fixed top-0 right-0 h-full w-72 bg-bureau-surface border-l border-bureau-ink/10 z-50 lg:hidden
                         flex flex-col"
            >
              {/* Drawer header */}
              <div className="flex items-center justify-between px-6 py-5 border-b border-bureau-ink/10">
                <span className="font-serif italic text-bureau-gold text-lg">The Bureau</span>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="p-1 text-bureau-muted hover:text-bureau-text transition-colors"
                  aria-label="Close menu"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Nav links */}
              <nav className="flex-1 px-4 py-6 space-y-1">
                {NAV_LINKS.map(({ href, label }) => {
                  const active = pathname === href || pathname.startsWith(href + '/')
                  return (
                    <Link
                      key={href}
                      href={href}
                      className={`block px-4 py-3 rounded text-sm font-sans tracking-wide transition-all ${
                        active
                          ? 'bg-bureau-gold/10 text-bureau-gold border border-bureau-gold/20'
                          : 'text-bureau-muted hover:text-bureau-text hover:bg-bureau-ink/5'
                      }`}
                    >
                      {label}
                    </Link>
                  )
                })}
              </nav>

              {/* Drawer footer */}
              <div className="px-4 py-6 border-t border-bureau-ink/10 space-y-3">
                <div className="flex items-center justify-between px-4">
                  <span className="text-xs text-bureau-dim font-sans tracking-widest uppercase">Prices in</span>
                  <CurrencySelect className="py-2.5" />
                </div>
                <div className="flex items-center justify-between px-4 py-2.5">
                  <span className="text-xs text-bureau-dim font-sans tracking-widest uppercase">Theme</span>
                  <ThemeToggle />
                </div>

                {user ? (
                  <>
                    <Link
                      href="/dashboard"
                      className="flex items-center gap-3 px-4 py-2.5 rounded text-sm text-bureau-muted
                                 hover:text-bureau-text hover:bg-bureau-ink/5 transition-all"
                    >
                      <LayoutDashboard size={16} />
                      <span>Dashboard</span>
                    </Link>
                    <Link
                      href="/settings"
                      className="flex items-center gap-3 px-4 py-2.5 rounded text-sm text-bureau-muted
                                 hover:text-bureau-text hover:bg-bureau-ink/5 transition-all"
                    >
                      <Settings size={16} />
                      <span>Settings</span>
                    </Link>
                    <Link
                      href={`/profile/${user.username}`}
                      className="flex items-center gap-3 px-4 py-2.5 rounded text-sm text-bureau-muted
                                 hover:text-bureau-text hover:bg-bureau-ink/5 transition-all"
                    >
                      <User size={16} />
                      <span>{user.display_name ?? user.username}</span>
                    </Link>
                    <form action="/api/auth/signout" method="POST">
                      <button
                        type="submit"
                        className="flex items-center gap-3 w-full px-4 py-2.5 rounded text-sm text-bureau-muted
                                   hover:text-bureau-text hover:bg-bureau-ink/5 transition-all text-left"
                      >
                        <LogOut size={16} />
                        <span>Sign out</span>
                      </button>
                    </form>
                  </>
                ) : authPending ? null : (
                  <Link href="/login" className="btn-bureau w-full text-center">
                    Enter the Bureau
                  </Link>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  )
}
