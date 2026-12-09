import React from 'react'
import type { Certificate } from '@/lib/crm-supabase'
import { AuthorizedSignature } from './AuthorizedSignature'

interface CertificateCardProps {
  cert: Certificate
  id?: string
  className?: string
}

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
]

function extractDateParts(value?: string | null): { y: number; m: number; d: number } | null {
  if (!value) return null
  const datePart = value.split('T')[0]
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart)
  if (match) {
    return {
      y: Number(match[1]),
      m: Number(match[2]),
      d: Number(match[3]),
    }
  }
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return null
  return {
    y: parsed.getFullYear(),
    m: parsed.getMonth() + 1,
    d: parsed.getDate(),
  }
}

function toComparableNum(parts: { y: number; m: number; d: number }): number {
  return parts.y * 10000 + parts.m * 100 + parts.d
}

function formatDmySlashes(value?: string | null): string {
  const parts = extractDateParts(value)
  if (!parts) return 'DD / MM / YYYY'
  const dd = String(parts.d).padStart(2, '0')
  const mm = String(parts.m).padStart(2, '0')
  return `${dd} / ${mm} / ${parts.y}`
}

function formatProseDate(value?: string | null): string {
  const parts = extractDateParts(value)
  if (!parts) return 'Present'
  const dd = String(parts.d).padStart(2, '0')
  const mon = MONTH_NAMES[parts.m - 1] || 'Jan'
  return `${dd} ${mon} ${parts.y}`
}

function resolveCertificateDates(cert: Certificate) {
  const endRaw =
    cert.completion_date || cert.issue_date || cert.interns?.batches?.end_date || cert.created_at
  const endParts = extractDateParts(endRaw)
  const endNum = endParts ? toComparableNum(endParts) : Number.MAX_SAFE_INTEGER

  const startCandidates = [
    cert.start_date,
    cert.interns?.batches?.start_date,
    cert.interns?.joined_at,
  ]

  let chosenStart: string | null | undefined = null
  for (const candidate of startCandidates) {
    const p = extractDateParts(candidate)
    if (p && toComparableNum(p) <= endNum) {
      chosenStart = candidate
      break
    }
  }

  return {
    startDateText: formatProseDate(chosenStart || endRaw),
    endDateText: formatProseDate(endRaw),
    issueDateText: formatDmySlashes(cert.issue_date || endRaw),
  }
}

function StateEmblemSvg() {
  return (
    <svg
      viewBox="0 0 64 76"
      className="h-9 w-8 shrink-0 text-white"
      fill="currentColor"
      aria-hidden="true"
    >
      {/* Top Lion Capital Silhouette */}
      <circle cx="32" cy="14" r="7" opacity="0.92" />
      <circle cx="22" cy="17" r="5.5" opacity="0.88" />
      <circle cx="42" cy="17" r="5.5" opacity="0.88" />
      <path
        d="M21 22 C21 18, 43 18, 43 22 L45 36 C45 39, 39 40, 39 40 L25 40 C25 40, 19 39, 19 36 Z"
        opacity="0.92"
      />
      <rect x="20" y="42" width="24" height="3.5" rx="1.5" opacity="0.95" />
      {/* Abacus & Ashoka Chakra */}
      <rect x="17" y="47" width="30" height="10" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="32" cy="52" r="3.6" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="32" cy="52" r="1" />
      <circle cx="22.5" cy="52" r="1.6" opacity="0.85" />
      <circle cx="41.5" cy="52" r="1.6" opacity="0.85" />
      {/* Base */}
      <path d="M19 59 L45 59 L48 65 L16 65 Z" opacity="0.9" />
      <text
        x="32"
        y="73"
        textAnchor="middle"
        fontSize="6.5"
        fontWeight="700"
        letterSpacing="0.4"
      >
        सत्यमेव जयते
      </text>
    </svg>
  )
}

