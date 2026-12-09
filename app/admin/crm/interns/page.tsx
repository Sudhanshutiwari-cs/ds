'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  Award,
  Banknote,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  Filter,
  GitPullRequest,
  GraduationCap,
  KeyRound,
  Layers,
  Loader2,
  MessageCircle,
  MessageSquare,
  Phone,
  Plus,
  Printer,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Target,
  Trophy,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import {
  Batch,
  Certificate,
  InternDossier,
  InternOverviewItem,
  Program,
  ProvisionedInternCredentials,
  Team,
  adminResetInternCredentialsByUser,
  buildWhatsAppUrl,
  fetchBatches,
  fetchInternDossier,
  fetchInternsOverview,
  fetchPrograms,
  fetchSignedResumeUrl,
  fetchTeams,
  generateOfferLetter,
  getPublicSiteUrl,
  issueCertificate,
  updateInternProfileClient,
} from '@/lib/crm-supabase'
import { useAdmin } from '@/components/admin/AdminContext'
import { DirectHireInternModal } from '@/components/admin/DirectHireInternModal'
import { WhatsAppCredentialsModal } from '@/components/admin/WhatsAppCredentialsModal'
import { CertificatePreviewModal } from '@/components/CertificatePreviewModal'

type DossierTab =
  | 'overview'
  | 'offers'
  | 'work'
  | 'growth'
  | 'payroll'
  | 'whatsapp'

const STATUS_BADGE: Record<string, string> = {
  active: 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300',
  on_leave: 'border-amber-500/35 bg-amber-500/15 text-amber-300',
  completed: 'border-blue-500/35 bg-blue-500/15 text-blue-300',
  terminated: 'border-rose-500/35 bg-rose-500/15 text-rose-300',
}

