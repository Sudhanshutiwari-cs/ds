import { randomInt, randomUUID } from 'node:crypto'
import { Pool, PoolClient } from 'pg'
import { createClient } from '@supabase/supabase-js'
import { buildWhatsAppUrl, normalizePhoneDigits } from './phone'

const PASSWORD_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

const globalForDb = globalThis as typeof globalThis & {
  __dsCrmPool?: Pool
}

function getDatabaseUrl(): string {
  const url = process.env.CRM_DATABASE_URL || process.env.DATABASE_URL
  if (!url) {
    throw new Error('Server database connection is not configured (missing CRM_DATABASE_URL).')
  }
  return url
}

export function getCrmPool(): Pool {
  if (!globalForDb.__dsCrmPool) {
    globalForDb.__dsCrmPool = new Pool({
      connectionString: getDatabaseUrl(),
      ssl: { rejectUnauthorized: false },
      max: 5,
    })
  }
  return globalForDb.__dsCrmPool
}

function createServerSupabaseAnonClient() {
  const supabaseUrl =
    process.env.NEXT_PUBLIC_CRM_SUPABASE_URL || 'https://uchjkqragyvtoriflmjp.supabase.co'
  const supabaseAnonKey =
    process.env.NEXT_PUBLIC_CRM_SUPABASE_ANON_KEY ||
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVjaGprcXJhZ3l2dG9yaWZsbWpwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQxMzc3MTAsImV4cCI6MjEwOTcxMzcxMH0.nu_jiYfH3Z-tTtdLvGMf9aXauMxF2SU049MAzKTeHbM'

  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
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
  const pool = getCrmPool()
  const status = params.deliveryMode === 'api_sent' ? 'sent' : 'pending'
  const sentAt = params.deliveryMode === 'api_sent' ? new Date().toISOString() : null
  const sentBy = params.deliveryMode === 'api_sent' ? 'WhatsApp API' : null
  const { rows } = await pool.query<{ id: string }>(
    `
    insert into public.whatsapp_outbox (
      recipient_name, phone, phone_digits, event_type, message_text,
      status, application_id, reference_label, sent_by, sent_at
    ) values ($1, $2, $3, $4, $5, $6, $7::uuid, $8, $9, $10::timestamptz)
    returning id
    `,
    [
      params.recipientName,
      params.phone,
      params.phoneDigits,
      params.eventType,
      params.messageText,
      status,
      params.applicationId || null,
      params.referenceLabel || null,
      sentBy,
      sentAt,
    ]
  )
  return rows[0]?.id || null
}

async function resolveDefaultBatchForProgram(client: PoolClient, programId?: string | null) {
  if (!programId) return null
  const { rows } = await client.query<{ id: string }>(
    `select id from public.batches where program_id = $1::uuid order by created_at desc limit 1`,
    [programId]
  )
  return rows[0]?.id || null
}

async function createConfirmedInternAccount(
  client: PoolClient,
  params: {
    fullName: string
    phone: string
    phoneDigits: string
    optionalEmail?: string | null
    programId?: string | null
    password: string
  }
): Promise<{ userId: string; authEmail: string }> {
  const userId = randomUUID()
  const authEmail = syntheticAuthEmailForDigits(params.phoneDigits)
  const batchId = await resolveDefaultBatchForProgram(client, params.programId)

  await client.query(
    `
    insert into auth.users (
      instance_id,
      id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      confirmation_token,
      email_change,
      email_change_token_new,
      recovery_token,
      is_super_admin
    ) values (
      '00000000-0000-0000-0000-000000000000',
      $1::uuid,
      'authenticated',
      'authenticated',
      $2,
      extensions.crypt($3, extensions.gen_salt('bf')),
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object(
        'full_name', $4::text,
        'role', 'individual',
        'phone', $5::text,
        'phone_digits', $6::text,
        'contact_email', $7::text
      ),
      now(),
      now(),
      '',
      '',
      '',
      '',
      false
    )
    `,
    [
      userId,
      authEmail,
      params.password,
      params.fullName,
      params.phone,
      params.phoneDigits,
      params.optionalEmail || null,
    ]
  )

  await client.query(
    `
    insert into auth.identities (
      id,
      user_id,
      identity_data,
      provider,
      provider_id,
      last_sign_in_at,
      created_at,
      updated_at
    ) values (
      gen_random_uuid(),
      $1::uuid,
      jsonb_build_object('sub', $1::text, 'email', $2::text),
      'email',
      $1::text,
      now(),
      now(),
      now()
    )
    `,
    [userId, authEmail]
  )

  await client.query(
    `
    insert into public.user_roles (user_id, role, created_at)
    values ($1::uuid, 'individual'::public.app_role, now())
    on conflict (user_id, role) do nothing
    `,
    [userId]
  )

  await client.query(
    `
    insert into public.interns (
      user_id,
      batch_id,
      program_id,
      full_name,
      phone,
      phone_digits,
      auth_email,
      status,
      joined_at
    ) values (
      $1::uuid,
      $2::uuid,
      $3::uuid,
      $4,
      $5,
      $6,
      $7,
      'active',
      now()
    )
    on conflict (user_id) do update set
      full_name = excluded.full_name,
      phone = excluded.phone,
      phone_digits = excluded.phone_digits,
      auth_email = excluded.auth_email,
      program_id = coalesce(excluded.program_id, public.interns.program_id),
      status = 'active'
    `,
    [
      userId,
      batchId,
      params.programId || null,
      params.fullName,
      params.phone,
      params.phoneDigits,
      authEmail,
    ]
  )

  return { userId, authEmail }
}

