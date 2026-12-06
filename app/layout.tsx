import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { PRODUCTION_SITE_URL } from '@/lib/site-url'
import './globals.css'

export const metadata: Metadata = {
  metadataBase: new URL(PRODUCTION_SITE_URL),
  title: {
    default: 'DS Softwares | Websites, Software & Digital Growth',
    template: '%s | DS Softwares',
  },
  description: 'DS Softwares builds high-performance websites, software products, brands, and social media systems for ambitious businesses.',
  openGraph: {
    images: [{ url: '/ds-logo.png', width: 512, height: 512, alt: 'DS Softwares Logo' }],
  },
  twitter: {
    card: 'summary',
    images: ['/ds-logo.png'],
  },
  generator: 'v0.app',
  icons: {
    icon: [
      {
        url: '/favicon.ico',
        sizes: 'any',
      },
      {
        url: '/icon-light-32x32.png',
        media: '(prefers-color-scheme: light)',
        type: 'image/png',
      },
      {
        url: '/icon-dark-32x32.png',
        media: '(prefers-color-scheme: dark)',
        type: 'image/png',
      },
      {
        url: '/ds-logo.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
    apple: '/apple-icon.png',
  },
}

export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: 'white' },
    { media: '(prefers-color-scheme: dark)', color: 'black' },
  ],
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className="bg-[#050506]">
      <body className="bg-[#050506] font-sans text-[#f7f5ff] antialiased">
        {children}
       
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
