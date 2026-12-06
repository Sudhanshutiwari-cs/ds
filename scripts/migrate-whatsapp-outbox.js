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
      create table if not exists public.whatsapp_outbox (
        id uuid primary key default gen_random_uuid(),
        recipient_name text not null,
        phone text not null,
        phone_digits text not null,
        event_type text not null,
        message_text text not null,
        status text not null default 'pending' check (status in ('pending', 'sent', 'failed', 'skipped')),
        application_id uuid references public.applications(id) on delete set null,
        reference_label text,
        sent_by text,
        sent_at timestamptz,
        created_at timestamptz not null default now()
      );

      create index if not exists idx_whatsapp_outbox_status_created
        on public.whatsapp_outbox (status, created_at desc);

      create index if not exists idx_whatsapp_outbox_phone_digits
        on public.whatsapp_outbox (phone_digits);

      alter table public.whatsapp_outbox enable row level security;

      drop policy if exists "Managers manage whatsapp_outbox" on public.whatsapp_outbox;
      create policy "Managers manage whatsapp_outbox"
      on public.whatsapp_outbox
      for all
      to authenticated
      using (
        (select auth.jwt()->>'user_role') in ('super_admin', 'manager')
        or exists (
          select 1 from public.user_roles ur
          where ur.user_id = auth.uid()
            and ur.role::text in ('super_admin', 'manager')
        )
      )
      with check (
        (select auth.jwt()->>'user_role') in ('super_admin', 'manager')
        or exists (
          select 1 from public.user_roles ur
          where ur.user_id = auth.uid()
            and ur.role::text in ('super_admin', 'manager')
        )
      );
    `)

    console.log('Created public.whatsapp_outbox table, indexes, and strict manager/admin RLS policy.')
  } finally {
    await pg.end()
  }
}

migrate().catch((err) => {
  console.error('Migration failed:', err)
  process.exit(1)
})
