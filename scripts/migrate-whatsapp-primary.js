require('dotenv').config()
const { Client } = require('pg')

const connectionString =
  process.env.CRM_DATABASE_URL ||
  'postgresql://postgres:UCShl5WCZXEIau5J@db.uchjkqragyvtoriflmjp.supabase.co:5432/postgres'

async function migrate() {
  const pg = new Client({
    connectionString,
    ssl: { rejectUnauthorized: false },
  })
  await pg.connect()
  console.log('Connected to Supabase PostgreSQL.')

  try {
    // 1. Make email optional in applications, application_payments, and offer_letters
    await pg.query(`
      alter table public.applications
        alter column email drop not null,
        add column if not exists notification_channel text not null default 'whatsapp';
    `)

    await pg.query(`
      alter table public.application_payments
        alter column applicant_email drop not null,
        add column if not exists applicant_phone text;
    `)

    await pg.query(`
      alter table public.offer_letters
        alter column email drop not null,
        add column if not exists phone text;
    `)

    // 2. Backfill existing phone values into application_payments and offer_letters
    await pg.query(`
      update public.application_payments p
      set applicant_phone = a.phone
      from public.applications a
      where p.application_id = a.id
        and p.applicant_phone is null
        and a.phone is not null;

      update public.offer_letters o
      set phone = a.phone
      from public.applications a
      where o.application_id = a.id
        and o.phone is null
        and a.phone is not null;
    `)

    console.log('Migrated WhatsApp/mobile-primary columns and relaxed email NOT NULL constraints.')
  } finally {
    await pg.end()
  }
}

migrate().catch((err) => {
  console.error('Migration failed:', err)
  process.exit(1)
})