async function findExistingInternUserByPhoneDigits(client: PoolClient, digits: string) {
  const synthEmail = syntheticAuthEmailForDigits(digits)
  const { rows } = await client.query<{ user_id: string; email: string }>(
    `
    select u.id as user_id, u.email
    from auth.users u
    left join public.interns i on i.user_id = u.id
    where i.phone_digits = $1
       or lower(u.email) = lower($2)
    limit 1
    `,
    [digits, synthEmail]
  )
  return rows[0] || null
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
  const pool = getCrmPool()
  const client = await pool.connect()

  let userId: string
  let portalPassword: string | null = null
  let alreadyRegistered = false

  try {
    await client.query('BEGIN')

    // Confirm this request corresponds to a real just-submitted application row
    const { rows: appRows } = await client.query<{
      id: string
      phone: string | null
      payment_utr: string | null
      program_id: string | null
    }>(
      `
      select id, phone, payment_utr, program_id
      from public.applications
      where id = $1::uuid
      limit 1
      `,
      [params.applicationId]
    )

    const app = appRows[0]
    if (!app) {
      throw new Error('Application record not found.')
    }

    const appPhoneDigits = normalizePhoneDigits(app.phone)
    if (
      appPhoneDigits !== digits ||
      (app.payment_utr || '').toUpperCase() !== params.utrNumber.trim().toUpperCase()
    ) {
      throw new Error('Application phone or UTR mismatch.')
    }

    const existing = await findExistingInternUserByPhoneDigits(client, digits)
    if (existing) {
      // Never reset an already-existing account password from an unauthenticated endpoint
      alreadyRegistered = true
      userId = existing.user_id
    } else {
      portalPassword = generatePortalPassword()
      const created = await createConfirmedInternAccount(client, {
        fullName: params.fullName,
        phone: params.phone,
        phoneDigits: digits,
        optionalEmail: params.optionalEmail || null,
        programId: params.programId || app.program_id,
        password: portalPassword,
      })
      userId = created.userId
    }

    await client.query(
      `
      update public.applications
      set
        intern_user_id = $1::uuid,
        portal_login_id = $2,
        credentials_provisioned_at = coalesce(credentials_provisioned_at, now()),
        updated_at = now()
      where id = $3::uuid
      `,
      [userId, loginId, params.applicationId]
    )

    await client.query('COMMIT')
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    throw err
  } finally {
    client.release()
  }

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

  const supabase = createServerSupabaseAnonClient()
  const { data, error } = await supabase.auth.getUser(token)
  if (error || !data?.user) {
    return { ok: false as const, status: 401, error: 'Invalid or expired admin session.' }
  }

  const pool = getCrmPool()
  const { rows } = await pool.query<{ role: string }>(
    `select role::text as role from public.user_roles where user_id = $1::uuid`,
    [data.user.id]
  )

  const roles = rows.map((r) => r.role)
  const allowed = roles.includes('super_admin') || roles.includes('manager')
  if (!allowed) {
    return {
      ok: false as const,
      status: 403,
      error: 'Only Super Admin or Manager can provision or reset intern credentials.',
    }
  }

  return { ok: true as const, user: data.user }
}

