'use client'

import React from 'react'
import Link from 'next/link'
import { ExternalLink, Printer, X } from 'lucide-react'
import type { Certificate } from '@/lib/crm-supabase'
import { CertificateCard } from './CertificateCard'

interface CertificatePreviewModalProps {
  cert: Certificate | null
  onClose: () => void
}

/**
 * Shared modal wrapper that displays any Certificate using the official
 * CertificateCard template and supports direct PDF printing.
 */
export function CertificatePreviewModal({ cert, onClose }: CertificatePreviewModalProps) {
  if (!cert) return null

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-3 sm:p-6 backdrop-blur-sm print:fixed print:inset-0 print:z-[9999] print:block print:bg-white print:p-0 print:backdrop-blur-none">
      <div className="w-full max-w-4xl max-h-[94vh] overflow-y-auto rounded-2xl border border-[#3a3545] bg-[#131318] p-4 sm:p-6 shadow-2xl space-y-4 print:max-h-none print:overflow-visible print:border-0 print:bg-white print:p-0 print:shadow-none">
        <div className="print:hidden flex flex-wrap items-center justify-between gap-3 border-b border-[#2a2a35] pb-3">
          <div>
            <h3 className="text-sm font-bold text-white">
              {cert.interns?.full_name || 'Internship Certificate'} &bull;{' '}
              <span className="font-mono text-[#c8b4ff]">{cert.certificate_number}</span>
            </h3>
            <p className="text-[11px] text-[#a0a0b0]">
              Verification Code: <span className="font-mono text-emerald-300">{cert.verification_code}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-1.5 text-xs font-bold text-black hover:bg-slate-200"
            >
              <Printer size={13} /> Print / Save PDF
            </button>
            <Link
              href={`/verify/${cert.verification_code}`}
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#3a3545] bg-[#1a1a24] px-3.5 py-1.5 text-xs font-semibold text-[#c8b4ff] hover:text-white"
            >
              <ExternalLink size={13} /> Public Verify Page
            </Link>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close certificate preview"
              className="rounded-lg p-1.5 text-[#a0a0b0] hover:bg-[#252532] hover:text-white"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <CertificateCard cert={cert} />
      </div>
    </div>
  )
}
