import Link from 'next/link'

const FOOTER_LINKS = [
  { href: '/morgue',  label: 'The Morgue' },
  { href: '/submit',  label: 'Submit a Corpse' },
  { href: '/about',   label: 'The Manifesto' },
  { href: '/terms',   label: 'Terms of Rebirth' },
]

export default function BureauFooter() {
  return (
    <footer className="w-full border-t border-bureau-ink/5 bg-bureau-abyss pt-16 pb-8">
      <div className="max-w-[1280px] mx-auto px-6 md:px-12 flex flex-col items-center gap-8 text-center">

        {/* Logo */}
        <div className="flex flex-col items-center gap-2">
          <div className="arch-sm w-6 h-7 border border-bureau-gold/30 mx-auto" />
          <p className="font-serif italic text-bureau-gold text-sm uppercase tracking-widest">
            The Bureau of Unfinished Things
          </p>
        </div>

        {/* Tagline */}
        <p className="font-serif italic text-bureau-dim text-sm max-w-sm leading-relaxed">
          &ldquo;Every unfinished thing deserves a name, a diagnosis, and a second chance.&rdquo;
        </p>

        {/* Links */}
        <nav className="flex flex-wrap justify-center gap-x-6 gap-y-2">
          {FOOTER_LINKS.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className="font-sans text-xs uppercase tracking-widest text-bureau-dim
                         hover:text-bureau-gold transition-colors duration-200"
            >
              {label}
            </Link>
          ))}
        </nav>

        {/* Copyright */}
        <p className="font-sans text-xs uppercase tracking-widest text-bureau-dim">
          &copy; {new Date().getFullYear()} The Bureau of Unfinished Things.
          All rights preserved in glass.
        </p>

        {/* Required by the exchange-rate feed's terms (src/lib/rates.ts) */}
        <p className="font-sans text-xs text-bureau-dim">
          Converted prices are approximate.{' '}
          <a
            href="https://www.exchangerate-api.com"
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2 hover:text-bureau-gold transition-colors"
          >
            Rates By Exchange Rate API
          </a>
        </p>
      </div>
    </footer>
  )
}
