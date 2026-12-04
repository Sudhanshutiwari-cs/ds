'use client'

import React, { useEffect, useId, useState } from 'react'
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  GraduationCap,
  Loader2,
  Paperclip,
  Search,
  Send,
  UploadCloud,
  X,
} from 'lucide-react'
import { crmSupabase, fetchPrograms, submitApplication, Program } from '@/lib/crm-supabase'

function parseProgramDetails(description: string | null) {
  if (!description) {
    return { eligibility: 'All courses', summary: '' }
  }
  const match = description.match(/^Open to:\s*([^•]+?)\s*•\s*(.+)$/i)
  if (match) {
    return {
      eligibility: match[1].trim(),
      summary: match[2].trim(),
    }
  }
  return {
    eligibility: 'Engineering & Tech',
    summary: description,
  }
}

export default function ApplyPage() {
  const [programs, setPrograms] = useState<Program[]>([])
  const [loadingPrograms, setLoadingPrograms] = useState(true)
  const [programSearch, setProgramSearch] = useState('')
  const [eligibilityFilter, setEligibilityFilter] = useState<'all' | 'all_courses' | 'basic_training'>('all')

  const formHeadingId = useId()
  const nameId = useId()
  const emailId = useId()
  const phoneId = useId()
  const resumeId = useId()
  const resumeHelpId = useId()
  const coverLetterId = useId()
  const searchId = useId()

  // Form State
  const [formData, setFormData] = useState({
    applicantName: '',
    email: '',
    phone: '',
    programId: '',
    coverLetter: '',
  })
  const [resumeFile, setResumeFile] = useState<File | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitSuccess, setSubmitSuccess] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  // Fetch active programs from Supabase (with resilient fallback)
  useEffect(() => {
    async function loadPrograms() {
      try {
        const data = await fetchPrograms()
        if (data && data.length > 0) {
          setPrograms(data)
          setFormData((prev) => ({ ...prev, programId: prev.programId || data[0].id }))
        }
      } catch (err) {
        console.error('Failed to fetch programs:', err)
      } finally {
        setLoadingPrograms(false)
      }
    }
    loadPrograms()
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)
    setErrorMessage(null)

    try {
      if (!formData.applicantName.trim() || !formData.email.trim()) {
        throw new Error('Please fill in your name and email address.')
      }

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

      await submitApplication({
        programId: effectiveProgramId,
        applicantName: formData.applicantName.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        coverLetter: formData.coverLetter.trim(),
        resumeFile: resumeFile || undefined,
      })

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
      {/* Header */}
      <header className="mx-auto flex h-20 max-w-5xl items-center justify-between px-4 sm:h-24 sm:px-6">
        <a href="/" aria-label="DS Softwares home" className="text-xl font-black tracking-[-0.04em] sm:text-2xl">
          <span className="text-[#7727ff]">DS</span>Softwares<span className="text-[#7727ff]">.</span>
        </a>
        <a
          href="/"
          className="inline-flex items-center gap-2 text-xs font-bold text-[#aaa6b5] transition-colors hover:text-[#f7f5ff] sm:text-sm"
        >
          <ArrowLeft size={16} /> Back to Home
        </a>
      </header>

      {/* Main Container */}
      <div className="relative mx-auto max-w-4xl px-4 pb-24 pt-6 sm:px-6 sm:pt-10">
        {/* Ambient Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-0 h-96 w-4/5 -translate-x-1/2 bg-[radial-gradient(ellipse_at_center,#7727ff45,transparent_70%)] blur-3xl"
        />

        {/* Title & Headline */}
        <div className="relative text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#7727ff55] bg-[#7727ff15] px-4 py-1.5 text-xs font-bold uppercase tracking-[0.2em] text-[#b58cff]">
            <GraduationCap size={14} className="text-[#a77aff]" /> Internship Program 2026
          </div>

          <h1 id={formHeadingId} className="mt-5 text-balance text-3xl font-black tracking-tight sm:text-4xl lg:text-5xl">
            Build real skills.{' '}
            <span className="bg-gradient-to-r from-[#a77aff] via-[#f7f5ff] to-[#7727ff] bg-clip-text text-transparent">
              Accelerate your career.
            </span>
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-[#c2becb] sm:text-base">
            Open to students from all academic courses—choose from marketing, business, design, analytics, AI automation,
            HR, and engineering tracks with guided mentorship.
          </p>
        </div>

        {/* Application Box */}
        <div className="relative mt-10 rounded-3xl border border-[#3f3b49] bg-[#111013]/90 p-6 shadow-2xl backdrop-blur-xl sm:p-10">
          {submitSuccess ? (
            <div className="py-12 text-center" role="status" aria-live="polite">
              <div className="mx-auto flex size-16 items-center justify-center rounded-2xl border border-[#22c55e]/30 bg-[#22c55e]/15 text-[#22c55e] shadow-[0_0_30px_#22c55e33]">
                <CheckCircle2 size={32} />
              </div>

              <h2 className="mt-6 text-2xl font-black text-white sm:text-3xl">Application Received!</h2>
              <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#aaa6b5]">
                Thank you for applying for{' '}
                <strong className="text-white">{selectedProgram?.title || 'our internship program'}</strong>,{' '}
                <strong className="text-white">{formData.applicantName}</strong>. Our mentors review applications on a
                rolling basis and will reach out to <span className="text-[#a77aff]">{formData.email}</span> within 3–5
                business days.
              </p>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSubmitSuccess(false)
                    setFormData({
                      applicantName: '',
                      email: '',
                      phone: '',
                      programId: programs[0]?.id || '',
                      coverLetter: '',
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
            <form onSubmit={handleSubmit} method="POST" aria-labelledby={formHeadingId} className="space-y-6">
              {errorMessage && (
                <div
                  role="alert"
                  aria-live="assertive"
                  className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs font-medium text-rose-300"
                >
                  {errorMessage}
                </div>
              )}

              {/* Program Selector */}
              <fieldset className="space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <legend className="text-xs font-bold uppercase tracking-wider text-[#aaa6b5]">
                    Select Internship Program <span aria-hidden="true">*</span>{' '}
                    <span className="ml-1 text-[#a77aff]">({programs.length} Tracks)</span>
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

              {/* Personal Details */}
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
                  <label htmlFor={emailId} className="mb-2 block text-xs font-bold uppercase tracking-wider text-[#aaa6b5]">
                    Email Address <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id={emailId}
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    enterKeyHint="next"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-[#2b2735] bg-[#18161f] px-4 py-3 text-base sm:text-sm text-white placeholder-[#605d6a] transition-all focus:border-[#7727ff] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor={phoneId} className="mb-2 block text-xs font-bold uppercase tracking-wider text-[#aaa6b5]">
                  Phone Number
                </label>
                <input
                  id={phoneId}
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  inputMode="tel"
                  enterKeyHint="next"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="+91 98765 43210"
                  className="w-full rounded-xl border border-[#2b2735] bg-[#18161f] px-4 py-3 text-base sm:text-sm text-white placeholder-[#605d6a] transition-all focus:border-[#7727ff] focus:outline-none"
                />
              </div>

              {/* Resume Upload */}
              <div>
                <label htmlFor={resumeId} className="mb-2 block text-xs font-bold uppercase tracking-wider text-[#aaa6b5]">
                  Resume / CV (PDF, DOCX)
                </label>
                <div className="relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#3a3545] bg-[#16141c] p-6 transition-all hover:border-[#7727ff88] focus-within:border-[#7727ff]">
                  <input
                    id={resumeId}
                    name="resume"
                    type="file"
                    accept=".pdf,.doc,.docx"
                    aria-describedby={resumeHelpId}
                    onChange={handleFileChange}
                    className="absolute inset-0 cursor-pointer opacity-0"
                  />
                  <UploadCloud size={28} className="text-[#a77aff]" />
                  <p className="mt-2 text-xs font-bold text-white">
                    {resumeFile ? resumeFile.name : 'Click or drag your resume to upload'}
                  </p>
                  <p id={resumeHelpId} className="mt-1 text-[11px] text-[#8e8a99]">
                    PDF or DOCX up to 10MB (optional for beginner tracks)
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
                  Brief Intro & Why DS Softwares?
                </label>
                <textarea
                  id={coverLetterId}
                  name="coverLetter"
                  rows={4}
                  value={formData.coverLetter}
                  onChange={(e) => setFormData({ ...formData, coverLetter: e.target.value })}
                  placeholder="Tell us about your course, interests, tools you've explored, or what you want to learn..."
                  className="w-full rounded-xl border border-[#2b2735] bg-[#18161f] px-4 py-3 text-base sm:text-sm text-white placeholder-[#605d6a] transition-all focus:border-[#7727ff] focus:outline-none"
                />
              </div>

              {/* Submit CTA */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="group inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#6417ed] py-3.5 text-sm font-bold text-white shadow-[0_0_25px_#7727ff55] transition-all hover:bg-[#7727ff] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a5cff] disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 size={18} className="animate-spin" /> Uploading & Submitting...
                  </>
                ) : (
                  <>
                    Submit Application <Send size={16} className="transition-transform group-hover:translate-x-1" />
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </main>
  )
}
