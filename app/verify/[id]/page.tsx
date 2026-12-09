'use client'

import React, { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import {
  Award,
  Calendar,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  Loader2,
  Printer,
  ShieldAlert,
  ShieldCheck,
  User,
} from 'lucide-react'
import { verifyCertificate, Certificate } from '@/lib/crm-supabase'
import { BrandLogo } from '@/components/BrandLogo'
import { CertificateCard } from '@/components/CertificateCard'

export default function CertificateVerificationPage() {
  const params = useParams()
  const code = params?.id as string

  const [cert, setCert] = useState<Certificate | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    async function loadCert() {
      if (!code) return
      setLoading(true)
      try {
        const decoded = decodeURIComponent(code)
        const found = await verifyCertificate(decoded)
        if (found) {
          setCert(found)
        } else {
          setError(true)
        }
      } catch (err) {
        console.error('Verification error:', err)
        setError(true)
      } finally {
        setLoading(false)
      }
    }
    loadCert()
  }, [code])

  return (
    <main className="min-h-screen bg-[#050506] font-sans text-white flex flex-col justify-between selection:bg-[#7727ff] py-6 px-4 sm:px-6">
      {/* Top Navbar */}
      <header className="print:hidden mx-auto flex h-16 w-full max-w-5xl items-center justify-between border-b border-[#211d2b] pb-4">
        <Link href="/" aria-label="DS Softwares home" className="inline-flex items-center">
          <BrandLogo size="sm" priority />
        </Link>
        <Link
          href="/verify"
          className="rounded-xl border border-[#2b2735] bg-[#121118] px-3.5 py-1.5 text-xs font-semibold text-[#a0a0b0] hover:text-white"
        >
          Verify Another
        </Link>
      </header>

      {/* Main Container */}
      <div className="mx-auto my-8 w-full max-w-5xl print:my-0 print:max-w-full">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-24">
            <Loader2 size={36} className="animate-spin text-[#7727ff]" />
            <p className="mt-4 text-xs text-[#a0a0b0]">Cryptographically verifying credential on Supabase registry...</p>
          </div>
        ) : error || !cert ? (
          <div className="mx-auto max-w-md rounded-3xl border border-rose-500/30 bg-[#160b11] p-8 text-center shadow-2xl">
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-rose-500/20 text-rose-400 mb-4">
              <ShieldAlert size={28} />
            </div>
            <h2 className="text-xl font-bold text-white">Credential Not Found</h2>
            <p className="mt-2 text-xs text-[#a0a0b0] leading-relaxed">
              No verified certificate matches identifier <code className="text-rose-300 font-bold">{code}</code>. It may have expired, been revoked, or the code was mistyped.
            </p>
            <Link
              href="/verify"
              className="mt-6 inline-block rounded-xl bg-[#6417ed] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#7727ff]"
            >
              Search Again
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Status Ribbon */}
            <div className="print:hidden flex flex-col sm:flex-row items-center justify-between gap-3 rounded-2xl border border-green-500/30 bg-green-950/20 px-5 py-3 text-xs">
              <div className="flex flex-wrap items-center gap-2 text-green-300 font-semibold">
                <CheckCircle2 size={16} className="text-green-400" />
                <span>Verified Authenticity &middot; {cert.certificate_number} &middot; Code: {cert.verification_code}</span>
              </div>
              <button
                onClick={() => window.print()}
                className="flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-1.5 text-xs font-bold text-black hover:bg-slate-200 transition-all shadow"
              >
                <Printer size={13} /> Print / Save Certificate (PDF)
              </button>
            </div>

            {/* Official DS Softwares Certificate Artwork */}
            <CertificateCard id="printable-certificate" cert={cert} />
          </div>
        )}
      </div>

      {/* Footer */}
      <footer className="print:hidden border-t border-[#1a1724] py-6 text-center text-xs text-[#606070]">
        DS Softwares Agency &middot; Verifiable Digital Credentials &middot; Verified on Supabase PostgreSQL
      </footer>
    </main>
  )
}
