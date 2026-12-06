export const PRODUCTION_SITE_URL = 'https://dssoftwares.in'

/**
 * Resolves the canonical public origin (`https://dssoftwares.in`) for production links
 * in WhatsApp dispatches, offer portals, and certificate verification URLs.
 */
export function getPublicSiteUrl(fallbackOrigin?: string): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim()
  if (configured) {
    return configured.replace(/\/+$/, '')
  }

  if (fallbackOrigin && !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(fallbackOrigin)) {
    return fallbackOrigin.replace(/\/+$/, '')
  }

  return PRODUCTION_SITE_URL
}
