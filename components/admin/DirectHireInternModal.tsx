'use client'

import React, { useEffect, useState } from 'react'
import { KeyRound, Loader2, Sparkles, UserPlus, X } from 'lucide-react'
import {
  Batch,
  DirectHireInternResult,
  Program,
  Team,
  hireInternDirectlyClient,
} from '@/lib/crm-supabase'
import { useAdmin } from './AdminContext'

interface DirectHireInternModalProps {
  isOpen: boolean
  onClose: () => void
  programs: Program[]
  batches: Batch[]
  teams: Team[]
  defaultBatchId?: string
  defaultTeamId?: string
  onSuccess: (result: DirectHireInternResult, internName: string) => void
}

/**
 * Shared direct-hire form modal used across Intern Directory and Batches & Squads.
 * Creates an active intern profile + auth login credentials without an application.
 */
export function DirectHireInternModal({
  isOpen,
  onClose,
  programs,
  batches,
  teams,
  defaultBatchId = '',
  defaultTeamId = '',
  onSuccess,
}: DirectHireInternModalProps) {
  const { adminRole, refreshPendingWhatsApp } = useAdmin()

  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [programId, setProgramId] = useState('')
  const [batchId, setBatchId] = useState(defaultBatchId)
  const [teamId, setTeamId] = useState(defaultTeamId)
  const [status, setStatus] = useState<'active' | 'on_leave'>('active')
  const [monthlyStipend, setMonthlyStipend] = useState('0')
  const [issueOffer, setIssueOffer] = useState(false)
  const [roleTitle, setRoleTitle] = useState('Software Engineering Intern')
  const [durationMonths, setDurationMonths] = useState('3')
  const [startDate, setStartDate] = useState(() => new Date().toISOString().substring(0, 10))
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    if (!isOpen) return
    setErrorMsg(null)
    setBatchId(defaultBatchId)
    setTeamId(defaultTeamId)
    if (!programId && programs[0]?.id) {
      setProgramId(programs[0].id)
      setRoleTitle(`${programs[0].title} Intern`)
    }
  }, [isOpen, defaultBatchId, defaultTeamId, programs, programId])

  if (!isOpen) return null

  const filteredTeams = teams.filter((t) => !batchId || t.batch_id === batchId)

  const handleProgramChange = (nextProgramId: string) => {
    setProgramId(nextProgramId)
    const prog = programs.find((p) => p.id === nextProgramId)
    if (prog?.title) {
      setRoleTitle(`${prog.title} Intern`)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)

    const cleanName = fullName.trim()
    const digits = phone.replace(/\D/g, '')
    if (cleanName.length < 2) {
      setErrorMsg('Please enter the intern full name.')
      return
    }
    if (digits.length < 10) {
      setErrorMsg('Please enter a valid 10-digit WhatsApp / mobile number (used as Login ID).')
      return
    }

    const parsedStipend = monthlyStipend.trim() === '' ? 0 : Number(monthlyStipend)
    if (!Number.isFinite(parsedStipend) || parsedStipend < 0) {
      setErrorMsg('Monthly stipend must be 0 or a positive INR amount.')
      return
    }

    const parsedDuration = Number(durationMonths)
    if (issueOffer && (!Number.isFinite(parsedDuration) || parsedDuration < 1)) {
      setErrorMsg('Offer letter duration must be at least 1 month.')
      return
    }

    setSubmitting(true)
    try {
      const result = await hireInternDirectlyClient(
        {
          fullName: cleanName,
          phone: phone.trim(),
          email: email.trim() || null,
          programId: programId || null,
          batchId: batchId || null,
          teamId: teamId || null,
          status,
          roleTitle: roleTitle.trim() || 'Software Engineering Intern',
          monthlyStipend: parsedStipend,
          durationMonths: parsedDuration || 3,
          startDate,
          issueOffer,
        },
        adminRole
      )

      refreshPendingWhatsApp().catch(() => {})
      setFullName('')
      setPhone('')
      setEmail('')
      setMonthlyStipend('0')
      setIssueOffer(false)
      onClose()
      onSuccess(result, cleanName)
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to hire and create intern credentials.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-2xl border border-[#3a3545] bg-[#131318] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-[#2a2a35] pb-4">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl bg-[#7727ff]/20 p-2 text-[#a77aff]">
              <UserPlus size={18} />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Hire / Add Intern Directly</h3>
              <p className="text-xs text-[#a0a0b0]">
                No application needed — automatically creates Intern Portal Login ID, Password &amp; WhatsApp invite.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close direct hire modal"
            className="rounded-lg p-1 text-[#a0a0b0] hover:bg-[#1a1a24] hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {errorMsg && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#a0a0b0]">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Ananya Sen"
                className="w-full rounded-xl border border-[#2a2a35] bg-[#1a1a24] px-3.5 py-2.5 text-xs text-white focus:border-[#7727ff] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#a0a0b0]">
                WhatsApp / Mobile Number * (Portal Login ID)
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full rounded-xl border border-[#2a2a35] bg-[#1a1a24] px-3.5 py-2.5 text-xs text-white focus:border-[#7727ff] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#a0a0b0]">
                Email Address (Optional)
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="intern@example.com"
                className="w-full rounded-xl border border-[#2a2a35] bg-[#1a1a24] px-3.5 py-2.5 text-xs text-white focus:border-[#7727ff] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#a0a0b0]">
                Domain / Program Track
              </label>
              <select
                value={programId}
                onChange={(e) => handleProgramChange(e.target.value)}
                className="w-full rounded-xl border border-[#2a2a35] bg-[#1a1a24] px-3.5 py-2.5 text-xs text-white focus:border-[#7727ff] focus:outline-none"
              >
                <option value="">-- Select Program Track --</option>
                {programs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#a0a0b0]">Cohort Batch</label>
              <select
                value={batchId}
                onChange={(e) => {
                  setBatchId(e.target.value)
                  setTeamId('')
                }}
                className="w-full rounded-xl border border-[#2a2a35] bg-[#1a1a24] px-3.5 py-2.5 text-xs text-white focus:border-[#7727ff] focus:outline-none"
              >
                <option value="">-- Auto / None --</option>
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#a0a0b0]">Squad / Team</label>
              <select
                value={teamId}
                onChange={(e) => setTeamId(e.target.value)}
                className="w-full rounded-xl border border-[#2a2a35] bg-[#1a1a24] px-3.5 py-2.5 text-xs text-white focus:border-[#7727ff] focus:outline-none"
              >
                <option value="">-- Optional --</option>
                {filteredTeams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#a0a0b0]">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'active' | 'on_leave')}
                className="w-full rounded-xl border border-[#2a2a35] bg-[#1a1a24] px-3.5 py-2.5 text-xs text-white focus:border-[#7727ff] focus:outline-none"
              >
                <option value="active">Active</option>
                <option value="on_leave">On Leave</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#a0a0b0]">
                Monthly Stipend (INR)
              </label>
              <input
                type="number"
                min={0}
                step={1}
                value={monthlyStipend}
                onChange={(e) => setMonthlyStipend(e.target.value)}
                className="w-full rounded-xl border border-[#2a2a35] bg-[#1a1a24] px-3.5 py-2.5 text-xs text-white focus:border-[#7727ff] focus:outline-none"
              />
              <p className="mt-1 text-[10px] text-[#808095]">0 = unpaid / performance incentives.</p>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#a0a0b0]">
                Start / Joining Date
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl border border-[#2a2a35] bg-[#1a1a24] px-3.5 py-2.5 text-xs text-white focus:border-[#7727ff] focus:outline-none"
              />
            </div>
          </div>

          <div className="rounded-xl border border-[#2a2a35] bg-[#181622] p-3.5 space-y-3">
            <label className="flex cursor-pointer items-center justify-between gap-3">
              <div>
                <span className="flex items-center gap-1.5 text-xs font-bold text-white">
                  <Sparkles size={13} className="text-[#a77aff]" />
                  Also generate official Offer Letter immediately
                </span>
                <p className="text-[11px] text-[#8e8a99]">
                  Creates an `/offer/[id]` appointment link and includes it in the WhatsApp credentials message.
                </p>
              </div>
              <input
                type="checkbox"
                checked={issueOffer}
                onChange={(e) => setIssueOffer(e.target.checked)}
                className="size-4 accent-[#7727ff]"
              />
            </label>

            {issueOffer && (
              <div className="grid grid-cols-1 gap-3 border-t border-[#2a2a35] pt-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#a0a0b0]">
                    Offer Role Title
                  </label>
                  <input
                    type="text"
                    value={roleTitle}
                    onChange={(e) => setRoleTitle(e.target.value)}
                    className="w-full rounded-xl border border-[#2a2a35] bg-[#131318] px-3 py-2 text-xs text-white focus:border-[#7727ff] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#a0a0b0]">
                    Tenure (Months)
                  </label>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    value={durationMonths}
                    onChange={(e) => setDurationMonths(e.target.value)}
                    className="w-full rounded-xl border border-[#2a2a35] bg-[#131318] px-3 py-2 text-xs text-white focus:border-[#7727ff] focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2.5 text-[11px] text-emerald-200">
            <span className="flex items-center gap-2">
              <KeyRound size={14} className="shrink-0 text-emerald-400" />
              Credentials (`Login ID` + `DS@...` password) will be created automatically upon submission.
            </span>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#2a2a35] px-4 py-2 text-xs font-semibold text-[#a0a0b0] hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#7727ff] to-[#6417ed] px-5 py-2 text-xs font-bold text-white shadow-lg shadow-purple-500/20 hover:brightness-110 disabled:opacity-50"
            >
              {submitting ? <Loader2 size={14} className="animate-spin" /> : <UserPlus size={14} />}
              {submitting ? 'Creating Account & Credentials...' : 'Hire & Create Credentials'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
