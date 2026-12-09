import React from 'react'

interface AuthorizedSignatureProps {
  variant?: 'inline' | 'badge'
  className?: string
  imgClassName?: string
}

/**
 * Displays the official handwritten DS Softwares authorized signature (Dsingh.)
 * across certificates, offer letters, and stipend vouchers.
 */
export function AuthorizedSignature({
  variant = 'inline',
  className = '',
  imgClassName = 'h-14 w-auto',
}: AuthorizedSignatureProps) {
  const image = (
    <picture className="inline-flex items-center justify-center">
      <source srcSet="/ds-signature.webp" type="image/webp" />
      <img
        src="/ds-signature.png"
        alt="Authorized signature for DS Softwares"
        width={687}
        height={607}
        className={`object-contain select-none pointer-events-none ${imgClassName}`}
      />
    </picture>
  )

  if (variant === 'badge') {
    return (
      <span
        className={`inline-flex items-center justify-center rounded-xl bg-white/95 px-3 py-1 shadow-sm ${className}`}
      >
        {image}
      </span>
    )
  }

  return <span className={`inline-flex items-end justify-center ${className}`}>{image}</span>
}
