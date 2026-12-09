'use client'

import React, { useEffect, useId, useState } from 'react'
import Link from 'next/link'
import {
  AlertCircle,
  Banknote,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  KeyRound,
  Loader2,
  MessageCircle,
  Percent,
  Phone,
  Plus,
  Power,
  QrCode,
  RefreshCw,
  Search,
  ShieldCheck,
  Tag,
  Ticket,
  Trash2,
  UploadCloud,
  X,
  XCircle,
} from 'lucide-react'
import {
  INTERNSHIP_FEE_INR,
  CouponCode,
  PaymentQrCode,
  ApplicationPayment,
  ProvisionedInternCredentials,
  adminResetInternCredentials,
  buildPaymentStatusWhatsAppMessage,
  buildWhatsAppUrl,
  createCouponAdmin,
  deleteCouponAdmin,
  fetchCouponsAdmin,
  fetchPaymentQrCodes,
  toggleCouponActiveAdmin,
  uploadAndCreateQrCode,
  activatePaymentQrCode,
  deletePaymentQrCode,
  fetchApplicationPayments,
  verifyApplicationPayment,
} from '@/lib/crm-supabase'
import { useAdmin } from '@/components/admin/AdminContext'
import { WhatsAppCredentialsModal } from '@/components/admin/WhatsAppCredentialsModal'

const paymentStatusBadges: Record<
  'verifying' | 'success' | 'rejected',
  { bg: string; text: string; border: string; label: string }
> = {
  verifying: {
    bg: 'bg-amber-500/15',
    text: 'text-amber-300',
    border: 'border-amber-500/35',
    label: 'Verifying',
  },
  success: {
    bg: 'bg-emerald-500/15',
    text: 'text-emerald-300',
    border: 'border-emerald-500/35',
    label: 'Success',
  },
  rejected: {
    bg: 'bg-rose-500/15',
    text: 'text-rose-300',
    border: 'border-rose-500/35',
    label: 'Rejected',
  },
}

