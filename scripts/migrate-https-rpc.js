require('dotenv').config()
const { createHash } = require('node:crypto')
const { Client } = require('pg')

function deriveServerProof(secret) {
  return createHash('sha256').update(`ds-crm-rpc-v1:${secret}`).digest('hex')
}

function sha256Hex(value) {
  return createHash('sha256').update(value, 'utf8').digest('hex')
}

async function migrate() {
  const connectionString = process.env.CRM_DATABASE_URL || process.env.DATABASE_URL
  if (!connectionString) {
    throw new Error('CRM_DATABASE_URL (or DATABASE_URL) must be set to run migration.')
  }

  const parsedUrl = new URL(connectionString)
  const dbPassword = decodeURIComponent(parsedUrl.password || '')
  if (!dbPassword) {
    throw new Error('Database URL is missing password.')
  }

  const secrets = [['db_password_proof', sha256Hex(deriveServerProof(dbPassword))]]
  if (process.env.CRM_RPC_SECRET && process.env.CRM_RPC_SECRET.trim()) {
    secrets.push([
      'explicit_rpc_secret',
      sha256Hex(deriveServerProof(process.env.CRM_RPC_SECRET.trim())),
    ])
  }

  const pg = new Client({
    connectionString,
    ssl: { rejectUnauthorized: false },
  })

  await pg.connect()
  console.log('Connected to Supabase PostgreSQL for HTTPS RPC migration.')

  try {
    await pg.query('BEGIN')

    await pg.query(`
      CREATE SCHEMA IF NOT EXISTS private;
      REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;

      CREATE TABLE IF NOT EXISTS private.crm_rpc_config (
        key text PRIMARY KEY,
        value_sha256 text NOT NULL,
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      REVOKE ALL ON ALL TABLES IN SCHEMA private FROM PUBLIC, anon, authenticated;

      CREATE OR REPLACE FUNCTION private.assert_crm_server_proof(p_proof text)
      RETURNS void
      LANGUAGE plpgsql
      SECURITY DEFINER
      SET search_path = private, extensions, public
      AS $$
      DECLARE
        v_hash text;
      BEGIN
        IF p_proof IS NULL OR length(trim(p_proof)) < 32 THEN
          RAISE EXCEPTION 'Unauthorized server RPC proof.' USING ERRCODE = '42501';
        END IF;

        v_hash := encode(extensions.digest(convert_to(p_proof, 'UTF8'), 'sha256'), 'hex');
        IF NOT EXISTS (
          SELECT 1 FROM private.crm_rpc_config WHERE value_sha256 = v_hash
        ) THEN
          RAISE EXCEPTION 'Invalid server RPC proof.' USING ERRCODE = '42501';
        END IF;
      END;
      $$;

      CREATE OR REPLACE FUNCTION private.normalize_phone_digits(p_phone text)
      RETURNS text
      LANGUAGE plpgsql
      IMMUTABLE
      AS $$
      DECLARE
        v_digits text;
      BEGIN
        v_digits := regexp_replace(coalesce(p_phone, ''), '\\D', '', 'g');
        IF length(v_digits) = 10 THEN
          RETURN '91' || v_digits;
        ELSIF length(v_digits) = 11 AND left(v_digits, 1) = '0' THEN
          RETURN '91' || substr(v_digits, 2);
        END IF;
        RETURN v_digits;
      END;
      $$;

      DROP FUNCTION IF EXISTS private.create_confirmed_intern_account(text, text, text, text, uuid, text);
      CREATE OR REPLACE FUNCTION private.create_confirmed_intern_account(
        p_full_name text,
        p_phone text,
        p_phone_digits text,
        p_optional_email text,
        p_program_id uuid,
        p_password text
      )
      RETURNS TABLE(out_user_id uuid, out_auth_email text)
      LANGUAGE plpgsql
      SECURITY DEFINER
      SET search_path = public, auth, extensions, private
      AS $$
      DECLARE
        v_user_id uuid := gen_random_uuid();
        v_auth_email text := 'wa.' || p_phone_digits || '@intern.dssoftwares.in';
        v_batch_id uuid;
      BEGIN
        IF p_program_id IS NOT NULL THEN
          SELECT id INTO v_batch_id
          FROM public.batches
          WHERE program_id = p_program_id
          ORDER BY created_at DESC
          LIMIT 1;
        END IF;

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
          v_user_id,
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
          v_user_id,
          jsonb_build_object('sub', v_user_id::text, 'email', v_auth_email),
          'email',
          v_user_id::text,
          now(),
          now(),
          now()
        );

        INSERT INTO public.user_roles (user_id, role, created_at)
        VALUES (v_user_id, 'individual'::public.app_role, now())
        ON CONFLICT (user_id, role) DO NOTHING;

        INSERT INTO public.interns (
          user_id,
          batch_id,
          program_id,
          full_name,
          phone,
          phone_digits,
          auth_email,
          status,
          joined_at
        ) VALUES (
          v_user_id,
          v_batch_id,
          p_program_id,
          p_full_name,
          p_phone,
          p_phone_digits,
          v_auth_email,
          'active',
          now()
        )
        ON CONFLICT (user_id) DO UPDATE SET
          full_name = excluded.full_name,
          phone = excluded.phone,
          phone_digits = excluded.phone_digits,
          auth_email = excluded.auth_email,
          program_id = coalesce(excluded.program_id, public.interns.program_id),
          status = 'active';

        RETURN QUERY SELECT v_user_id, v_auth_email;
      END;
      $$;

      REVOKE ALL ON FUNCTION private.assert_crm_server_proof(text) FROM PUBLIC, anon, authenticated;
      REVOKE ALL ON FUNCTION private.normalize_phone_digits(text) FROM PUBLIC, anon, authenticated;
      REVOKE ALL ON FUNCTION private.create_confirmed_intern_account(text, text, text, text, uuid, text) FROM PUBLIC, anon, authenticated;
    `)

    for (const [key, valueSha] of secrets) {
      await pg.query(
        `
        INSERT INTO private.crm_rpc_config (key, value_sha256, updated_at)
        VALUES ($1, $2, now())
        ON CONFLICT (key) DO UPDATE SET
          value_sha256 = excluded.value_sha256,
          updated_at = now()
        `,
        [key, valueSha]
      )
    }

    await pg.query(`
      CREATE OR REPLACE FUNCTION public.crm_provision_intern_on_apply(
        p_server_proof text,
        p_application_id uuid,
        p_full_name text,
        p_phone text,
        p_phone_digits text,
        p_optional_email text,
        p_program_id uuid,
        p_utr_number text,
        p_login_id text,
        p_generated_password text
      )
      RETURNS jsonb
      LANGUAGE plpgsql
      SECURITY DEFINER
      SET search_path = public, auth, extensions, private
      AS $$
      DECLARE
        v_app RECORD;
        v_existing_user_id uuid;
        v_user_id uuid;
        v_already_registered boolean := false;
        v_returned_password text := null;
        v_synth_email text := 'wa.' || p_phone_digits || '@intern.dssoftwares.in';
        v_created RECORD;
      BEGIN
        PERFORM private.assert_crm_server_proof(p_server_proof);

        SELECT id, phone, payment_utr, program_id
        INTO v_app
        FROM public.applications
        WHERE id = p_application_id
        FOR UPDATE;

        IF NOT FOUND THEN
          RAISE EXCEPTION 'Application record not found.' USING ERRCODE = 'P0002';
        END IF;

        IF private.normalize_phone_digits(v_app.phone) <> p_phone_digits
           OR upper(coalesce(v_app.payment_utr, '')) <> upper(trim(coalesce(p_utr_number, ''))) THEN
          RAISE EXCEPTION 'Application phone or UTR mismatch.' USING ERRCODE = '22023';
        END IF;

        SELECT u.id
        INTO v_existing_user_id
        FROM auth.users u
        LEFT JOIN public.interns i ON i.user_id = u.id
        WHERE i.phone_digits = p_phone_digits
           OR lower(u.email) = lower(v_synth_email)
        LIMIT 1;

        IF v_existing_user_id IS NOT NULL THEN
          v_already_registered := true;
          v_user_id := v_existing_user_id;
          v_returned_password := null;
        ELSE
          v_returned_password := p_generated_password;
          SELECT * INTO v_created
          FROM private.create_confirmed_intern_account(
            p_full_name,
            p_phone,
            p_phone_digits,
            nullif(p_optional_email, ''),
            coalesce(p_program_id, v_app.program_id),
            p_generated_password
          );
          v_user_id := v_created.out_user_id;
        END IF;

        UPDATE public.applications
        SET
          intern_user_id = v_user_id,
          portal_login_id = p_login_id,
          credentials_provisioned_at = coalesce(credentials_provisioned_at, now()),
          updated_at = now()
        WHERE id = p_application_id;

        RETURN jsonb_build_object(
          'user_id', v_user_id,
          'already_registered', v_already_registered,
          'portal_password', v_returned_password
        );
      END;
      $$;

      CREATE OR REPLACE FUNCTION public.crm_admin_reset_intern_credentials(
        p_server_proof text,
        p_application_id uuid,
        p_new_password text
      )
      RETURNS jsonb
      LANGUAGE plpgsql
      SECURITY DEFINER
      SET search_path = public, auth, extensions, private
      AS $$
      DECLARE
        v_caller_id uuid;
        v_app RECORD;
        v_digits text;
        v_login_id text;
        v_raw_phone text;
        v_synth_email text;
        v_target_user_id uuid;
        v_existing_user_id uuid;
        v_existing_user_email text;
        v_batch_id uuid;
        v_user_id uuid;
        v_created RECORD;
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
            AND role::text IN ('super_admin', 'manager')
        ) THEN
          RAISE EXCEPTION 'Only Super Admin or Manager can provision or reset intern credentials.' USING ERRCODE = '42501';
        END IF;

        SELECT
          a.id,
          a.applicant_name,
          a.phone,
          a.email,
          a.program_id,
          a.payment_utr,
          a.intern_user_id,
          p.title AS program_title
        INTO v_app
        FROM public.applications a
        LEFT JOIN public.programs p ON p.id = a.program_id
        WHERE a.id = p_application_id
        FOR UPDATE OF a;

        IF NOT FOUND THEN
          RAISE EXCEPTION 'Application not found.' USING ERRCODE = 'P0002';
        END IF;

        v_digits := private.normalize_phone_digits(v_app.phone);
        IF v_digits IS NULL OR length(v_digits) < 10 THEN
          RAISE EXCEPTION 'Candidate does not have a valid WhatsApp / mobile number recorded.' USING ERRCODE = '22023';
        END IF;

        v_login_id := CASE
          WHEN length(v_digits) = 12 AND left(v_digits, 2) = '91' THEN substr(v_digits, 3)
          ELSE v_digits
        END;
        v_raw_phone := coalesce(nullif(v_app.phone, ''), v_login_id);
        v_synth_email := 'wa.' || v_digits || '@intern.dssoftwares.in';

        v_target_user_id := v_app.intern_user_id;
        IF v_target_user_id IS NULL THEN
          SELECT u.id
          INTO v_target_user_id
          FROM auth.users u
          LEFT JOIN public.interns i ON i.user_id = u.id
          WHERE i.phone_digits = v_digits
             OR lower(u.email) = lower(v_synth_email)
          LIMIT 1;
        END IF;

        IF v_target_user_id IS NOT NULL THEN
          SELECT id, email INTO v_existing_user_id, v_existing_user_email
          FROM auth.users
          WHERE id = v_target_user_id
          LIMIT 1;
        END IF;

        IF v_existing_user_id IS NOT NULL THEN
          v_user_id := v_existing_user_id;
          UPDATE auth.users
          SET
            encrypted_password = extensions.crypt(p_new_password, extensions.gen_salt('bf')),
            email_confirmed_at = coalesce(email_confirmed_at, now()),
            updated_at = now()
          WHERE id = v_user_id;

          IF v_app.program_id IS NOT NULL THEN
            SELECT id INTO v_batch_id
            FROM public.batches
            WHERE program_id = v_app.program_id
            ORDER BY created_at DESC
            LIMIT 1;
          END IF;

          INSERT INTO public.interns (
            user_id,
            batch_id,
            program_id,
            full_name,
            phone,
            phone_digits,
            auth_email,
            status,
            joined_at
          ) VALUES (
            v_user_id,
            v_batch_id,
            v_app.program_id,
            v_app.applicant_name,
            v_raw_phone,
            v_digits,
            v_existing_user_email,
            'active',
            now()
          )
          ON CONFLICT (user_id) DO UPDATE SET
            phone = coalesce(excluded.phone, public.interns.phone),
            phone_digits = coalesce(excluded.phone_digits, public.interns.phone_digits),
            auth_email = coalesce(public.interns.auth_email, excluded.auth_email),
            program_id = coalesce(excluded.program_id, public.interns.program_id);
        ELSE
          SELECT * INTO v_created
          FROM private.create_confirmed_intern_account(
            v_app.applicant_name,
            v_raw_phone,
            v_digits,
            nullif(v_app.email, ''),
            v_app.program_id,
            p_new_password
          );
          v_user_id := v_created.out_user_id;
        END IF;

        UPDATE public.applications
        SET
          intern_user_id = v_user_id,
          portal_login_id = v_login_id,
          credentials_provisioned_at = now(),
          updated_at = now()
        WHERE id = p_application_id;

        RETURN jsonb_build_object(
          'user_id', v_user_id,
          'full_name', v_app.applicant_name,
          'raw_phone', v_raw_phone,
          'phone_digits', v_digits,
          'login_id', v_login_id,
          'program_title', v_app.program_title,
          'utr_number', v_app.payment_utr
        );
      END;
      $$;

      CREATE OR REPLACE FUNCTION public.crm_lookup_intern_auth_emails(
        p_server_proof text,
        p_phone_digits text,
        p_synth_email text
      )
      RETURNS TABLE(email text)
      LANGUAGE plpgsql
      SECURITY DEFINER
      SET search_path = public, auth, extensions, private
      AS $$
      BEGIN
        PERFORM private.assert_crm_server_proof(p_server_proof);

        RETURN QUERY
        SELECT DISTINCT candidate_emails.email::text
        FROM (
          SELECT u.email
          FROM public.interns i
          JOIN auth.users u ON u.id = i.user_id
          WHERE i.phone_digits = p_phone_digits
          UNION
          SELECT u.email
          FROM auth.users u
          WHERE lower(u.email) = lower(p_synth_email)
        ) candidate_emails
        WHERE candidate_emails.email IS NOT NULL;
      END;
      $$;

      CREATE OR REPLACE FUNCTION public.crm_record_whatsapp_outbox(
        p_server_proof text,
        p_recipient_name text,
        p_phone text,
        p_phone_digits text,
        p_event_type text,
        p_message_text text,
        p_delivery_mode text,
        p_application_id uuid,
        p_reference_label text
      )
      RETURNS uuid
      LANGUAGE plpgsql
      SECURITY DEFINER
      SET search_path = public, extensions, private
      AS $$
      DECLARE
        v_id uuid;
        v_is_api boolean := (p_delivery_mode = 'api_sent');
      BEGIN
        PERFORM private.assert_crm_server_proof(p_server_proof);

        INSERT INTO public.whatsapp_outbox (
          recipient_name,
          phone,
          phone_digits,
          event_type,
          message_text,
          status,
          application_id,
          reference_label,
          sent_by,
          sent_at
        ) VALUES (
          p_recipient_name,
          p_phone,
          p_phone_digits,
          p_event_type,
          p_message_text,
          CASE WHEN v_is_api THEN 'sent' ELSE 'pending' END,
          p_application_id,
          nullif(p_reference_label, ''),
          CASE WHEN v_is_api THEN 'WhatsApp API' ELSE null END,
          CASE WHEN v_is_api THEN now() ELSE null END
        )
        RETURNING id INTO v_id;

        RETURN v_id;
      END;
      $$;

      REVOKE ALL ON FUNCTION public.crm_provision_intern_on_apply(text, uuid, text, text, text, text, uuid, text, text, text) FROM PUBLIC;
      GRANT EXECUTE ON FUNCTION public.crm_provision_intern_on_apply(text, uuid, text, text, text, text, uuid, text, text, text) TO anon, authenticated;

      REVOKE ALL ON FUNCTION public.crm_admin_reset_intern_credentials(text, uuid, text) FROM PUBLIC, anon;
      GRANT EXECUTE ON FUNCTION public.crm_admin_reset_intern_credentials(text, uuid, text) TO authenticated;

      REVOKE ALL ON FUNCTION public.crm_lookup_intern_auth_emails(text, text, text) FROM PUBLIC;
      GRANT EXECUTE ON FUNCTION public.crm_lookup_intern_auth_emails(text, text, text) TO anon, authenticated;

      REVOKE ALL ON FUNCTION public.crm_record_whatsapp_outbox(text, text, text, text, text, text, text, uuid, text) FROM PUBLIC;
      GRANT EXECUTE ON FUNCTION public.crm_record_whatsapp_outbox(text, text, text, text, text, text, text, uuid, text) TO anon, authenticated;
    `)

    await pg.query('COMMIT')
    await pg.query("NOTIFY pgrst, 'reload schema'")
    console.log('Successfully created private.crm_rpc_config and all 4 public HTTPS RPCs.')
  } catch (err) {
    await pg.query('ROLLBACK').catch(() => {})
    throw err
  } finally {
    await pg.end()
  }
}

migrate().catch((err) => {
  console.error('HTTPS RPC migration failed:', err)
  process.exit(1)
})
