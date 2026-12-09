'use client'

import React, { useState } from 'react'
import { Check, Copy, KeyRound, MessageCircle, X } from 'lucide-react'
import { markWhatsAppOutboxStatus, type ProvisionedInternCredentials } from '@/lib/crm-supabase'
import { useAdmin } from './AdminContext'

interface WhatsAppCredentialsModalProps {
  applicantName: string
  credentials: ProvisionedInternCredentials | null
  onClose: () => void
}

/**
 * Displays freshly provisioned or reset intern portal credentials with a 1-click WhatsApp dispatch button.
 */
export function WhatsAppCredentialsModal({
  applicantName,
  credentials,
  onClose,
}: WhatsAppCredentialsModalProps) {
  const { adminName, adminRole, refreshPendingWhatsApp } = useAdmin()
  const [copiedField, setCopiedField] = useState<'id' | 'password' | 'offer' | null>(null)

  if (!credentials) return null

  const copyValue = (field: 'id' | 'password' | 'offer', value: string) => {
    navigator.clipboard.writeText(value)
    setCopiedField(field)
    setTimeout(() => setCopiedField(null), 2000)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-emerald-500/35 bg-[#131318] p-6 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3 border-b border-[#2a2a35] pb-3">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl bg-emerald-500/15 p-2 text-emerald-400">
              <KeyRound size={18} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Intern Portal ID &amp; Password</h3>
              <p className="text-xs text-[#a0a0b0]">{applicantName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close credentials modal"
            className="rounded-lg p-1 text-[#a0a0b0] hover:bg-[#1a1a24] hover:text-white"
          >
            <X size={16} />
          </button>
        </div>

        <div className="space-y-2.5 rounded-xl border border-[#2a2a35] bg-[#1a1a24] p-4 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#a0a0b0]">Login ID (Mobile):</span>
            <div className="flex items-center gap-1.5">
              <code className="font-mono font-bold text-emerald-300">{credentials.loginId}</code>
              <button
                type="button"
                onClick={() => copyValue('id', credentials.loginId)}
                className="rounded p-1 text-[#a0a0b0] hover:bg-white/10 hover:text-white"
                title="Copy Login ID"
              >
                {copiedField === 'id' ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
              </button>
            </div>
          </div>

          {credentials.portalPassword && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#a0a0b0]">New Password:</span>
              <div className="flex items-center gap-1.5">
                <code className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono font-black text-white">
                  {credentials.portalPassword}
                </code>
                <button
                  type="button"
                  onClick={() => copyValue('password', credentials.portalPassword || '')}
                  className="rounded p-1 text-[#a0a0b0] hover:bg-white/10 hover:text-white"
                  title="Copy Password"
                >
                  {copiedField === 'password' ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                </button>
              </div>
            </div>
          )}

          {credentials.offerUrl && (
            <div className="flex items-center justify-between gap-2 border-t border-[#2a2a35] pt-2.5">
              <span className="text-[#a0a0b0]">Offer Letter Link:</span>
              <div className="flex items-center gap-1.5">
                <a
                  href={credentials.offerUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="max-w-[190px] truncate font-mono text-[11px] font-bold text-[#c8b4ff] underline hover:text-white"
                >
                  {credentials.offerUrl}
                </a>
                <button
                  type="button"
                  onClick={() => copyValue('offer', credentials.offerUrl || '')}
                  className="rounded p-1 text-[#a0a0b0] hover:bg-white/10 hover:text-white"
                  title="Copy Offer Link"
                >
                  {copiedField === 'offer' ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                </button>
              </div>
            </div>
          )}
        </div>

        <p className="text-[11px] leading-relaxed text-[#a0a0b0]">
          {credentials.deliveryMode === 'api_sent'
            ? 'Credentials were automatically delivered via WhatsApp API. You can also open the pre-filled WhatsApp chat below.'
            : 'Click below to send the Login ID, Password, and /portal link directly to the candidate on WhatsApp.'}
        </p>

        <div className="flex flex-wrap justify-end gap-2.5 pt-1">
          {credentials.whatsappUrl && (
            <a
              href={credentials.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                if (credentials.outboxId) {
                  markWhatsAppOutboxStatus(credentials.outboxId, 'sent', adminName, adminRole)
                    .then(() => refreshPendingWhatsApp())
                    .catch(() => {})
                }
              }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-500"
            >
              <MessageCircle size={14} /> Send ID &amp; Password on WhatsApp
            </a>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#2a2a35] px-4 py-2.5 text-xs font-semibold text-[#a0a0b0] hover:text-white"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  )
}
