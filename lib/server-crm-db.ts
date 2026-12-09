import { createHash, randomInt } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { buildWhatsAppUrl, normalizePhoneDigits } from './phone'

const PASSWORD_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

function getServerRpcProof(): string {
  const explicit = process.env.CRM_RPC_SECRET?.trim()
  if (explicit) {
    return createHash('sha256').update(`ds-crm-rpc-v1:${explicit}`).digest('hex')
  }

  const dbUrl = process.env.CRM_DATABASE_URL || process.env.DATABASE_URL
  if (!dbUrl) {
    throw new Error(
      'Server CRM credentials config is not configured (missing CRM_DATABASE_URL or CRM_RPC_SECRET).'
    )
  }

  let password = ''
  try {
    password = decodeURIComponent(new URL(dbUrl).password || '')
  } catch {
    throw new Error('Invalid CRM_DATABASE_URL format.')
  }

  if (!password) {
    throw new Error('CRM_DATABASE_URL is missing database password.')
  }

  return createHash('sha256').update(`ds-crm-rpc-v1:${password}`).digest('hex')
}

function createServerSupabaseAnonClient(accessToken?: string) {
  const supabaseUrl =
    process.env.NEXT_PUBLIC_CRM_SUPABASE_URL || 'https://uchjkqragyvtoriflmjp.supabase.co'
  const supabaseAnonKey =
    process.env.NEXT_PUBLIC_CRM_SUPABASE_ANON_KEY ||
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVjaGprcXJhZ3l2dG9yaWZsbWpwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQxMzc3MTAsImV4cCI6MjEwOTcxMzcxMH0.nu_jiYfH3Z-tTtdLvGMf9aXauMxF2SU049MAzKTeHbM'

  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    ...(accessToken
      ? {
          global: {
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
          },
        }
      : {}),
  })
}

export function generatePortalPassword(): string {
  let suffix = ''
  for (let i = 0; i < 6; i += 1) {
    suffix += PASSWORD_ALPHABET[randomInt(0, PASSWORD_ALPHABET.length)]
  }
  return `DS@${suffix}`
}

export function formatLoginMobile(digits: string): string {
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2)
  }
  return digits
}

export function syntheticAuthEmailForDigits(digits: string): string {
  return `wa.${digits}@intern.dssoftwares.in`
}

export function buildCredentialsWhatsAppMessage(params: {
  fullName: string
  loginId: string
  portalPassword: string | null
  programTitle?: string | null
  utrNumber?: string | null
  payableAmount?: number | null
  couponCode?: string | null
  paymentStatus?: string | null
  portalUrl: string
  offerUrl?: string | null
  batchName?: string | null
  alreadyRegistered?: boolean
  isReset?: boolean
  isDirectHire?: boolean
}): string {
  const track = params.programTitle || 'DS Softwares Internship'
  let utrPart = params.utrNumber ? ` (UTR: ${params.utrNumber} — Verifying)` : ''
  if (params.payableAmount === 0 && params.couponCode) {
    utrPart = ` (Coupon ${params.couponCode} applied — ₹0 Verified)`
  } else if (params.utrNumber && params.payableAmount !== null && params.payableAmount !== undefined) {
    const statusLabel = params.paymentStatus === 'success' ? 'Verified' : 'Verifying'
    const couponTag = params.couponCode ? ` via ${params.couponCode}` : ''
    utrPart = ` (₹${params.payableAmount}${couponTag}, UTR: ${params.utrNumber} — ${statusLabel})`
  }

  if (params.alreadyRegistered && !params.portalPassword) {
    return [
      `Hi ${params.fullName},`,
      `Your internship application for *${track}*${utrPart} has been received!`,
      ``,
      `Your mobile number is already linked to an active *Intern Portal* account:`,
      `• *Portal Link*: ${params.portalUrl}`,
      `• *Login ID (Mobile)*: ${params.loginId}`,
      ``,
      `Use your existing password to sign in (or ask DS Softwares Admin if you need a password reset). All payment, offer letter, and LOR/LOC updates will be sent to this WhatsApp number only.`,
    ].join('\n')
  }

  let header = `Hi ${params.fullName}, thank you for applying to *${track}* at *DS Softwares Agency*${utrPart}!`
  if (params.isReset) {
    header = `Hi ${params.fullName}, here are your updated *DS Softwares Intern Portal* credentials:`
  } else if (params.isDirectHire) {
    const cohortLine = params.batchName ? ` (${params.batchName})` : ''
    header = `Hi ${params.fullName}, welcome to *DS Softwares Agency*! You have been onboarded to *${track}*${cohortLine}.`
  }

  const lines = [
    header,
    ``,
    `Your Intern Portal account is now active:`,
    `• *Portal Link*: ${params.portalUrl}`,
    `• *Login ID (Registered Mobile)*: ${params.loginId}`,
    `• *Password*: ${params.portalPassword}`,
  ]

  if (params.offerUrl) {
    lines.push(`• *Official Offer Letter*: ${params.offerUrl}`)
  }

  lines.push(
    ``,
    `All sprint tasks, standups, Offer Letter, Training Schedule & LOR/LOC certificate updates will be sent to this registered WhatsApp number only.`
  )

  return lines.join('\n')
}

