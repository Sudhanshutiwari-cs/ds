require('dotenv').config()
const { Client } = require('pg')
const { createClient } = require('@supabase/supabase-js')

const connectionString =
  process.env.CRM_DATABASE_URL ||
  'postgresql://postgres:UCShl5WCZXEIau5J@db.uchjkqragyvtoriflmjp.supabase.co:5432/postgres'

const supabaseUrl =
  process.env.NEXT_PUBLIC_CRM_SUPABASE_URL || 'https://uchjkqragyvtoriflmjp.supabase.co'
const supabaseAnonKey = process.env.NEXT_PUBLIC_CRM_SUPABASE_ANON_KEY

async function migrate() {
  const pg = new Client({
    connectionString,
    ssl: { rejectUnauthorized: false },
  })
  await pg.connect()
  console.log('Connected to Supabase PostgreSQL.')

  try {
    // 1. Create payment_qr_codes table
    await pg.query(`
      create table if not exists public.payment_qr_codes (
        id uuid primary key default gen_random_uuid(),
        label text not null,
        upi_id text,
        image_path text,
        image_url text not null,
        is_active boolean not null default false,
        created_at timestamptz not null default now()
      );
    `)
    console.log('Created payment_qr_codes table.')

    // Atomic single-active QR trigger
    await pg.query(`
      create or replace function public.fn_ensure_single_active_qr()
      returns trigger language plpgsql security definer as $$
      begin
        if pg_trigger_depth() > 1 then
          return new;
        end if;
        if new.is_active = true then
          update public.payment_qr_codes
          set is_active = false
          where id <> new.id and is_active = true;
        end if;
        return new;
      end;
      $$;

      drop trigger if exists trg_single_active_qr on public.payment_qr_codes;
      create trigger trg_single_active_qr
      before insert or update of is_active on public.payment_qr_codes
      for each row execute function public.fn_ensure_single_active_qr();
    `)
    console.log('Configured single-active QR trigger.')

    // 2. Extend applications table with payment columns
    await pg.query(`
      alter table public.applications
        add column if not exists payment_amount integer default 100,
        add column if not exists payment_utr text,
        add column if not exists payment_status text default 'verifying',
        add column if not exists payment_qr_id uuid references public.payment_qr_codes(id) on delete set null,
        add column if not exists payment_verified_at timestamptz,
        add column if not exists payment_verified_by text;
    `)
    await pg.query(`
      do $$ begin
        alter table public.applications
          drop constraint if exists applications_payment_status_check;
        alter table public.applications
          add constraint applications_payment_status_check
          check (payment_status in ('verifying', 'success', 'rejected', 'unpaid'));
      end $$;
    `)
    console.log('Extended applications table with payment fields.')

    // 3. Create application_payments ledger table
    await pg.query(`
      create table if not exists public.application_payments (
        id uuid primary key default gen_random_uuid(),
        application_id uuid references public.applications(id) on delete cascade not null,
        qr_code_id uuid references public.payment_qr_codes(id) on delete set null,
        applicant_name text not null,
        applicant_email text not null,
        program_title text,
        amount_inr integer not null default 100 check (amount_inr >= 0),
        utr_number text not null,
        status text not null default 'verifying' check (status in ('verifying', 'success', 'rejected')),
        verified_by text,
        verified_at timestamptz,
        admin_notes text,
        created_at timestamptz not null default now()
      );
      create index if not exists idx_application_payments_app on public.application_payments(application_id);
      create index if not exists idx_application_payments_status on public.application_payments(status);
    `)
    console.log('Created application_payments table.')

    // 4. Create public storage bucket for QR codes
    await pg.query(`
      insert into storage.buckets (id, name, public)
      values ('qr-codes', 'qr-codes', true)
      on conflict (id) do update set public = true;
    `)
    console.log('Ensured public qr-codes storage bucket.')

    // 5. Storage RLS policies for qr-codes
    await pg.query(`
      drop policy if exists "Public read qr-codes" on storage.objects;
      create policy "Public read qr-codes"
      on storage.objects for select to anon, authenticated
      using (bucket_id = 'qr-codes');

      drop policy if exists "Managers manage qr-codes" on storage.objects;
      create policy "Managers manage qr-codes"
      on storage.objects for all to authenticated
      using (
        bucket_id = 'qr-codes'
        and (select auth.jwt()->>'user_role') in ('super_admin', 'manager')
      )
      with check (
        bucket_id = 'qr-codes'
        and (select auth.jwt()->>'user_role') in ('super_admin', 'manager')
      );
    `)
    console.log('Configured Storage RLS policies for qr-codes.')

    // 6. Table RLS policies
    await pg.query(`
      alter table public.payment_qr_codes enable row level security;
      drop policy if exists "Public read payment_qr_codes" on public.payment_qr_codes;
      create policy "Public read payment_qr_codes"
      on public.payment_qr_codes for select to anon, authenticated
      using (true);

      drop policy if exists "Managers manage payment_qr_codes" on public.payment_qr_codes;
      create policy "Managers manage payment_qr_codes"
      on public.payment_qr_codes for all to authenticated
      using ((select auth.jwt()->>'user_role') in ('super_admin', 'manager'))
      with check ((select auth.jwt()->>'user_role') in ('super_admin', 'manager'));

      alter table public.application_payments enable row level security;
      drop policy if exists "Applicants insert verifying payment" on public.application_payments;
      create policy "Applicants insert verifying payment"
      on public.application_payments for insert to anon, authenticated
      with check (status = 'verifying');

      drop policy if exists "Managers manage application_payments" on public.application_payments;
      create policy "Managers manage application_payments"
      on public.application_payments for all to authenticated
      using ((select auth.jwt()->>'user_role') in ('super_admin', 'manager'))
      with check ((select auth.jwt()->>'user_role') in ('super_admin', 'manager'));
    `)
    console.log('Configured table RLS policies.')

    // 7. Seed default sample QR code SVG into storage + table if none exist
    const { rows: existingQrs } = await pg.query('select id from public.payment_qr_codes limit 1')
    if (existingQrs.length === 0 && supabaseAnonKey) {
      const sb = createClient(supabaseUrl, supabaseAnonKey)
      await sb.auth.signInWithPassword({
        email: 'admin@dssoftwares.com',
        password: 'AdminPass2026!',
      })

      const placeholderSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 280" width="280" height="280">
  <rect width="280" height="280" rx="16" fill="#ffffff"/>
  <rect x="20" y="20" width="60" height="60" rx="6" fill="none" stroke="#111015" stroke-width="10"/>
  <rect x="38" y="38" width="24" height="24" rx="2" fill="#7727ff"/>
  <rect x="200" y="20" width="60" height="60" rx="6" fill="none" stroke="#111015" stroke-width="10"/>
  <rect x="218" y="38" width="24" height="24" rx="2" fill="#111015"/>
  <rect x="20" y="200" width="60" height="60" rx="6" fill="none" stroke="#111015" stroke-width="10"/>
  <rect x="38" y="218" width="24" height="24" rx="2" fill="#111015"/>
  <g fill="#111015">
    <rect x="100" y="24" width="16" height="16"/><rect x="128" y="24" width="16" height="16"/><rect x="156" y="24" width="16" height="16"/>
    <rect x="114" y="48" width="16" height="16"/><rect x="142" y="48" width="16" height="16"/><rect x="170" y="48" width="16" height="16"/>
    <rect x="100" y="72" width="16" height="16"/><rect x="156" y="72" width="16" height="16"/>
    <rect x="24" y="102" width="16" height="16"/><rect x="52" y="102" width="16" height="16"/><rect x="80" y="102" width="16" height="16"/>
    <rect x="184" y="102" width="16" height="16"/><rect x="212" y="102" width="16" height="16"/><rect x="240" y="102" width="16" height="16"/>
    <rect x="24" y="130" width="16" height="16"/><rect x="66" y="130" width="16" height="16"/><rect x="200" y="130" width="16" height="16"/><rect x="240" y="130" width="16" height="16"/>
    <rect x="38" y="158" width="16" height="16"/><rect x="80" y="158" width="16" height="16"/><rect x="184" y="158" width="16" height="16"/><rect x="226" y="158" width="16" height="16"/>
    <rect x="100" y="196" width="16" height="16"/><rect x="132" y="196" width="16" height="16"/><rect x="170" y="196" width="16" height="16"/><rect x="212" y="196" width="16" height="16"/><rect x="240" y="196" width="16" height="16"/>
    <rect x="114" y="224" width="16" height="16"/><rect x="156" y="224" width="16" height="16"/><rect x="198" y="224" width="16" height="16"/><rect x="228" y="224" width="16" height="16"/>
    <rect x="100" y="248" width="16" height="16"/><rect x="142" y="248" width="16" height="16"/><rect x="184" y="248" width="16" height="16"/><rect x="240" y="248" width="16" height="16"/>
  </g>
  <rect x="96" y="96" width="88" height="88" rx="14" fill="#f7f5ff" stroke="#7727ff" stroke-width="3"/>
  <text x="140" y="134" text-anchor="middle" font-family="Arial, sans-serif" font-size="16" font-weight="900" fill="#111015">DS PAY</text>
  <text x="140" y="155" text-anchor="middle" font-family="Arial, sans-serif" font-size="13" font-weight="700" fill="#6417ed">₹100 INR</text>
</svg>`

      const filePath = 'default-upi-qr.svg'
      await sb.storage
        .from('qr-codes')
        .upload(filePath, Buffer.from(placeholderSvg, 'utf-8'), {
          contentType: 'image/svg+xml',
          upsert: true,
        })

      const { data: pub } = sb.storage.from('qr-codes').getPublicUrl(filePath)
      await pg.query(
        `INSERT INTO public.payment_qr_codes (label, upi_id, image_path, image_url, is_active)
         VALUES ($1, $2, $3, $4, true)`,
        ['Default Agency UPI QR (Replace with Official Bank QR)', 'dssoftwares@upi', filePath, pub.publicUrl]
      )
      console.log('Seeded initial default active QR code:', pub.publicUrl)
    }
  } finally {
    await pg.end()
  }
}

migrate().catch((err) => {
  console.error('Migration failed:', err)
  process.exit(1)
})
