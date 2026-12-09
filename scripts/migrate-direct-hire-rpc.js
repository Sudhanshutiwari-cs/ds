require('dotenv').config()
const { Client } = require('pg')

async function migrate() {
  const connectionString = process.env.CRM_DATABASE_URL || process.env.DATABASE_URL
  if (!connectionString) {
    throw new Error('CRM_DATABASE_URL (or DATABASE_URL) must be set to run migration.')
  }

  const pg = new Client({
    connectionString,
    ssl: { rejectUnauthorized: false },
  })

  await pg.connect()
  console.log('Connected to Supabase PostgreSQL for direct-hire & 360 dossier RPC migration.')

  try {
    await pg.query('BEGIN')

    await pg.query(`
      CREATE OR REPLACE FUNCTION private.assert_crm_leadership_caller(
        p_server_proof text,
        p_allowed_roles text[]
      )
      RETURNS uuid
      LANGUAGE plpgsql
      SECURITY DEFINER
      SET search_path = public, auth, extensions, private
      AS $$
      DECLARE
        v_caller_id uuid;
      BEGIN
        PERFORM private.assert_crm_server_proof(p_server_proof);

        v_caller_id := auth.uid();
        IF v_caller_id IS NULL THEN
          RAISE EXCEPTION 'Invalid or expired admin session.' USING ERRCODE = '42501';
        END IF;

        IF NOT EXISTS (
          SELECT 1
          FROM public.user_roles
          WHERE user_id = v_caller_id
            AND role::text = ANY(p_allowed_roles)
        ) THEN
          RAISE EXCEPTION 'Insufficient leadership role permissions.' USING ERRCODE = '42501';
        END IF;

        RETURN v_caller_id;
      END;
      $$;

      REVOKE ALL ON FUNCTION private.assert_crm_leadership_caller(text, text[]) FROM PUBLIC, anon, authenticated;

      CREATE OR REPLACE FUNCTION private.provision_auth_identity_for_user(
        p_user_id uuid,
        p_full_name text,
        p_phone text,
        p_phone_digits text,
        p_optional_email text,
        p_password text
      )
      RETURNS text
      LANGUAGE plpgsql
      SECURITY DEFINER
      SET search_path = public, auth, extensions, private
      AS $$
      DECLARE
        v_auth_email text := 'wa.' || p_phone_digits || '@intern.dssoftwares.in';
      BEGIN
        INSERT INTO auth.users (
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
        ) VALUES (
          '00000000-0000-0000-0000-000000000000',
          p_user_id,
          'authenticated',
          'authenticated',
          v_auth_email,
          extensions.crypt(p_password, extensions.gen_salt('bf')),
          now(),
          '{"provider":"email","providers":["email"]}'::jsonb,
          jsonb_build_object(
            'full_name', p_full_name,
            'role', 'individual',
            'phone', p_phone,
            'phone_digits', p_phone_digits,
            'contact_email', p_optional_email
          ),
          now(),
          now(),
          '',
          '',
          '',
          '',
          false
        );

        INSERT INTO auth.identities (
          id,
          user_id,
          identity_data,
          provider,
          provider_id,
          last_sign_in_at,
          created_at,
          updated_at
        ) VALUES (
          gen_random_uuid(),
          p_user_id,
          jsonb_build_object('sub', p_user_id::text, 'email', v_auth_email),
          'email',
          p_user_id::text,
          now(),
          now(),
          now()
        )
        ON CONFLICT DO NOTHING;

        INSERT INTO public.user_roles (user_id, role, created_at)
        VALUES (p_user_id, 'individual'::public.app_role, now())
        ON CONFLICT (user_id, role) DO NOTHING;

        RETURN v_auth_email;
      END;
      $$;

      REVOKE ALL ON FUNCTION private.provision_auth_identity_for_user(uuid, text, text, text, text, text) FROM PUBLIC, anon, authenticated;

      CREATE OR REPLACE FUNCTION public.crm_admin_direct_hire_intern(
        p_server_proof text,
        p_full_name text,
        p_phone text,
        p_phone_digits text,
        p_optional_email text,
        p_program_id uuid,
        p_batch_id uuid,
        p_team_id uuid,
        p_status text,
        p_role_title text,
        p_monthly_stipend numeric,
        p_duration_months integer,
        p_start_date date,
        p_issue_offer boolean,
        p_generated_password text
      )
      RETURNS jsonb
      LANGUAGE plpgsql
      SECURITY DEFINER
      SET search_path = public, auth, extensions, private
      AS $$
      DECLARE
        v_caller_id uuid;
        v_clean_name text := trim(coalesce(p_full_name, ''));
        v_clean_phone text := trim(coalesce(p_phone, ''));
        v_digits text := private.normalize_phone_digits(coalesce(nullif(p_phone_digits, ''), v_clean_phone));
        v_login_id text;
        v_synth_email text;
        v_clean_email text := nullif(trim(coalesce(p_optional_email, '')), '');
        v_status text := CASE
          WHEN p_status IN ('active', 'completed', 'terminated', 'on_leave') THEN p_status
          ELSE 'active'
        END;
        v_resolved_batch_id uuid := p_batch_id;
        v_resolved_program_id uuid := p_program_id;
        v_existing_auth_id uuid;
        v_existing_auth_email text;
        v_orphan_intern_id uuid;
        v_user_id uuid;
        v_auth_email text;
        v_already_existed boolean := false;
        v_stipend numeric := greatest(0, coalesce(p_monthly_stipend, 0));
        v_duration integer := greatest(1, coalesce(p_duration_months, 3));
        v_start_date date := coalesce(p_start_date, current_date);
        v_offer_id uuid := null;
        v_program_title text := null;
        v_batch_name text := null;
        v_team_name text := null;
      BEGIN
        v_caller_id := private.assert_crm_leadership_caller(
          p_server_proof,
          ARRAY['super_admin', 'manager']
        );

        IF length(v_clean_name) < 2 THEN
          RAISE EXCEPTION 'Intern full name is required.' USING ERRCODE = '22023';
        END IF;

        IF v_digits IS NULL OR length(v_digits) < 10 THEN
          RAISE EXCEPTION 'Valid 10-digit WhatsApp / mobile number is required.' USING ERRCODE = '22023';
        END IF;

        v_login_id := CASE
          WHEN length(v_digits) = 12 AND left(v_digits, 2) = '91' THEN substr(v_digits, 3)
          ELSE v_digits
        END;
        v_synth_email := 'wa.' || v_digits || '@intern.dssoftwares.in';

        IF p_team_id IS NOT NULL AND v_resolved_batch_id IS NULL THEN
          SELECT batch_id INTO v_resolved_batch_id
          FROM public.teams
          WHERE id = p_team_id
          LIMIT 1;
        END IF;

        IF v_resolved_batch_id IS NOT NULL AND v_resolved_program_id IS NULL THEN
          SELECT program_id INTO v_resolved_program_id
          FROM public.batches
          WHERE id = v_resolved_batch_id
          LIMIT 1;
        END IF;

        IF v_resolved_batch_id IS NULL AND v_resolved_program_id IS NOT NULL THEN
          SELECT id INTO v_resolved_batch_id
          FROM public.batches
          WHERE program_id = v_resolved_program_id
          ORDER BY created_at DESC
          LIMIT 1;
        END IF;

        SELECT u.id, u.email
        INTO v_existing_auth_id, v_existing_auth_email
        FROM auth.users u
        LEFT JOIN public.interns i ON i.user_id = u.id
        WHERE i.phone_digits = v_digits
           OR lower(u.email) = lower(v_synth_email)
           OR (v_clean_email IS NOT NULL AND lower(u.email) = lower(v_clean_email))
        LIMIT 1;

        IF v_existing_auth_id IS NOT NULL THEN
          IF EXISTS (
            SELECT 1
            FROM public.user_roles
            WHERE user_id = v_existing_auth_id
              AND role::text IN ('super_admin', 'manager', 'batch_leader', 'team_leader')
          ) THEN
            RAISE EXCEPTION 'This mobile number or email belongs to an existing leadership/admin account.' USING ERRCODE = '22023';
          END IF;

          v_already_existed := true;
          v_user_id := v_existing_auth_id;
          v_auth_email := coalesce(v_existing_auth_email, v_synth_email);

          UPDATE auth.users
          SET
            encrypted_password = extensions.crypt(p_generated_password, extensions.gen_salt('bf')),
            email_confirmed_at = coalesce(email_confirmed_at, now()),
            raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object(
              'full_name', v_clean_name,
              'phone', v_clean_phone,
              'phone_digits', v_digits,
              'contact_email', coalesce(v_clean_email, raw_user_meta_data->>'contact_email')
            ),
            updated_at = now()
          WHERE id = v_user_id;

          INSERT INTO public.user_roles (user_id, role, created_at)
          VALUES (v_user_id, 'individual'::public.app_role, now())
          ON CONFLICT (user_id, role) DO NOTHING;
        ELSE
          SELECT i.user_id
          INTO v_orphan_intern_id
          FROM public.interns i
          WHERE (i.phone_digits = v_digits OR private.normalize_phone_digits(i.phone) = v_digits)
            AND NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = i.user_id)
          LIMIT 1;

          v_user_id := coalesce(v_orphan_intern_id, gen_random_uuid());
          v_auth_email := private.provision_auth_identity_for_user(
            v_user_id,
            v_clean_name,
            v_clean_phone,
            v_digits,
            v_clean_email,
            p_generated_password
          );
        END IF;

        INSERT INTO public.interns (
          user_id,
          batch_id,
          team_id,
          program_id,
          full_name,
          phone,
          phone_digits,
          auth_email,
          status,
          joined_at
        ) VALUES (
          v_user_id,
          v_resolved_batch_id,
          p_team_id,
          v_resolved_program_id,
          v_clean_name,
          v_clean_phone,
          v_digits,
          v_auth_email,
          v_status,
          now()
        )
        ON CONFLICT (user_id) DO UPDATE SET
          full_name = excluded.full_name,
          phone = excluded.phone,
          phone_digits = excluded.phone_digits,
          auth_email = excluded.auth_email,
          program_id = coalesce(excluded.program_id, public.interns.program_id),
          batch_id = coalesce(excluded.batch_id, public.interns.batch_id),
          team_id = coalesce(excluded.team_id, public.interns.team_id),
          status = excluded.status;

        INSERT INTO public.intern_gamification (
          intern_id, xp, level, streak_days, badges, tier
        ) VALUES (
          v_user_id, 0, 1, 0, '{}'::text[], 'Apprentice'
        )
        ON CONFLICT (intern_id) DO NOTHING;

        IF p_monthly_stipend IS NOT NULL THEN
          INSERT INTO public.salary_structures (
            intern_id, base_amount, currency, pay_cycle, effective_from, created_by
          ) VALUES (
            v_user_id, v_stipend, 'INR', 'monthly'::public.pay_cycle_type, v_start_date, v_caller_id
          )
          ON CONFLICT (intern_id) DO UPDATE SET
            base_amount = excluded.base_amount,
            effective_from = excluded.effective_from;
        END IF;

        IF p_issue_offer THEN
          INSERT INTO public.offer_letters (
            application_id,
            applicant_name,
            phone,
            email,
            role_title,
            department,
            stipend_amount,
            currency,
            start_date,
            duration_months,
            status
          ) VALUES (
            null,
            v_clean_name,
            v_clean_phone,
            v_clean_email,
            coalesce(nullif(trim(coalesce(p_role_title, '')), ''), 'Software Engineering Intern'),
            'Engineering',
            v_stipend,
            'INR',
            v_start_date,
            v_duration,
            'issued'
          )
          RETURNING id INTO v_offer_id;
        END IF;

        SELECT title INTO v_program_title FROM public.programs WHERE id = v_resolved_program_id LIMIT 1;
        SELECT name INTO v_batch_name FROM public.batches WHERE id = v_resolved_batch_id LIMIT 1;
        SELECT name INTO v_team_name FROM public.teams WHERE id = p_team_id LIMIT 1;

        RETURN jsonb_build_object(
          'user_id', v_user_id,
          'login_id', v_login_id,
          'phone_digits', v_digits,
          'auth_email', v_auth_email,
          'already_existed', v_already_existed,
          'offer_id', v_offer_id,
          'program_title', v_program_title,
          'batch_name', v_batch_name,
          'team_name', v_team_name
        );
      END;
      $$;

      CREATE OR REPLACE FUNCTION public.crm_admin_reset_intern_password_by_user(
        p_server_proof text,
        p_user_id uuid,
        p_new_password text
      )
      RETURNS jsonb
      LANGUAGE plpgsql
      SECURITY DEFINER
      SET search_path = public, auth, extensions, private
      AS $$
      DECLARE
        v_intern RECORD;
        v_digits text;
        v_login_id text;
        v_raw_phone text;
        v_synth_email text;
        v_auth_email text;
        v_optional_email text;
        v_app_id uuid;
      BEGIN
        PERFORM private.assert_crm_leadership_caller(
          p_server_proof,
          ARRAY['super_admin', 'manager']
        );

        SELECT
          i.user_id,
          i.full_name,
          i.phone,
          i.phone_digits,
          i.auth_email,
          i.program_id,
          coalesce(p.title, bp.title) AS program_title
        INTO v_intern
        FROM public.interns i
        LEFT JOIN public.programs p ON p.id = i.program_id
        LEFT JOIN public.batches b ON b.id = i.batch_id
        LEFT JOIN public.programs bp ON bp.id = b.program_id
        WHERE i.user_id = p_user_id
        FOR UPDATE OF i;

        IF NOT FOUND THEN
          RAISE EXCEPTION 'Intern profile not found.' USING ERRCODE = 'P0002';
        END IF;

        IF EXISTS (
          SELECT 1
          FROM public.user_roles
          WHERE user_id = p_user_id
            AND role::text IN ('super_admin', 'manager', 'batch_leader', 'team_leader')
        ) THEN
          RAISE EXCEPTION 'Cannot reset password for a leadership/admin account via intern reset.' USING ERRCODE = '42501';
        END IF;

        v_digits := private.normalize_phone_digits(coalesce(nullif(v_intern.phone_digits, ''), v_intern.phone));
        IF v_digits IS NULL OR length(v_digits) < 10 THEN
          RAISE EXCEPTION 'Intern does not have a valid WhatsApp / mobile number on profile. Edit profile phone first.' USING ERRCODE = '22023';
        END IF;

        v_login_id := CASE
          WHEN length(v_digits) = 12 AND left(v_digits, 2) = '91' THEN substr(v_digits, 3)
          ELSE v_digits
        END;
        v_raw_phone := coalesce(nullif(v_intern.phone, ''), v_login_id);
        v_synth_email := 'wa.' || v_digits || '@intern.dssoftwares.in';

        SELECT id, email INTO v_app_id, v_optional_email
        FROM public.applications
        WHERE intern_user_id = p_user_id
           OR private.normalize_phone_digits(phone) = v_digits
        ORDER BY created_at DESC
        LIMIT 1;

        SELECT email INTO v_auth_email
        FROM auth.users
        WHERE id = p_user_id
        LIMIT 1;

        IF v_auth_email IS NOT NULL THEN
          UPDATE auth.users
          SET
            encrypted_password = extensions.crypt(p_new_password, extensions.gen_salt('bf')),
            email_confirmed_at = coalesce(email_confirmed_at, now()),
            updated_at = now()
          WHERE id = p_user_id;

          INSERT INTO public.user_roles (user_id, role, created_at)
          VALUES (p_user_id, 'individual'::public.app_role, now())
          ON CONFLICT (user_id, role) DO NOTHING;
        ELSE
          v_auth_email := private.provision_auth_identity_for_user(
            p_user_id,
            v_intern.full_name,
            v_raw_phone,
            v_digits,
            v_optional_email,
            p_new_password
          );
        END IF;

        UPDATE public.interns
        SET
          phone = v_raw_phone,
          phone_digits = v_digits,
          auth_email = coalesce(auth_email, v_auth_email, v_synth_email)
        WHERE user_id = p_user_id;

        IF v_app_id IS NOT NULL THEN
          UPDATE public.applications
          SET
            intern_user_id = coalesce(intern_user_id, p_user_id),
            portal_login_id = v_login_id,
            credentials_provisioned_at = now(),
            updated_at = now()
          WHERE id = v_app_id;
        END IF;

        RETURN jsonb_build_object(
          'user_id', p_user_id,
          'full_name', v_intern.full_name,
          'raw_phone', v_raw_phone,
          'phone_digits', v_digits,
          'login_id', v_login_id,
          'program_title', v_intern.program_title,
          'application_id', v_app_id
        );
      END;
      $$;

      CREATE OR REPLACE FUNCTION public.crm_admin_update_intern(
        p_server_proof text,
        p_user_id uuid,
        p_full_name text,
        p_phone text,
        p_program_id uuid,
        p_batch_id uuid,
        p_team_id uuid,
        p_status text
      )
      RETURNS jsonb
      LANGUAGE plpgsql
      SECURITY DEFINER
      SET search_path = public, auth, extensions, private
      AS $$
      DECLARE
        v_caller_id uuid;
        v_is_manager boolean;
        v_clean_name text := trim(coalesce(p_full_name, ''));
        v_clean_phone text := nullif(trim(coalesce(p_phone, '')), '');
        v_digits text := nullif(private.normalize_phone_digits(v_clean_phone), '');
        v_status text := CASE
          WHEN p_status IN ('active', 'completed', 'terminated', 'on_leave') THEN p_status
          ELSE null
        END;
      BEGIN
        v_caller_id := private.assert_crm_leadership_caller(
          p_server_proof,
          ARRAY['super_admin', 'manager', 'batch_leader']
        );

        v_is_manager := EXISTS (
          SELECT 1
          FROM public.user_roles
          WHERE user_id = v_caller_id
            AND role::text IN ('super_admin', 'manager')
        );

        IF NOT EXISTS (SELECT 1 FROM public.interns WHERE user_id = p_user_id) THEN
          RAISE EXCEPTION 'Intern profile not found.' USING ERRCODE = 'P0002';
        END IF;

        IF v_is_manager THEN
          UPDATE public.interns
          SET
            full_name = coalesce(nullif(v_clean_name, ''), full_name),
            phone = coalesce(v_clean_phone, phone),
            phone_digits = coalesce(v_digits, phone_digits),
            program_id = p_program_id,
            batch_id = p_batch_id,
            team_id = p_team_id,
            status = coalesce(v_status, status)
          WHERE user_id = p_user_id;

          UPDATE auth.users
          SET
            raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object(
              'full_name', coalesce(nullif(v_clean_name, ''), raw_user_meta_data->>'full_name'),
              'phone', coalesce(v_clean_phone, raw_user_meta_data->>'phone'),
              'phone_digits', coalesce(v_digits, raw_user_meta_data->>'phone_digits')
            ),
            updated_at = now()
          WHERE id = p_user_id;
        ELSE
          UPDATE public.interns
          SET
            batch_id = p_batch_id,
            team_id = p_team_id
          WHERE user_id = p_user_id;
        END IF;

        RETURN jsonb_build_object('user_id', p_user_id, 'updated', true);
      END;
      $$;

      CREATE OR REPLACE FUNCTION public.crm_admin_list_interns_overview(
        p_server_proof text
      )
      RETURNS jsonb
      LANGUAGE plpgsql
      SECURITY DEFINER
      SET search_path = public, auth, extensions, private
      AS $$
      DECLARE
        v_caller_id uuid;
        v_can_view_payroll boolean;
        v_rows jsonb;
      BEGIN
        v_caller_id := private.assert_crm_leadership_caller(
          p_server_proof,
          ARRAY['super_admin', 'manager', 'batch_leader', 'team_leader']
        );

        v_can_view_payroll := EXISTS (
          SELECT 1
          FROM public.user_roles
          WHERE user_id = v_caller_id
            AND role::text IN ('super_admin', 'manager')
        );

        SELECT coalesce(jsonb_agg(row_to_json(item)), '[]'::jsonb)
        INTO v_rows
        FROM (
          SELECT
            i.user_id,
            i.full_name,
            i.phone,
            coalesce(nullif(i.phone_digits, ''), nullif(private.normalize_phone_digits(i.phone), '')) AS phone_digits,
            CASE
              WHEN coalesce(nullif(i.phone_digits, ''), private.normalize_phone_digits(i.phone)) ~ '^91[0-9]{10}$'
                THEN substr(coalesce(nullif(i.phone_digits, ''), private.normalize_phone_digits(i.phone)), 3)
              ELSE coalesce(nullif(i.phone_digits, ''), nullif(private.normalize_phone_digits(i.phone), ''))
            END AS portal_login_id,
            coalesce(i.auth_email, u.email) AS auth_email,
            (u.id IS NOT NULL) AS has_portal_account,
            u.last_sign_in_at,
            u.raw_user_meta_data->>'contact_email' AS contact_email,
            i.status,
            i.joined_at,
            i.created_at,
            i.program_id,
            coalesce(p.title, bp.title) AS program_title,
            i.batch_id,
            b.name AS batch_name,
            i.team_id,
            t.name AS team_name,
            coalesce(g.xp, 0) AS xp,
            coalesce(g.level, 1) AS level,
            coalesce(g.streak_days, 0) AS streak_days,
            coalesce(g.tier, 'Apprentice') AS tier,
            (SELECT count(*)::int FROM public.tasks tk WHERE tk.assigned_to = i.user_id) AS total_tasks,
            (SELECT count(*)::int FROM public.tasks tk WHERE tk.assigned_to = i.user_id AND tk.status::text = 'done') AS done_tasks,
            (SELECT count(*)::int FROM public.certificates c WHERE c.intern_id = i.user_id) AS certificates_count,
            (SELECT count(*)::int FROM public.standups s WHERE s.intern_id = i.user_id) AS standups_count,
            (
              SELECT a.status::text
              FROM public.applications a
              WHERE a.intern_user_id = i.user_id
                 OR (
                   coalesce(nullif(i.phone_digits, ''), private.normalize_phone_digits(i.phone)) <> ''
                   AND private.normalize_phone_digits(a.phone) = coalesce(nullif(i.phone_digits, ''), private.normalize_phone_digits(i.phone))
                 )
              ORDER BY a.created_at DESC
              LIMIT 1
            ) AS application_status,
            (
              SELECT a.payment_status
              FROM public.applications a
              WHERE a.intern_user_id = i.user_id
                 OR (
                   coalesce(nullif(i.phone_digits, ''), private.normalize_phone_digits(i.phone)) <> ''
                   AND private.normalize_phone_digits(a.phone) = coalesce(nullif(i.phone_digits, ''), private.normalize_phone_digits(i.phone))
                 )
              ORDER BY a.created_at DESC
              LIMIT 1
            ) AS payment_status,
            CASE
              WHEN v_can_view_payroll THEN (
                SELECT ss.base_amount
                FROM public.salary_structures ss
                WHERE ss.intern_id = i.user_id
                LIMIT 1
              )
              ELSE null
            END AS monthly_stipend
          FROM public.interns i
          LEFT JOIN auth.users u ON u.id = i.user_id
          LEFT JOIN public.programs p ON p.id = i.program_id
          LEFT JOIN public.batches b ON b.id = i.batch_id
          LEFT JOIN public.programs bp ON bp.id = b.program_id
          LEFT JOIN public.teams t ON t.id = i.team_id
          LEFT JOIN public.intern_gamification g ON g.intern_id = i.user_id
          ORDER BY i.joined_at DESC NULLS LAST, i.created_at DESC
        ) item;

        RETURN v_rows;
      END;
      $$;

      CREATE OR REPLACE FUNCTION public.crm_admin_get_intern_dossier(
        p_server_proof text,
        p_user_id uuid
      )
      RETURNS jsonb
      LANGUAGE plpgsql
      SECURITY DEFINER
      SET search_path = public, auth, extensions, private
      AS $$
      DECLARE
        v_caller_id uuid;
        v_can_view_payroll boolean;
        v_profile jsonb;
        v_digits text;
        v_gamification jsonb;
        v_applications jsonb;
        v_offers jsonb;
        v_tasks jsonb;
        v_code_reviews jsonb;
        v_milestone_reviews jsonb;
        v_mentorship jsonb;
        v_standups jsonb;
        v_leaves jsonb;
        v_learning jsonb;
        v_salary jsonb := null;
        v_payslips jsonb := '[]'::jsonb;
        v_certificates jsonb;
        v_whatsapp jsonb;
      BEGIN
        v_caller_id := private.assert_crm_leadership_caller(
          p_server_proof,
          ARRAY['super_admin', 'manager', 'batch_leader', 'team_leader']
        );

        v_can_view_payroll := EXISTS (
          SELECT 1
          FROM public.user_roles
          WHERE user_id = v_caller_id
            AND role::text IN ('super_admin', 'manager')
        );

        SELECT row_to_json(prof)::jsonb, prof.resolved_digits
        INTO v_profile, v_digits
        FROM (
          SELECT
            i.user_id,
            i.full_name,
            i.phone,
            coalesce(nullif(i.phone_digits, ''), nullif(private.normalize_phone_digits(i.phone), '')) AS phone_digits,
            coalesce(nullif(i.phone_digits, ''), private.normalize_phone_digits(i.phone)) AS resolved_digits,
            CASE
              WHEN coalesce(nullif(i.phone_digits, ''), private.normalize_phone_digits(i.phone)) ~ '^91[0-9]{10}$'
                THEN substr(coalesce(nullif(i.phone_digits, ''), private.normalize_phone_digits(i.phone)), 3)
              ELSE coalesce(nullif(i.phone_digits, ''), nullif(private.normalize_phone_digits(i.phone), ''))
            END AS portal_login_id,
            coalesce(i.auth_email, u.email) AS auth_email,
            (u.id IS NOT NULL) AS has_portal_account,
            u.last_sign_in_at,
            u.raw_user_meta_data->>'contact_email' AS contact_email,
            i.status,
            i.joined_at,
            i.created_at,
            i.program_id,
            coalesce(p.title, bp.title) AS program_title,
            i.batch_id,
            b.name AS batch_name,
            b.start_date AS batch_start_date,
            b.end_date AS batch_end_date,
            i.team_id,
            t.name AS team_name
          FROM public.interns i
          LEFT JOIN auth.users u ON u.id = i.user_id
          LEFT JOIN public.programs p ON p.id = i.program_id
          LEFT JOIN public.batches b ON b.id = i.batch_id
          LEFT JOIN public.programs bp ON bp.id = b.program_id
          LEFT JOIN public.teams t ON t.id = i.team_id
          WHERE i.user_id = p_user_id
          LIMIT 1
        ) prof;

        IF v_profile IS NULL THEN
          RAISE EXCEPTION 'Intern profile not found.' USING ERRCODE = 'P0002';
        END IF;

        SELECT row_to_json(g)::jsonb INTO v_gamification
        FROM public.intern_gamification g
        WHERE g.intern_id = p_user_id
        LIMIT 1;

        SELECT coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb) INTO v_applications
        FROM (
          SELECT
            a.id, a.program_id, pr.title AS program_title, a.applicant_name, a.email, a.phone,
            a.resume_path, a.cover_letter, a.status, a.notes, a.created_at,
            a.ai_match_score, a.ai_summary, a.ai_matched_skills, a.ai_recommendation,
            a.payment_amount, a.payment_utr, a.payment_status, a.payment_verified_at, a.payment_verified_by,
            a.portal_login_id, a.credentials_provisioned_at
          FROM public.applications a
          LEFT JOIN public.programs pr ON pr.id = a.program_id
          WHERE a.intern_user_id = p_user_id
             OR (v_digits <> '' AND private.normalize_phone_digits(a.phone) = v_digits)
          ORDER BY a.created_at DESC
        ) t;

        SELECT coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb) INTO v_offers
        FROM (
          SELECT
            o.id, o.application_id, o.applicant_name, o.phone, o.email,
            o.role_title, o.department, o.stipend_amount, o.currency,
            o.start_date, o.duration_months, o.status, o.accepted_at, o.signature_data, o.created_at
          FROM public.offer_letters o
          WHERE (
            o.application_id IN (
              SELECT a.id FROM public.applications a
              WHERE a.intern_user_id = p_user_id
                 OR (v_digits <> '' AND private.normalize_phone_digits(a.phone) = v_digits)
            )
          ) OR (
            v_digits <> '' AND private.normalize_phone_digits(o.phone) = v_digits
          )
          ORDER BY o.created_at DESC
        ) t;

        SELECT coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb) INTO v_tasks
        FROM (
          SELECT
            tk.id, tk.title, tk.description, tk.priority, tk.status, tk.due_date, tk.completed_at,
            tk.created_at, tm.name AS team_name
          FROM public.tasks tk
          LEFT JOIN public.teams tm ON tm.id = tk.team_id
          WHERE tk.assigned_to = p_user_id
          ORDER BY tk.created_at DESC
        ) t;

        SELECT coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb) INTO v_code_reviews
        FROM (
          SELECT
            cr.id, cr.reviewer_name, cr.pr_url, cr.pr_title, cr.status,
            cr.architecture_score, cr.clean_code_score, cr.performance_score, cr.tests_score,
            cr.feedback, cr.created_at
          FROM public.code_reviews cr
          WHERE cr.intern_id = p_user_id
          ORDER BY cr.created_at DESC
        ) t;

        SELECT coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb) INTO v_milestone_reviews
        FROM (
          SELECT
            mr.id, mr.reviewer_name, mr.milestone_type,
            mr.architecture, mr.problem_solving, mr.velocity, mr.code_quality, mr.ownership, mr.communication,
            mr.ppo_recommendation, mr.notes, mr.created_at
          FROM public.milestone_reviews mr
          WHERE mr.intern_id = p_user_id
          ORDER BY mr.created_at DESC
        ) t;

        SELECT coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb) INTO v_mentorship
        FROM (
          SELECT
            ms.id, ms.mentor_name, ms.scheduled_at, ms.duration_minutes, ms.topic,
            ms.status, ms.notes, ms.action_items, ms.meeting_url, ms.created_at
          FROM public.mentorship_sessions ms
          WHERE ms.intern_id = p_user_id
          ORDER BY ms.scheduled_at DESC
        ) t;

        SELECT coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb) INTO v_standups
        FROM (
          SELECT
            s.id, s.standup_date, s.yesterday, s.today, s.blockers, s.has_blockers, s.leader_feedback, s.created_at
          FROM public.standups s
          WHERE s.intern_id = p_user_id
          ORDER BY s.standup_date DESC, s.created_at DESC
          LIMIT 30
        ) t;

        SELECT coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb) INTO v_leaves
        FROM (
          SELECT
            lv.id, lv.start_date, lv.end_date, lv.days_count, lv.leave_type,
            lv.reason, lv.status, lv.manager_notes, lv.created_at
          FROM public.leaves lv
          WHERE lv.intern_id = p_user_id
          ORDER BY lv.created_at DESC
        ) t;

        SELECT coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb) INTO v_learning
        FROM (
          SELECT
            lp.id, lp.module_id, lm.title AS module_title, lm.track AS module_track,
            lm.duration_hours, lp.status, lp.progress_percent, lp.completed_at
          FROM public.intern_learning_progress lp
          LEFT JOIN public.learning_modules lm ON lm.id = lp.module_id
          WHERE lp.intern_id = p_user_id
          ORDER BY lm.sort_order ASC NULLS LAST, lp.created_at DESC
        ) t;

        SELECT coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb) INTO v_certificates
        FROM (
          SELECT
            c.id, c.certificate_number, c.title, c.track, c.grade,
            c.start_date, c.issue_date, c.completion_date, c.verification_code, c.status, c.director_name, c.created_at
          FROM public.certificates c
          WHERE c.intern_id = p_user_id
          ORDER BY c.issue_date DESC, c.created_at DESC
        ) t;

        IF v_can_view_payroll THEN
          SELECT row_to_json(ss)::jsonb INTO v_salary
          FROM public.salary_structures ss
          WHERE ss.intern_id = p_user_id
          LIMIT 1;

          SELECT coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb) INTO v_payslips
          FROM (
            SELECT
              ps.id, ps.period_start, ps.period_end, ps.gross, ps.deductions, ps.net,
              ps.status, ps.paid_at, ps.created_at
            FROM public.payslips ps
            WHERE ps.intern_id = p_user_id
            ORDER BY ps.period_end DESC, ps.created_at DESC
          ) t;
        END IF;

        SELECT coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb) INTO v_whatsapp
        FROM (
          SELECT
            w.id, w.recipient_name, w.phone, w.phone_digits, w.event_type,
            w.message_text, w.status, w.reference_label, w.sent_by, w.sent_at, w.created_at
          FROM public.whatsapp_outbox w
          WHERE (v_digits <> '' AND w.phone_digits = v_digits)
             OR w.application_id IN (
               SELECT a.id FROM public.applications a
               WHERE a.intern_user_id = p_user_id
             )
          ORDER BY w.created_at DESC
          LIMIT 50
        ) t;

        RETURN jsonb_build_object(
          'canViewPayroll', v_can_view_payroll,
          'profile', v_profile,
          'gamification', v_gamification,
          'applications', v_applications,
          'offers', v_offers,
          'tasks', v_tasks,
          'codeReviews', v_code_reviews,
          'milestoneReviews', v_milestone_reviews,
          'mentorshipSessions', v_mentorship,
          'standups', v_standups,
          'leaves', v_leaves,
          'learningProgress', v_learning,
          'salaryStructure', v_salary,
          'payslips', v_payslips,
          'certificates', v_certificates,
          'whatsappMessages', v_whatsapp
        );
      END;
      $$;

      REVOKE ALL ON FUNCTION public.crm_admin_direct_hire_intern(text, text, text, text, text, uuid, uuid, uuid, text, text, numeric, integer, date, boolean, text) FROM PUBLIC, anon;
      GRANT EXECUTE ON FUNCTION public.crm_admin_direct_hire_intern(text, text, text, text, text, uuid, uuid, uuid, text, text, numeric, integer, date, boolean, text) TO authenticated;

      REVOKE ALL ON FUNCTION public.crm_admin_reset_intern_password_by_user(text, uuid, text) FROM PUBLIC, anon;
      GRANT EXECUTE ON FUNCTION public.crm_admin_reset_intern_password_by_user(text, uuid, text) TO authenticated;

      REVOKE ALL ON FUNCTION public.crm_admin_update_intern(text, uuid, text, text, uuid, uuid, uuid, text) FROM PUBLIC, anon;
      GRANT EXECUTE ON FUNCTION public.crm_admin_update_intern(text, uuid, text, text, uuid, uuid, uuid, text) TO authenticated;

      REVOKE ALL ON FUNCTION public.crm_admin_list_interns_overview(text) FROM PUBLIC, anon;
      GRANT EXECUTE ON FUNCTION public.crm_admin_list_interns_overview(text) TO authenticated;

      REVOKE ALL ON FUNCTION public.crm_admin_get_intern_dossier(text, uuid) FROM PUBLIC, anon;
      GRANT EXECUTE ON FUNCTION public.crm_admin_get_intern_dossier(text, uuid) TO authenticated;
    `)

    await pg.query('COMMIT')
    await pg.query("NOTIFY pgrst, 'reload schema'")
    console.log('Successfully created direct-hire & 360 intern dossier RPCs.')
  } catch (err) {
    await pg.query('ROLLBACK').catch(() => {})
    throw err
  } finally {
    await pg.end()
  }
}

migrate().catch((err) => {
  console.error('Direct hire RPC migration failed:', err)
  process.exit(1)
})