export async function dispatchAutomaticWhatsAppMessage(
  phoneDigits: string,
  message: string
): Promise<{ deliveryMode: 'api_sent' | 'wa_link'; apiError?: string }> {
  const cloudToken = process.env.WHATSAPP_CLOUD_API_TOKEN
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID
  const webhookUrl = process.env.WHATSAPP_WEBHOOK_URL

  if (cloudToken && phoneNumberId) {
    try {
      const resp = await fetch(`https://graph.facebook.com/v21.0/${phoneNumberId}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cloudToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: phoneDigits,
          type: 'text',
          text: { body: message },
        }),
      })
      if (resp.ok) {
        return { deliveryMode: 'api_sent' }
      }
      const errText = await resp.text().catch(() => resp.statusText)
      return { deliveryMode: 'wa_link', apiError: `WhatsApp Cloud API: ${errText}` }
    } catch (err: any) {
      return { deliveryMode: 'wa_link', apiError: err?.message || 'WhatsApp API call failed' }
    }
  }

  if (webhookUrl) {
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (process.env.WHATSAPP_WEBHOOK_TOKEN) {
        headers.Authorization = `Bearer ${process.env.WHATSAPP_WEBHOOK_TOKEN}`
      }
      const resp = await fetch(webhookUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({ phone: phoneDigits, message }),
      })
      if (resp.ok) {
        return { deliveryMode: 'api_sent' }
      }
      return { deliveryMode: 'wa_link', apiError: `Webhook returned ${resp.status}` }
    } catch (err: any) {
      return { deliveryMode: 'wa_link', apiError: err?.message || 'Webhook delivery failed' }
    }
  }

  return { deliveryMode: 'wa_link' }
}

async function recordWhatsAppOutboxItem(params: {
  recipientName: string
  phone: string
  phoneDigits: string
  eventType: string
  messageText: string
  deliveryMode: 'api_sent' | 'wa_link'
  applicationId?: string | null
  referenceLabel?: string | null
}): Promise<string | null> {
  const supabase = createServerSupabaseAnonClient()
  const { data, error } = await supabase.rpc('crm_record_whatsapp_outbox', {
    p_server_proof: getServerRpcProof(),
    p_recipient_name: params.recipientName,
    p_phone: params.phone,
    p_phone_digits: params.phoneDigits,
    p_event_type: params.eventType,
    p_message_text: params.messageText,
    p_delivery_mode: params.deliveryMode,
    p_application_id: params.applicationId || null,
    p_reference_label: params.referenceLabel || null,
  })
  if (error) {
    throw new Error(error.message)
  }
  return (data as string) || null
}

/**
 * Shared dispatch & outbox logging tail for credential provisioning/reset flows.
 */
async function dispatchCredentialsNotification(params: {
  fullName: string
  rawPhone: string
  digits: string
  loginId: string
  portalPassword: string | null
  programTitle?: string | null
  utrNumber?: string | null
  payableAmount?: number | null
  couponCode?: string | null
  paymentStatus?: string | null
  portalUrl: string
  offerUrl?: string | null
  batchName?: string | null
  alreadyRegistered?: boolean
  isReset?: boolean
  isDirectHire?: boolean
  eventType: 'credentials_issued' | 'credentials_reset' | 'application_received'
  applicationId?: string | null
  referenceLabel?: string | null
}) {
  const whatsappMessage = buildCredentialsWhatsAppMessage({
    fullName: params.fullName,
    loginId: params.loginId,
    portalPassword: params.portalPassword,
    programTitle: params.programTitle,
    utrNumber: params.utrNumber,
    payableAmount: params.payableAmount,
    couponCode: params.couponCode,
    paymentStatus: params.paymentStatus,
    portalUrl: params.portalUrl,
    offerUrl: params.offerUrl,
    batchName: params.batchName,
    alreadyRegistered: params.alreadyRegistered,
    isReset: params.isReset,
    isDirectHire: params.isDirectHire,
  })
  const whatsappUrl = buildWhatsAppUrl(params.digits, whatsappMessage)
  const { deliveryMode, apiError } = await dispatchAutomaticWhatsAppMessage(
    params.digits,
    whatsappMessage
  )
  const outboxId = await recordWhatsAppOutboxItem({
    recipientName: params.fullName,
    phone: params.rawPhone,
    phoneDigits: params.digits,
    eventType: params.eventType,
    messageText: whatsappMessage,
    deliveryMode,
    applicationId: params.applicationId || null,
    referenceLabel: params.referenceLabel || null,
  }).catch(() => null)

  return {
    whatsappUrl,
    whatsappMessage,
    deliveryMode,
    apiError: apiError || null,
    outboxId,
  }
}

export async function provisionInternOnApply(params: {
  applicationId: string
  fullName: string
  phone: string
  optionalEmail?: string | null
  programId?: string | null
  programTitle?: string | null
  utrNumber?: string | null
  payableAmount?: number | null
  couponCode?: string | null
  paymentStatus?: string | null
  portalOrigin: string
}) {
  const digits = normalizePhoneDigits(params.phone)
  if (!digits || digits.length < 10) {
    throw new Error('Valid WhatsApp / mobile number is required to create portal credentials.')
  }

  const loginId = formatLoginMobile(digits)
  const portalUrl = `${params.portalOrigin.replace(/\/$/, '')}/portal`
  const candidatePassword = generatePortalPassword()
  const cleanUtr = (params.utrNumber || '').trim().toUpperCase()
  const supabase = createServerSupabaseAnonClient()

  const { data, error } = await supabase.rpc('crm_provision_intern_on_apply', {
    p_server_proof: getServerRpcProof(),
    p_application_id: params.applicationId,
    p_full_name: params.fullName,
    p_phone: params.phone,
    p_phone_digits: digits,
    p_optional_email: params.optionalEmail || null,
    p_program_id: params.programId || null,
    p_utr_number: cleanUtr || 'FREE-WAIVER',
    p_login_id: loginId,
    p_generated_password: candidatePassword,
  })

  if (error) {
    throw new Error(error.message || 'Failed to provision intern portal credentials.')
  }

  const payload = (data || {}) as {
    user_id: string
    already_registered: boolean
    portal_password: string | null
  }

  const userId = payload.user_id
  const alreadyRegistered = Boolean(payload.already_registered)
  const portalPassword = payload.portal_password ?? null

  const refBadge =
    params.payableAmount === 0 && params.couponCode
      ? `Coupon ${params.couponCode} (Free)`
      : `UTR ${cleanUtr || 'N/A'}`

  const dispatch = await dispatchCredentialsNotification({
    fullName: params.fullName,
    rawPhone: params.phone,
    digits,
    loginId,
    portalPassword,
    programTitle: params.programTitle,
    utrNumber: cleanUtr || null,
    payableAmount: params.payableAmount,
    couponCode: params.couponCode,
    paymentStatus: params.paymentStatus,
    portalUrl,
    alreadyRegistered,
    eventType: alreadyRegistered ? 'application_received' : 'credentials_issued',
    applicationId: params.applicationId,
    referenceLabel: `${params.programTitle || 'Internship'} • ${refBadge}`,
  })

  return {
    alreadyRegistered,
    userId,
    loginId,
    portalPassword,
    ...dispatch,
  }
}

export async function verifyAdminJwtFromRequest(
  request: Request,
  allowedRoles: string[] = ['super_admin', 'manager']
) {
  const authHeader = request.headers.get('authorization') || ''
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
  if (!token) {
    return { ok: false as const, status: 401, error: 'Missing admin authorization token.' }
  }

  const supabase = createServerSupabaseAnonClient(token)
  const { data, error } = await supabase.auth.getUser(token)
  if (error || !data?.user) {
    return { ok: false as const, status: 401, error: 'Invalid or expired admin session.' }
  }

  const { data: roleRows, error: roleError } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', data.user.id)

  if (roleError) {
    return {
      ok: false as const,
      status: 500,
      error: roleError.message || 'Failed to verify admin permissions.',
    }
  }

  const roles = (roleRows || []).map((r: { role: string }) => r.role)
  const allowed = roles.some((r) => allowedRoles.includes(r))
  if (!allowed) {
    return {
      ok: false as const,
      status: 403,
      error: `Insufficient permissions. Required role: ${allowedRoles.join(' / ')}.`,
    }
  }

  return { ok: true as const, user: data.user, roles, accessToken: token }
}

export async function resetInternCredentialsForApplication(params: {
  applicationId: string
  portalOrigin: string
  accessToken: string
}) {
  const portalPassword = generatePortalPassword()
  const portalUrl = `${params.portalOrigin.replace(/\/$/, '')}/portal`
  const supabase = createServerSupabaseAnonClient(params.accessToken)

  const { data, error } = await supabase.rpc('crm_admin_reset_intern_credentials', {
    p_server_proof: getServerRpcProof(),
    p_application_id: params.applicationId,
    p_new_password: portalPassword,
  })

  if (error) {
    throw new Error(error.message || 'Failed to reset intern credentials.')
  }

  const row = (data || {}) as {
    user_id: string
    full_name: string
    raw_phone: string
    phone_digits: string
    login_id: string
    program_title: string | null
    utr_number: string | null
  }

  const dispatch = await dispatchCredentialsNotification({
    fullName: row.full_name,
    rawPhone: row.raw_phone || row.login_id,
    digits: row.phone_digits,
    loginId: row.login_id,
    portalPassword,
    programTitle: row.program_title,
    utrNumber: row.utr_number,
    portalUrl,
    isReset: true,
    eventType: 'credentials_reset',
    applicationId: params.applicationId,
    referenceLabel: `${row.program_title || 'Internship'}${row.utr_number ? ` • UTR ${row.utr_number}` : ''}`,
  })

  return {
    userId: row.user_id,
    loginId: row.login_id,
    portalPassword,
    ...dispatch,
  }
}

export async function resetInternCredentialsByUser(params: {
  userId: string
  portalOrigin: string
  accessToken: string
}) {
  const portalPassword = generatePortalPassword()
  const portalUrl = `${params.portalOrigin.replace(/\/$/, '')}/portal`
  const supabase = createServerSupabaseAnonClient(params.accessToken)

  const { data, error } = await supabase.rpc('crm_admin_reset_intern_password_by_user', {
    p_server_proof: getServerRpcProof(),
    p_user_id: params.userId,
    p_new_password: portalPassword,
  })

  if (error) {
    throw new Error(error.message || 'Failed to reset intern credentials.')
  }

  const row = (data || {}) as {
    user_id: string
    full_name: string
    raw_phone: string
    phone_digits: string
    login_id: string
    program_title: string | null
    application_id: string | null
  }

  const dispatch = await dispatchCredentialsNotification({
    fullName: row.full_name,
    rawPhone: row.raw_phone || row.login_id,
    digits: row.phone_digits,
    loginId: row.login_id,
    portalPassword,
    programTitle: row.program_title,
    portalUrl,
    isReset: true,
    eventType: 'credentials_reset',
    applicationId: row.application_id,
    referenceLabel: `${row.program_title || 'Intern Portal'} • Credentials Reset`,
  })

  return {
    userId: row.user_id,
    loginId: row.login_id,
    portalPassword,
    ...dispatch,
  }
}

export async function hireInternDirectly(params: {
  fullName: string
  phone: string
  optionalEmail?: string | null
  programId?: string | null
  batchId?: string | null
  teamId?: string | null
  status?: 'active' | 'completed' | 'terminated' | 'on_leave'
  roleTitle?: string | null
  monthlyStipend?: number | null
  durationMonths?: number | null
  startDate?: string | null
  issueOffer?: boolean
  portalOrigin: string
  accessToken: string
}) {
  const digits = normalizePhoneDigits(params.phone)
  if (!digits || digits.length < 10) {
    throw new Error('Valid 10-digit WhatsApp / mobile number is required.')
  }

  const portalPassword = generatePortalPassword()
  const portalUrl = `${params.portalOrigin.replace(/\/$/, '')}/portal`
  const supabase = createServerSupabaseAnonClient(params.accessToken)

  const { data, error } = await supabase.rpc('crm_admin_direct_hire_intern', {
    p_server_proof: getServerRpcProof(),
    p_full_name: params.fullName.trim(),
    p_phone: params.phone.trim(),
    p_phone_digits: digits,
    p_optional_email: params.optionalEmail?.trim() || null,
    p_program_id: params.programId || null,
    p_batch_id: params.batchId || null,
    p_team_id: params.teamId || null,
    p_status: params.status || 'active',
    p_role_title: params.roleTitle?.trim() || 'Software Engineering Intern',
    p_monthly_stipend:
      params.monthlyStipend !== undefined && params.monthlyStipend !== null
        ? Math.max(0, Number(params.monthlyStipend))
        : null,
    p_duration_months:
      params.durationMonths && Number(params.durationMonths) > 0
        ? Math.round(Number(params.durationMonths))
        : 3,
    p_start_date: params.startDate || null,
    p_issue_offer: Boolean(params.issueOffer),
    p_generated_password: portalPassword,
  })

  if (error) {
    throw new Error(error.message || 'Failed to hire and provision intern.')
  }

  const payload = (data || {}) as {
    user_id: string
    login_id: string
    phone_digits: string
    auth_email: string
    already_existed: boolean
    offer_id: string | null
    program_title: string | null
    batch_name: string | null
    team_name: string | null
  }

  const offerUrl = payload.offer_id
    ? `${params.portalOrigin.replace(/\/$/, '')}/offer/${payload.offer_id}`
    : null

  const dispatch = await dispatchCredentialsNotification({
    fullName: params.fullName.trim(),
    rawPhone: params.phone.trim(),
    digits: payload.phone_digits,
    loginId: payload.login_id,
    portalPassword,
    programTitle: payload.program_title || params.roleTitle,
    portalUrl,
    offerUrl,
    batchName: payload.batch_name,
    isDirectHire: true,
    eventType: 'credentials_issued',
    referenceLabel: `${payload.program_title || 'Direct Hire'}${payload.batch_name ? ` • ${payload.batch_name}` : ''}`,
  })

  return {
    userId: payload.user_id,
    loginId: payload.login_id,
    authEmail: payload.auth_email,
    portalPassword,
    alreadyExisted: Boolean(payload.already_existed),
    offerId: payload.offer_id,
    offerUrl,
    programTitle: payload.program_title,
    batchName: payload.batch_name,
    teamName: payload.team_name,
    ...dispatch,
  }
}

export async function listInternsOverview(accessToken: string) {
  const supabase = createServerSupabaseAnonClient(accessToken)
  const { data, error } = await supabase.rpc('crm_admin_list_interns_overview', {
    p_server_proof: getServerRpcProof(),
  })

  if (error) {
    throw new Error(error.message || 'Failed to load intern directory.')
  }
  return Array.isArray(data) ? data : []
}

export async function getInternDossier(userId: string, accessToken: string) {
  const supabase = createServerSupabaseAnonClient(accessToken)
  const { data, error } = await supabase.rpc('crm_admin_get_intern_dossier', {
    p_server_proof: getServerRpcProof(),
    p_user_id: userId,
  })

  if (error) {
    throw new Error(error.message || 'Failed to fetch intern 360 profile.')
  }
  return data
}

export async function updateInternRecord(params: {
  userId: string
  fullName?: string
  phone?: string
  programId?: string | null
  batchId?: string | null
  teamId?: string | null
  status?: 'active' | 'completed' | 'terminated' | 'on_leave'
  accessToken: string
}) {
  const supabase = createServerSupabaseAnonClient(params.accessToken)
  const { data, error } = await supabase.rpc('crm_admin_update_intern', {
    p_server_proof: getServerRpcProof(),
    p_user_id: params.userId,
    p_full_name: params.fullName ?? '',
    p_phone: params.phone ?? '',
    p_program_id: params.programId ?? null,
    p_batch_id: params.batchId ?? null,
    p_team_id: params.teamId ?? null,
    p_status: params.status ?? '',
  })

  if (error) {
    throw new Error(error.message || 'Failed to update intern profile.')
  }
  return data
}

export async function loginInternWithMobileOrEmail(identifier: string, password: string) {
  const trimmed = identifier.trim()
  if (!trimmed || !password) {
    return {
      success: false as const,
      error: 'Please enter your Login ID (mobile number or email) and password.',
    }
  }

  const supabase = createServerSupabaseAnonClient()

  if (trimmed.includes('@')) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: trimmed,
      password,
    })
    if (!error && data?.user && data?.session) {
      return { success: true as const, user: data.user, session: data.session }
    }
    return {
      success: false as const,
      error: 'Invalid mobile number / email or password.',
    }
  }

  const digits = normalizePhoneDigits(trimmed)
  if (!digits || digits.length < 10) {
    return {
      success: false as const,
      error: 'Enter a valid 10-digit registered WhatsApp / mobile number or email.',
    }
  }

  const synthEmail = syntheticAuthEmailForDigits(digits)
  const { data: emailRows, error: lookupError } = await supabase.rpc(
    'crm_lookup_intern_auth_emails',
    {
      p_server_proof: getServerRpcProof(),
      p_phone_digits: digits,
      p_synth_email: synthEmail,
    }
  )

  if (lookupError) {
    throw new Error(lookupError.message || 'Failed to look up intern account.')
  }

  for (const row of (emailRows || []) as Array<{ email: string }>) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: row.email,
      password,
    })
    if (!error && data?.user && data?.session) {
      return { success: true as const, user: data.user, session: data.session }
    }
  }

  return {
    success: false as const,
    error: 'Invalid registered mobile number or password.',
  }
}

export interface ValidatedCouponResult {
  couponId: string
  code: string
  description: string | null
  discountType: 'flat' | 'percent'
  discountValue: number
  baseAmount: number
  discountAmount: number
  finalAmount: number
}

export interface AdminCouponRecord {
  id: string
  code: string
  description: string | null
  discount_type: 'flat' | 'percent'
  discount_value: number
  max_uses: number | null
  used_count: number
  is_active: boolean
  expires_at: string | null
  created_at: string
  updated_at: string
  recorded_uses: number
  total_discount_given: number
  verified_uses: number
}

export async function validateCouponCodeServer(code: string): Promise<ValidatedCouponResult> {
  const cleanedCode = (code || '').trim()
  if (!cleanedCode) {
    throw new Error('Please enter a coupon code.')
  }

  const supabase = createServerSupabaseAnonClient()
  const { data, error } = await supabase.rpc('crm_validate_coupon', {
    p_server_proof: getServerRpcProof(),
    p_code: cleanedCode,
    p_base_fee: 100,
  })

  if (error) {
    throw new Error(error.message || 'Invalid coupon code.')
  }

  return data as ValidatedCouponResult
}

export async function submitApplicationWithCouponServer(params: {
  programId: string
  programTitle?: string | null
  applicantName: string
  phone: string
  email?: string | null
  coverLetter?: string | null
  resumePath?: string | null
  utrNumber?: string
  qrCodeId?: string | null
  couponCode?: string | null
  portalOrigin: string
}) {
  const supabase = createServerSupabaseAnonClient()
  const { data, error } = await supabase.rpc('crm_submit_application_with_coupon', {
    p_server_proof: getServerRpcProof(),
    p_program_id: params.programId,
    p_program_title: params.programTitle || null,
    p_applicant_name: params.applicantName,
    p_phone: params.phone,
    p_email: params.email || null,
    p_cover_letter: params.coverLetter || null,
    p_resume_path: params.resumePath || null,
    p_utr_number: params.utrNumber || '',
    p_qr_code_id: params.qrCodeId || null,
    p_coupon_code: params.couponCode || null,
  })

  if (error) {
    throw new Error(error.message || 'Failed to submit internship application.')
  }

  const rpcResult = data as {
    applicationId: string
    programTitle: string
    baseAmount: number
    discountAmount: number
    payableAmount: number
    couponCode: string | null
    paymentStatus: string
    utrNumber: string
  }

  let credentials: Awaited<ReturnType<typeof provisionInternOnApply>> | null = null
  let credentialWarning: string | null = null

  try {
    credentials = await provisionInternOnApply({
      applicationId: rpcResult.applicationId,
      fullName: params.applicantName,
      phone: params.phone,
      optionalEmail: params.email || null,
      programId: params.programId,
      programTitle: rpcResult.programTitle,
      utrNumber: rpcResult.utrNumber,
      payableAmount: rpcResult.payableAmount,
      couponCode: rpcResult.couponCode,
      paymentStatus: rpcResult.paymentStatus,
      portalOrigin: params.portalOrigin,
    })
  } catch (credErr: any) {
    console.warn('Instant portal credential provisioning warning:', credErr)
    credentialWarning =
      credErr?.message ||
      'Application recorded, but portal credentials could not be auto-dispatched.'
  }

  return {
    application: {
      id: rpcResult.applicationId,
      programTitle: rpcResult.programTitle,
      baseAmount: rpcResult.baseAmount,
      discountAmount: rpcResult.discountAmount,
      payableAmount: rpcResult.payableAmount,
      couponCode: rpcResult.couponCode,
      paymentStatus: rpcResult.paymentStatus,
      utrNumber: rpcResult.utrNumber,
    },
    credentials,
    credentialWarning,
  }
}

export async function listCouponsAdminServer(accessToken: string): Promise<AdminCouponRecord[]> {
  const supabase = createServerSupabaseAnonClient(accessToken)
  const { data, error } = await supabase.rpc('crm_admin_list_coupons', {
    p_server_proof: getServerRpcProof(),
  })

  if (error) {
    throw new Error(error.message || 'Failed to list coupon codes.')
  }

  return Array.isArray(data) ? (data as AdminCouponRecord[]) : []
}

export async function createCouponAdminServer(
  params: {
    code: string
    description?: string | null
    discountType: 'flat' | 'percent'
    discountValue: number
    maxUses?: number | null
    expiresAt?: string | null
    isActive?: boolean
  },
  accessToken: string
) {
  const supabase = createServerSupabaseAnonClient(accessToken)
  const { data, error } = await supabase.rpc('crm_admin_create_coupon', {
    p_server_proof: getServerRpcProof(),
    p_code: params.code,
    p_description: params.description || null,
    p_discount_type: params.discountType,
    p_discount_value: params.discountValue,
    p_max_uses: params.maxUses ?? null,
    p_expires_at: params.expiresAt || null,
    p_is_active: params.isActive !== false,
  })

  if (error) {
    throw new Error(error.message || 'Failed to create coupon code.')
  }

  return data as { id: string; code: string }
}

export async function toggleCouponAdminServer(
  couponId: string,
  isActive: boolean,
  accessToken: string
) {
  const supabase = createServerSupabaseAnonClient(accessToken)
  const { data, error } = await supabase.rpc('crm_admin_toggle_coupon', {
    p_server_proof: getServerRpcProof(),
    p_coupon_id: couponId,
    p_is_active: isActive,
  })

  if (error) {
    throw new Error(error.message || 'Failed to update coupon status.')
  }

  return data as { id: string; code: string; is_active: boolean }
}

export async function deleteCouponAdminServer(couponId: string, accessToken: string) {
  const supabase = createServerSupabaseAnonClient(accessToken)
  const { data, error } = await supabase.rpc('crm_admin_delete_coupon', {
    p_server_proof: getServerRpcProof(),
    p_coupon_id: couponId,
  })

  if (error) {
    throw new Error(error.message || 'Failed to delete coupon.')
  }

  return data as { id: string; deleted: boolean }
}
