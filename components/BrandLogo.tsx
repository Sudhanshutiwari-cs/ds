import React from 'react'

export type BrandLogoSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl'

const SIZE_MAP: Record<BrandLogoSize, { px: number; textClass: string }> = {
  xs: { px: 28, textClass: 'text-base sm:text-lg' },
  sm: { px: 34, textClass: 'text-lg sm:text-xl' },
  md: { px: 40, textClass: 'text-xl sm:text-2xl' },
  lg: { px: 52, textClass: 'text-2xl' },
  xl: { px: 68, textClass: 'text-3xl' },
}

export interface BrandLogoProps {
  size?: BrandLogoSize
  showWordmark?: boolean
  wordmark?: 'default' | 'admin'
  priority?: boolean
  className?: string
  wordmarkClassName?: string
}

/**
 * Unified DS Softwares brand mark using the squircle logo asset across headers,
 * footers, admin dashboards, certificates, offer letters, and portal vouchers.
 */
export function BrandLogo({
  size = 'sm',
  showWordmark = true,
  wordmark = 'default',
  priority = false,
  className = '',
  wordmarkClassName = '',
}: BrandLogoProps) {
  const { px, textClass } = SIZE_MAP[size]

  return (
    <span className={`inline-flex items-center gap-2.5 shrink-0 ${className}`}>
      <picture className="inline-flex shrink-0 items-center justify-center">
        <source srcSet="/ds-logo.webp" type="image/webp" />
        <img
          src="/ds-logo.png"
          alt={showWordmark ? '' : 'DS Softwares'}
          aria-hidden={showWordmark ? true : undefined}
          width={px}
          height={px}
          decoding="async"
          loading="eager"
          fetchPriority={priority ? 'high' : undefined}
          className="shrink-0 rounded-xl object-contain"
        />
      </picture>

      {showWordmark &&
        (wordmark === 'admin' ? (
          <span className={`font-bold tracking-tight ${textClass} ${wordmarkClassName}`}>
            <span className="text-[#a77aff]">DS</span>{' '}
            <span className="bg-gradient-to-r from-[#667eea] to-[#764ba2] bg-clip-text text-transparent">
              Admin
            </span>
          </span>
        ) : (
          <span className={`font-black tracking-[-0.04em] text-white ${textClass} ${wordmarkClassName}`}>
            <span className="text-[#7727ff]">DS</span>Softwares
            <span className="text-[#7727ff]">.</span>
          </span>
        ))}
    </span>
  )
}
