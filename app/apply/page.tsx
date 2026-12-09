'use client'

import React, { useEffect, useId, useRef, useState } from 'react'
import { BrandLogo } from '@/components/BrandLogo'
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Copy,
  ExternalLink,
  FileCheck2,
  GraduationCap,
  KeyRound,
  Loader2,
  MessageCircle,
  Paperclip,
  Phone,
  QrCode,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Tag,
  UploadCloud,
  X,
} from 'lucide-react'
import {
  CouponValidationResult,
  INTERNSHIP_FEE_INR,
  PaymentQrCode,
  Program,
  ProvisionedInternCredentials,
  crmSupabase,
  fetchActivePaymentQrCode,
  fetchPrograms,
  parseProgramDetails,
  submitApplicationCheckout,
  validateCouponCode,
} from '@/lib/crm-supabase'

const INTERNSHIP_BENEFITS = [
  {
    icon: FileCheck2,
    title: 'LOR Certificate',
    subtitle: 'Official Letter of Recommendation for top performers',
  },
  {
    icon: Award,
    title: 'LOC Certificate',
    subtitle: 'Official Letter of Completion on agency letterhead',
  },
  {
    icon: Sparkles,
    title: 'Practical Skill Training',
    subtitle: 'Guided hands-on skills, mentorship & live sprints',
  },
  {
    icon: ShieldCheck,
    title: 'Verifiable Certificates',
    subtitle: 'Public QR-verified digital credentials on /verify',
  },
  {
    icon: Coins,
    title: 'Performance Incentives',
    subtitle: 'Merit stipends, XP rewards & PPO pathways',
  },
]