export default function CrmPaymentsPage() {
  const { adminRole, adminName, refreshPendingWhatsApp } = useAdmin()

  const [activeTab, setActiveTab] = useState<'payments' | 'qrcodes' | 'coupons'>('payments')
  const [payments, setPayments] = useState<ApplicationPayment[]>([])
  const [qrCodes, setQrCodes] = useState<PaymentQrCode[]>([])
  const [coupons, setCoupons] = useState<CouponCode[]>([])
  const [loading, setLoading] = useState(true)

  // Filters & Actions
  const [statusFilter, setStatusFilter] = useState<'all' | 'verifying' | 'success' | 'rejected'>('all')
  const [searchTerm, setSearchTerm] = useState('')
  const [copiedUtrId, setCopiedUtrId] = useState<string | null>(null)
  const [copiedCouponId, setCopiedCouponId] = useState<string | null>(null)
  const [verifyingId, setVerifyingId] = useState<string | null>(null)
  const [activatingQrId, setActivatingQrId] = useState<string | null>(null)
  const [togglingCouponId, setTogglingCouponId] = useState<string | null>(null)
  const [deletingCouponId, setDeletingCouponId] = useState<string | null>(null)
  const [sendingCredsPayId, setSendingCredsPayId] = useState<string | null>(null)
  const [credsModal, setCredsModal] = useState<{
    applicantName: string
    credentials: ProvisionedInternCredentials
  } | null>(null)

  // Upload New QR Modal
  const [isQrModalOpen, setIsQrModalOpen] = useState(false)
  const [uploadingQr, setUploadingQr] = useState(false)
  const [qrLabel, setQrLabel] = useState('')
  const [qrUpiId, setQrUpiId] = useState('')
  const [qrFile, setQrFile] = useState<File | null>(null)
  const [activateOnUpload, setActivateOnUpload] = useState(true)
  const [qrError, setQrError] = useState<string | null>(null)

  // Create New Coupon Modal
  const [isCouponModalOpen, setIsCouponModalOpen] = useState(false)
  const [creatingCoupon, setCreatingCoupon] = useState(false)
  const [couponError, setCouponError] = useState<string | null>(null)
  const [newCouponCode, setNewCouponCode] = useState('')
  const [newCouponDescription, setNewCouponDescription] = useState('')
  const [newCouponType, setNewCouponType] = useState<'flat' | 'percent'>('flat')
  const [newCouponValue, setNewCouponValue] = useState('50')
  const [newCouponMaxUses, setNewCouponMaxUses] = useState('')
  const [newCouponExpiresAt, setNewCouponExpiresAt] = useState('')
  const [newCouponActive, setNewCouponActive] = useState(true)

  const qrLabelId = useId()
  const qrUpiInputId = useId()
  const qrFileId = useId()
  const searchInputId = useId()
  const couponCodeId = useId()
  const couponDescId = useId()
  const couponTypeId = useId()
  const couponValueId = useId()
  const couponMaxUsesId = useId()
  const couponExpiryId = useId()
  const qrModalTitleId = useId()
  const couponModalTitleId = useId()

  const loadData = async () => {
    setLoading(true)
    try {
      const [paymentRows, qrRows, couponRows] = await Promise.all([
        fetchApplicationPayments(adminRole),
        fetchPaymentQrCodes(adminRole),
        fetchCouponsAdmin(adminRole).catch(() => [] as CouponCode[]),
      ])
      setPayments(paymentRows)
      setQrCodes(qrRows)
      setCoupons(couponRows)
    } catch (err) {
      console.error('Failed to load payments, QR codes & coupons:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const tabParam = new URLSearchParams(window.location.search).get('tab')
      if (tabParam === 'coupons' || tabParam === 'qrcodes' || tabParam === 'payments') {
        setActiveTab(tabParam)
      }
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [adminRole])

  useEffect(() => {
    if (!isQrModalOpen && !isCouponModalOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsQrModalOpen(false)
        setIsCouponModalOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isQrModalOpen, isCouponModalOpen])

  const activeQr = qrCodes.find((q) => q.is_active) || qrCodes[0] || null

  const handleCopyUtr = (id: string, utr: string) => {
    navigator.clipboard.writeText(utr)
    setCopiedUtrId(id)
    setTimeout(() => setCopiedUtrId(null), 2000)
  }

  const handleCopyCouponCode = (id: string, code: string) => {
    navigator.clipboard.writeText(code)
    setCopiedCouponId(id)
    setTimeout(() => setCopiedCouponId(null), 2000)
  }

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault()
    setCouponError(null)

    const cleanCode = newCouponCode.trim().toUpperCase().replace(/\s+/g, '')
    const numericValue = Number(newCouponValue)
    const maxUsesNum = newCouponMaxUses.trim() ? Number(newCouponMaxUses.trim()) : null

    if (!cleanCode || cleanCode.length < 3) {
      setCouponError('Enter a valid coupon code (minimum 3 characters, no spaces).')
      return
    }
    if (!Number.isFinite(numericValue) || numericValue <= 0) {
      setCouponError('Discount value must be greater than 0.')
      return
    }
    if (newCouponType === 'percent' && numericValue > 100) {
      setCouponError('Percentage discount cannot exceed 100%.')
      return
    }
    if (maxUsesNum !== null && (!Number.isFinite(maxUsesNum) || maxUsesNum < 1)) {
      setCouponError('Max uses limit must be at least 1 (or leave blank for unlimited).')
      return
    }

    setCreatingCoupon(true)
    try {
      await createCouponAdmin(
        {
          code: cleanCode,
          description: newCouponDescription.trim() || undefined,
          discountType: newCouponType,
          discountValue: numericValue,
          maxUses: maxUsesNum ? Math.round(maxUsesNum) : null,
          expiresAt: newCouponExpiresAt ? new Date(`${newCouponExpiresAt}T23:59:59`).toISOString() : null,
          isActive: newCouponActive,
        },
        adminRole
      )

      const refreshed = await fetchCouponsAdmin(adminRole)
      setCoupons(refreshed)
      setIsCouponModalOpen(false)
      setNewCouponCode('')
      setNewCouponDescription('')
      setNewCouponType('flat')
      setNewCouponValue('50')
      setNewCouponMaxUses('')
      setNewCouponExpiresAt('')
      setNewCouponActive(true)
      setActiveTab('coupons')
    } catch (err: any) {
      setCouponError(err?.message || 'Failed to create coupon code.')
    } finally {
      setCreatingCoupon(false)
    }
  }

  const handleToggleCoupon = async (coupon: CouponCode) => {
    const nextState = !coupon.is_active
    setTogglingCouponId(coupon.id)
    try {
      await toggleCouponActiveAdmin(coupon.id, nextState, adminRole)
      setCoupons((prev) =>
        prev.map((c) => (c.id === coupon.id ? { ...c, is_active: nextState } : c))
      )
    } catch (err: any) {
      alert(`Failed to update coupon status: ${err?.message || err}`)
    } finally {
      setTogglingCouponId(null)
    }
  }

  const handleDeleteCoupon = async (coupon: CouponCode) => {
    if (!confirm(`Delete coupon code "${coupon.code}"? Past applications keep their recorded discount history.`)) {
      return
    }
    setDeletingCouponId(coupon.id)
    try {
      await deleteCouponAdmin(coupon.id, adminRole)
      setCoupons((prev) => prev.filter((c) => c.id !== coupon.id))
    } catch (err: any) {
      alert(`Failed to delete coupon: ${err?.message || err}`)
    } finally {
      setDeletingCouponId(null)
    }
  }

  const handleVerifyPayment = async (
    payment: ApplicationPayment,
    nextStatus: 'success' | 'rejected'
  ) => {
    setVerifyingId(payment.id)
    try {
      const updated = await verifyApplicationPayment(
        {
          paymentId: payment.id,
          applicationId: payment.application_id,
          status: nextStatus,
          verifiedBy: adminName || 'Admin',
        },
        adminRole
      )

      setPayments((prev) =>
        prev.map((p) =>
          p.id === payment.id
            ? {
                ...p,
                ...(updated || {}),
                status: nextStatus,
                verified_by: adminName || 'Admin',
                verified_at: new Date().toISOString(),
              }
            : p
        )
      )
      refreshPendingWhatsApp().catch(() => {})
    } catch (err: any) {
      alert(`Failed to update payment status: ${err.message || err}`)
    } finally {
      setVerifyingId(null)
    }
  }

  const handleUploadQr = async (e: React.FormEvent) => {
    e.preventDefault()
    setQrError(null)
    if (!qrLabel.trim() || !qrFile) {
      setQrError('Please enter a QR label and choose a QR code image file.')
      return
    }

    setUploadingQr(true)
    try {
      const created = await uploadAndCreateQrCode(
        {
          label: qrLabel,
          upiId: qrUpiId,
          file: qrFile,
          activateImmediately: activateOnUpload,
        },
        adminRole
      )

      if (created.is_active) {
        setQrCodes((prev) => [
          created,
          ...prev.map((q) => ({ ...q, is_active: false })),
        ])
      } else {
        setQrCodes((prev) => [created, ...prev])
      }

      setIsQrModalOpen(false)
      setQrLabel('')
      setQrUpiId('')
      setQrFile(null)
      setActivateOnUpload(true)
    } catch (err: any) {
      setQrError(err.message || 'Failed to upload QR code image.')
    } finally {
      setUploadingQr(false)
    }
  }

  const handleActivateQr = async (qrId: string) => {
    setActivatingQrId(qrId)
    try {
      const updated = await activatePaymentQrCode(qrId, adminRole)
      setQrCodes((prev) =>
        prev.map((q) => ({
          ...q,
          is_active: q.id === updated.id,
        }))
      )
    } catch (err: any) {
      alert(`Failed to activate QR code: ${err.message || err}`)
    } finally {
      setActivatingQrId(null)
    }
  }

  const handleDeleteQr = async (qr: PaymentQrCode) => {
    if (qr.is_active) {
      alert('Activate another QR code before deleting the currently active QR.')
      return
    }
    if (!confirm(`Delete QR code "${qr.label}"?`)) return
    try {
      await deletePaymentQrCode(qr.id, qr.image_path, adminRole)
      setQrCodes((prev) => prev.filter((q) => q.id !== qr.id))
    } catch (err: any) {
      alert(`Failed to delete QR code: ${err.message || err}`)
    }
  }

  const handleSendCredentialsWhatsApp = async (pay: ApplicationPayment) => {
    setSendingCredsPayId(pay.id)
    try {
      const credentials = await adminResetInternCredentials(pay.application_id, adminRole)
      setCredsModal({ applicantName: pay.applicant_name, credentials })
      refreshPendingWhatsApp().catch(() => {})
    } catch (err: any) {
      alert(`Failed to generate intern credentials: ${err?.message || err}`)
    } finally {
      setSendingCredsPayId(null)
    }
  }

  const getPaymentWhatsAppMessage = (pay: ApplicationPayment) =>
    buildPaymentStatusWhatsAppMessage({
      applicantName: pay.applicant_name,
      amountInr: pay.amount_inr,
      utrNumber: pay.utr_number,
      programTitle: pay.program_title,
      status: pay.status,
    })

  const filteredPayments = payments.filter((p) => {
    const matchesStatus = statusFilter === 'all' || p.status === statusFilter
    const q = searchTerm.trim().toLowerCase()
    const matchesSearch =
      !q ||
      p.utr_number.toLowerCase().includes(q) ||
      p.applicant_name.toLowerCase().includes(q) ||
      (p.applicant_phone || '').toLowerCase().includes(q) ||
      (p.applicant_email || '').toLowerCase().includes(q) ||
      (p.coupon_code || '').toLowerCase().includes(q) ||
      (p.program_title && p.program_title.toLowerCase().includes(q))
    return matchesStatus && matchesSearch
  })

  const verifyingCount = payments.filter((p) => p.status === 'verifying').length
  const successCount = payments.filter((p) => p.status === 'success').length
  const totalCollectedInr = payments
    .filter((p) => p.status === 'success')
    .reduce((acc, p) => acc + Number(p.amount_inr ?? INTERNSHIP_FEE_INR), 0)

  const totalCoupons = coupons.length
  const activeCouponsCount = coupons.filter((c) => c.is_active).length
  const inactiveCouponsCount = coupons.filter((c) => !c.is_active).length
  const totalCouponUses = coupons.reduce(
    (acc, c) => acc + Math.max(Number(c.used_count || 0), Number(c.recorded_uses || 0)),
    0
  )
  const totalDiscountGiven = coupons.reduce(
    (acc, c) => acc + Number(c.total_discount_given || 0),
    0
  )

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#2a2a35] bg-[#131318] p-5 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-bold text-white">Payments, QR Codes &amp; Coupons</h2>
            {verifyingCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/15 px-2.5 py-0.5 text-xs font-bold text-amber-300">
                <Clock size={12} /> {verifyingCount} Verifying
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-[#a0a0b0]">
            Manage active UPI QR codes shown at <code>/apply</code> checkout, verify transaction UTRs, and control coupon codes ({activeCouponsCount} active / {totalCoupons} total).
          </p>
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
            <MessageCircle size={12} />
            All payment verification updates are sent to the candidate&apos;s registered WhatsApp / mobile number only.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/admin/crm/whatsapp-outbox"
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-500/20"
          >
            <MessageCircle size={14} /> WhatsApp Outbox
          </Link>
          <button
            type="button"
            onClick={() => {
              setCouponError(null)
              setIsCouponModalOpen(true)
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#7727ff]/45 bg-[#7727ff]/15 px-3.5 py-2 text-xs font-bold text-[#d0b8ff] hover:bg-[#7727ff]/25"
          >
            <Ticket size={15} /> Add Coupon Code
          </button>
          <button
            type="button"
            onClick={() => setIsQrModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7727ff] to-[#6417ed] px-4 py-2 text-xs font-bold text-white shadow-lg shadow-purple-500/20 hover:brightness-110"
          >
            <Plus size={15} /> Upload QR Code
          </button>
          <button
            type="button"
            onClick={loadData}
            className="flex items-center gap-2 rounded-xl border border-[#2a2a35] bg-[#1a1a24] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#252532]"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Metrics Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#2a2a35] bg-[#131318] p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">Verified Revenue</p>
          <p className="mt-2 text-3xl font-black text-emerald-300">₹{totalCollectedInr.toLocaleString('en-IN')}</p>
          <p className="mt-1 text-[11px] text-[#808095]">{successCount} confirmed applications</p>
        </div>

        <div className="rounded-2xl border border-[#2a2a35] bg-[#131318] p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-amber-400">Pending Verification</p>
          <p className="mt-2 text-3xl font-black text-amber-300">{verifyingCount}</p>
          <p className="mt-1 text-[11px] text-[#808095]">Status: Verifying UTR</p>
        </div>

        <div className="rounded-2xl border border-[#2a2a35] bg-[#131318] p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#b58cff]">Coupons Used</p>
          <p className="mt-2 text-3xl font-black text-white">{totalCouponUses}</p>
          <p className="mt-1 text-[11px] text-[#808095]">
            {activeCouponsCount} active · {inactiveCouponsCount} inactive · ₹{totalDiscountGiven} saved
          </p>
        </div>

        <div className="rounded-2xl border border-[#7727ff]/35 bg-[#131318] p-5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#a77aff]">Active Apply QR</p>
            <p className="mt-1.5 text-sm font-bold text-white truncate">{activeQr?.label || 'None Active'}</p>
            {activeQr?.upi_id && (
              <p className="text-[11px] font-mono text-[#a0a0b0] truncate">{activeQr.upi_id}</p>
            )}
          </div>
          {activeQr?.image_url && (
            <img
              src={activeQr.image_url}
              alt={activeQr.label}
              className="size-14 shrink-0 rounded-lg border border-[#3a3545] bg-white p-1 object-contain"
            />
          )}
        </div>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Payment and coupon views"
        className="flex overflow-x-auto border-b border-[#2a2a35] gap-6 text-xs font-bold uppercase tracking-wider"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'payments'}
          onClick={() => setActiveTab('payments')}
          className={`flex-none pb-3 transition-colors flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'payments'
              ? 'border-b-2 border-[#7727ff] text-[#a77aff]'
              : 'text-[#808095] hover:text-white'
          }`}
        >
          <CreditCard size={14} /> Recorded Payments ({payments.length})
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'qrcodes'}
          onClick={() => setActiveTab('qrcodes')}
          className={`flex-none pb-3 transition-colors flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'qrcodes'
              ? 'border-b-2 border-[#7727ff] text-[#a77aff]'
              : 'text-[#808095] hover:text-white'
          }`}
        >
          <QrCode size={14} /> Payment QR Codes ({qrCodes.length})
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'coupons'}
          onClick={() => setActiveTab('coupons')}
          className={`flex-none pb-3 transition-colors flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'coupons'
              ? 'border-b-2 border-[#7727ff] text-[#a77aff]'
              : 'text-[#808095] hover:text-white'
          }`}
        >
          <Ticket size={14} /> Coupon Codes ({totalCoupons})
          <span className="rounded-full bg-[#7727ff]/20 px-2 py-0.5 text-[10px] font-extrabold text-[#c8b4ff]">
            {activeCouponsCount} active
          </span>
        </button>
      </div>

      {/* TAB 1: RECORDED PAYMENTS */}
      {activeTab === 'payments' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-[#2a2a35] bg-[#131318] p-4 sm:flex-row sm:items-center sm:justify-between">
            <search className="relative flex-1 sm:max-w-md">
              <label htmlFor={searchInputId} className="sr-only">
                Search by UTR number, WhatsApp/mobile, or candidate name
              </label>
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#a0a0b0]" />
              <input
                id={searchInputId}
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by UTR, WhatsApp / mobile, candidate, or track..."
                autoCorrect="off"
                spellCheck={false}
                className="w-full rounded-xl border border-[#2a2a35] bg-[#1a1a24] py-2 pl-9 pr-3 text-xs text-white placeholder-[#606070] focus:border-[#7727ff] focus:outline-none"
              />
            </search>

            <div className="flex flex-wrap items-center gap-2">
              {(['all', 'verifying', 'success', 'rejected'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatusFilter(s)}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold capitalize transition-all ${
                    statusFilter === s
                      ? 'bg-[#6417ed] text-white'
                      : 'border border-[#2a2a35] bg-[#1a1a24] text-[#a0a0b0] hover:text-white'
                  }`}
                >
                  {s === 'all' ? 'All Payments' : s}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="flex h-56 items-center justify-center rounded-2xl border border-[#2a2a35] bg-[#131318]">
              <Loader2 size={28} className="animate-spin text-[#7727ff]" />
              <span className="ml-3 text-sm text-[#a0a0b0]">Loading payment ledger...</span>
            </div>
          ) : filteredPayments.length === 0 ? (
            <div className="rounded-2xl border border-[#2a2a35] bg-[#131318] p-12 text-center">
              <Banknote size={40} className="mx-auto mb-3 text-[#a0a0b0] opacity-40" />
              <h3 className="text-base font-bold text-white">No Recorded Payments Found</h3>
              <p className="mt-1 text-xs text-[#a0a0b0]">
                When candidates apply on <code>/apply</code> with their ₹{INTERNSHIP_FEE_INR} UTR number, payments will appear here with <strong>Verifying</strong> status.
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-[#2a2a35] bg-[#131318]">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#2a2a35] bg-[#16161d] text-[#808095]">
                    <tr>
                      <th className="px-5 py-3.5 font-semibold">Candidate &amp; Track</th>
                      <th className="px-5 py-3.5 font-semibold">Amount</th>
                      <th className="px-5 py-3.5 font-semibold">Transaction / UTR</th>
                      <th className="px-5 py-3.5 font-semibold">QR Used</th>
                      <th className="px-5 py-3.5 font-semibold">Payment Status</th>
                      <th className="px-5 py-3.5 font-semibold text-right">Admin Verification</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#2a2a35]">
                    {filteredPayments.map((pay) => {
                      const badge = paymentStatusBadges[pay.status] || paymentStatusBadges.verifying
                      const isProcessing = verifyingId === pay.id

                      const waUrl = pay.applicant_phone
                        ? buildWhatsAppUrl(pay.applicant_phone, getPaymentWhatsAppMessage(pay))
                        : null

                      return (
                        <tr key={pay.id} className="hover:bg-[#1a1a24]/50 transition-colors">
                          <td className="px-5 py-4">
                            <p className="font-bold text-white">{pay.applicant_name}</p>
                            {pay.applicant_phone ? (
                              <p className="mt-1 inline-flex w-fit items-center gap-1 whitespace-nowrap rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-300">
                                <Phone size={11} className="shrink-0" />
                                {pay.applicant_phone}
                              </p>
                            ) : (
                              <p className="mt-1 text-[11px] text-amber-300">No mobile recorded</p>
                            )}
                            {pay.applicant_email && (
                              <p className="mt-0.5 text-[10px] text-[#808095]">
                                Email: {pay.applicant_email}
                              </p>
                            )}
                            <span className="mt-1 block text-[11px] font-medium text-[#a77aff]">
                              {pay.program_title || 'Internship Program'}
                            </span>
                          </td>

                          <td className="px-5 py-4">
                            <span className="inline-flex items-center rounded-lg border border-[#3a3545] bg-[#1a1722] px-2.5 py-1 font-bold text-white">
                              ₹{Number(pay.amount_inr ?? INTERNSHIP_FEE_INR).toLocaleString('en-IN')}
                            </span>
                            {pay.coupon_code && (
                              <div className="mt-1 flex items-center gap-1 text-[10px] font-bold text-[#c8b4ff]">
                                <Tag size={10} />
                                <span>{pay.coupon_code}</span>
                                <span className="text-emerald-400">(-₹{pay.discount_amount ?? 0})</span>
                              </div>
                            )}
                          </td>

                          <td className="px-5 py-4">
                            <div className="flex items-center gap-1.5">
                              <code className="rounded-lg border border-[#2a2a35] bg-[#0f0e14] px-2.5 py-1 font-mono text-[11px] font-bold text-[#d0b8ff]">
                                {pay.utr_number}
                              </code>
                              <button
                                type="button"
                                onClick={() => handleCopyUtr(pay.id, pay.utr_number)}
                                aria-label="Copy UTR number"
                                className="rounded-lg p-1 text-[#a0a0b0] hover:bg-[#1a1a24] hover:text-white"
                              >
                                {copiedUtrId === pay.id ? (
                                  <Check size={13} className="text-emerald-400" />
                                ) : (
                                  <Copy size={13} />
                                )}
                              </button>
                            </div>
                            <p className="mt-1 text-[10px] text-[#808095]">
                              {new Date(pay.created_at).toLocaleString()}
                            </p>
                          </td>

                          <td className="px-5 py-4">
                            <span className="text-[11px] text-[#d0ccda]">
                              {pay.payment_qr_codes?.label || 'Active Agency QR'}
                            </span>
                          </td>

                          <td className="px-5 py-4">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${badge.bg} ${badge.text} ${badge.border}`}
                            >
                              {pay.status === 'verifying' && <Clock size={11} className="animate-pulse" />}
                              {pay.status === 'success' && <CheckCircle2 size={11} />}
                              {pay.status === 'rejected' && <XCircle size={11} />}
                              {badge.label}
                            </span>
                            {pay.verified_by && (
                              <p className="mt-1 text-[10px] text-[#808095]">
                                By {pay.verified_by}
                              </p>
                            )}
                          </td>

                          <td className="px-5 py-4 text-right">
                            <div className="flex flex-wrap items-center justify-end gap-2">
                              {waUrl && (
                                <a
                                  href={waUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="Send payment update on registered WhatsApp"
                                  className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20"
                                >
                                  <MessageCircle size={12} />
                                  <span>WhatsApp Update</span>
                                </a>
                              )}

                              {pay.applicant_phone && (
                                <button
                                  type="button"
                                  disabled={sendingCredsPayId === pay.id}
                                  onClick={() => handleSendCredentialsWhatsApp(pay)}
                                  title="Generate/reset Intern Portal ID & Password to send on WhatsApp"
                                  className="inline-flex items-center gap-1 rounded-xl border border-cyan-500/35 bg-cyan-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/20 disabled:opacity-50"
                                >
                                  {sendingCredsPayId === pay.id ? (
                                    <Loader2 size={12} className="animate-spin" />
                                  ) : (
                                    <KeyRound size={12} />
                                  )}
                                  <span>ID &amp; Pass</span>
                                </button>
                              )}

                              {pay.status !== 'success' && (
                                <button
                                  type="button"
                                  disabled={isProcessing}
                                  onClick={() => handleVerifyPayment(pay, 'success')}
                                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
                                >
                                  {isProcessing ? (
                                    <Loader2 size={12} className="animate-spin" />
                                  ) : (
                                    <ShieldCheck size={12} />
                                  )}
                                  <span>Verify &amp; Mark Success</span>
                                </button>
                              )}

                              {pay.status !== 'rejected' && (
                                <button
                                  type="button"
                                  disabled={isProcessing}
                                  onClick={() => handleVerifyPayment(pay, 'rejected')}
                                  className="inline-flex items-center gap-1 rounded-xl border border-rose-500/35 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/20 disabled:opacity-50"
                                >
                                  <XCircle size={12} /> Reject
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: PAYMENT QR CODES */}
      {activeTab === 'qrcodes' && (
        <div className="space-y-6">
          {/* Active QR Spotlight */}
          {activeQr && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-6 rounded-2xl border border-emerald-500/30 bg-gradient-to-r from-[#131318] via-[#151c19] to-[#131318] p-6">
              <div className="flex items-center gap-5">
                <div className="rounded-2xl border-2 border-emerald-500/40 bg-white p-2.5 shadow-xl">
                  <img
                    src={activeQr.image_url}
                    alt={activeQr.label}
                    className="size-28 object-contain"
                  />
                </div>
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-0.5 text-[11px] font-bold text-emerald-300">
                    <CheckCircle2 size={12} /> Currently Active on /apply
                  </span>
                  <h3 className="mt-2 text-lg font-bold text-white">{activeQr.label}</h3>
                  {activeQr.upi_id && (
                    <p className="mt-0.5 text-xs font-mono text-[#a77aff]">UPI ID: {activeQr.upi_id}</p>
                  )}
                  <p className="mt-1 text-xs text-[#a0a0b0]">
                    Every candidate applying for an internship sees this QR code to pay ₹{INTERNSHIP_FEE_INR} INR.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsQrModalOpen(true)}
                className="shrink-0 inline-flex items-center gap-2 rounded-xl bg-[#6417ed] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#7727ff]"
              >
                <Plus size={14} /> Add Another QR
              </button>
            </div>
          )}

          {/* QR Codes Gallery */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {qrCodes.map((qr) => (
              <div
                key={qr.id}
                className={`flex flex-col justify-between rounded-2xl border p-5 transition-all ${
                  qr.is_active
                    ? 'border-emerald-500/45 bg-[#151816] shadow-lg shadow-emerald-950/20'
                    : 'border-[#2a2a35] bg-[#131318]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                        qr.is_active
                          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                          : 'border-[#3a3545] bg-[#1a1722] text-[#a0a0b0]'
                      }`}
                    >
                      {qr.is_active ? 'Active QR' : 'Inactive'}
                    </span>

                    {!qr.is_active && (
                      <button
                        type="button"
                        onClick={() => handleDeleteQr(qr)}
                        aria-label={`Delete ${qr.label}`}
                        className="rounded-lg p-1.5 text-[#808095] hover:bg-rose-500/10 hover:text-rose-400"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>

                  <div className="mx-auto flex h-44 w-full items-center justify-center rounded-xl bg-white p-3">
                    <img
                      src={qr.image_url}
                      alt={qr.label}
                      className="max-h-full w-auto object-contain"
                    />
                  </div>

                  <h4 className="mt-4 text-sm font-bold text-white">{qr.label}</h4>
                  {qr.upi_id && (
                    <p className="mt-0.5 text-xs font-mono text-[#a77aff]">UPI: {qr.upi_id}</p>
                  )}
                  <p className="mt-1 text-[11px] text-[#808095]">
                    Added {new Date(qr.created_at).toLocaleDateString()}
                  </p>
                </div>

                <div className="mt-4 border-t border-[#22222d] pt-3">
                  {qr.is_active ? (
                    <div className="flex items-center justify-center gap-1.5 py-2 text-xs font-bold text-emerald-400">
                      <CheckCircle2 size={14} /> Live on Application Page
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={activatingQrId === qr.id}
                      onClick={() => handleActivateQr(qr.id)}
                      className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-[#6417ed] py-2 text-xs font-bold text-white hover:bg-[#7727ff] disabled:opacity-50"
                    >
                      {activatingQrId === qr.id ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <QrCode size={13} />
                      )}
                      <span>Activate This QR Code</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: COUPON CODES & COUNTS */}
      {activeTab === 'coupons' && (
        <div className="space-y-5">
          {/* Coupon Count Breakdown */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-[#2a2a35] bg-[#131318] p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#a0a0b0]">Total Coupons</p>
              <p className="mt-1.5 text-2xl font-black text-white">{totalCoupons}</p>
              <p className="mt-0.5 text-[11px] text-[#808095]">Created in admin panel</p>
            </div>
            <div className="rounded-2xl border border-emerald-500/30 bg-[#131318] p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">Active Coupons</p>
              <p className="mt-1.5 text-2xl font-black text-emerald-300">{activeCouponsCount}</p>
              <p className="mt-0.5 text-[11px] text-[#808095]">Currently usable on /apply</p>
            </div>
            <div className="rounded-2xl border border-rose-500/30 bg-[#131318] p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-400">Deactivated / Inactive</p>
              <p className="mt-1.5 text-2xl font-black text-rose-300">{inactiveCouponsCount}</p>
              <p className="mt-0.5 text-[11px] text-[#808095]">Paused by admin</p>
            </div>
            <div className="rounded-2xl border border-[#7727ff]/35 bg-[#131318] p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#b58cff]">Redemptions Count</p>
              <p className="mt-1.5 text-2xl font-black text-white">{totalCouponUses}</p>
              <p className="mt-0.5 text-[11px] text-[#808095]">₹{totalDiscountGiven.toLocaleString('en-IN')} total discount waived</p>
            </div>
          </div>

          {/* Action Bar */}
          <div className="flex flex-col gap-3 rounded-2xl border border-[#2a2a35] bg-[#131318] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Ticket size={15} className="text-[#a77aff]" /> Coupon Codes &amp; Usage Tracker
              </h3>
              <p className="mt-0.5 text-xs text-[#9090a5]">
                Create flat ₹ or % discount coupons and activate/deactivate them anytime. Standard fee: ₹{INTERNSHIP_FEE_INR} INR.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setCouponError(null)
                setIsCouponModalOpen(true)
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7727ff] to-[#6417ed] px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-purple-500/20 hover:brightness-110"
            >
              <Plus size={14} /> Add Coupon Code
            </button>
          </div>

          {coupons.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-[#2a2a35] bg-[#131318] p-12 text-center">
              <Ticket size={34} className="text-[#a77aff] mb-3" />
              <h4 className="text-sm font-bold text-white">No coupon codes created yet</h4>
              <p className="mt-1 max-w-md text-xs text-[#808095]">
                Create promo codes (like campus discounts or 100% waivers) so interns can lower their ₹{INTERNSHIP_FEE_INR} registration fee at checkout.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCouponError(null)
                  setIsCouponModalOpen(true)
                }}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#6417ed] px-4 py-2 text-xs font-bold text-white hover:bg-[#7727ff]"
              >
                <Plus size={14} /> Create First Coupon Code
              </button>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-[#2a2a35] bg-[#131318]">
              <div tabIndex={0} role="region" aria-label="Coupon Codes Table" className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <caption className="sr-only">Coupon codes with discount value, usage counts, and active status controls</caption>
                  <thead className="border-b border-[#2a2a35] bg-[#16161d] text-[#808095]">
                    <tr>
                      <th className="px-5 py-3.5 font-semibold">Coupon Code</th>
                      <th className="px-5 py-3.5 font-semibold">Discount &amp; Final Fee</th>
                      <th className="px-5 py-3.5 font-semibold">Redemption Count</th>
                      <th className="px-5 py-3.5 font-semibold">Status</th>
                      <th className="px-5 py-3.5 font-semibold text-right">Activate / Deactivate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#2a2a35]">
                    {coupons.map((coupon) => {
                      const usedCount = Math.max(Number(coupon.used_count || 0), Number(coupon.recorded_uses || 0))
                      const isExpired = Boolean(coupon.expires_at && new Date(coupon.expires_at).getTime() < Date.now())
                      const isExhausted = coupon.max_uses !== null && usedCount >= coupon.max_uses
                      const computedDiscount =
                        coupon.discount_type === 'percent'
                          ? Math.min(
                              INTERNSHIP_FEE_INR,
                              Math.round((INTERNSHIP_FEE_INR * Number(coupon.discount_value || 0)) / 100)
                            )
                          : Math.min(INTERNSHIP_FEE_INR, Math.round(Number(coupon.discount_value || 0)))
                      const applicantPays = Math.max(0, INTERNSHIP_FEE_INR - computedDiscount)
                      const isToggling = togglingCouponId === coupon.id
                      const isDeleting = deletingCouponId === coupon.id

                      return (
                        <tr key={coupon.id} className="hover:bg-[#1a1a24]/50 transition-colors">
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-1.5">
                              <code className="rounded-lg border border-[#3a3545] bg-[#0f0e14] px-2.5 py-1 font-mono text-xs font-black tracking-wider text-[#d0b8ff]">
                                {coupon.code}
                              </code>
                              <button
                                type="button"
                                onClick={() => handleCopyCouponCode(coupon.id, coupon.code)}
                                aria-label={`Copy coupon ${coupon.code}`}
                                className="rounded-lg p-1 text-[#a0a0b0] hover:bg-[#1a1a24] hover:text-white"
                              >
                                {copiedCouponId === coupon.id ? (
                                  <Check size={13} className="text-emerald-400" />
                                ) : (
                                  <Copy size={13} />
                                )}
                              </button>
                            </div>
                            {coupon.description && (
                              <p className="mt-1 text-[11px] text-[#a0a0b0]">{coupon.description}</p>
                            )}
                            {coupon.expires_at && (
                              <p className={`mt-0.5 text-[10px] ${isExpired ? 'text-rose-400' : 'text-[#808095]'}`}>
                                Expires: {new Date(coupon.expires_at).toLocaleDateString()}
                              </p>
                            )}
                          </td>

                          <td className="px-5 py-4">
                            <span className="inline-flex items-center gap-1 rounded-md border border-[#7727ff]/35 bg-[#7727ff]/15 px-2 py-0.5 font-bold text-[#c8b4ff]">
                              {coupon.discount_type === 'percent' ? (
                                <>
                                  <Percent size={11} /> {coupon.discount_value}% OFF
                                </>
                              ) : (
                                <>Flat ₹{coupon.discount_value} OFF</>
                              )}
                            </span>
                            <p className="mt-1 text-[11px] font-semibold text-emerald-300">
                              Applicant pays: ₹{applicantPays} INR
                            </p>
                          </td>

                          <td className="px-5 py-4">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-sm font-black text-white">{usedCount}</span>
                              <span className="text-[11px] text-[#808095]">
                                / {coupon.max_uses !== null ? coupon.max_uses : '∞'} uses
                              </span>
                            </div>
                            {coupon.max_uses !== null && coupon.max_uses > 0 && (
                              <div className="mt-1.5 h-1.5 w-28 overflow-hidden rounded-full bg-[#24212e]">
                                <div
                                  className="h-full rounded-full bg-[#7727ff]"
                                  style={{ width: `${Math.min(100, Math.round((usedCount / coupon.max_uses) * 100))}%` }}
                                />
                              </div>
                            )}
                            <p className="mt-1 text-[10px] text-[#808095]">
                              {coupon.verified_uses} verified · ₹{coupon.total_discount_given} saved
                            </p>
                          </td>

                          <td className="px-5 py-4">
                            {coupon.is_active ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold uppercase text-emerald-300">
                                <CheckCircle2 size={11} /> Active
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/35 bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-bold uppercase text-rose-300">
                                <XCircle size={11} /> Inactive
                              </span>
                            )}
                            {isExhausted && (
                              <span className="mt-1 block text-[10px] font-semibold text-amber-300">
                                Limit Reached
                              </span>
                            )}
                            {isExpired && (
                              <span className="mt-1 block text-[10px] font-semibold text-rose-300">
                                Expired
                              </span>
                            )}
                          </td>

                          <td className="px-5 py-4 text-right">
                            <div className="flex flex-wrap items-center justify-end gap-2">
                              <button
                                type="button"
                                disabled={isToggling}
                                onClick={() => handleToggleCoupon(coupon)}
                                className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-[11px] font-bold transition-colors disabled:opacity-50 ${
                                  coupon.is_active
                                    ? 'border-amber-500/40 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                                    : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                                }`}
                              >
                                {isToggling ? (
                                  <Loader2 size={12} className="animate-spin" />
                                ) : (
                                  <Power size={12} />
                                )}
                                {coupon.is_active ? 'Deactivate' : 'Activate'}
                              </button>
                              <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() => handleDeleteCoupon(coupon)}
                                aria-label={`Delete coupon ${coupon.code}`}
                                className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20 disabled:opacity-50"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* MODAL: UPLOAD PAYMENT QR CODE */}
      {isQrModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={qrModalTitleId}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#3a3545] bg-[#131318] p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-[#2a2a35]">
              <h3 id={qrModalTitleId} className="text-base font-bold text-white flex items-center gap-2">
                <QrCode size={18} className="text-[#a77aff]" /> Upload Payment QR Code
              </h3>
              <button
                type="button"
                aria-label="Close upload QR dialog"
                onClick={() => setIsQrModalOpen(false)}
                className="text-[#a0a0b0] hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            {qrError && (
              <div
                role="alert"
                className="mt-4 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300"
              >
                <AlertCircle size={15} className="shrink-0" />
                <span>{qrError}</span>
              </div>
            )}

            <form onSubmit={handleUploadQr} className="mt-5 space-y-4">
              <div>
                <label htmlFor={qrLabelId} className="block text-xs font-semibold text-[#a0a0b0] mb-1">
                  QR Name / Bank Label *
                </label>
                <input
                  id={qrLabelId}
                  type="text"
                  required
                  value={qrLabel}
                  onChange={(e) => setQrLabel(e.target.value)}
                  placeholder="e.g. HDFC Business Merchant QR"
                  className="w-full rounded-xl border border-[#2a2a35] bg-[#1a1a24] px-3.5 py-2.5 text-xs text-white focus:border-[#7727ff] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor={qrUpiInputId} className="block text-xs font-semibold text-[#a0a0b0] mb-1">
                  UPI ID (Optional)
                </label>
                <input
                  id={qrUpiInputId}
                  type="text"
                  value={qrUpiId}
                  onChange={(e) => setQrUpiId(e.target.value)}
                  placeholder="e.g. dssoftwares@hdfcbank"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  className="w-full rounded-xl border border-[#2a2a35] bg-[#1a1a24] px-3.5 py-2.5 text-xs font-mono text-white focus:border-[#7727ff] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor={qrFileId} className="block text-xs font-semibold text-[#a0a0b0] mb-1">
                  QR Code Image (PNG, JPG, WEBP, SVG) *
                </label>
                <div className="relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#3a3545] bg-[#181620] p-5 hover:border-[#7727ff]/70">
                  <input
                    id={qrFileId}
                    type="file"
                    accept="image/*"
                    required
                    onChange={(e) => {
                      if (e.target.files?.[0]) setQrFile(e.target.files[0])
                    }}
                    className="absolute inset-0 cursor-pointer opacity-0"
                  />
                  <UploadCloud size={24} className="text-[#a77aff]" />
                  <p className="mt-1.5 text-xs font-semibold text-white">
                    {qrFile ? qrFile.name : 'Click to select QR image'}
                  </p>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-[#d0ccda] cursor-pointer">
                <input
                  type="checkbox"
                  checked={activateOnUpload}
                  onChange={(e) => setActivateOnUpload(e.target.checked)}
                  className="rounded accent-[#7727ff]"
                />
                <span>Activate this QR code immediately on /apply</span>
              </label>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setIsQrModalOpen(false)}
                  className="rounded-xl border border-[#2a2a35] px-4 py-2 text-xs font-semibold text-[#a0a0b0] hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploadingQr}
                  className="rounded-xl bg-[#6417ed] px-5 py-2 text-xs font-bold text-white hover:bg-[#7727ff] disabled:opacity-50"
                >
                  {uploadingQr ? 'Uploading...' : 'Save QR Code'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD COUPON CODE */}
      {isCouponModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={couponModalTitleId}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#3a3545] bg-[#131318] p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-[#2a2a35]">
              <h3 id={couponModalTitleId} className="text-base font-bold text-white flex items-center gap-2">
                <Ticket size={18} className="text-[#a77aff]" /> Add New Coupon Code
              </h3>
              <button
                type="button"
                aria-label="Close add coupon dialog"
                onClick={() => setIsCouponModalOpen(false)}
                className="text-[#a0a0b0] hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            {couponError && (
              <div
                role="alert"
                className="mt-4 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300"
              >
                <AlertCircle size={15} className="shrink-0" />
                <span>{couponError}</span>
              </div>
            )}

            <form onSubmit={handleCreateCoupon} className="mt-5 space-y-4">
              <div>
                <label htmlFor={couponCodeId} className="block text-xs font-semibold text-[#a0a0b0] mb-1">
                  Coupon Code *
                </label>
                <input
                  id={couponCodeId}
                  type="text"
                  required
                  autoFocus
                  minLength={3}
                  maxLength={32}
                  autoCorrect="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  value={newCouponCode}
                  onChange={(e) => setNewCouponCode(e.target.value.toUpperCase().replace(/\s+/g, ''))}
                  placeholder="e.g. CAMPUS50 or FREE100"
                  className="w-full rounded-xl border border-[#2a2a35] bg-[#1a1a24] px-3.5 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-white focus:border-[#7727ff] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor={couponTypeId} className="block text-xs font-semibold text-[#a0a0b0] mb-1">
                    Discount Type *
                  </label>
                  <select
                    id={couponTypeId}
                    value={newCouponType}
                    onChange={(e) => setNewCouponType(e.target.value === 'percent' ? 'percent' : 'flat')}
                    className="w-full rounded-xl border border-[#2a2a35] bg-[#1a1a24] px-3 py-2.5 text-xs font-semibold text-white focus:border-[#7727ff] focus:outline-none"
                  >
                    <option value="flat">Flat Amount (₹ INR)</option>
                    <option value="percent">Percentage (%)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor={couponValueId} className="block text-xs font-semibold text-[#a0a0b0] mb-1">
                    {newCouponType === 'percent' ? 'Discount (%)*' : 'Discount (₹ INR)*'}
                  </label>
                  <input
                    id={couponValueId}
                    type="text"
                    inputMode="numeric"
                    required
                    value={newCouponValue}
                    onChange={(e) => setNewCouponValue(e.target.value.replace(/[^\d.]/g, ''))}
                    placeholder={newCouponType === 'percent' ? '50' : '40'}
                    className="w-full rounded-xl border border-[#2a2a35] bg-[#1a1a24] px-3.5 py-2.5 text-xs font-bold text-white focus:border-[#7727ff] focus:outline-none"
                  />
                </div>
              </div>

              {(() => {
                const numericVal = Math.max(0, Number(newCouponValue) || 0)
                const computedOff =
                  newCouponType === 'percent'
                    ? Math.min(INTERNSHIP_FEE_INR, Math.round((INTERNSHIP_FEE_INR * Math.min(100, numericVal)) / 100))
                    : Math.min(INTERNSHIP_FEE_INR, Math.round(numericVal))
                const applicantPays = Math.max(0, INTERNSHIP_FEE_INR - computedOff)
                return (
                  <div className="rounded-xl border border-[#7727ff]/35 bg-[#7727ff]/10 px-3.5 py-2.5 text-xs flex items-center justify-between">
                    <span className="text-[#d0ccda]">Preview (Fee ₹{INTERNSHIP_FEE_INR}):</span>
                    <strong className="text-emerald-300">
                      {applicantPays === 0 ? '₹0 INR (Free Waiver)' : `Pay ₹${applicantPays} INR`}
                    </strong>
                  </div>
                )
              })()}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor={couponMaxUsesId} className="block text-xs font-semibold text-[#a0a0b0] mb-1">
                    Max Uses (Optional)
                  </label>
                  <input
                    id={couponMaxUsesId}
                    type="text"
                    inputMode="numeric"
                    value={newCouponMaxUses}
                    onChange={(e) => setNewCouponMaxUses(e.target.value.replace(/\D/g, ''))}
                    placeholder="Blank = Unlimited"
                    className="w-full rounded-xl border border-[#2a2a35] bg-[#1a1a24] px-3.5 py-2.5 text-xs text-white focus:border-[#7727ff] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor={couponExpiryId} className="block text-xs font-semibold text-[#a0a0b0] mb-1">
                    Expiry Date (Optional)
                  </label>
                  <input
                    id={couponExpiryId}
                    type="date"
                    value={newCouponExpiresAt}
                    onChange={(e) => setNewCouponExpiresAt(e.target.value)}
                    className="w-full rounded-xl border border-[#2a2a35] bg-[#1a1a24] px-3 py-2.5 text-xs text-white focus:border-[#7727ff] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor={couponDescId} className="block text-xs font-semibold text-[#a0a0b0] mb-1">
                  Description / Note (Optional)
                </label>
                <input
                  id={couponDescId}
                  type="text"
                  value={newCouponDescription}
                  onChange={(e) => setNewCouponDescription(e.target.value)}
                  placeholder="e.g. Campus partner batch discount"
                  className="w-full rounded-xl border border-[#2a2a35] bg-[#1a1a24] px-3.5 py-2.5 text-xs text-white focus:border-[#7727ff] focus:outline-none"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-[#d0ccda] cursor-pointer">
                <input
                  type="checkbox"
                  checked={newCouponActive}
                  onChange={(e) => setNewCouponActive(e.target.checked)}
                  className="rounded accent-[#7727ff]"
                />
                <span>Activate this coupon code immediately</span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCouponModalOpen(false)}
                  className="rounded-xl border border-[#2a2a35] px-4 py-2 text-xs font-semibold text-[#a0a0b0] hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingCoupon}
                  className="rounded-xl bg-[#6417ed] px-5 py-2 text-xs font-bold text-white hover:bg-[#7727ff] disabled:opacity-50"
                >
                  {creatingCoupon ? 'Saving...' : 'Create Coupon'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <WhatsAppCredentialsModal
        applicantName={credsModal?.applicantName || ''}
        credentials={credsModal?.credentials || null}
        onClose={() => setCredsModal(null)}
      />
    </div>
  )
}