export async function resetInternCredentialsForApplication(params: {
  applicationId: string
  portalOrigin: string
}) {
  const pool = getCrmPool()
  const client = await pool.connect()

  let userId: string
  let fullName: string
  let digits: string
  let rawPhone = ''
  let loginId: string
  let programTitle: string | null = null
  let utrNumber: string | null = null
  const portalPassword = generatePortalPassword()
  const portalUrl = `${params.portalOrigin.replace(/\/$/, '')}/portal`

  try {
    await client.query('BEGIN')

    const { rows } = await client.query<{
      id: string
      applicant_name: string
      phone: string | null
      email: string | null
      program_id: string | null
      payment_utr: string | null
      intern_user_id: string | null
      program_title: string | null
    }>(
      `
      select
        a.id,
        a.applicant_name,
        a.phone,
        a.email,
        a.program_id,
        a.payment_utr,
        a.intern_user_id,
        p.title as program_title
      from public.applications a
      left join public.programs p on p.id = a.program_id
      where a.id = $1::uuid
      limit 1
      `,
      [params.applicationId]
    )

    const app = rows[0]
    if (!app) {
      throw new Error('Application not found.')
    }

    digits = normalizePhoneDigits(app.phone)
    if (!digits || digits.length < 10) {
      throw new Error('Candidate does not have a valid WhatsApp / mobile number recorded.')
    }
    rawPhone = app.phone || formatLoginMobile(digits)

    fullName = app.applicant_name
    programTitle = app.program_title
    utrNumber = app.payment_utr
    loginId = formatLoginMobile(digits)

    let targetUserId = app.intern_user_id
    if (!targetUserId) {
      const existing = await findExistingInternUserByPhoneDigits(client, digits)
      targetUserId = existing?.user_id || null
    }

    if (targetUserId) {
      const { rows: userCheck } = await client.query<{ id: string; email: string }>(
        `select id, email from auth.users where id = $1::uuid limit 1`,
        [targetUserId]
      )
      if (userCheck[0]) {
        userId = userCheck[0].id
        await client.query(
          `
          update auth.users
          set
            encrypted_password = extensions.crypt($1, extensions.gen_salt('bf')),
            email_confirmed_at = coalesce(email_confirmed_at, now()),
            updated_at = now()
          where id = $2::uuid
          `,
          [portalPassword, userId]
        )
        const batchId = await resolveDefaultBatchForProgram(client, app.program_id)
        await client.query(
          `
          insert into public.interns (
            user_id,
            batch_id,
            program_id,
            full_name,
            phone,
            phone_digits,
            auth_email,
            status,
            joined_at
          ) values (
            $1::uuid,
            $2::uuid,
            $3::uuid,
            $4,
            $5,
            $6,
            $7,
            'active',
            now()
          )
          on conflict (user_id) do update set
            phone = coalesce(excluded.phone, public.interns.phone),
            phone_digits = coalesce(excluded.phone_digits, public.interns.phone_digits),
            auth_email = coalesce(public.interns.auth_email, excluded.auth_email),
            program_id = coalesce(excluded.program_id, public.interns.program_id)
          `,
          [
            userId,
            batchId,
            app.program_id,
            fullName,
            app.phone || loginId,
            digits,
            userCheck[0].email,
          ]
        )
      } else {
        const created = await createConfirmedInternAccount(client, {
          fullName,
          phone: app.phone || loginId,
          phoneDigits: digits,
          optionalEmail: app.email,
          programId: app.program_id,
          password: portalPassword,
        })
        userId = created.userId
      }
    } else {
      const created = await createConfirmedInternAccount(client, {
        fullName,
        phone: app.phone || loginId,
        phoneDigits: digits,
        optionalEmail: app.email,
        programId: app.program_id,
        password: portalPassword,
      })
      userId = created.userId
    }

    await client.query(
      `
      update public.applications
      set
        intern_user_id = $1::uuid,
        portal_login_id = $2,
        credentials_provisioned_at = now(),
        updated_at = now()
      where id = $3::uuid
      `,
      [userId, loginId, params.applicationId]
    )

    await client.query('COMMIT')
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    throw err
  } finally {
    client.release()
  }

  const whatsappMessage = buildCredentialsWhatsAppMessage({
    fullName,
    loginId,
    portalPassword,
    programTitle,
    utrNumber,
    portalUrl,
    isReset: true,
  })
  const whatsappUrl = buildWhatsAppUrl(digits, whatsappMessage)
  const { deliveryMode, apiError } = await dispatchAutomaticWhatsAppMessage(digits, whatsappMessage)
  const outboxId = await recordWhatsAppOutboxItem({
    recipientName: fullName,
    phone: rawPhone || loginId,
    phoneDigits: digits,
    eventType: 'credentials_reset',
    messageText: whatsappMessage,
    deliveryMode,
    applicationId: params.applicationId,
    referenceLabel: `${programTitle || 'Internship'}${utrNumber ? ` • UTR ${utrNumber}` : ''}`,
  }).catch(() => null)

  return {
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

export async function loginInternWithMobileOrEmail(identifier: string, password: string) {
  const trimmed = identifier.trim()
  if (!trimmed || !password) {
    return { success: false as const, error: 'Please enter your Login ID (mobile number or email) and password.' }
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

  const pool = getCrmPool()
  const synthEmail = syntheticAuthEmailForDigits(digits)
  const { rows } = await pool.query<{ email: string }>(
    `
    select distinct email from (
      select u.email
      from public.interns i
      join auth.users u on u.id = i.user_id
      where i.phone_digits = $1
      union
      select u.email
      from auth.users u
      where lower(u.email) = lower($2)
    ) candidate_emails
    where email is not null
    `,
    [digits, synthEmail]
  )

  for (const row of rows) {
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