function CircularBrandSeal({ sizeClass = 'w-[14.5cqi] min-w-[82px] max-w-[146px]' }: { sizeClass?: string }) {
  return (
    <div
      className={`aspect-square rounded-full bg-gradient-to-br from-[#f6ca45] via-[#e2a20d] to-[#f7ce56] p-[3px] shadow-xl shadow-black/40 ${sizeClass}`}
    >
      <div className="h-full w-full rounded-full bg-[#041136] p-[3px]">
        <div className="h-full w-full rounded-full bg-gradient-to-br from-[#f6ca45] to-[#d99708] p-[2.5px]">
          <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-[#050508] p-[8%]">
            <picture className="flex h-full w-full items-center justify-center">
              <source srcSet="/ds-logo.webp" type="image/webp" />
              <img
                src="/ds-logo.png"
                alt="DS Softwares Seal"
                width={140}
                height={140}
                className="h-full w-full rounded-full object-contain"
              />
            </picture>
          </div>
        </div>
      </div>
    </div>
  )
}

function MsmeBadge({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`inline-flex items-center gap-2.5 rounded-xl bg-gradient-to-r from-[#6d16b8] via-[#6313ab] to-[#561194] text-white shadow-md shadow-[#561194]/25 ${
        compact ? 'px-3 py-1.5' : 'px-4 py-2'
      }`}
    >
      <StateEmblemSvg />
      <div className="text-center leading-tight">
        <p className="text-[11px] sm:text-xs font-bold tracking-wide text-white whitespace-nowrap">
          MSME Registered
        </p>
        <div className="my-1 h-px w-full bg-white/70" />
        <p className="font-mono text-[10px] sm:text-[11px] font-extrabold tracking-wide text-white whitespace-nowrap tabular-nums">
          UDYAM-UP-43-0214548
        </p>
      </div>
    </div>
  )
}

/**
 * Reusable official DS Softwares Certificate of Internship template matching the
 * navy-and-gold curved ribbon layout, MSME UDYAM badge, and circular DS seal.
 */
