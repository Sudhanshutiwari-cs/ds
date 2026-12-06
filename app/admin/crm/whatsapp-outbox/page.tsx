'use client'

import React, { useCallback, useEffect, useId, useMemo, useState } from 'react'
import {
  Award,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  KeyRound,
  Loader2,
  MessageCircle,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  SkipForward,
  Sparkles,
  X,
} from 'lucide-react'
import {
  WhatsAppOutboxEvent,
  WhatsAppOutboxItem,
  WhatsAppOutboxStatus,
  buildWhatsAppUrl,
  fetchWhatsAppOutbox,
  markWhatsAppOutboxStatus,
  queueWhatsAppOutboxItem,
} from '@/lib/crm-supabase'
import { useAdmin } from '@/components/admin/AdminContext'

const EVENT_META: Record<
  WhatsAppOutboxEvent,
  { label: string; badgeClass: string }
> = {
  credentials_issued: {
    label: 'Instant ID & Password',
    badgeClass: 'border-cyan-500/35 bg-cyan-500/15 text-cyan-300',
  },
  credentials_reset: {
    label: 'Reset ID & Password',
    badgeClass: 'border-cyan-500/35 bg-cyan-500/15 text-cyan-300',
  },
  application_received: {
    label: 'Existing Portal Linked',
    badgeClass: 'border-blue-500/35 bg-blue-500/15 text-blue-300',
  },
  payment_verifying: {
    label: 'Payment Verifying',
    badgeClass: 'border-amber-500/35 bg-amber-500/15 text-amber-300',
  },
  payment_success: {
    label: 'Payment Verified (Success)',
    badgeClass: 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300',
  },
  payment_rejected: {
    label: 'Payment Rejected',
    badgeClass: 'border-rose-500/35 bg-rose-500/15 text-rose-300',
  },
  offer_issued: {
    label: 'Offer Letter Link',
    badgeClass: 'border-purple-500/35 bg-purple-500/15 text-purple-300',
  },
  certificate_issued: {
    label: 'Certificate / LOR Link',
    badgeClass: 'border-amber-500/35 bg-amber-500/15 text-amber-200',
  },
  custom_update: {
    label: 'Custom Update',
    badgeClass: 'border-[#4a445c] bg-[#1f1c29] text-[#d7d3de]',
  },
}

const STATUS_META: Record<
  WhatsAppOutboxStatus,
  { label: string; badgeClass: string }
> = {
  pending: {
    label: 'Pending Dispatch',
    badgeClass: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  },
  sent: {
    label: 'Sent',
    badgeClass: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  },
  failed: {
    label: 'Failed',
    badgeClass: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  },
  skipped: {
    label: 'Skipped',
    badgeClass: 'border-[#3f3b49] bg-[#1a1822] text-[#a0a0b0]',
  },
}

