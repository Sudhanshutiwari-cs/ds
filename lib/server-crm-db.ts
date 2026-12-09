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
  portalUrl: string
  alreadyRegistered?: boolean
  isReset?: boolean
}): string {
  const track = params.programTitle || 'DS Softwares Internship'
  const utrPart = params.utrNumber ? ` (UTR: ${params.utrNumber} — Verifying)` : ''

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

  const header = params.isReset
    ? `Hi ${params.fullName}, here are your updated *DS Softwares Intern Portal* credentials:`
    : `Hi ${params.fullName}, thank you for applying to *${track}* at *DS Softwares Agency*${utrPart}!`

  return [
    header,
    ``,
    `Your Intern Portal account is now active:`,
    `• *Portal Link*: ${params.portalUrl}`,
    `• *Login ID (Registered Mobile)*: ${params.loginId}`,
    `• *Password*: ${params.portalPassword}`,
    ``,
    `All payment verification updates, Offer Letter, Training Schedule & LOR/LOC certificates will be sent to this registered WhatsApp number only.`,
  ].join('\n')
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

export async function provisionInternOnApply(params: {
  applicationId: string
  fullName: string
  phone: string
  optionalEmail?: string | null
  programId?: string | null
  programTitle?: string | null
  utrNumber: string
  portalOrigin: string
}) {
  const digits = normalizePhoneDigits(params.phone)
  if (!digits || digits.length < 10) {
    throw new Error('Valid WhatsApp / mobile number is required to create portal credentials.')
  }

  const loginId = formatLoginMobile(digits)
  const portalUrl = `${params.portalOrigin.replace(/\/$/, '')}/portal`
  const candidatePassword = generatePortalPassword()
  const supabase = createServerSupabaseAnonClient()

  const { data, error } = await supabase.rpc('crm_provision_intern_on_apply', {
    p_server_proof: getServerRpcProof(),
    p_application_id: params.applicationId,
    p_full_name: params.fullName,
    p_phone: params.phone,
    p_phone_digits: digits,
    p_optional_email: params.optionalEmail || null,
    p_program_id: params.programId || null,
    p_utr_number: params.utrNumber,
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

  const whatsappMessage = buildCredentialsWhatsAppMessage({
    fullName: params.fullName,
    loginId,
    portalPassword,
    programTitle: params.programTitle,
    utrNumber: params.utrNumber,
    portalUrl,
    alreadyRegistered,
  })
  const whatsappUrl = buildWhatsAppUrl(digits, whatsappMessage)
  const { deliveryMode, apiError } = await dispatchAutomaticWhatsAppMessage(digits, whatsappMessage)
  const outboxId = await recordWhatsAppOutboxItem({
    recipientName: params.fullName,
    phone: params.phone,
    phoneDigits: digits,
    eventType: alreadyRegistered ? 'application_received' : 'credentials_issued',
    messageText: whatsappMessage,
    deliveryMode,
    applicationId: params.applicationId,
    referenceLabel: `${params.programTitle || 'Internship'} • UTR ${params.utrNumber.trim().toUpperCase()}`,
  }).catch(() => null)

  return {
    alreadyRegistered,
    userId,
    loginId,
    portalPassword,
    whatsappUrl,
    whatsappMessage,
    deliveryMode,
    apiError: apiError || null,
    outboxId,
  }
}

export async function verifyAdminJwtFromRequest(request: Request) {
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
  const allowed = roles.includes('super_admin') || roles.includes('manager')
  if (!allowed) {
    return {
      ok: false as const,
      status: 403,
      error: 'Only Super Admin or Manager can provision or reset intern credentials.',
    }
  }

  return { ok: true as const, user: data.user, accessToken: token }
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

  const whatsappMessage = buildCredentialsWhatsAppMessage({
    fullName: row.full_name,
    loginId: row.login_id,
    portalPassword,
    programTitle: row.program_title,
    utrNumber: row.utr_number,
    portalUrl,
    isReset: true,
  })
  const whatsappUrl = buildWhatsAppUrl(row.phone_digits, whatsappMessage)
  const { deliveryMode, apiError } = await dispatchAutomaticWhatsAppMessage(
    row.phone_digits,
    whatsappMessage
  )
  const outboxId = await recordWhatsAppOutboxItem({
    recipientName: row.full_name,
    phone: row.raw_phone || row.login_id,
    phoneDigits: row.phone_digits,
    eventType: 'credentials_reset',
    messageText: whatsappMessage,
    deliveryMode,
    applicationId: params.applicationId,
    referenceLabel: `${row.program_title || 'Internship'}${row.utr_number ? ` • UTR ${row.utr_number}` : ''}`,
  }).catch(() => null)

  return {
    userId: row.user_id,
    loginId: row.login_id,
    portalPassword,
    whatsappUrl,
    whatsappMessage,
    deliveryMode,
    apiError: apiError || null,
    outboxId,
  }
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