export default function ApplyPage() {
  const [programs, setPrograms] = useState<Program[]>([])
  const [loadingPrograms, setLoadingPrograms] = useState(true)
  const [activeQr, setActiveQr] = useState<PaymentQrCode | null>(null)
  const [loadingQr, setLoadingQr] = useState(true)
  const [copiedUpi, setCopiedUpi] = useState(false)

  const [programSearch, setProgramSearch] = useState('')
  const [eligibilityFilter, setEligibilityFilter] = useState<'all' | 'all_courses' | 'basic_training'>('all')

  const formHeadingId = useId()
  const nameId = useId()
  const emailId = useId()
  const phoneId = useId()
  const phoneHelpId = useId()
  const resumeId = useId()
  const resumeHelpId = useId()
  const coverLetterId = useId()
  const couponInputId = useId()
  const couponHelpId = useId()
  const utrId = useId()
  const utrHelpId = useId()
  const searchId = useId()
  const stepHeadingRef = useRef<HTMLDivElement | null>(null)

  // 2-step checkout + coupon state
  const [step, setStep] = useState<'details' | 'checkout'>('details')
  const [couponInput, setCouponInput] = useState('')
  const [appliedCoupon, setAppliedCoupon] = useState<CouponValidationResult | null>(null)
  const [applyingCoupon, setApplyingCoupon] = useState(false)
  const [couponError, setCouponError] = useState<string | null>(null)

  // Form State
  const [formData, setFormData] = useState({
    applicantName: '',
    email: '',
    phone: '',
    programId: '',
    coverLetter: '',
    utrNumber: '',
  })
  const [resumeFile, setResumeFile] = useState<File | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitSuccess, setSubmitSuccess] = useState(false)
  const [submittedUtr, setSubmittedUtr] = useState('')
  const [submittedSummary, setSubmittedSummary] = useState<{
    payableAmount: number
    baseAmount: number
    discountAmount: number
    couponCode: string | null
    paymentStatus: string
    utrNumber: string
    programTitle: string
  } | null>(null)
  const [provisionedCreds, setProvisionedCreds] = useState<ProvisionedInternCredentials | null>(null)
  const [copiedCredField, setCopiedCredField] = useState<'id' | 'password' | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  // Fetch active programs & active payment QR code
  useEffect(() => {
    async function loadInitialData() {
      try {
        const [progs, qr] = await Promise.all([
          fetchPrograms(),
          fetchActivePaymentQrCode(),
        ])
        if (progs && progs.length > 0) {
          setPrograms(progs)
          const requestedProgramId =
            typeof window !== 'undefined'
              ? new URLSearchParams(window.location.search).get('programId')
              : null
          const matchedRequested = requestedProgramId
            ? progs.find((p) => p.id === requestedProgramId)
            : null
          setFormData((prev) => ({
            ...prev,
            programId: matchedRequested?.id || prev.programId || progs[0].id,
          }))
        }
        setActiveQr(qr)
      } catch (err) {
        console.error('Failed to load programs/QR:', err)
      } finally {
        setLoadingPrograms(false)
        setLoadingQr(false)
      }
    }
    loadInitialData()
  }, [])

  const filteredPrograms = programs.filter((prog) => {
    const { eligibility, summary } = parseProgramDetails(prog.description)
    const matchesQuery =
      !programSearch.trim() ||
      `${prog.title} ${prog.department || ''} ${summary} ${eligibility}`
        .toLowerCase()
        .includes(programSearch.trim().toLowerCase())

    const isBasicTraining = eligibility.toLowerCase().includes('basic training')
    const matchesEligibility =
      eligibilityFilter === 'all' ||
      (eligibilityFilter === 'basic_training' && isBasicTraining) ||
      (eligibilityFilter === 'all_courses' && eligibility.toLowerCase().includes('all courses'))

    return matchesQuery && matchesEligibility
  })

  const selectedProgram = programs.find((p) => p.id === formData.programId)
  const baseFee = INTERNSHIP_FEE_INR
  const discountAmount = appliedCoupon?.discountAmount ?? 0
  const finalPayable = appliedCoupon ? appliedCoupon.finalAmount : baseFee
  const isFreeViaCoupon = finalPayable === 0

  const handleCopyUpi = () => {
    if (!activeQr?.upi_id) return
    navigator.clipboard.writeText(activeQr.upi_id)
    setCopiedUpi(true)
    setTimeout(() => setCopiedUpi(false), 2000)
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0]
      if (file.size > 10 * 1024 * 1024) {
        setErrorMessage('Resume file size must be less than 10MB')
        return
      }
      setResumeFile(file)
      setErrorMessage(null)
    }
  }

  const handleApplyCoupon = async () => {
    const code = couponInput.trim().toUpperCase()
    if (!code) {
      setCouponError('Enter a coupon code first.')
      return
    }

    setApplyingCoupon(true)
    setCouponError(null)
    setErrorMessage(null)
    try {
      const validated = await validateCouponCode(code)
      setAppliedCoupon(validated)
      setCouponInput(validated.code)
    } catch (err: any) {
      setAppliedCoupon(null)
      setCouponError(err?.message || 'Coupon code is invalid or inactive.')
    } finally {
      setApplyingCoupon(false)
    }
  }

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null)
    setCouponInput('')
    setCouponError(null)
  }

  const resolveEffectiveProgramId = async () => {
    let effectiveProgramId = formData.programId
    if (!effectiveProgramId) {
      const { data: existing } = await crmSupabase.from('programs').select('id').limit(1).maybeSingle()
      if (existing?.id) {
        effectiveProgramId = existing.id
      } else if (programs[0]?.id) {
        effectiveProgramId = programs[0].id
      } else {
        throw new Error('Please select an internship program to apply for.')
      }
    }
    return effectiveProgramId
  }

  const handleContinueToCheckout = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)

    try {
      if (!formData.applicantName.trim()) {
        throw new Error('Please fill in your full name.')
      }

      const phoneDigits = formData.phone.replace(/\D/g, '')
      if (!phoneDigits || phoneDigits.length < 10) {
        throw new Error('Please enter a valid 10-digit registered WhatsApp / Mobile number (primary contact for all updates).')
      }

      await resolveEffectiveProgramId()
      setStep('checkout')
      if (typeof window !== 'undefined') {
        requestAnimationFrame(() => {
          stepHeadingRef.current?.focus()
          stepHeadingRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        })
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Please complete your track selection and contact details first.')
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    if (step === 'details') {
      await handleContinueToCheckout(e)
      return
    }

    e.preventDefault()
    setIsSubmitting(true)
    setErrorMessage(null)

    try {
      if (!formData.applicantName.trim()) {
        throw new Error('Please fill in your full name.')
      }

      const phoneDigits = formData.phone.replace(/\D/g, '')
      if (!phoneDigits || phoneDigits.length < 10) {
        throw new Error('Please enter a valid 10-digit registered WhatsApp / Mobile number (primary contact for all updates).')
      }

      const cleanedUtr = formData.utrNumber.trim().toUpperCase()
      if (!isFreeViaCoupon && (!cleanedUtr || cleanedUtr.length < 6)) {
        throw new Error(
          `Please complete the ₹${finalPayable} INR QR payment and enter your valid Transaction / UTR Number (minimum 6 characters).`
        )
      }

      const effectiveProgramId = await resolveEffectiveProgramId()

      const result = await submitApplicationCheckout({
        programId: effectiveProgramId,
        programTitle: selectedProgram?.title || null,
        applicantName: formData.applicantName.trim(),
        phone: formData.phone.trim(),
        email: formData.email.trim() || null,
        coverLetter: formData.coverLetter.trim() || null,
        resumeFile,
        utrNumber: isFreeViaCoupon ? '' : cleanedUtr,
        qrCodeId: isFreeViaCoupon ? null : activeQr?.id || null,
        couponCode: appliedCoupon?.code || null,
      })

      setSubmittedSummary(result.application)
      setSubmittedUtr(result.application.utrNumber)
      setProvisionedCreds(result.credentials || null)

      if (
        result.credentials?.deliveryMode === 'wa_link' &&
        result.credentials.whatsappUrl &&
        typeof window !== 'undefined'
      ) {
        try {
          window.open(result.credentials.whatsappUrl, '_blank', 'noopener,noreferrer')
        } catch {
          // Popup blockers fall back gracefully to the prominent WhatsApp CTA button on screen
        }
      }

      setSubmitSuccess(true)
    } catch (err: any) {
      console.error('Submission failed:', err)
      setErrorMessage(err.message || 'Failed to submit application. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="min-h-screen bg-[#050506] font-sans text-[#f7f5ff] selection:bg-[#7727ff]">
      {/* Top Navbar */}
      <header className="mx-auto flex h-20 max-w-5xl items-center justify-between px-4 sm:h-24 sm:px-6">
        <a href="/" aria-label="DS Softwares home" className="inline-flex items-center">
          <BrandLogo size="sm" priority wordmarkClassName="text-xl sm:text-2xl" />
        </a>
        <a
          href="/"
          className="inline-flex items-center gap-2 text-xs font-bold text-[#aaa6b5] transition-colors hover:text-[#f7f5ff] sm:text-sm"
        >
          <ArrowLeft size={16} /> Back to Home
        </a>
      </header>

      {/* Main Container */}
      <div className="relative mx-auto max-w-5xl px-4 pb-24 pt-2 sm:px-6 sm:pt-4">
        {/* Ambient Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-0 h-96 w-4/5 -translate-x-1/2 bg-[radial-gradient(ellipse_at_center,#7727ff45,transparent_70%)] blur-3xl"
        />

        {/* HEADER HERO: BENEFITS + ₹100 INR COST FIRST */}
        <section className="relative text-center">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#7727ff55] bg-[#7727ff15] px-4 py-1.5 text-xs font-bold uppercase tracking-[0.18em] text-[#b58cff]">
              <GraduationCap size={14} className="text-[#a77aff]" /> Internship Program 2026
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-4 py-1.5 text-xs font-black uppercase tracking-wider text-emerald-300 shadow-[0_0_20px_#10b98133]">
              Flat Fee: ₹{INTERNSHIP_FEE_INR} INR · All Internships
            </span>
          </div>

          <h1 id={formHeadingId} className="mt-5 text-balance text-3xl font-black tracking-tight sm:text-4xl lg:text-5xl">
            Build Real Skills.{' '}
            <span className="bg-gradient-to-r from-[#a77aff] via-[#f7f5ff] to-[#7727ff] bg-clip-text text-transparent">
              Earn Certified Experience.
            </span>
          </h1>

          <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-[#c2becb] sm:text-base">
            Every internship track costs a flat <strong className="text-emerald-300">₹{INTERNSHIP_FEE_INR} INR</strong>{' '}
            (or less with a valid coupon code at checkout) and includes end-to-end practical skill training, official
            documentation, verifiable QR credentials, and performance incentives.
          </p>

          {/* Header Benefits & Pricing Strip */}
          <div className="mt-8 rounded-3xl border border-[#3a3545] bg-[#111015]/95 p-5 sm:p-6 shadow-2xl text-left">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#252230] pb-4 mb-5">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#a77aff]">
                  What You Get in Every Internship Track
                </p>
                <p className="mt-0.5 text-xs text-[#aaa6b5]">
                  Fill your track &amp; details first — apply any coupon code at checkout before making payment.
                </p>
              </div>
              <div className="shrink-0 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2 text-center sm:text-right">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                  All Tracks Registration Fee
                </span>
                <span className="text-2xl font-black text-white">
                  ₹{INTERNSHIP_FEE_INR} <span className="text-xs font-bold text-emerald-300">INR</span>
                </span>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {INTERNSHIP_BENEFITS.map((item) => {
                const Icon = item.icon
                return (
                  <div
                    key={item.title}
                    className="rounded-2xl border border-[#272332] bg-[#16141d] p-4 flex flex-col gap-2"
                  >
                    <div className="flex size-9 items-center justify-center rounded-xl border border-[#7727ff]/35 bg-[#7727ff]/15 text-[#b58cff]">
                      <Icon size={17} />
                    </div>
                    <h2 className="text-xs font-bold text-white">{item.title}</h2>
                    <p className="text-[11px] leading-relaxed text-[#9e9aae]">{item.subtitle}</p>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {/* FOLLOWED BY INTERNSHIPS & FORM */}
        <div className="relative mt-8 rounded-3xl border border-[#3f3b49] bg-[#111013]/90 p-6 shadow-2xl backdrop-blur-xl sm:p-10">
          {submitSuccess ? (
            <div className="py-10 text-center" role="status" aria-live="polite">
              <div className="mx-auto flex size-16 items-center justify-center rounded-2xl border border-[#22c55e]/30 bg-[#22c55e]/15 text-[#22c55e] shadow-[0_0_30px_#22c55e33]">
                <CheckCircle2 size={32} />
              </div>

              <h2 className="mt-6 text-2xl font-black text-white sm:text-3xl">
                {submittedSummary?.payableAmount === 0
                  ? 'Free Registration Confirmed!'
                  : 'Application & Payment Recorded!'}
              </h2>
              <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-[#aaa6b5]">
                Thank you for applying for{' '}
                <strong className="text-white">
                  {submittedSummary?.programTitle || selectedProgram?.title || 'our internship program'}
                </strong>
                , <strong className="text-white">{formData.applicantName}</strong>.{' '}
                {submittedSummary?.payableAmount === 0 ? (
                  <>
                    Your <strong className="text-emerald-300">100% coupon waiver</strong> has verified your
                    registration automatically.
                  </>
                ) : (
                  <>
                    Your{' '}
                    <strong className="text-white">
                      ₹{submittedSummary?.payableAmount ?? finalPayable} INR
                    </strong>{' '}
                    payment reference has been submitted to our admin team.
                  </>
                )}
              </p>

              <div className="mx-auto mt-6 max-w-md rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 text-left text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[#c2becb]">Registered WhatsApp / Mobile:</span>
                  <strong className="text-emerald-300 font-bold">{formData.phone}</strong>
                </div>
                {submittedSummary?.couponCode && (
                  <div className="flex items-center justify-between">
                    <span className="text-[#c2becb]">Coupon Applied:</span>
                    <span className="inline-flex items-center gap-1 rounded-md border border-[#7727ff]/40 bg-[#7727ff]/20 px-2 py-0.5 font-mono text-[11px] font-bold text-[#d0b8ff]">
                      <Tag size={11} /> {submittedSummary.couponCode} (-₹{submittedSummary.discountAmount})
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-[#c2becb]">Amount Paid:</span>
                  <strong className="text-white font-bold">
                    ₹{submittedSummary?.payableAmount ?? finalPayable} INR
                  </strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#c2becb]">Transaction / Reference:</span>
                  <code className="font-mono font-bold text-[#c8b4ff]">{submittedUtr}</code>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#c2becb]">Payment Status:</span>
                  {submittedSummary?.paymentStatus === 'success' ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold uppercase text-emerald-300">
                      <CheckCircle2 size={11} /> Success (Verified)
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold uppercase text-amber-300">
                      <Clock size={11} className="animate-pulse" /> Verifying
                    </span>
                  )}
                </div>
                <p className="pt-1.5 text-[11px] text-amber-200/90 border-t border-amber-500/20 leading-relaxed">
                  {submittedSummary?.paymentStatus === 'success'
                    ? 'Your spot is confirmed! '
                    : 'Admin will verify your UTR shortly and mark the payment status as Success. '}
                  All payment, offer, LOR/LOC, and internship updates will be sent exclusively to your registered
                  WhatsApp / mobile number <strong className="text-white">{formData.phone}</strong> only.
                </p>
              </div>

              {provisionedCreds && (
                <div className="mx-auto mt-5 max-w-md rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-left text-xs space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider text-emerald-300">
                      <KeyRound size={14} /> Instant Intern Portal Credentials
                    </span>
                    <span className="rounded-full border border-emerald-500/40 bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                      {provisionedCreds.deliveryMode === 'api_sent'
                        ? 'Auto-Sent to WhatsApp'
                        : 'WhatsApp Ready'}
                    </span>
                  </div>

                  <div className="space-y-2 rounded-xl border border-emerald-500/25 bg-[#0e1513] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#c2becb]">Login ID (Mobile):</span>
                      <div className="flex items-center gap-1.5">
                        <code className="font-mono font-bold text-emerald-300">
                          {provisionedCreds.loginId}
                        </code>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(provisionedCreds.loginId)
                            setCopiedCredField('id')
                            setTimeout(() => setCopiedCredField(null), 2000)
                          }}
                          className="rounded p-1 text-[#aaa6b5] hover:bg-white/10 hover:text-white"
                          title="Copy Login ID"
                        >
                          {copiedCredField === 'id' ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                        </button>
                      </div>
                    </div>

                    {provisionedCreds.portalPassword ? (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#c2becb]">Portal Password:</span>
                        <div className="flex items-center gap-1.5">
                          <code className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono font-black text-white">
                            {provisionedCreds.portalPassword}
                          </code>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(provisionedCreds.portalPassword || '')
                              setCopiedCredField('password')
                              setTimeout(() => setCopiedCredField(null), 2000)
                            }}
                            className="rounded p-1 text-[#aaa6b5] hover:bg-white/10 hover:text-white"
                            title="Copy Password"
                          >
                            {copiedCredField === 'password' ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-[11px] text-emerald-200/90">
                        Your mobile number is already registered on the Intern Portal. Sign in with your existing password or ask Admin to reset on WhatsApp.
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {provisionedCreds.whatsappUrl && (
                      <a
                        href={provisionedCreds.whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 transition-colors"
                      >
                        <MessageCircle size={14} /> Send ID &amp; Password on WhatsApp
                      </a>
                    )}
                    <a
                      href="/portal"
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#7727ff]/45 bg-[#7727ff]/20 px-3.5 py-2.5 text-xs font-bold text-[#d0b8ff] hover:bg-[#7727ff]/30 transition-colors"
                    >
                      <ExternalLink size={13} /> Open Intern Portal
                    </a>
                  </div>
                </div>
              )}

              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSubmitSuccess(false)
                    setSubmittedUtr('')
                    setSubmittedSummary(null)
                    setProvisionedCreds(null)
                    setStep('details')
                    setAppliedCoupon(null)
                    setCouponInput('')
                    setCouponError(null)
                    setFormData({
                      applicantName: '',
                      email: '',
                      phone: '',
                      programId: programs[0]?.id || '',
                      coverLetter: '',
                      utrNumber: '',
                    })
                    setResumeFile(null)
                  }}
                  className="rounded-xl border border-[#3f3b49] bg-[#1a1722] px-5 py-2.5 text-xs font-bold text-[#f7f5ff] transition-all hover:bg-[#252230]"
                >
                  Submit Another Application
                </button>
                <a
                  href="/"
                  className="rounded-xl bg-[#6417ed] px-6 py-2.5 text-xs font-bold text-white transition-all hover:bg-[#7727ff]"
                >
                  Return to Home
                </a>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} method="POST" aria-labelledby={formHeadingId} className="space-y-8">
              {/* 2-Step Application Progress Indicator */}
              <nav aria-label="Application Steps">
                <ol className="grid grid-cols-2 gap-3 rounded-2xl border border-[#2a2536] bg-[#16141d] p-2">
                  <li>
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMessage(null)
                        setStep('details')
                      }}
                      aria-current={step === 'details' ? 'step' : undefined}
                      className={`flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-bold transition-colors ${
                        step === 'details'
                          ? 'bg-[#6417ed] text-white shadow-md shadow-[#6417ed]/30'
                          : 'bg-[#1f1b2b] text-emerald-300 hover:bg-[#262135]'
                      }`}
                    >
                      <span className="flex size-5 items-center justify-center rounded-full bg-black/25 text-[11px]">
                        {step === 'checkout' ? <Check size={12} /> : '1'}
                      </span>
                      <span>Track &amp; Details</span>
                    </button>
                  </li>
                  <li>
                    <div
                      aria-current={step === 'checkout' ? 'step' : undefined}
                      className={`flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-bold transition-colors ${
                        step === 'checkout'
                          ? 'bg-[#6417ed] text-white shadow-md shadow-[#6417ed]/30'
                          : 'text-[#8e8a99]'
                      }`}
                    >
                      <span className="flex size-5 items-center justify-center rounded-full bg-black/25 text-[11px]">
                        2
                      </span>
                      <span>Coupon &amp; Payment</span>
                    </div>
                  </li>
                </ol>
              </nav>

              {errorMessage && (
                <div
                  role="alert"
                  aria-live="assertive"
                  className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs font-medium text-rose-300"
                >
                  {errorMessage}
                </div>
              )}

              {step === 'details' ? (
                <>

              {/* STEP 1: INTERNSHIP TRACKS */}
              <fieldset className="space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <legend className="text-xs font-bold uppercase tracking-wider text-[#aaa6b5]">
                    1. Choose Your Internship Track <span aria-hidden="true">*</span>{' '}
                    <span className="ml-1 text-[#a77aff]">({programs.length} Tracks · ₹{INTERNSHIP_FEE_INR} Each)</span>
                  </legend>

                  {/* Search & Eligibility Filter */}
                  <div className="flex flex-wrap items-center gap-2">
                    <search className="relative">
                      <label htmlFor={searchId} className="sr-only">
                        Search internship programs
                      </label>
                      <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#8e8a99]" />
                      <input
                        id={searchId}
                        type="search"
                        value={programSearch}
                        onChange={(e) => setProgramSearch(e.target.value)}
                        placeholder="Search tracks..."
                        autoCorrect="off"
                        spellCheck={false}
                        className="w-44 rounded-lg border border-[#2b2735] bg-[#18161f] py-1.5 pl-8 pr-2.5 text-xs text-white placeholder-[#6e6a7c] focus:border-[#7727ff] focus:outline-none sm:w-48"
                      />
                    </search>

                    <div className="flex items-center gap-1 rounded-lg border border-[#2b2735] bg-[#16141c] p-0.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setEligibilityFilter('all')}
                        className={`rounded-md px-2.5 py-1 font-semibold transition-colors ${
                          eligibilityFilter === 'all' ? 'bg-[#6417ed] text-white' : 'text-[#aaa6b5] hover:text-white'
                        }`}
                      >
                        All
                      </button>
                      <button
                        type="button"
                        onClick={() => setEligibilityFilter('all_courses')}
                        className={`rounded-md px-2.5 py-1 font-semibold transition-colors ${
                          eligibilityFilter === 'all_courses'
                            ? 'bg-[#6417ed] text-white'
                            : 'text-[#aaa6b5] hover:text-white'
                        }`}
                      >
                        All Courses
                      </button>
                      <button
                        type="button"
                        onClick={() => setEligibilityFilter('basic_training')}
                        className={`rounded-md px-2.5 py-1 font-semibold transition-colors ${
                          eligibilityFilter === 'basic_training'
                            ? 'bg-[#6417ed] text-white'
                            : 'text-[#aaa6b5] hover:text-white'
                        }`}
                      >
                        Basic Training
                      </button>
                    </div>
                  </div>
                </div>

                {loadingPrograms ? (
                  <div className="flex h-16 items-center gap-2 rounded-xl border border-[#2b2735] bg-[#18161f] px-4 text-xs text-[#8e8a99]">
                    <Loader2 size={16} className="animate-spin text-[#7727ff]" /> Loading available programs...
                  </div>
                ) : filteredPrograms.length > 0 ? (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {filteredPrograms.map((prog) => {
                      const isSelected = formData.programId === prog.id
                      const { eligibility, summary } = parseProgramDetails(prog.description)
                      const hasBasicTraining = eligibility.toLowerCase().includes('basic training')

                      return (
                        <label
                          key={prog.id}
                          className={`group relative flex cursor-pointer flex-col justify-between rounded-2xl border-2 p-4 text-left transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#9a5cff] ${
                            isSelected
                              ? 'border-[#7727ff] bg-[#6417ed]/20 shadow-[0_0_20px_#7727ff33]'
                              : 'border-[#2b2735] bg-[#16141c] hover:border-[#4b445e]'
                          }`}
                        >
                          <input
                            type="radio"
                            name="programId"
                            value={prog.id}
                            checked={isSelected}
                            onChange={() => setFormData({ ...formData, programId: prog.id })}
                            className="sr-only"
                          />

                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-[11px] font-bold uppercase tracking-wide text-[#a77aff]">
                                {prog.department || 'Internship'}
                              </span>
                              <span
                                aria-hidden="true"
                                className={`flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                                  isSelected
                                    ? 'border-[#7727ff] bg-[#7727ff] text-white'
                                    : 'border-[#3f3b49] bg-[#111013] text-transparent'
                                }`}
                              >
                                <Check size={12} strokeWidth={3} />
                              </span>
                            </div>

                            <h3 className="mt-1.5 text-sm font-bold leading-snug text-white">{prog.title}</h3>

                            {summary && (
                              <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#aaa6b5]">{summary}</p>
                            )}
                          </div>

                          <div className="mt-3 pt-2 border-t border-[#252230]/80 flex items-center justify-between gap-2">
                            <span
                              className={`inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                                hasBasicTraining
                                  ? 'border border-amber-500/30 bg-amber-500/10 text-amber-300'
                                  : 'border border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                              }`}
                            >
                              {eligibility}
                            </span>
                            <span className="text-[11px] font-black text-white bg-[#231f2e] px-2 py-0.5 rounded-md">
                              ₹{INTERNSHIP_FEE_INR} INR
                            </span>
                          </div>
                        </label>
                      )
                    })}
                  </div>
                ) : (
                  <div className="rounded-xl border border-[#2b2735] bg-[#16141c] p-5 text-center text-xs text-[#aaa6b5]">
                    No internship programs match &ldquo;{programSearch}&rdquo;.{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setProgramSearch('')
                        setEligibilityFilter('all')
                      }}
                      className="font-bold text-[#a77aff] underline hover:text-white"
                    >
                      Show all {programs.length} tracks
                    </button>
                  </div>
                )}
              </fieldset>

              {/* STEP 2: CANDIDATE DETAILS (WHATSAPP / MOBILE PRIMARY) */}
              <div className="border-t border-[#272332] pt-6 space-y-5">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#aaa6b5]">
                    2. Fill Candidate Details
                  </p>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-300">
                    <MessageCircle size={12} /> All updates are sent to your WhatsApp / Mobile number only
                  </span>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor={nameId} className="mb-2 block text-xs font-bold uppercase tracking-wider text-[#aaa6b5]">
                      Full Name <span aria-hidden="true">*</span>
                    </label>
                    <input
                      id={nameId}
                      name="applicantName"
                      type="text"
                      required
                      autoComplete="name"
                      enterKeyHint="next"
                      value={formData.applicantName}
                      onChange={(e) => setFormData({ ...formData, applicantName: e.target.value })}
                      placeholder="e.g. Rahul Sharma"
                      className="w-full rounded-xl border border-[#2b2735] bg-[#18161f] px-4 py-3 text-base sm:text-sm text-white placeholder-[#605d6a] transition-all focus:border-[#7727ff] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor={phoneId} className="mb-2 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-emerald-300">
                      <span className="inline-flex items-center gap-1.5">
                        <Phone size={12} /> Registered WhatsApp / Mobile Number <span aria-hidden="true">*</span>
                      </span>
                      <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                        PRIMARY
                      </span>
                    </label>
                    <input
                      id={phoneId}
                      name="phone"
                      type="tel"
                      required
                      autoComplete="tel"
                      inputMode="tel"
                      enterKeyHint="next"
                      aria-describedby={phoneHelpId}
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="+91 98765 43210"
                      className="w-full rounded-xl border-2 border-emerald-500/40 bg-[#18161f] px-4 py-3 text-base sm:text-sm font-semibold text-white placeholder-[#605d6a] transition-all focus:border-emerald-400 focus:outline-none"
                    />
                    <p id={phoneHelpId} className="mt-1.5 text-[11px] text-emerald-300/90">
                      Mandatory — all payment status, offer letters, LOR/LOC &amp; skill training updates go exclusively to this WhatsApp / mobile number.
                    </p>
                  </div>
                </div>

                <div>
                  <label htmlFor={emailId} className="mb-2 block text-xs font-bold uppercase tracking-wider text-[#aaa6b5]">
                    Email Address <span className="text-[#8e8a99] font-normal">(Optional backup only)</span>
                  </label>
                  <input
                    id={emailId}
                    name="email"
                    type="email"
                    autoComplete="email"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    enterKeyHint="next"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="you@example.com (optional — updates go via WhatsApp)"
                    className="w-full rounded-xl border border-[#2b2735] bg-[#18161f] px-4 py-3 text-base sm:text-sm text-white placeholder-[#605d6a] transition-all focus:border-[#7727ff] focus:outline-none"
                  />
                </div>

                {/* Resume Upload */}
                <div>
                  <label htmlFor={resumeId} className="mb-2 block text-xs font-bold uppercase tracking-wider text-[#aaa6b5]">
                    Resume / CV (PDF, DOCX, JPG, PNG)
                  </label>
                  <div className="relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#3a3545] bg-[#16141c] p-5 transition-all hover:border-[#7727ff88] focus-within:border-[#7727ff]">
                    <input
                      id={resumeId}
                      name="resume"
                      type="file"
                      accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                      aria-describedby={resumeHelpId}
                      onChange={handleFileChange}
                      className="absolute inset-0 cursor-pointer opacity-0"
                    />
                    <UploadCloud size={26} className="text-[#a77aff]" />
                    <p className="mt-2 text-xs font-bold text-white">
                      {resumeFile ? resumeFile.name : 'Click or drag your resume to upload'}
                    </p>
                    <p id={resumeHelpId} className="mt-1 text-[11px] text-[#8e8a99]">
                      PDF, DOCX, JPG, or PNG up to 10MB (optional for beginner tracks)
                    </p>

                    {resumeFile && (
                      <div className="relative z-10 mt-3 flex items-center gap-2 rounded-lg bg-[#252230] px-3 py-1.5 text-xs text-[#d0ccda]">
                        <Paperclip size={13} className="text-[#a77aff]" />
                        <span className="truncate max-w-[200px]">{resumeFile.name}</span>
                        <button
                          type="button"
                          aria-label="Remove uploaded resume"
                          onClick={(e) => {
                            e.stopPropagation()
                            setResumeFile(null)
                          }}
                          className="ml-1 text-[#aaa6b5] hover:text-white"
                        >
                          <X size={13} />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Cover Letter / Notes */}
                <div>
                  <label htmlFor={coverLetterId} className="mb-2 block text-xs font-bold uppercase tracking-wider text-[#aaa6b5]">
                    Brief Intro &amp; Goals
                  </label>
                  <textarea
                    id={coverLetterId}
                    name="coverLetter"
                    rows={3}
                    value={formData.coverLetter}
                    onChange={(e) => setFormData({ ...formData, coverLetter: e.target.value })}
                    placeholder="Tell us about your course, interests, or what skills you want to build..."
                    className="w-full rounded-xl border border-[#2b2735] bg-[#18161f] px-4 py-3 text-base sm:text-sm text-white placeholder-[#605d6a] transition-all focus:border-[#7727ff] focus:outline-none"
                  />
                </div>
              </div>

              {/* Step 1 Action: Proceed to Checkout (Payment stays hidden until Step 2) */}
              <div className="border-t border-[#272332] pt-6">
                <div className="flex flex-col gap-4 rounded-2xl border border-[#7727ff]/30 bg-[#171324]/70 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="text-xs text-[#c2becb]">
                    <p className="font-bold text-white flex items-center gap-1.5">
                      <Tag size={14} className="text-[#b58cff]" /> Next: Apply Coupon Code &amp; Complete Payment
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#9e9aae]">
                      Standard fee is ₹{INTERNSHIP_FEE_INR} INR. Have a discount coupon? Enter it on the next step before paying.
                    </p>
                  </div>
                  <button
                    type="submit"
                    className="group inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#6417ed] px-6 py-3 text-sm font-bold text-white shadow-[0_0_25px_#7727ff55] transition-all hover:bg-[#7727ff] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a5cff]"
                  >
                    Continue to Coupon &amp; Payment
                    <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" />
                  </button>
                </div>
              </div>
                </>
              ) : (
                <div className="space-y-6">
                  {/* Step 2 Heading + Edit Details */}
                  <div
                    ref={stepHeadingRef}
                    tabIndex={-1}
                    className="flex flex-col gap-3 border-b border-[#272332] pb-5 focus:outline-none sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#b58cff]">
                        Step 2 of 2 • Checkout Summary
                      </span>
                      <h2 className="mt-1 text-lg font-black text-white sm:text-xl">
                        Apply Coupon &amp; Complete Registration Fee
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMessage(null)
                        setStep('details')
                      }}
                      className="inline-flex min-h-10 items-center gap-1.5 self-start rounded-xl border border-[#3f3b49] bg-[#1a1722] px-4 py-2 text-xs font-bold text-[#f7f5ff] transition-colors hover:bg-[#252230]"
                    >
                      <ArrowLeft size={14} /> Edit Track &amp; Details
                    </button>
                  </div>

                  {/* Compact Application Review Card */}
                  <div className="grid gap-3 rounded-2xl border border-[#2b2735] bg-[#15131c] p-4 text-xs sm:grid-cols-3">
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-[#8e8a99]">
                        Selected Track
                      </span>
                      <p className="mt-0.5 font-bold text-[#b58cff]">
                        {selectedProgram?.title || 'Internship Track'}
                      </p>
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-[#8e8a99]">
                        Candidate Name
                      </span>
                      <p className="mt-0.5 font-semibold text-white">{formData.applicantName}</p>
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-[#8e8a99]">
                        WhatsApp / Mobile
                      </span>
                      <p className="mt-0.5 font-mono font-bold text-emerald-300">{formData.phone}</p>
                    </div>
                  </div>

                  {/* Coupon Code Section & Live Fee Breakdown */}
                  <div className="grid gap-5 lg:grid-cols-12">
                    <div className="lg:col-span-7 rounded-2xl border border-[#322d40] bg-[#16141e] p-5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor={couponInputId}
                          className="text-xs font-bold uppercase tracking-wider text-[#f7f5ff] flex items-center gap-1.5"
                        >
                          <Tag size={14} className="text-[#a77aff]" /> Coupon / Discount Code (Optional)
                        </label>
                        {appliedCoupon && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
                            <Check size={11} /> {appliedCoupon.code} Applied
                          </span>
                        )}
                      </div>

                      <div className="flex flex-col gap-2 sm:flex-row">
                        <input
                          id={couponInputId}
                          name="couponCode"
                          type="text"
                          value={couponInput}
                          disabled={Boolean(appliedCoupon) || applyingCoupon}
                          onChange={(e) => {
                            setCouponInput(e.target.value.toUpperCase())
                            if (couponError) setCouponError(null)
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.nativeEvent.isComposing && !appliedCoupon) {
                              e.preventDefault()
                              handleApplyCoupon()
                            }
                          }}
                          autoCorrect="off"
                          autoCapitalize="characters"
                          spellCheck={false}
                          aria-invalid={Boolean(couponError)}
                          aria-describedby={couponHelpId}
                          placeholder="e.g. SAVE50 or CAMPUS100"
                          className="flex-1 rounded-xl border border-[#3a3545] bg-[#100f15] px-4 py-3 font-mono text-base sm:text-sm font-bold uppercase tracking-wider text-white placeholder-[#605d6a] focus:border-[#7727ff] focus:outline-none disabled:opacity-65"
                        />

                        {appliedCoupon ? (
                          <button
                            type="button"
                            onClick={handleRemoveCoupon}
                            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-5 py-2.5 text-xs font-bold text-rose-200 hover:bg-rose-500/25"
                          >
                            <X size={14} /> Remove
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={applyingCoupon || !couponInput.trim()}
                            onClick={handleApplyCoupon}
                            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-[#7727ff]/50 bg-[#7727ff]/25 px-5 py-2.5 text-xs font-bold text-white hover:bg-[#7727ff]/40 disabled:opacity-50"
                          >
                            {applyingCoupon ? (
                              <>
                                <Loader2 size={14} className="animate-spin" /> Checking...
                              </>
                            ) : (
                              'Apply Coupon'
                            )}
                          </button>
                        )}
                      </div>

                      {couponError ? (
                        <p role="alert" className="text-xs font-medium text-rose-300">
                          {couponError}
                        </p>
                      ) : appliedCoupon ? (
                        <p role="status" className="text-xs font-medium text-emerald-300">
                          Discount applied!{' '}
                          {appliedCoupon.discountType === 'percent'
                            ? `${appliedCoupon.discountValue}% off`
                            : `Flat ₹${appliedCoupon.discountValue} off`}
                          {appliedCoupon.description ? ` — ${appliedCoupon.description}` : ''}
                        </p>
                      ) : (
                        <p id={couponHelpId} className="text-[11px] text-[#8e8a99]">
                          Enter an active coupon code from DS Softwares Agency to reduce your ₹{INTERNSHIP_FEE_INR} registration fee.
                        </p>
                      )}
                    </div>

                    {/* Fee Summary Card */}
                    <div className="lg:col-span-5 rounded-2xl border border-[#322d40] bg-[#16141e] p-5 space-y-2.5 text-xs">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#aaa6b5]">
                        Fee Breakdown
                      </p>
                      <div className="flex items-center justify-between text-[#c2becb]">
                        <span>Standard Internship Fee</span>
                        <span className="font-semibold text-white">₹{baseFee} INR</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#c2becb]">
                          Coupon Discount {appliedCoupon ? `(${appliedCoupon.code})` : ''}
                        </span>
                        <span className={discountAmount > 0 ? 'font-bold text-emerald-400' : 'text-[#6e6a7c]'}>
                          {discountAmount > 0 ? `-₹${discountAmount} INR` : '₹0 INR'}
                        </span>
                      </div>
                      <div className="border-t border-[#292536] pt-2.5 flex items-center justify-between">
                        <span className="text-sm font-bold text-white">Final Payable Amount</span>
                        <div className="text-right">
                          {discountAmount > 0 && (
                            <span className="mr-2 text-xs text-[#8e8a99] line-through">₹{baseFee}</span>
                          )}
                          <span className="text-xl font-black text-emerald-300">
                            ₹{finalPayable} <span className="text-xs font-bold">INR</span>
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* CONDITIONAL PAYMENT SECTION: ONLY SHOWN IF FINAL PAYABLE > 0 */}
                  {isFreeViaCoupon ? (
                    <div
                      role="status"
                      aria-live="polite"
                      className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-5 sm:p-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex items-start gap-3">
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300">
                          <CheckCircle2 size={20} />
                        </div>
                        <div>
                          <h3 className="text-sm font-black text-emerald-300">
                            100% Fee Waived via Coupon {appliedCoupon?.code} — Payable ₹0 INR
                          </h3>
                          <p className="mt-1 text-xs text-emerald-100/80">
                            No UPI QR scan or UTR transaction is required. Click below to complete your instant free
                            registration and receive your portal login ID &amp; password on WhatsApp.
                          </p>
                        </div>
                      </div>
                      <span className="self-start shrink-0 rounded-full border border-emerald-500/40 bg-emerald-500/20 px-3 py-1 text-xs font-black text-emerald-300">
                        FREE WAIVER
                      </span>
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-[#7727ff]/40 bg-gradient-to-br from-[#171324] via-[#13121a] to-[#111015] p-5 sm:p-6 space-y-5">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <span className="text-xs font-bold uppercase tracking-wider text-[#b58cff] flex items-center gap-1.5">
                            <QrCode size={15} /> Pay ₹{finalPayable} INR &amp; Enter Transaction / UTR Number
                          </span>
                          <p className="mt-1 text-xs text-[#aaa6b5]">
                            Scan the active agency QR code using Google Pay, PhonePe, Paytm, or any UPI app and enter your UTR below.
                          </p>
                        </div>
                        <span className="self-start shrink-0 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-3 py-1.5 text-sm font-black text-emerald-300">
                          Payable: ₹{finalPayable} INR
                        </span>
                      </div>

                      <div className="grid gap-6 md:grid-cols-12 items-center">
                        {/* Active QR Code Box */}
                        <div className="md:col-span-5 flex flex-col items-center rounded-2xl border border-[#2e293d] bg-[#0d0c12] p-4 text-center">
                          {loadingQr ? (
                            <div className="flex h-48 w-48 items-center justify-center text-xs text-[#8e8a99]">
                              <Loader2 size={22} className="animate-spin text-[#7727ff]" />
                            </div>
                          ) : activeQr?.image_url ? (
                            <>
                              <div className="rounded-xl bg-white p-2.5 shadow-xl">
                                <img
                                  src={activeQr.image_url}
                                  alt={activeQr.label}
                                  className="size-44 object-contain"
                                />
                              </div>
                              <p className="mt-3 text-xs font-bold text-white">{activeQr.label}</p>
                              {activeQr.upi_id && (
                                <div className="mt-1.5 flex items-center gap-1.5 rounded-lg border border-[#2b2735] bg-[#16141c] px-2.5 py-1">
                                  <code className="text-[11px] font-mono text-[#c8b4ff]">{activeQr.upi_id}</code>
                                  <button
                                    type="button"
                                    onClick={handleCopyUpi}
                                    aria-label="Copy UPI ID"
                                    className="text-[#aaa6b5] hover:text-white"
                                  >
                                    {copiedUpi ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                                  </button>
                                </div>
                              )}
                            </>
                          ) : (
                            <div className="py-10 text-xs text-amber-300">
                              No active payment QR code configured yet. Please contact the admin or check back shortly.
                            </div>
                          )}
                        </div>

                        {/* UTR Input + Instructions */}
                        <div className="md:col-span-7 space-y-4">
                          <div className="rounded-xl border border-[#272332] bg-[#14121c] p-3.5 text-xs text-[#c2becb] space-y-1.5">
                            <p className="font-bold text-white">Selected Track Summary:</p>
                            <p>
                              Track:{' '}
                              <strong className="text-[#b58cff]">
                                {selectedProgram?.title || 'Internship Track'}
                              </strong>
                            </p>
                            <p>
                              Includes:{' '}
                              <span className="text-[#aaa6b5]">
                                LOR Certificate, LOC Certificate, Skill Training, Verifiable Certificates &amp; Incentives
                              </span>
                            </p>
                          </div>

                          <div>
                            <label htmlFor={utrId} className="mb-2 block text-xs font-bold uppercase tracking-wider text-[#f7f5ff]">
                              Transaction / UTR Number <span aria-hidden="true">*</span>
                            </label>
                            <input
                              id={utrId}
                              name="utrNumber"
                              type="text"
                              required={!isFreeViaCoupon}
                              minLength={6}
                              autoCorrect="off"
                              autoCapitalize="characters"
                              spellCheck={false}
                              enterKeyHint="done"
                              aria-describedby={utrHelpId}
                              value={formData.utrNumber}
                              onChange={(e) => setFormData({ ...formData, utrNumber: e.target.value.toUpperCase() })}
                              placeholder="e.g. 433918274651"
                              className="w-full rounded-xl border border-[#3a3545] bg-[#18161f] px-4 py-3 font-mono text-base sm:text-sm font-bold tracking-wider text-white placeholder-[#605d6a] transition-all focus:border-[#7727ff] focus:outline-none"
                            />
                            <p id={utrHelpId} className="mt-1.5 text-[11px] text-[#9e9aae]">
                              Enter the 12-digit UPI Ref / UTR / Transaction ID for your ₹{finalPayable} INR payment. Status
                              starts as <strong className="text-amber-300">Verifying</strong> until confirmed by admin.
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Step 2 Submit Row */}
                  <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMessage(null)
                        setStep('details')
                      }}
                      className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[#3f3b49] bg-[#1a1722] px-6 py-3 text-sm font-bold text-[#f7f5ff] hover:bg-[#252230]"
                    >
                      <ArrowLeft size={16} /> Back
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="group inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#6417ed] py-3.5 px-6 text-sm font-bold text-white shadow-[0_0_25px_#7727ff55] transition-all hover:bg-[#7727ff] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a5cff] disabled:opacity-50"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 size={18} className="animate-spin" /> Submitting Application...
                        </>
                      ) : isFreeViaCoupon ? (
                        <>
                          Complete Free Registration (₹0 INR){' '}
                          <CheckCircle2 size={16} />
                        </>
                      ) : (
                        <>
                          Submit Application &amp; Pay ₹{finalPayable} INR{' '}
                          <Send size={16} className="transition-transform group-hover:translate-x-1" />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </form>
          )}
        </div>
      </div>
    </main>
  )
}