export function CertificateCard({ cert, id, className = '' }: CertificateCardProps) {
  const { startDateText, endDateText, issueDateText } = resolveCertificateDates(cert)
  const recipientName = cert.interns?.full_name || 'Software Engineering Intern'
  const domainRole =
    cert.track || cert.interns?.batches?.programs?.title || 'Full-Stack Software Engineering'
  const isRecommendation =
    cert.title?.toLowerCase().includes('recommendation') ||
    cert.title?.toLowerCase().includes('(lor)')

  const subtitleLabel = isRecommendation ? 'OF RECOMMENDATION' : 'OF INTERNSHIP'

  return (
    <article
      id={id}
      aria-label={`Certificate for ${recipientName}`}
      className={`ds-cert-shell relative w-full overflow-hidden rounded-2xl border border-[#d6dce8] shadow-2xl ${className}`}
      style={{
        background: 'linear-gradient(135deg, #ffffff 0%, #fafbff 60%, #f1f4fa 100%)',
      }}
    >
      {/* Desktop & Print Swooping Navy Curtain + Dual Metallic Gold Ribbons */}
      <svg
        viewBox="0 0 1000 707"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="ds-cert-desktop-curve pointer-events-none absolute inset-0 h-full w-full"
      >
        <defs>
          <linearGradient id="dsCertNavy" x1="0" y1="0" x2="0.4" y2="1">
            <stop offset="0%" stopColor="#05133a" />
            <stop offset="100%" stopColor="#030d2a" />
          </linearGradient>
          <linearGradient id="dsCertGold" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f5c53a" />
            <stop offset="50%" stopColor="#df9f0b" />
            <stop offset="100%" stopColor="#f0bc2e" />
          </linearGradient>
        </defs>

        {/* Left Solid Royal Navy Wing */}
        <path d="M 0 0 L 244 0 C 184 218, 138 455, 98 707 L 0 707 Z" fill="url(#dsCertNavy)" />

        {/* Primary Gold Curve Arc */}
        <path
          d="M 244 0 C 184 218, 138 455, 98 707"
          fill="none"
          stroke="url(#dsCertGold)"
          strokeWidth="12"
        />

        {/* Thin Parallel Gold Trim Arc */}
        <path
          d="M 263 0 C 203 218, 157 455, 117 707"
          fill="none"
          stroke="url(#dsCertGold)"
          strokeWidth="5"
        />
      </svg>

      {/* Desktop & Print Left Overlapping Gold-Ringed DS Softwares Medallion */}
      <div
        className="ds-cert-desktop-seal pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-1/2"
        style={{ left: '9.4%', top: '44.5%' }}
      >
        <CircularBrandSeal />
      </div>

      {/* Narrow Mobile Top Ribbon Fallback (< 560px) */}
      <div
        className="ds-cert-mobile-banner relative flex items-center justify-between gap-3 border-b-4 border-[#e2a20d] bg-[#041136] px-4 py-3"
      >
        <CircularBrandSeal sizeClass="w-16 shrink-0" />
        <div className="flex-1 flex justify-end">
          <MsmeBadge compact />
        </div>
      </div>

      {/* Desktop & Print Top-Right MSME Registered Badge */}
      <div className="ds-cert-desktop-seal pointer-events-none absolute right-5 top-4 z-20 sm:right-6 sm:top-5">
        <MsmeBadge />
      </div>

      {/* Main Certificate Content Column */}
      <div className="ds-cert-content relative z-10 flex min-h-full flex-col justify-between text-center">
        {/* Top Headings */}
        <div className="mx-auto w-full max-w-2xl">
          <h1
            className="ds-cert-heading-main font-extrabold uppercase tracking-[0.06em] text-[#0c2d83]"
            style={{ textWrap: 'balance' }}
          >
            CERTIFICATE
          </h1>
          <p className="ds-cert-heading-sub mt-1 font-extrabold uppercase tracking-[0.08em] text-[#d99a08]">
            {subtitleLabel}
          </p>

          <div className="mx-auto mt-3 h-[2px] w-36 bg-[#e0a20b] sm:w-48" />

          <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#0c2d83] sm:mt-6 sm:text-xs">
            THIS CERTIFICATE IS PRESENTED TO
          </p>

          {/* Recipient Name */}
          <div className="mx-auto mt-2.5 max-w-xl border-b-[2px] border-[#e0a20b] pb-1.5 sm:mt-3">
            <h2
              className="ds-cert-name font-black italic tracking-tight text-[#061c56]"
              style={{ textWrap: 'balance' }}
            >
              {recipientName}
            </h2>
          </div>

          {/* Citation Text */}
          <div
            className="ds-cert-body mx-auto mt-5 max-w-[46ch] text-[#0b2360] sm:mt-6"
            style={{ textWrap: 'pretty' }}
          >
            <p>For successfully completing an internship program in</p>
            <p className="my-1 font-extrabold italic text-[#061c56]">{domainRole}</p>
            <p>
              at <strong className="font-bold text-[#061c56]">DS Softwares</strong> from{' '}
              <strong className="font-semibold tabular-nums text-[#061c56]">{startDateText}</strong>{' '}
              to <strong className="font-semibold tabular-nums text-[#061c56]">{endDateText}</strong>.
            </p>
            <p className="mt-4">
              During this period, the intern demonstrated dedication, technical aptitude, and a
              strong learning mindset.
            </p>
          </div>
        </div>

        {/* Bottom Signatures & Date Row */}
        <div className="mx-auto mt-6 flex w-full max-w-2xl flex-wrap items-end justify-between gap-6 sm:mt-8">
          <div className="min-w-[140px] flex-1 pt-2 text-center sm:max-w-[200px]">
            <div className="border-t-[1.5px] border-[#0c2d83] pt-2">
              <p className="text-xs font-extrabold text-[#0c2d83]">Date of Issue</p>
              <p className="mt-0.5 text-xs font-medium tabular-nums text-[#0b2360]">
                {issueDateText}
              </p>
            </div>
          </div>

          <div className="min-w-[140px] flex-1 text-center sm:max-w-[200px]">
            <div className="flex justify-center">
              <AuthorizedSignature imgClassName="h-12 sm:h-14 w-auto -mb-1" />
            </div>
            <div className="border-t-[1.5px] border-[#0c2d83] pt-2">
              <p className="text-xs font-extrabold text-[#0c2d83]">Authorized Signatory</p>
              <p className="mt-0.5 text-xs font-medium text-[#0b2360]">DS Softwares</p>
            </div>
          </div>
        </div>

        {/* Footer Tagline & Verifiable Registry Code */}
        <div className="mx-auto mt-6 space-y-1 text-center sm:mt-7">
          <p className="text-xs font-bold tracking-wide text-[#0c2d83]">
            ds.softwares &bull; #InternToRaise
          </p>
          <p className="font-mono text-[10px] font-medium text-[#475569] tabular-nums">
            Credential ID: {cert.certificate_number} &bull; Verify: {cert.verification_code}
          </p>
        </div>
      </div>
    </article>
  )
}
