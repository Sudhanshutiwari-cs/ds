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
    await pg.query(`
      alter table public.interns
        add column if not exists phone_digits text,
        add column if not exists auth_email text,
        add column if not exists program_id uuid references public.programs(id) on delete set null;

      create index if not exists idx_interns_phone_digits
        on public.interns (phone_digits);

      alter table public.applications
        add column if not exists intern_user_id uuid references auth.users(id) on delete set null,
        add column if not exists portal_login_id text,
        add column if not exists credentials_provisioned_at timestamptz;
    `)

    // Backfill normalized phone_digits (prepend 91 for 10-digit numbers, strip leading 0) & auth_email
    await pg.query(`
      update public.interns i
      set
        phone_digits = case
          when length(regexp_replace(coalesce(i.phone, ''), '\\D', '', 'g')) = 10
            then '91' || regexp_replace(coalesce(i.phone, ''), '\\D', '', 'g')
          when length(regexp_replace(coalesce(i.phone, ''), '\\D', '', 'g')) = 11
            and left(regexp_replace(coalesce(i.phone, ''), '\\D', '', 'g'), 1) = '0'
            then '91' || substr(regexp_replace(coalesce(i.phone, ''), '\\D', '', 'g'), 2)
          else nullif(regexp_replace(coalesce(i.phone, ''), '\\D', '', 'g'), '')
        end,
        auth_email = coalesce(i.auth_email, u.email)
      from auth.users u
      where u.id = i.user_id;
    `)

    console.log('Migrated interns phone_digits/auth_email and applications credential metadata.')
  } finally {
    await pg.end()
  }
}

migrate().catch((err) => {
  console.error('Migration failed:', err)
  process.exit(1)
})