function formatDate(iso?: string | null) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function AdminInternDirectoryPage() {
  const { adminRole, hasPermission, refreshPendingWhatsApp } = useAdmin()
  const canHire = hasPermission('crm:interns:hire')
  const canManageAssignments = hasPermission('crm:batches:manage') || canHire
  const canIssueCerts = hasPermission('crm:certificates:issue')

  const [interns, setInterns] = useState<InternOverviewItem[]>([])
  const [programs, setPrograms] = useState<Program[]>([])
  const [batches, setBatches] = useState<Batch[]>([])
  const [teams, setTeams] = useState<Team[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [batchFilter, setBatchFilter] = useState<string>('all')
  const [programFilter, setProgramFilter] = useState<string>('all')

  const [isHireModalOpen, setIsHireModalOpen] = useState(false)
  const [resettingUserId, setResettingUserId] = useState<string | null>(null)
  const [credsModal, setCredsModal] = useState<{
    applicantName: string
    credentials: ProvisionedInternCredentials
  } | null>(null)

  // 360 Intern Dossier state
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null)
  const [dossier, setDossier] = useState<InternDossier | null>(null)
  const [dossierLoading, setDossierLoading] = useState(false)
  const [dossierError, setDossierError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<DossierTab>('overview')

  // Inline Edit Profile inside Dossier
  const [editingProfile, setEditingProfile] = useState(false)
  const [savingEdit, setSavingEdit] = useState(false)
  const [editForm, setEditForm] = useState({
    fullName: '',
    phone: '',
    programId: '',
    batchId: '',
    teamId: '',
    status: 'active' as 'active' | 'completed' | 'terminated' | 'on_leave',
  })

  // Quick Issue Offer inside Dossier
  const [showQuickOffer, setShowQuickOffer] = useState(false)
  const [issuingOffer, setIssuingOffer] = useState(false)
  const [offerForm, setOfferForm] = useState({
    roleTitle: 'Software Engineering Intern',
    stipendAmount: '0',
    durationMonths: '3',
    startDate: new Date().toISOString().substring(0, 10),
  })

  // Quick Issue Certificate inside Dossier
  const [showQuickCert, setShowQuickCert] = useState(false)
  const [issuingCert, setIssuingCert] = useState(false)
  const [previewCert, setPreviewCert] = useState<Certificate | null>(null)
  const [certForm, setCertForm] = useState({
    title: 'Letter of Completion (LOC)',
    track: 'Full Stack Engineering',
    grade: 'A+',
    startDate: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString().substring(0, 10),
    completionDate: new Date().toISOString().substring(0, 10),
  })

  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  const loadDirectory = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const [internRows, progRows, batchRows, teamRows] = await Promise.all([
        fetchInternsOverview(adminRole),
        fetchPrograms(),
        fetchBatches(),
        fetchTeams(),
      ])
      setInterns(internRows)
      setPrograms(progRows)
      setBatches(batchRows)
      setTeams(teamRows)
    } catch (err: any) {
      setLoadError(err?.message || 'Failed to load intern directory.')
    } finally {
      setLoading(false)
    }
  }, [adminRole])

  useEffect(() => {
    loadDirectory()
  }, [loadDirectory])

  const openDossier = async (userId: string, preferredTab: DossierTab = 'overview') => {
    setSelectedUserId(userId)
    setActiveTab(preferredTab)
    setDossierLoading(true)
    setDossierError(null)
    setEditingProfile(false)
    setShowQuickOffer(false)
    setShowQuickCert(false)
    try {
      const data = await fetchInternDossier(userId, adminRole)
      setDossier(data)
      setEditForm({
        fullName: data.profile.full_name || '',
        phone: data.profile.phone || '',
        programId: data.profile.program_id || '',
        batchId: data.profile.batch_id || '',
        teamId: data.profile.team_id || '',
        status: data.profile.status || 'active',
      })
      const trackName = data.profile.program_title || 'Software Engineering'
      setOfferForm({
        roleTitle: `${trackName} Intern`,
        stipendAmount: '0',
        durationMonths: '3',
        startDate: new Date().toISOString().substring(0, 10),
      })
      const defaultStart = (
        data.profile.batch_start_date ||
        data.profile.joined_at ||
        new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString()
      ).split('T')[0]
      setCertForm({
        title: 'Letter of Completion (LOC)',
        track: trackName,
        grade: 'A+',
        startDate: defaultStart,
        completionDate: new Date().toISOString().substring(0, 10),
      })
    } catch (err: any) {
      setDossierError(err?.message || 'Failed to load intern details.')
    } finally {
      setDossierLoading(false)
    }
  }

  const handleResetCredentials = async (intern: { user_id: string; full_name: string }) => {
    setResettingUserId(intern.user_id)
    try {
      const creds = await adminResetInternCredentialsByUser(intern.user_id, adminRole)
      setCredsModal({ applicantName: intern.full_name, credentials: creds })
      refreshPendingWhatsApp().catch(() => {})
      await loadDirectory()
      if (selectedUserId === intern.user_id) {
        await openDossier(intern.user_id, activeTab)
      }
    } catch (err: any) {
      alert(`Failed to reset portal credentials: ${err?.message || err}`)
    } finally {
      setResettingUserId(null)
    }
  }

  const handleSaveProfileEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!dossier) return
    setSavingEdit(true)
    try {
      await updateInternProfileClient(
        dossier.profile.user_id,
        {
          fullName: editForm.fullName.trim(),
          phone: editForm.phone.trim(),
          programId: editForm.programId || null,
          batchId: editForm.batchId || null,
          teamId: editForm.teamId || null,
          status: editForm.status,
        },
        adminRole
      )
      setEditingProfile(false)
      await Promise.all([loadDirectory(), openDossier(dossier.profile.user_id, activeTab)])
    } catch (err: any) {
      alert(`Failed to update intern profile: ${err?.message || err}`)
    } finally {
      setSavingEdit(false)
    }
  }

  const handleQuickIssueOffer = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!dossier) return
    const parsedStipend = offerForm.stipendAmount.trim() === '' ? 0 : Number(offerForm.stipendAmount)
    if (!Number.isFinite(parsedStipend) || parsedStipend < 0) {
      alert('Enter a valid non-negative stipend.')
      return
    }
    const parsedDuration = Number(offerForm.durationMonths)
    if (!Number.isFinite(parsedDuration) || parsedDuration < 1) {
      alert('Enter a valid duration in months.')
      return
    }
    setIssuingOffer(true)
    try {
      await generateOfferLetter({
        applicationId: dossier.applications?.[0]?.id || undefined,
        applicantName: dossier.profile.full_name,
        phone: dossier.profile.phone || undefined,
        email: dossier.profile.contact_email || null,
        roleTitle: offerForm.roleTitle.trim() || 'Software Engineering Intern',
        stipendAmount: parsedStipend,
        startDate: offerForm.startDate,
        durationMonths: parsedDuration,
      })
      setShowQuickOffer(false)
      refreshPendingWhatsApp().catch(() => {})
      await openDossier(dossier.profile.user_id, 'offers')
    } catch (err: any) {
      alert(`Failed to issue offer letter: ${err?.message || err}`)
    } finally {
      setIssuingOffer(false)
    }
  }

  const handleQuickIssueCertificate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!dossier) return
    setIssuingCert(true)
    try {
      await issueCertificate({
        internId: dossier.profile.user_id,
        title: certForm.title,
        track: certForm.track.trim() || 'Full Stack Engineering',
        grade: certForm.grade,
        startDate: certForm.startDate,
        completionDate: certForm.completionDate,
      })
      setShowQuickCert(false)
      refreshPendingWhatsApp().catch(() => {})
      await Promise.all([loadDirectory(), openDossier(dossier.profile.user_id, 'payroll')])
    } catch (err: any) {
      alert(`Failed to issue certificate: ${err?.message || err}`)
    } finally {
      setIssuingCert(false)
    }
  }

  const handleOpenResume = async (resumePath: string) => {
    const { url, error } = await fetchSignedResumeUrl(resumePath, adminRole)
    if (!url) {
      alert(error || 'Unable to fetch signed resume URL.')
      return
    }
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  const copyText = (key: string, value: string) => {
    navigator.clipboard.writeText(value)
    setCopiedKey(key)
    setTimeout(() => setCopiedKey(null), 1800)
  }

  const filteredInterns = useMemo(() => {
    const q = searchTerm.trim().toLowerCase()
    return interns.filter((item) => {
      const matchesStatus = statusFilter === 'all' || item.status === statusFilter
      const matchesBatch =
        batchFilter === 'all' ||
        (batchFilter === 'unassigned' ? !item.batch_id : item.batch_id === batchFilter)
      const matchesProgram =
        programFilter === 'all' || item.program_id === programFilter
      const matchesQuery =
        !q ||
        item.full_name.toLowerCase().includes(q) ||
        (item.phone && item.phone.toLowerCase().includes(q)) ||
        (item.portal_login_id && item.portal_login_id.toLowerCase().includes(q)) ||
        (item.auth_email && item.auth_email.toLowerCase().includes(q)) ||
        (item.program_title && item.program_title.toLowerCase().includes(q))
      return matchesStatus && matchesBatch && matchesProgram && matchesQuery
    })
  }, [interns, searchTerm, statusFilter, batchFilter, programFilter])

  const stats = useMemo(
    () => ({
      total: interns.length,
      active: interns.filter((i) => i.status === 'active').length,
      withCredentials: interns.filter((i) => i.has_portal_account).length,
      certified: interns.filter((i) => i.certificates_count > 0).length,
    }),
    [interns]
  )

  const siteOrigin = getPublicSiteUrl(
    typeof window !== 'undefined' ? window.location.origin : undefined
  )

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#2a2a35] bg-[#131318] p-5 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-2xl font-bold text-white">Interns Directory &amp; Direct Hire</h2>
            <span className="rounded-full border border-[#7727ff]/35 bg-[#7727ff]/20 px-2.5 py-0.5 text-xs font-semibold text-[#c8b4ff]">
              {interns.length} Interns
            </span>
          </div>
          <p className="mt-1 text-sm text-[#a0a0b0]">
            Hire / onboard interns directly without applications, generate portal credentials, and inspect all intern records in one place.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canHire && (
            <button
              type="button"
              onClick={() => setIsHireModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7727ff] to-[#6417ed] px-4 py-2 text-xs font-bold text-white shadow-lg shadow-purple-500/20 hover:brightness-110"
            >
              <UserPlus size={15} />
              <span>Hire / Add Intern</span>
            </button>
          )}
          <button
            type="button"
            onClick={loadDirectory}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#2a2a35] bg-[#1a1a24] px-3 py-2 text-xs font-semibold text-[#d0ccda] hover:text-white"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#2a2a35] bg-[#131318] p-4">
          <div className="flex items-center justify-between text-xs text-[#a0a0b0]">
            <span>Total Interns</span>
            <Users size={15} className="text-[#a77aff]" />
          </div>
          <p className="mt-2 text-2xl font-black text-white">{stats.total}</p>
        </div>
        <div className="rounded-2xl border border-[#2a2a35] bg-[#131318] p-4">
          <div className="flex items-center justify-between text-xs text-[#a0a0b0]">
            <span>Currently Active</span>
            <UserCheck size={15} className="text-emerald-400" />
          </div>
          <p className="mt-2 text-2xl font-black text-emerald-400">{stats.active}</p>
        </div>
        <div className="rounded-2xl border border-[#2a2a35] bg-[#131318] p-4">
          <div className="flex items-center justify-between text-xs text-[#a0a0b0]">
            <span>Portal Logins Active</span>
            <KeyRound size={15} className="text-cyan-400" />
          </div>
          <p className="mt-2 text-2xl font-black text-cyan-300">{stats.withCredentials}</p>
        </div>
        <div className="rounded-2xl border border-[#2a2a35] bg-[#131318] p-4">
          <div className="flex items-center justify-between text-xs text-[#a0a0b0]">
            <span>Certified (LOR / LOC)</span>
            <Award size={15} className="text-amber-400" />
          </div>
          <p className="mt-2 text-2xl font-black text-amber-300">{stats.certified}</p>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#2a2a35] bg-[#131318] p-4 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#808095]" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by intern name, WhatsApp mobile, login ID, email, or track..."
            className="w-full rounded-xl border border-[#2a2a35] bg-[#1a1a24] py-2 pl-10 pr-4 text-xs text-white placeholder-[#606070] focus:border-[#7727ff] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <div className="flex items-center gap-1.5 text-[#a0a0b0]">
            <Filter size={13} />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-[#2a2a35] bg-[#1a1a24] px-3 py-2 text-xs text-white focus:border-[#7727ff] focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="on_leave">On Leave</option>
            <option value="completed">Completed</option>
            <option value="terminated">Terminated</option>
          </select>

          <select
            value={batchFilter}
            onChange={(e) => setBatchFilter(e.target.value)}
            className="rounded-xl border border-[#2a2a35] bg-[#1a1a24] px-3 py-2 text-xs text-white focus:border-[#7727ff] focus:outline-none"
          >
            <option value="all">All Batches</option>
            <option value="unassigned">Unassigned</option>
            {batches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>

          <select
            value={programFilter}
            onChange={(e) => setProgramFilter(e.target.value)}
            className="rounded-xl border border-[#2a2a35] bg-[#1a1a24] px-3 py-2 text-xs text-white focus:border-[#7727ff] focus:outline-none"
          >
            <option value="all">All Tracks</option>
            {programs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Directory Table */}
      <div className="overflow-hidden rounded-2xl border border-[#2a2a35] bg-[#131318]">
        {loadError && (
          <div className="border-b border-rose-500/30 bg-rose-500/10 px-5 py-3 text-xs text-rose-200">
            {loadError}
          </div>
        )}

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <Loader2 size={30} className="animate-spin text-[#7727ff]" />
            <p className="mt-3 text-xs text-[#a0a0b0]">Loading intern records...</p>
          </div>
        ) : filteredInterns.length === 0 ? (
          <div className="py-16 text-center">
            <Users size={36} className="mx-auto text-[#606070]" />
            <p className="mt-3 text-sm font-bold text-white">No interns match your filters</p>
            <p className="mt-1 text-xs text-[#a0a0b0]">
              {canHire
                ? 'Click "Hire / Add Intern" above to onboard an intern and issue portal credentials directly.'
                : 'Try adjusting your search or cohort filters.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#2a2a35] bg-[#181620] text-[#a0a0b0]">
                  <th className="px-5 py-3.5 font-semibold">Intern</th>
                  <th className="px-5 py-3.5 font-semibold">Portal Login &amp; WhatsApp</th>
                  <th className="px-5 py-3.5 font-semibold">Track / Batch / Squad</th>
                  <th className="px-5 py-3.5 font-semibold">Activity &amp; Progress</th>
                  <th className="px-5 py-3.5 font-semibold">Status</th>
                  <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2a2a35]">
                {filteredInterns.map((intern) => (
                  <tr
                    key={intern.user_id}
                    className="transition-colors hover:bg-[#1a1a24]/60"
                  >
                    <td className="px-5 py-4">
                      <button
                        type="button"
                        onClick={() => openDossier(intern.user_id)}
                        className="text-left group"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-white group-hover:text-[#c8b4ff] transition-colors">
                            {intern.full_name}
                          </span>
                          {intern.application_status ? (
                            <span className="rounded bg-[#7727ff]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#c8b4ff]">
                              Applied
                            </span>
                          ) : (
                            <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                              Direct Hire
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#808095]">
                          Joined {formatDate(intern.joined_at || intern.created_at)}
                          {intern.contact_email ? ` • ${intern.contact_email}` : ''}
                        </p>
                      </button>
                    </td>

                    <td className="px-5 py-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5 font-mono font-bold text-emerald-300">
                          <Phone size={12} />
                          <span>{intern.portal_login_id || intern.phone || 'No Phone'}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-[10px]">
                          {intern.has_portal_account ? (
                            <span className="inline-flex items-center gap-1 rounded border border-cyan-500/30 bg-cyan-500/10 px-1.5 py-0.5 font-semibold text-cyan-300">
                              <ShieldCheck size={10} /> Portal Account Active
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 font-semibold text-amber-300">
                              Needs Credentials
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-4">
                      <p className="font-semibold text-white">
                        {intern.program_title || <span className="text-[#606070] italic">No track</span>}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#a0a0b0]">
                        {intern.batch_name || 'No Batch'}
                        {intern.team_name ? ` • ${intern.team_name}` : ''}
                      </p>
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="rounded border border-[#2a2a35] bg-[#1a1a24] px-2 py-0.5 text-[#d0ccda]">
                          Tasks {intern.done_tasks}/{intern.total_tasks}
                        </span>
                        <span className="rounded border border-[#2a2a35] bg-[#1a1a24] px-2 py-0.5 text-[#c8b4ff]">
                          {intern.xp} XP • Lvl {intern.level}
                        </span>
                        {intern.certificates_count > 0 && (
                          <span className="rounded border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-amber-200">
                            {intern.certificates_count} Cert
                          </span>
                        )}
                        {intern.monthly_stipend !== null && (
                          <span className="rounded border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-emerald-300">
                            ₹{Number(intern.monthly_stipend).toLocaleString('en-IN')}/mo
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold capitalize ${
                          STATUS_BADGE[intern.status] || STATUS_BADGE.active
                        }`}
                      >
                        {intern.status.replace('_', ' ')}
                      </span>
                    </td>

                    <td className="px-5 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openDossier(intern.user_id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#3a3545] bg-[#1a1724] px-2.5 py-1.5 text-[11px] font-bold text-[#c8b4ff] hover:bg-[#252136]"
                        >
                          <Eye size={12} /> 360° Info
                        </button>
                        {canHire && (
                          <button
                            type="button"
                            disabled={resettingUserId === intern.user_id}
                            onClick={() => handleResetCredentials(intern)}
                            className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1.5 text-[11px] font-bold text-cyan-300 hover:bg-cyan-500/20 disabled:opacity-50"
                            title="Generate / Reset Portal ID & Password and send on WhatsApp"
                          >
                            {resettingUserId === intern.user_id ? (
                              <Loader2 size={12} className="animate-spin" />
                            ) : (
                              <KeyRound size={12} />
                            )}
                            <span>ID &amp; Pass</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 360 INTERN DOSSIER MODAL / DRAWER */}
      {selectedUserId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5 backdrop-blur-sm">
          <div className="flex h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#3a3545] bg-[#111016] shadow-2xl">
            {/* Dossier Top Bar */}
            <div className="flex items-start justify-between gap-4 border-b border-[#2a2a35] bg-[#16141f] px-6 py-4">
              {dossier ? (
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h3 className="text-lg font-black text-white">{dossier.profile.full_name}</h3>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold capitalize ${
                        STATUS_BADGE[dossier.profile.status] || STATUS_BADGE.active
                      }`}
                    >
                      {dossier.profile.status.replace('_', ' ')}
                    </span>
                    {dossier.gamification && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-purple-500/35 bg-purple-500/15 px-2.5 py-0.5 text-[10px] font-bold text-purple-200">
                        <Trophy size={10} /> {dossier.gamification.tier} • {dossier.gamification.xp} XP
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#a0a0b0]">
                    <span className="inline-flex items-center gap-1 font-mono text-emerald-300">
                      <Phone size={12} /> {dossier.profile.phone || 'No mobile recorded'}
                    </span>
                    <span>{dossier.profile.program_title || 'No track assigned'}</span>
                    <span>
                      {dossier.profile.batch_name || 'Unassigned Batch'}
                      {dossier.profile.team_name ? ` / ${dossier.profile.team_name}` : ''}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="text-sm font-bold text-white">Intern 360° Information</div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                {dossier && canManageAssignments && (
                  <button
                    type="button"
                    onClick={() => setEditingProfile((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#3a3545] bg-[#1a1a24] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#252532]"
                  >
                    <Edit3 size={13} /> {editingProfile ? 'Cancel Edit' : 'Edit / Assign'}
                  </button>
                )}
                {dossier && canHire && (
                  <button
                    type="button"
                    disabled={resettingUserId === dossier.profile.user_id}
                    onClick={() => handleResetCredentials(dossier.profile)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-600/20 border border-cyan-500/40 px-3 py-1.5 text-xs font-bold text-cyan-200 hover:bg-cyan-600/30 disabled:opacity-50"
                  >
                    {resettingUserId === dossier.profile.user_id ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <KeyRound size={13} />
                    )}
                    Reset &amp; Send WhatsApp Creds
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedUserId(null)
                    setDossier(null)
                  }}
                  aria-label="Close intern dossier"
                  className="rounded-lg p-1.5 text-[#a0a0b0] hover:bg-[#252532] hover:text-white"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Inline Edit Profile Panel */}
            {editingProfile && dossier && (
              <form
                onSubmit={handleSaveProfileEdit}
                className="border-b border-[#2a2a35] bg-[#14131c] px-6 py-4 space-y-3"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#a0a0b0]">Full Name</label>
                    <input
                      type="text"
                      required
                      disabled={!canHire}
                      value={editForm.fullName}
                      onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                      className="w-full rounded-xl border border-[#2a2a35] bg-[#1a1a24] px-3 py-2 text-xs text-white disabled:opacity-60"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#a0a0b0]">WhatsApp / Mobile</label>
                    <input
                      type="tel"
                      disabled={!canHire}
                      value={editForm.phone}
                      onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                      className="w-full rounded-xl border border-[#2a2a35] bg-[#1a1a24] px-3 py-2 text-xs text-white disabled:opacity-60"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#a0a0b0]">Status</label>
                    <select
                      disabled={!canHire}
                      value={editForm.status}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          status: e.target.value as 'active' | 'completed' | 'terminated' | 'on_leave',
                        })
                      }
                      className="w-full rounded-xl border border-[#2a2a35] bg-[#1a1a24] px-3 py-2 text-xs text-white disabled:opacity-60"
                    >
                      <option value="active">Active</option>
                      <option value="on_leave">On Leave</option>
                      <option value="completed">Completed</option>
                      <option value="terminated">Terminated</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#a0a0b0]">Program Track</label>
                    <select
                      disabled={!canHire}
                      value={editForm.programId}
                      onChange={(e) => setEditForm({ ...editForm, programId: e.target.value })}
                      className="w-full rounded-xl border border-[#2a2a35] bg-[#1a1a24] px-3 py-2 text-xs text-white disabled:opacity-60"
                    >
                      <option value="">-- No Program --</option>
                      {programs.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#a0a0b0]">Cohort Batch</label>
                    <select
                      value={editForm.batchId}
                      onChange={(e) => setEditForm({ ...editForm, batchId: e.target.value, teamId: '' })}
                      className="w-full rounded-xl border border-[#2a2a35] bg-[#1a1a24] px-3 py-2 text-xs text-white"
                    >
                      <option value="">-- No Batch --</option>
                      {batches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#a0a0b0]">Squad / Team</label>
                    <select
                      value={editForm.teamId}
                      onChange={(e) => setEditForm({ ...editForm, teamId: e.target.value })}
                      className="w-full rounded-xl border border-[#2a2a35] bg-[#1a1a24] px-3 py-2 text-xs text-white"
                    >
                      <option value="">-- No Squad --</option>
                      {teams
                        .filter((t) => !editForm.batchId || t.batch_id === editForm.batchId)
                        .map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                    </select>
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingProfile(false)}
                    className="rounded-xl border border-[#2a2a35] px-3.5 py-1.5 text-xs text-[#a0a0b0] hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingEdit}
                    className="rounded-xl bg-[#7727ff] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#6417ed] disabled:opacity-50"
                  >
                    {savingEdit ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            )}

            {/* Tabs */}
            {dossier && (
              <div className="flex overflow-x-auto border-b border-[#2a2a35] bg-[#13121a] px-6 text-xs font-bold">
                {(
                  [
                    { id: 'overview', label: 'Overview & Application' },
                    { id: 'offers', label: `Offers (${dossier.offers.length})` },
                    {
                      id: 'work',
                      label: `Tasks & PRs (${dossier.tasks.length + dossier.codeReviews.length})`,
                    },
                    {
                      id: 'growth',
                      label: `Standups, Leaves & Reviews (${dossier.standups.length + dossier.leaves.length + dossier.milestoneReviews.length})`,
                    },
                    {
                      id: 'payroll',
                      label: dossier.canViewPayroll
                        ? `Payroll & Certificates (${dossier.certificates.length})`
                        : `Certificates (${dossier.certificates.length})`,
                    },
                    { id: 'whatsapp', label: `WhatsApp Logs (${dossier.whatsappMessages.length})` },
                  ] as Array<{ id: DossierTab; label: string }>
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`whitespace-nowrap border-b-2 px-4 py-3 transition-colors ${
                      activeTab === tab.id
                        ? 'border-[#7727ff] text-[#c8b4ff]'
                        : 'border-transparent text-[#8e8a99] hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-6">
              {dossierLoading ? (
                <div className="flex flex-col items-center justify-center py-20">
                  <Loader2 size={28} className="animate-spin text-[#7727ff]" />
                  <p className="mt-3 text-xs text-[#a0a0b0]">Fetching complete 360° intern record...</p>
                </div>
              ) : dossierError ? (
                <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-4 text-xs text-rose-200">
                  {dossierError}
                </div>
              ) : dossier ? (
                <div className="space-y-6">
                  {/* TAB 1: OVERVIEW & APPLICATION */}
                  {activeTab === 'overview' && (
                    <div className="space-y-6">
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div className="rounded-2xl border border-[#2a2a35] bg-[#16151f] p-4 space-y-2.5 text-xs">
                          <h4 className="font-bold text-white flex items-center gap-2">
                            <KeyRound size={14} className="text-cyan-400" /> Portal Credentials &amp; Identity
                          </h4>
                          <div className="flex justify-between">
                            <span className="text-[#8e8a99]">Login ID (Mobile):</span>
                            <button
                              type="button"
                              onClick={() =>
                                dossier.profile.portal_login_id &&
                                copyText('login', dossier.profile.portal_login_id)
                              }
                              className="inline-flex items-center gap-1 font-mono font-bold text-emerald-300"
                            >
                              {dossier.profile.portal_login_id || 'Not set'}
                              {dossier.profile.portal_login_id &&
                                (copiedKey === 'login' ? (
                                  <CheckCircle2 size={11} className="text-emerald-400" />
                                ) : (
                                  <Copy size={11} className="opacity-70" />
                                ))}
                            </button>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span className="text-[#8e8a99]">Auth Email:</span>
                            <span className="truncate font-mono text-[#d0ccda]">
                              {dossier.profile.auth_email || 'None'}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-[#8e8a99]">Contact Email:</span>
                            <span className="text-white">
                              {dossier.profile.contact_email ||
                                dossier.applications?.[0]?.email ||
                                'Not provided'}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-[#8e8a99]">Account Status:</span>
                            <span
                              className={
                                dossier.profile.has_portal_account
                                  ? 'font-semibold text-emerald-300'
                                  : 'font-semibold text-amber-300'
                              }
                            >
                              {dossier.profile.has_portal_account
                                ? 'Confirmed & Ready for /portal'
                                : 'No Auth Account Yet'}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-[#8e8a99]">Last Portal Sign-In:</span>
                            <span className="text-[#d0ccda]">
                              {formatDate(dossier.profile.last_sign_in_at)}
                            </span>
                          </div>
                        </div>

                        <div className="rounded-2xl border border-[#2a2a35] bg-[#16151f] p-4 space-y-2.5 text-xs">
                          <h4 className="font-bold text-white flex items-center gap-2">
                            <Layers size={14} className="text-[#a77aff]" /> Cohort &amp; Engagement Summary
                          </h4>
                          <div className="flex justify-between">
                            <span className="text-[#8e8a99]">Program Track:</span>
                            <span className="font-semibold text-white">
                              {dossier.profile.program_title || 'Unassigned'}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-[#8e8a99]">Cohort Batch:</span>
                            <span className="text-[#c8b4ff]">
                              {dossier.profile.batch_name || 'Unassigned'}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-[#8e8a99]">Assigned Squad:</span>
                            <span className="text-white">
                              {dossier.profile.team_name || 'No Squad'}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-[#8e8a99]">Joined Date:</span>
                            <span className="text-white">
                              {formatDate(dossier.profile.joined_at || dossier.profile.created_at)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-[#8e8a99]">Gamification / Streak:</span>
                            <span className="text-amber-300 font-semibold">
                              {dossier.gamification
                                ? `${dossier.gamification.xp} XP • Lvl ${dossier.gamification.level} • ${dossier.gamification.streak_days}d streak`
                                : '0 XP • Apprentice'}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Linked Application / Resume / UTR */}
                      <div className="rounded-2xl border border-[#2a2a35] bg-[#16151f] p-4 text-xs space-y-3">
                        <h4 className="font-bold text-white flex items-center gap-2">
                          <GraduationCap size={14} className="text-[#a77aff]" /> Application &amp; Onboarding Source
                        </h4>
                        {dossier.applications.length === 0 ? (
                          <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3 text-emerald-200">
                            Onboarded directly from Admin Panel (no `/apply` application record required).
                          </div>
                        ) : (
                          <div className="space-y-3">
                            {dossier.applications.map((app) => (
                              <div
                                key={app.id}
                                className="rounded-xl border border-[#2a2a35] bg-[#131318] p-3.5 space-y-2"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="font-bold text-white">
                                    {app.program_title || 'Internship Application'} •{' '}
                                    <span className="uppercase text-[#c8b4ff]">{app.status}</span>
                                  </span>
                                  <span className="text-[#8e8a99]">{formatDate(app.created_at)}</span>
                                </div>
                                <div className="flex flex-wrap gap-3 text-[11px] text-[#a0a0b0]">
                                  <span>
                                    Fee Status:{' '}
                                    <strong className="text-white">
                                      ₹{app.payment_amount || 100} ({app.payment_status || 'unpaid'})
                                    </strong>
                                  </span>
                                  {app.payment_utr && <span>UTR: {app.payment_utr}</span>}
                                  {app.ai_match_score !== null && app.ai_match_score !== undefined && (
                                    <span>AI Score: {app.ai_match_score}%</span>
                                  )}
                                </div>
                                {app.cover_letter && (
                                  <p className="text-[#d0ccda] italic">&ldquo;{app.cover_letter}&rdquo;</p>
                                )}
                                {app.resume_path && (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenResume(app.resume_path)}
                                    className="inline-flex items-center gap-1 rounded-lg border border-[#3a3545] bg-[#1a1724] px-2.5 py-1 text-[11px] font-semibold text-[#c8b4ff] hover:bg-[#252136]"
                                  >
                                    <FileText size={12} /> View / Download Resume
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* TAB 2: OFFERS & ONBOARDING */}
                  {activeTab === 'offers' && (
                    <div className="space-y-4 text-xs">
                      <div className="flex items-center justify-between">
                        <h4 className="font-bold text-white">Issued Offer Letters</h4>
                        {canHire && (
                          <button
                            type="button"
                            onClick={() => setShowQuickOffer((v) => !v)}
                            className="inline-flex items-center gap-1 rounded-xl bg-emerald-600/20 border border-emerald-500/40 px-3 py-1.5 text-xs font-bold text-emerald-300 hover:bg-emerald-600/30"
                          >
                            <Plus size={13} /> {showQuickOffer ? 'Close Form' : 'Issue Offer Letter'}
                          </button>
                        )}
                      </div>

                      {showQuickOffer && (
                        <form
                          onSubmit={handleQuickIssueOffer}
                          className="rounded-2xl border border-emerald-500/30 bg-[#15181b] p-4 space-y-3"
                        >
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                              <label className="mb-1 block text-[11px] text-[#a0a0b0]">Role Title *</label>
                              <input
                                type="text"
                                required
                                value={offerForm.roleTitle}
                                onChange={(e) => setOfferForm({ ...offerForm, roleTitle: e.target.value })}
                                className="w-full rounded-xl border border-[#2a2a35] bg-[#131318] px-3 py-2 text-xs text-white"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-[11px] text-[#a0a0b0]">Monthly Stipend (₹)</label>
                              <input
                                type="number"
                                min={0}
                                value={offerForm.stipendAmount}
                                onChange={(e) =>
                                  setOfferForm({ ...offerForm, stipendAmount: e.target.value })
                                }
                                className="w-full rounded-xl border border-[#2a2a35] bg-[#131318] px-3 py-2 text-xs text-white"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-[11px] text-[#a0a0b0]">Tenure (Months)</label>
                              <input
                                type="number"
                                min={1}
                                value={offerForm.durationMonths}
                                onChange={(e) =>
                                  setOfferForm({ ...offerForm, durationMonths: e.target.value })
                                }
                                className="w-full rounded-xl border border-[#2a2a35] bg-[#131318] px-3 py-2 text-xs text-white"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-[11px] text-[#a0a0b0]">Start Date</label>
                              <input
                                type="date"
                                required
                                value={offerForm.startDate}
                                onChange={(e) => setOfferForm({ ...offerForm, startDate: e.target.value })}
                                className="w-full rounded-xl border border-[#2a2a35] bg-[#131318] px-3 py-2 text-xs text-white"
                              />
                            </div>
                          </div>
                          <div className="flex justify-end">
                            <button
                              type="submit"
                              disabled={issuingOffer}
                              className="rounded-xl bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
                            >
                              {issuingOffer ? 'Generating...' : 'Dispatch Offer Letter'}
                            </button>
                          </div>
                        </form>
                      )}

                      {dossier.offers.length === 0 ? (
                        <div className="rounded-2xl border border-[#2a2a35] bg-[#16151f] p-8 text-center text-[#8e8a99]">
                          No offer letters issued for this intern yet.
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {dossier.offers.map((offer) => {
                            const url = `${siteOrigin}/offer/${offer.id}`
                            const stipendVal = Number(offer.stipend_amount || 0)
                            return (
                              <div
                                key={offer.id}
                                className="rounded-2xl border border-[#2a2a35] bg-[#16151f] p-4 space-y-2"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div>
                                    <p className="text-sm font-bold text-white">{offer.role_title}</p>
                                    <p className="text-[11px] text-[#a0a0b0]">
                                      {stipendVal > 0
                                        ? `₹${stipendVal.toLocaleString('en-IN')}/month`
                                        : '₹0 / month (Performance Incentives)'}{' '}
                                      • {offer.duration_months} months • Starts {formatDate(offer.start_date)}
                                    </p>
                                  </div>
                                  <span
                                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                      offer.status === 'accepted'
                                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                                        : 'border-purple-500/40 bg-purple-500/15 text-purple-200'
                                    }`}
                                  >
                                    {offer.status}
                                  </span>
                                </div>
                                {offer.signature_data && (
                                  <p className="font-mono text-[11px] text-emerald-300">{offer.signature_data}</p>
                                )}
                                <div className="flex flex-wrap items-center gap-2 pt-1">
                                  <button
                                    type="button"
                                    onClick={() => copyText(`offer-${offer.id}`, url)}
                                    className="inline-flex items-center gap-1 rounded-lg border border-[#2a2a35] bg-[#131318] px-2.5 py-1 text-[11px] text-[#d0ccda] hover:text-white"
                                  >
                                    <Copy size={11} /> {copiedKey === `offer-${offer.id}` ? 'Copied!' : 'Copy Offer URL'}
                                  </button>
                                  <Link
                                    href={`/offer/${offer.id}`}
                                    target="_blank"
                                    className="inline-flex items-center gap-1 rounded-lg border border-purple-500/35 bg-purple-500/15 px-2.5 py-1 text-[11px] font-semibold text-purple-200 hover:bg-purple-500/25"
                                  >
                                    <ExternalLink size={11} /> Open Offer Letter
                                  </Link>
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 3: TASKS & CODE REVIEWS */}
                  {activeTab === 'work' && (
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 text-xs">
                      <div className="space-y-3">
                        <h4 className="font-bold text-white flex items-center gap-2">
                          <Sparkles size={14} className="text-[#a77aff]" /> Assigned Sprint Tasks ({dossier.tasks.length})
                        </h4>
                        {dossier.tasks.length === 0 ? (
                          <div className="rounded-xl border border-[#2a2a35] bg-[#16151f] p-6 text-center text-[#8e8a99]">
                            No sprint tasks assigned yet.
                          </div>
                        ) : (
                          dossier.tasks.map((task) => (
                            <div
                              key={task.id}
                              className="rounded-xl border border-[#2a2a35] bg-[#16151f] p-3.5 space-y-1.5"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <span className="font-bold text-white">{task.title}</span>
                                <span className="rounded border border-[#3a3545] bg-[#131318] px-2 py-0.5 text-[10px] uppercase text-[#c8b4ff]">
                                  {task.status}
                                </span>
                              </div>
                              {task.description && (
                                <p className="text-[11px] text-[#a0a0b0] line-clamp-2">{task.description}</p>
                              )}
                              <div className="flex items-center justify-between text-[10px] text-[#808095]">
                                <span>Priority: {task.priority}</span>
                                <span>Due: {formatDate(task.due_date)}</span>
                              </div>
                            </div>
                          ))
                        )}
                      </div>

                      <div className="space-y-3">
                        <h4 className="font-bold text-white flex items-center gap-2">
                          <GitPullRequest size={14} className="text-cyan-400" /> PR &amp; Code Reviews ({dossier.codeReviews.length})
                        </h4>
                        {dossier.codeReviews.length === 0 ? (
                          <div className="rounded-xl border border-[#2a2a35] bg-[#16151f] p-6 text-center text-[#8e8a99]">
                            No PR code reviews logged yet.
                          </div>
                        ) : (
                          dossier.codeReviews.map((pr) => (
                            <div
                              key={pr.id}
                              className="rounded-xl border border-[#2a2a35] bg-[#16151f] p-3.5 space-y-1.5"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <a
                                  href={pr.pr_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="font-bold text-cyan-300 hover:underline"
                                >
                                  {pr.pr_title}
                                </a>
                                <span className="rounded bg-[#131318] px-2 py-0.5 text-[10px] uppercase text-[#d0ccda]">
                                  {pr.status}
                                </span>
                              </div>
                              <p className="text-[11px] text-[#a0a0b0]">
                                Arch {pr.architecture_score}/10 • Clean {pr.clean_code_score}/10 • Perf {pr.performance_score}/10 • Tests {pr.tests_score}/10
                              </p>
                              {pr.feedback && <p className="text-[11px] text-[#d0ccda]">{pr.feedback}</p>}
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}

                  {/* TAB 4: STANDUPS, LEAVES, MENTORSHIP, REVIEWS, ACADEMY */}
                  {activeTab === 'growth' && (
                    <div className="space-y-6 text-xs">
                      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                        <div className="space-y-3">
                          <h4 className="font-bold text-white flex items-center gap-2">
                            <MessageSquare size={14} className="text-[#a77aff]" /> Recent Standups ({dossier.standups.length})
                          </h4>
                          {dossier.standups.length === 0 ? (
                            <div className="rounded-xl border border-[#2a2a35] bg-[#16151f] p-5 text-center text-[#8e8a99]">
                              No daily standups recorded.
                            </div>
                          ) : (
                            dossier.standups.slice(0, 6).map((s) => (
                              <div key={s.id} className="rounded-xl border border-[#2a2a35] bg-[#16151f] p-3.5 space-y-1">
                                <div className="flex justify-between font-bold text-white">
                                  <span>{formatDate(s.standup_date)}</span>
                                  {s.has_blockers && <span className="text-rose-400">Blocker Flagged</span>}
                                </div>
                                <p className="text-[#d0ccda]">
                                  <strong className="text-[#a0a0b0]">Today:</strong> {s.today}
                                </p>
                                {s.leader_feedback && (
                                  <p className="text-[#c8b4ff]">Feedback: {s.leader_feedback}</p>
                                )}
                              </div>
                            ))
                          )}
                        </div>

                        <div className="space-y-3">
                          <h4 className="font-bold text-white flex items-center gap-2">
                            <Calendar size={14} className="text-amber-300" /> Leaves &amp; Attendance ({dossier.leaves.length})
                          </h4>
                          {dossier.leaves.length === 0 ? (
                            <div className="rounded-xl border border-[#2a2a35] bg-[#16151f] p-5 text-center text-[#8e8a99]">
                              No leave requests submitted.
                            </div>
                          ) : (
                            dossier.leaves.map((lv) => (
                              <div key={lv.id} className="rounded-xl border border-[#2a2a35] bg-[#16151f] p-3.5 space-y-1">
                                <div className="flex justify-between font-bold text-white">
                                  <span>
                                    {lv.leave_type} ({lv.days_count}d)
                                  </span>
                                  <span className="uppercase text-[#c8b4ff]">{lv.status}</span>
                                </div>
                                <p className="text-[11px] text-[#a0a0b0]">
                                  {formatDate(lv.start_date)} → {formatDate(lv.end_date)}
                                </p>
                                <p className="text-[#d0ccda]">{lv.reason}</p>
                              </div>
                            ))
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                        <div className="space-y-3">
                          <h4 className="font-bold text-white flex items-center gap-2">
                            <Target size={14} className="text-emerald-400" /> Skill Evaluations &amp; PPO ({dossier.milestoneReviews.length})
                          </h4>
                          {dossier.milestoneReviews.length === 0 ? (
                            <div className="rounded-xl border border-[#2a2a35] bg-[#16151f] p-5 text-center text-[#8e8a99]">
                              No milestone evaluations yet.
                            </div>
                          ) : (
                            dossier.milestoneReviews.map((mr) => (
                              <div key={mr.id} className="rounded-xl border border-[#2a2a35] bg-[#16151f] p-3.5 space-y-1">
                                <div className="flex justify-between font-bold text-white">
                                  <span>{mr.milestone_type}</span>
                                  <span className="text-emerald-300">{mr.ppo_recommendation}</span>
                                </div>
                                <p className="text-[11px] text-[#a0a0b0]">
                                  Reviewer: {mr.reviewer_name} • Code {mr.code_quality}/5 • Delivery {mr.delivery_score || mr.velocity}/5
                                </p>
                                {mr.notes && <p className="text-[#d0ccda]">{mr.notes}</p>}
                              </div>
                            ))
                          )}
                        </div>

                        <div className="space-y-3">
                          <h4 className="font-bold text-white flex items-center gap-2">
                            <BookOpen size={14} className="text-[#a77aff]" /> Tech Academy LMS ({dossier.learningProgress.length})
                          </h4>
                          {dossier.learningProgress.length === 0 ? (
                            <div className="rounded-xl border border-[#2a2a35] bg-[#16151f] p-5 text-center text-[#8e8a99]">
                              No LMS modules started yet.
                            </div>
                          ) : (
                            dossier.learningProgress.map((lp) => (
                              <div key={lp.id} className="rounded-xl border border-[#2a2a35] bg-[#16151f] p-3.5 space-y-1.5">
                                <div className="flex justify-between font-bold text-white">
                                  <span>{lp.module_title || 'Module'}</span>
                                  <span className="text-[#c8b4ff]">{lp.progress_percent}%</span>
                                </div>
                                <div className="h-1.5 w-full rounded-full bg-[#2a2a35]">
                                  <div
                                    className="h-1.5 rounded-full bg-[#7727ff]"
                                    style={{ width: `${Math.min(100, lp.progress_percent || 0)}%` }}
                                  />
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB 5: PAYROLL & CERTIFICATES */}
                  {activeTab === 'payroll' && (
                    <div className="space-y-6 text-xs">
                      {dossier.canViewPayroll && (
                        <div className="rounded-2xl border border-[#2a2a35] bg-[#16151f] p-4 space-y-4">
                          <h4 className="font-bold text-white flex items-center gap-2">
                            <Banknote size={14} className="text-emerald-400" /> Stipend Structure &amp; Payslips
                          </h4>
                          {dossier.salaryStructure ? (
                            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 flex flex-wrap items-center justify-between gap-2">
                              <span className="font-bold text-white">
                                Configured Stipend: ₹
                                {Number(dossier.salaryStructure.base_amount || 0).toLocaleString('en-IN')} /{' '}
                                {dossier.salaryStructure.pay_cycle}
                              </span>
                              <span className="text-[#a0a0b0]">
                                Effective {formatDate(dossier.salaryStructure.effective_from)}
                              </span>
                            </div>
                          ) : (
                            <p className="text-[#8e8a99]">No salary structure configured.</p>
                          )}

                          {dossier.payslips.length > 0 && (
                            <div className="space-y-2">
                              {dossier.payslips.map((ps) => (
                                <div
                                  key={ps.id}
                                  className="flex items-center justify-between rounded-xl border border-[#2a2a35] bg-[#131318] px-3.5 py-2.5"
                                >
                                  <div>
                                    <p className="font-bold text-white">
                                      {formatDate(ps.period_start)} – {formatDate(ps.period_end)}
                                    </p>
                                    <p className="text-[11px] text-[#8e8a99]">
                                      Gross ₹{Number(ps.gross).toLocaleString('en-IN')} • Net ₹
                                      {Number(ps.net).toLocaleString('en-IN')}
                                    </p>
                                  </div>
                                  <span className="rounded border border-[#2a2a35] px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
                                    {ps.status}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      <div className="rounded-2xl border border-[#2a2a35] bg-[#16151f] p-4 space-y-4">
                        <div className="flex items-center justify-between">
                          <h4 className="font-bold text-white flex items-center gap-2">
                            <Award size={14} className="text-amber-300" /> Issued LOR &amp; LOC Certificates ({dossier.certificates.length})
                          </h4>
                          {canIssueCerts && (
                            <button
                              type="button"
                              onClick={() => setShowQuickCert((v) => !v)}
                              className="inline-flex items-center gap-1 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-500/25"
                            >
                              <Plus size={13} /> {showQuickCert ? 'Close Form' : 'Issue Certificate'}
                            </button>
                          )}
                        </div>

                        {showQuickCert && (
                          <form
                            onSubmit={handleQuickIssueCertificate}
                            className="rounded-xl border border-amber-500/30 bg-[#131318] p-4 space-y-3"
                          >
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                              <div>
                                <label className="mb-1 block text-[11px] text-[#a0a0b0]">Certificate Type</label>
                                <select
                                  value={certForm.title}
                                  onChange={(e) => setCertForm({ ...certForm, title: e.target.value })}
                                  className="w-full rounded-xl border border-[#2a2a35] bg-[#1a1a24] px-3 py-2 text-xs text-white"
                                >
                                  <option value="Letter of Completion (LOC)">Letter of Completion (LOC)</option>
                                  <option value="Letter of Recommendation (LOR)">Letter of Recommendation (LOR)</option>
                                  <option value="Internship Completion Certificate">Internship Completion Certificate</option>
                                </select>
                              </div>
                              <div>
                                <label className="mb-1 block text-[11px] text-[#a0a0b0]">Track</label>
                                <input
                                  type="text"
                                  required
                                  value={certForm.track}
                                  onChange={(e) => setCertForm({ ...certForm, track: e.target.value })}
                                  className="w-full rounded-xl border border-[#2a2a35] bg-[#1a1a24] px-3 py-2 text-xs text-white"
                                />
                              </div>
                              <div>
                                <label className="mb-1 block text-[11px] text-[#a0a0b0]">Grade</label>
                                <select
                                  value={certForm.grade}
                                  onChange={(e) => setCertForm({ ...certForm, grade: e.target.value })}
                                  className="w-full rounded-xl border border-[#2a2a35] bg-[#1a1a24] px-3 py-2 text-xs text-white"
                                >
                                  <option value="A+">A+</option>
                                  <option value="A">A</option>
                                  <option value="B+">B+</option>
                                </select>
                              </div>
                            </div>
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                              <div>
                                <label className="mb-1 block text-[11px] text-[#a0a0b0]">Internship Start Date</label>
                                <input
                                  type="date"
                                  required
                                  value={certForm.startDate}
                                  onChange={(e) => setCertForm({ ...certForm, startDate: e.target.value })}
                                  className="w-full rounded-xl border border-[#2a2a35] bg-[#1a1a24] px-3 py-2 text-xs text-white"
                                />
                              </div>
                              <div>
                                <label className="mb-1 block text-[11px] text-[#a0a0b0]">Completion Date</label>
                                <input
                                  type="date"
                                  required
                                  value={certForm.completionDate}
                                  onChange={(e) => setCertForm({ ...certForm, completionDate: e.target.value })}
                                  className="w-full rounded-xl border border-[#2a2a35] bg-[#1a1a24] px-3 py-2 text-xs text-white"
                                />
                              </div>
                            </div>
                            <div className="flex justify-end">
                              <button
                                type="submit"
                                disabled={issuingCert}
                                className="rounded-xl bg-amber-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-amber-500 disabled:opacity-50"
                              >
                                {issuingCert ? 'Issuing...' : 'Issue & Queue WhatsApp'}
                              </button>
                            </div>
                          </form>
                        )}

                        {dossier.certificates.length === 0 ? (
                          <p className="text-[#8e8a99]">No certificates issued yet.</p>
                        ) : (
                          <div className="space-y-2.5">
                            {dossier.certificates.map((cert) => (
                              <div
                                key={cert.id}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2a2a35] bg-[#131318] p-3.5"
                              >
                                <div>
                                  <p className="font-bold text-white">
                                    {cert.title} • Grade {cert.grade}
                                  </p>
                                  <p className="text-[11px] text-[#8e8a99] font-mono">
                                    {cert.certificate_number} • Code: {cert.verification_code}
                                  </p>
                                </div>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPreviewCert({
                                        ...cert,
                                        interns: {
                                          user_id: dossier.profile.user_id,
                                          full_name: dossier.profile.full_name,
                                          phone: dossier.profile.phone,
                                          joined_at: dossier.profile.joined_at,
                                          batches: dossier.profile.batch_name
                                            ? {
                                                name: dossier.profile.batch_name,
                                                start_date: dossier.profile.batch_start_date,
                                                end_date: dossier.profile.batch_end_date,
                                                programs: dossier.profile.program_title
                                                  ? { title: dossier.profile.program_title }
                                                  : undefined,
                                              }
                                            : undefined,
                                        },
                                      })
                                    }
                                    className="inline-flex items-center gap-1 rounded-lg border border-purple-500/35 bg-purple-500/15 px-2.5 py-1 text-[11px] font-bold text-purple-200 hover:bg-purple-500/25"
                                  >
                                    <Printer size={11} /> Preview
                                  </button>
                                  <Link
                                    href={`/verify/${cert.verification_code}`}
                                    target="_blank"
                                    className="inline-flex items-center gap-1 rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-[11px] font-bold text-amber-200 hover:bg-amber-500/20"
                                  >
                                    <ExternalLink size={11} /> Verify Link
                                  </Link>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* TAB 6: WHATSAPP OUTBOX HISTORY */}
                  {activeTab === 'whatsapp' && (
                    <div className="space-y-3 text-xs">
                      <h4 className="font-bold text-white flex items-center gap-2">
                        <MessageCircle size={14} className="text-emerald-400" /> WhatsApp Notification History ({dossier.whatsappMessages.length})
                      </h4>
                      {dossier.whatsappMessages.length === 0 ? (
                        <div className="rounded-2xl border border-[#2a2a35] bg-[#16151f] p-8 text-center text-[#8e8a99]">
                          No WhatsApp messages logged for this intern yet.
                        </div>
                      ) : (
                        dossier.whatsappMessages.map((msg) => {
                          const waHref = buildWhatsAppUrl(msg.phone_digits || msg.phone, msg.message_text)
                          return (
                            <div
                              key={msg.id}
                              className="rounded-xl border border-[#2a2a35] bg-[#16151f] p-4 space-y-2"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-bold text-white">
                                  {msg.reference_label || msg.event_type}
                                </span>
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${
                                      msg.status === 'sent'
                                        ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                                        : 'border-amber-500/35 bg-amber-500/15 text-amber-300'
                                    }`}
                                  >
                                    {msg.status}
                                  </span>
                                  <span className="text-[11px] text-[#808095]">
                                    <Clock size={10} className="inline mr-1" />
                                    {formatDate(msg.sent_at || msg.created_at)}
                                  </span>
                                </div>
                              </div>
                              <pre className="whitespace-pre-wrap rounded-lg border border-[#2a2a35] bg-[#111016] p-3 font-sans text-[11px] text-[#d0ccda]">
                                {msg.message_text}
                              </pre>
                              {waHref && (
                                <a
                                  href={waHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-500"
                                >
                                  <MessageCircle size={12} /> Send / Resend via WhatsApp
                                </a>
                              )}
                            </div>
                          )
                        })
                      )}
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      )}

      {/* DIRECT HIRE MODAL */}
      {canHire && (
        <DirectHireInternModal
          isOpen={isHireModalOpen}
          onClose={() => setIsHireModalOpen(false)}
          programs={programs}
          batches={batches}
          teams={teams}
          onSuccess={(result, internName) => {
            setCredsModal({ applicantName: internName, credentials: result })
            loadDirectory()
          }}
        />
      )}

      {/* CREDENTIALS & WHATSAPP MODAL */}
      {credsModal && (
        <WhatsAppCredentialsModal
          applicantName={credsModal.applicantName}
          credentials={credsModal.credentials}
          onClose={() => setCredsModal(null)}
        />
      )}

      <CertificatePreviewModal cert={previewCert} onClose={() => setPreviewCert(null)} />
    </div>
  )
}