export default function CrmWhatsAppOutboxPage() {
  const { adminName, adminRole, refreshPendingWhatsApp } = useAdmin()

  const searchInputId = useId()
  const nameInputId = useId()
  const phoneInputId = useId()
  const refInputId = useId()
  const msgInputId = useId()

  const [items, setItems] = useState<WhatsAppOutboxItem[]>([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState<'pending' | 'sent' | 'skipped' | 'all'>('pending')
  const [eventFilter, setEventFilter] = useState<'all' | WhatsAppOutboxEvent>('all')
  const [searchTerm, setSearchTerm] = useState('')
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [liveNotice, setLiveNotice] = useState<string | null>(null)

  // Composer modal for custom messages
  const [composerOpen, setComposerOpen] = useState(false)
  const [composing, setComposing] = useState(false)
  const [customForm, setCustomForm] = useState({
    recipientName: '',
    phone: '',
    referenceLabel: '',
    messageText: '',
  })

  const loadOutbox = useCallback(async () => {
    setLoading(true)
    try {
      const rows = await fetchWhatsAppOutbox('all', adminRole)
      setItems(rows)
    } catch (err: any) {
      console.error('Failed to load WhatsApp outbox:', err)
    } finally {
      setLoading(false)
    }
  }, [adminRole])

  useEffect(() => {
    loadOutbox()
  }, [loadOutbox])

  const handleStatusUpdate = async (item: WhatsAppOutboxItem, nextStatus: WhatsAppOutboxStatus) => {
    setUpdatingId(item.id)
    try {
      const updated = await markWhatsAppOutboxStatus(item.id, nextStatus, adminName, adminRole)
      if (updated) {
        setItems((prev) => prev.map((row) => (row.id === item.id ? updated : row)))
      }
      refreshPendingWhatsApp().catch(() => {})
      setLiveNotice(
        nextStatus === 'sent'
          ? `Marked message for ${item.recipient_name} as Sent.`
          : nextStatus === 'pending'
            ? `Re-queued message for ${item.recipient_name}.`
            : `Skipped message for ${item.recipient_name}.`
      )
      setTimeout(() => setLiveNotice(null), 3000)
    } catch (err: any) {
      alert(`Failed to update queue item: ${err?.message || err}`)
    } finally {
      setUpdatingId(null)
    }
  }

  const handleCopyMessage = (item: WhatsAppOutboxItem) => {
    navigator.clipboard.writeText(item.message_text)
    setCopiedId(item.id)
    setTimeout(() => setCopiedId(null), 2000)
  }

  const handleCreateCustomItem = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!customForm.recipientName.trim() || !customForm.phone.trim() || !customForm.messageText.trim()) {
      return
    }
    setComposing(true)
    try {
      const created = await queueWhatsAppOutboxItem(
        {
          recipientName: customForm.recipientName,
          phone: customForm.phone,
          eventType: 'custom_update',
          messageText: customForm.messageText,
          referenceLabel: customForm.referenceLabel.trim() || 'Admin Manual Notice',
        },
        adminRole
      )
      if (!created) {
        alert('Please enter a valid 10-digit WhatsApp / mobile number.')
        return
      }
      setItems((prev) => [created, ...prev])
      setComposerOpen(false)
      setCustomForm({ recipientName: '', phone: '', referenceLabel: '', messageText: '' })
      refreshPendingWhatsApp().catch(() => {})
      setLiveNotice(`Queued message for ${created.recipient_name}.`)
      setTimeout(() => setLiveNotice(null), 3000)
    } catch (err: any) {
      alert(`Failed to queue message: ${err?.message || err}`)
    } finally {
      setComposing(false)
    }
  }

  const pendingItems = useMemo(() => items.filter((i) => i.status === 'pending'), [items])
  const sentItems = useMemo(() => items.filter((i) => i.status === 'sent'), [items])
  const skippedItems = useMemo(() => items.filter((i) => i.status === 'skipped'), [items])

  const nextPendingItem = pendingItems[0] || null
  const nextPendingWaUrl = nextPendingItem
    ? buildWhatsAppUrl(nextPendingItem.phone_digits, nextPendingItem.message_text)
    : null

  const filteredItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase()
    return items.filter((item) => {
      const matchesStatus = statusFilter === 'all' || item.status === statusFilter
      const matchesEvent = eventFilter === 'all' || item.event_type === eventFilter
      const matchesQuery =
        !q ||
        item.recipient_name.toLowerCase().includes(q) ||
        item.phone.toLowerCase().includes(q) ||
        item.phone_digits.toLowerCase().includes(q) ||
        (item.reference_label && item.reference_label.toLowerCase().includes(q)) ||
        item.message_text.toLowerCase().includes(q)
      return matchesStatus && matchesEvent && matchesQuery
    })
  }, [items, statusFilter, eventFilter, searchTerm])

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#2a2a35] bg-[#131318] p-5 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-2xl font-bold text-white">WhatsApp Outbox Queue</h2>
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-bold text-emerald-300">
              {pendingItems.length} Pending Dispatch
            </span>
          </div>
          <p className="mt-1 text-sm text-[#a0a0b0]">
            Every applicant ID &amp; password, ₹100 payment update, offer letter, and certificate queues here automatically for 1-click zero-ban WhatsApp Web dispatch.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {nextPendingItem && nextPendingWaUrl && (
            <a
              href={nextPendingWaUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => handleStatusUpdate(nextPendingItem, 'sent')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-lg shadow-emerald-600/20 hover:bg-emerald-500"
            >
              <Send size={14} /> Dispatch Next Pending ({nextPendingItem.recipient_name})
            </a>
          )}

          <button
            type="button"
            onClick={() => setComposerOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#6417ed] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#7727ff]"
          >
            <Plus size={14} /> Custom Message
          </button>

          <button
            type="button"
            onClick={loadOutbox}
            className="flex items-center gap-1.5 rounded-xl border border-[#2a2a35] bg-[#1a1a24] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#252532]"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Live region notice */}
      {liveNotice && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-300"
        >
          <CheckCircle2 size={14} />
          <span>{liveNotice}</span>
        </div>
      )}

      {/* Summary Metrics */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-amber-500/30 bg-[#131318] p-5">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-amber-400">
            <span>Pending Dispatch</span>
            <Clock size={15} />
          </div>
          <p className="mt-2 text-3xl font-black text-amber-300">{pendingItems.length}</p>
          <p className="mt-1 text-[11px] text-[#808095]">Awaiting 1-click Open &amp; Send</p>
        </div>

        <div className="rounded-2xl border border-emerald-500/30 bg-[#131318] p-5">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-emerald-400">
            <span>Dispatched / Sent</span>
            <CheckCircle2 size={15} />
          </div>
          <p className="mt-2 text-3xl font-black text-emerald-300">{sentItems.length}</p>
          <p className="mt-1 text-[11px] text-[#808095]">Verified delivery from WhatsApp Web/App</p>
        </div>

        <div className="rounded-2xl border border-[#2a2a35] bg-[#131318] p-5">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#a0a0b0]">
            <span>Total Outbox Logs</span>
            <MessageCircle size={15} className="text-[#a77aff]" />
          </div>
          <p className="mt-2 text-3xl font-black text-white">{items.length}</p>
          <p className="mt-1 text-[11px] text-[#808095]">
            {skippedItems.length} skipped · Zero API cost
          </p>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#2a2a35] bg-[#131318] p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { key: 'pending', label: `Pending (${pendingItems.length})` },
              { key: 'sent', label: `Sent (${sentItems.length})` },
              { key: 'skipped', label: `Skipped (${skippedItems.length})` },
              { key: 'all', label: `All (${items.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                statusFilter === tab.key
                  ? 'bg-[#6417ed] text-white'
                  : 'bg-[#1a1a24] text-[#a0a0b0] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <select
            aria-label="Filter by event type"
            value={eventFilter}
            onChange={(e) => setEventFilter(e.target.value as 'all' | WhatsAppOutboxEvent)}
            className="rounded-xl border border-[#2a2a35] bg-[#1a1a24] px-3 py-2 text-xs text-white focus:border-[#7727ff] focus:outline-none"
          >
            <option value="all">All Event Types</option>
            <option value="credentials_issued">Instant ID &amp; Password</option>
            <option value="credentials_reset">Reset ID &amp; Password</option>
            <option value="payment_success">Payment Verified</option>
            <option value="payment_rejected">Payment Rejected</option>
            <option value="offer_issued">Offer Letter Link</option>
            <option value="certificate_issued">Certificate / LOR Link</option>
            <option value="custom_update">Custom Updates</option>
          </select>

          <search className="relative sm:w-72">
            <label htmlFor={searchInputId} className="sr-only">
              Search WhatsApp outbox by candidate, phone, or message
            </label>
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#808095]" />
            <input
              id={searchInputId}
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search name, mobile, UTR..."
              className="w-full rounded-xl border border-[#2a2a35] bg-[#1a1a24] py-2 pl-9 pr-3 text-xs text-white placeholder-[#606070] focus:border-[#7727ff] focus:outline-none"
            />
          </search>
        </div>
      </div>

      {/* Queue List */}
      {loading ? (
        <div className="flex h-48 items-center justify-center rounded-2xl border border-[#2a2a35] bg-[#131318]">
          <Loader2 size={24} className="animate-spin text-[#7727ff]" />
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-[#2a2a35] bg-[#131318] p-12 text-center space-y-2">
          <MessageCircle size={32} className="mx-auto text-[#a77aff]" />
          <p className="text-sm font-bold text-white">
            {statusFilter === 'pending' ? 'Inbox Zero — No Pending WhatsApp Dispatches' : 'No matching outbox messages'}
          </p>
          <p className="text-xs text-[#808095]">
            New internship applications, UTR verifications, offer letters, and certificates automatically appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredItems.map((item) => {
            const eventMeta = EVENT_META[item.event_type] || EVENT_META.custom_update
            const statusMeta = STATUS_META[item.status] || STATUS_META.pending
            const waUrl = buildWhatsAppUrl(item.phone_digits, item.message_text)
            const isUpdating = updatingId === item.id

            return (
              <article
                key={item.id}
                className="rounded-2xl border border-[#2a2a35] bg-[#131318] p-5 transition-colors hover:border-[#3c364d]"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="space-y-2.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-white">{item.recipient_name}</h3>
                      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-300">
                        <Phone size={11} className="shrink-0" /> {item.phone}
                      </span>
                      <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${eventMeta.badgeClass}`}>
                        {eventMeta.label}
                      </span>
                      <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${statusMeta.badgeClass}`}>
                        {statusMeta.label}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#808095]">
                      {item.reference_label && (
                        <span className="font-mono text-[#c8b4ff]">{item.reference_label}</span>
                      )}
                      <span>Queued: {new Date(item.created_at).toLocaleString()}</span>
                      {item.sent_at && (
                        <span className="text-emerald-400">
                          Sent by {item.sent_by || 'Admin'} at {new Date(item.sent_at).toLocaleString()}
                        </span>
                      )}
                    </div>

                    <pre className="whitespace-pre-wrap break-words rounded-xl border border-[#252231] bg-[#0e0d13] p-3.5 font-sans text-xs leading-relaxed text-[#d7d3de]">
                      {item.message_text}
                    </pre>
                  </div>

                  {/* Dispatch Action Column */}
                  <div className="flex flex-wrap items-center gap-2 lg:flex-col lg:items-stretch lg:min-w-[205px] shrink-0">
                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => {
                          if (item.status !== 'sent') {
                            handleStatusUpdate(item, 'sent')
                          }
                        }}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 transition-colors"
                      >
                        <MessageCircle size={14} />
                        <span>{item.status === 'sent' ? 'Send Again on WhatsApp' : 'Open & Send WhatsApp'}</span>
                      </a>
                    )}

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopyMessage(item)}
                        className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl border border-[#2a2a35] bg-[#1a1a24] px-3 py-2 text-[11px] font-semibold text-[#d7d3de] hover:text-white"
                      >
                        {copiedId === item.id ? (
                          <>
                            <Check size={12} className="text-emerald-400" />
                            <span className="text-emerald-400">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy size={12} />
                            <span>Copy</span>
                          </>
                        )}
                      </button>

                      {item.status === 'pending' ? (
                        <>
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={() => handleStatusUpdate(item, 'sent')}
                            title="Mark sent without opening WhatsApp"
                            className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50"
                          >
                            <CheckCircle2 size={12} /> Sent
                          </button>
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={() => handleStatusUpdate(item, 'skipped')}
                            title="Skip this queue item"
                            className="inline-flex items-center gap-1 rounded-xl border border-[#2a2a35] bg-[#1a1a24] px-2.5 py-2 text-[11px] font-semibold text-[#a0a0b0] hover:text-white disabled:opacity-50"
                          >
                            <SkipForward size={12} />
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() => handleStatusUpdate(item, 'pending')}
                          className="inline-flex items-center gap-1 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/20 disabled:opacity-50"
                        >
                          <RotateCcw size={12} /> Re-Queue
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}

      {/* Custom WhatsApp Message Modal */}
      {composerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-[#3a3545] bg-[#131318] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#2a2a35] pb-3">
              <div className="flex items-center gap-2">
                <Sparkles size={18} className="text-emerald-400" />
                <h3 className="text-base font-bold text-white">Queue Custom WhatsApp Update</h3>
              </div>
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                aria-label="Close modal"
                className="rounded-lg p-1 text-[#a0a0b0] hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateCustomItem} className="mt-4 space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor={nameInputId} className="mb-1 block text-xs font-semibold text-[#a0a0b0]">
                    Candidate / Intern Name *
                  </label>
                  <input
                    id={nameInputId}
                    type="text"
                    required
                    value={customForm.recipientName}
                    onChange={(e) => setCustomForm({ ...customForm, recipientName: e.target.value })}
                    placeholder="e.g. Rahul Sharma"
                    className="w-full rounded-xl border border-[#2a2a35] bg-[#1a1a24] px-3 py-2 text-xs text-white focus:border-[#7727ff] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor={phoneInputId} className="mb-1 block text-xs font-semibold text-emerald-300">
                    WhatsApp / Mobile Number *
                  </label>
                  <input
                    id={phoneInputId}
                    type="tel"
                    required
                    value={customForm.phone}
                    onChange={(e) => setCustomForm({ ...customForm, phone: e.target.value })}
                    placeholder="+91 98765 43210"
                    className="w-full rounded-xl border border-emerald-500/35 bg-[#1a1a24] px-3 py-2 text-xs text-white focus:border-emerald-400 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor={refInputId} className="mb-1 block text-xs font-semibold text-[#a0a0b0]">
                  Reference Label (optional)
                </label>
                <input
                  id={refInputId}
                  type="text"
                  value={customForm.referenceLabel}
                  onChange={(e) => setCustomForm({ ...customForm, referenceLabel: e.target.value })}
                  placeholder="e.g. Cohort Kickoff Call / Orientation"
                  className="w-full rounded-xl border border-[#2a2a35] bg-[#1a1a24] px-3 py-2 text-xs text-white focus:border-[#7727ff] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor={msgInputId} className="mb-1 block text-xs font-semibold text-[#a0a0b0]">
                  WhatsApp Message *
                </label>
                <textarea
                  id={msgInputId}
                  rows={4}
                  required
                  value={customForm.messageText}
                  onChange={(e) => setCustomForm({ ...customForm, messageText: e.target.value })}
                  placeholder="Write update message to queue for WhatsApp..."
                  className="w-full rounded-xl border border-[#2a2a35] bg-[#1a1a24] px-3 py-2 text-xs text-white focus:border-[#7727ff] focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setComposerOpen(false)}
                  className="rounded-xl border border-[#2a2a35] px-4 py-2 text-xs font-semibold text-[#a0a0b0] hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={composing}
                  className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
                >
                  {composing ? 'Adding...' : 'Add to Outbox Queue'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
