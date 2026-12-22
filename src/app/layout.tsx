import type { Metadata } from 'next'
import { Newsreader, Manrope } from 'next/font/google'
import './globals.css'
import { CursorGlow } from '@/components/common/CursorGlow'
import { CurrencyProvider } from '@/components/common/CurrencyProvider'
import { ThemeProvider } from '@/components/common/ThemeProvider'

const newsreader = Newsreader({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600'],
  style: ['normal', 'italic'],
  variable: '--font-newsreader',
  display: 'swap',
  adjustFontFallback: false,
})

const manrope = Manrope({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-manrope',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'The Bureau of Unfinished Things',
  description:
    'A marketplace and postmortem platform for dead projects. Submit your abandoned work, get a diagnosis, and let someone else bring it back to life.',
  keywords: ['projects', 'abandoned', 'marketplace', 'resurrection', 'dead projects'],
  openGraph: {
    title: 'The Bureau of Unfinished Things',
    description: 'Where abandoned projects go to find new life.',
    type: 'website',
  },
}

// Runs before first paint so light-theme visitors don't get a dark flash.
const themeScript = `try{if(localStorage.getItem('bureau-theme')==='light'){document.documentElement.classList.replace('dark','light')}}catch(e){}`

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html
      lang="en"
      className={`${newsreader.variable} ${manrope.variable} dark`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="antialiased bureau-scroll">
        <ThemeProvider>
          <CursorGlow />
          <CurrencyProvider>{children}</CurrencyProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
