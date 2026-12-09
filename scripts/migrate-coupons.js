require('dotenv').config()
const { Client } = require('pg')

async function migrate() {
  const connectionString = process.env.CRM_DATABASE_URL || process.env.DATABASE_URL
  if (!connectionString) {
    throw new Error('CRM_DATABASE_URL (or DATABASE_URL) is required.')
  }

  const pg = new Client({
    connectionString,
    ssl: { rejectUnauthorized: false },
  })
  await pg.connect()
  console.log('Connected to Supabase PostgreSQL for coupon codes migration.')

  try {
    await pg.query('BEGIN')

    await pg.query(`
      CREATE TABLE IF NOT EXISTS public.coupon_codes (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        code text NOT NULL,
        description text,
        discount_type text NOT NULL CHECK (discount_type IN ('flat', 'percent')),
        discount_value numeric NOT NULL CHECK (discount_value > 0),
        max_uses integer CHECK (max_uses IS NULL OR max_uses > 0),
        used_count integer NOT NULL DEFAULT 0 CHECK (used_count >= 0),
        is_active boolean NOT NULL DEFAULT true,
        expires_at timestamptz,
        created_by uuid REFERENCES auth.users(id),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE UNIQUE INDEX IF NOT EXISTS uq_coupon_codes_upper_code
        ON public.coupon_codes (upper(code));

      ALTER TABLE public.coupon_codes ENABLE ROW LEVEL SECURITY;

      DROP POLICY IF EXISTS "Leadership manage coupon_codes" ON public.coupon_codes;
      CREATE POLICY "Leadership manage coupon_codes"
        ON public.coupon_codes
        FOR ALL
        TO authenticated
        USING (
          EXISTS (
            SELECT 1 FROM public.user_roles ur
            WHERE ur.user_id = auth.uid()
              AND ur.role::text IN ('super_admin', 'manager')
          )
        )
        WITH CHECK (
          EXISTS (
            SELECT 1 FROM public.user_roles ur
            WHERE ur.user_id = auth.uid()
              AND ur.role::text IN ('super_admin', 'manager')
          )
        );

      ALTER TABLE public.applications
        ADD COLUMN IF NOT EXISTS base_amount integer DEFAULT 100,
        ADD COLUMN IF NOT EXISTS discount_amount integer DEFAULT 0,
        ADD COLUMN IF NOT EXISTS coupon_code text,
        ADD COLUMN IF NOT EXISTS coupon_id uuid REFERENCES public.coupon_codes(id) ON DELETE SET NULL;

      CREATE INDEX IF NOT EXISTS idx_applications_coupon_id
        ON public.applications (coupon_id);

      ALTER TABLE public.application_payments
        ADD COLUMN IF NOT EXISTS base_amount integer DEFAULT 100,
        ADD COLUMN IF NOT EXISTS discount_amount integer DEFAULT 0,
        ADD COLUMN IF NOT EXISTS coupon_code text,
        ADD COLUMN IF NOT EXISTS coupon_id uuid REFERENCES public.coupon_codes(id) ON DELETE SET NULL;

      CREATE OR REPLACE FUNCTION private.resolve_coupon_discount(
        p_code text,
        p_base_fee integer,
        p_for_update boolean DEFAULT false
      )
      RETURNS TABLE(
        coupon_id uuid,
        code text,
        description text,
        discount_type text,
        discount_value numeric,
        discount_amount integer,
        final_amount integer
      )
      LANGUAGE plpgsql
      SECURITY DEFINER
      SET search_path = public, private
      AS $$
      DECLARE
        v_clean_code text := upper(regexp_replace(trim(coalesce(p_code, '')), '\\s+', '', 'g'));
        v_row RECORD;
        v_discount integer := 0;
        v_final integer := p_base_fee;
      BEGIN
        IF v_clean_code = '' THEN
          RAISE EXCEPTION 'Please enter a coupon code.' USING ERRCODE = '22023';
        END IF;

        IF p_for_update THEN
          SELECT * INTO v_row
          FROM public.coupon_codes c
          WHERE upper(c.code) = v_clean_code
          FOR UPDATE;
        ELSE
          SELECT * INTO v_row
          FROM public.coupon_codes c
          WHERE upper(c.code) = v_clean_code
          LIMIT 1;
        END IF;

        IF NOT FOUND THEN
          RAISE EXCEPTION 'Invalid coupon code "%".', v_clean_code USING ERRCODE = 'P0002';
        END IF;

        IF NOT v_row.is_active THEN
          RAISE EXCEPTION 'Coupon code "%" is currently disabled / inactive.', v_row.code USING ERRCODE = '22023';
        END IF;

        IF v_row.expires_at IS NOT NULL AND v_row.expires_at <= now() THEN
          RAISE EXCEPTION 'Coupon code "%" has expired.', v_row.code USING ERRCODE = '22023';
        END IF;

        IF v_row.max_uses IS NOT NULL AND v_row.used_count >= v_row.max_uses THEN
          RAISE EXCEPTION 'Coupon code "%" has reached its redemption limit.', v_row.code USING ERRCODE = '22023';
        END IF;

        IF v_row.discount_type = 'percent' THEN
          v_discount := round((p_base_fee::numeric * least(100::numeric, greatest(0::numeric, v_row.discount_value))) / 100.0)::integer;
        ELSE
          v_discount := round(greatest(0::numeric, v_row.discount_value))::integer;
        END IF;

        v_discount := least(p_base_fee, greatest(0, v_discount));
        v_final := greatest(0, p_base_fee - v_discount);

        RETURN QUERY SELECT
          v_row.id,
          v_row.code,
          v_row.description,
          v_row.discount_type,
          v_row.discount_value,
          v_discount,
          v_final;
      END;
      $$;

      REVOKE ALL ON FUNCTION private.resolve_coupon_discount(text, integer, boolean) FROM PUBLIC, anon, authenticated;

      CREATE OR REPLACE FUNCTION public.crm_validate_coupon(
        p_server_proof text,
        p_code text,
        p_base_fee integer DEFAULT 100
      )
      RETURNS jsonb
      LANGUAGE plpgsql
      SECURITY DEFINER
      SET search_path = public, private
      AS $$
      DECLARE
        v_resolved RECORD;
      BEGIN
        PERFORM private.assert_crm_server_proof(p_server_proof);

        SELECT * INTO v_resolved
        FROM private.resolve_coupon_discount(p_code, greatest(0, coalesce(p_base_fee, 100)), false);

        RETURN jsonb_build_object(
          'couponId', v_resolved.coupon_id,
          'code', v_resolved.code,
          'description', v_resolved.description,
          'discountType', v_resolved.discount_type,
          'discountValue', v_resolved.discount_value,
          'baseAmount', greatest(0, coalesce(p_base_fee, 100)),
          'discountAmount', v_resolved.discount_amount,
          'finalAmount', v_resolved.final_amount
        );
      END;
      $$;

      CREATE OR REPLACE FUNCTION public.crm_submit_application_with_coupon(
        p_server_proof text,
        p_program_id uuid,
        p_program_title text,
        p_applicant_name text,
        p_phone text,
        p_email text,
        p_cover_letter text,
        p_resume_path text,
        p_utr_number text,
        p_qr_code_id uuid,
        p_coupon_code text
      )
      RETURNS jsonb
      LANGUAGE plpgsql
      SECURITY DEFINER
      SET search_path = public, private
      AS $$
      DECLARE
        v_base_fee integer := 100;
        v_discount integer := 0;
        v_payable integer := 100;
        v_coupon_id uuid := null;
        v_coupon_code text := null;
        v_resolved RECORD;
        v_clean_name text := trim(coalesce(p_applicant_name, ''));
        v_clean_phone text := trim(coalesce(p_phone, ''));
        v_digits text := private.normalize_phone_digits(v_clean_phone);
        v_clean_utr text := upper(trim(coalesce(p_utr_number, '')));
        v_payment_status text := 'verifying';
        v_verified_by text := null;
        v_verified_at timestamptz := null;
        v_program_title text := null;
        v_app_id uuid;
      BEGIN
        PERFORM private.assert_crm_server_proof(p_server_proof);

        IF length(v_clean_name) < 2 THEN
          RAISE EXCEPTION 'Please fill in your full name.' USING ERRCODE = '22023';
        END IF;

        IF v_digits IS NULL OR length(v_digits) < 10 THEN
          RAISE EXCEPTION 'Please enter a valid 10-digit registered WhatsApp / mobile number.' USING ERRCODE = '22023';
        END IF;

        IF p_coupon_code IS NOT NULL AND trim(p_coupon_code) <> '' THEN
          SELECT * INTO v_resolved
          FROM private.resolve_coupon_discount(p_coupon_code, v_base_fee, true);

          v_coupon_id := v_resolved.coupon_id;
          v_coupon_code := v_resolved.code;
          v_discount := v_resolved.discount_amount;
          v_payable := v_resolved.final_amount;

          UPDATE public.coupon_codes
          SET used_count = used_count + 1, updated_at = now()
          WHERE id = v_coupon_id;
        END IF;

        IF v_payable = 0 THEN
          v_payment_status := 'success';
          v_clean_utr := 'COUPON-' || coalesce(v_coupon_code, 'FREE');
          v_verified_by := 'Coupon Waiver (' || coalesce(v_coupon_code, 'FREE') || ')';
          v_verified_at := now();
        ELSE
          IF length(v_clean_utr) < 6 THEN
            RAISE EXCEPTION 'Please complete the ₹% INR QR payment and enter a valid Transaction / UTR Number (minimum 6 characters).', v_payable USING ERRCODE = '22023';
          END IF;
        END IF;

        SELECT title INTO v_program_title FROM public.programs WHERE id = p_program_id LIMIT 1;
        IF v_program_title IS NULL THEN
          v_program_title := coalesce(nullif(trim(coalesce(p_program_title, '')), ''), 'Internship Program');
        END IF;

        INSERT INTO public.applications (
          program_id,
          applicant_name,
          phone,
          email,
          notification_channel,
          cover_letter,
          resume_path,
          status,
          base_amount,
          discount_amount,
          coupon_code,
          coupon_id,
          payment_amount,
          payment_utr,
          payment_status,
          payment_qr_id,
          payment_verified_by,
          payment_verified_at
        ) VALUES (
          p_program_id,
          v_clean_name,
          v_clean_phone,
          nullif(trim(coalesce(p_email, '')), ''),
          'whatsapp',
          nullif(trim(coalesce(p_cover_letter, '')), ''),
          nullif(trim(coalesce(p_resume_path, '')), ''),
          'applied',
          v_base_fee,
          v_discount,
          v_coupon_code,
          v_coupon_id,
          v_payable,
          v_clean_utr,
          v_payment_status,
          CASE WHEN v_payable = 0 THEN null ELSE p_qr_code_id END,
          v_verified_by,
          v_verified_at
        )
        RETURNING id INTO v_app_id;

        INSERT INTO public.application_payments (
          application_id,
          qr_code_id,
          applicant_name,
          applicant_phone,
          applicant_email,
          program_title,
          base_amount,
          discount_amount,
          coupon_code,
          coupon_id,
          amount_inr,
          utr_number,
          status,
          verified_by,
          verified_at
        ) VALUES (
          v_app_id,
          CASE WHEN v_payable = 0 THEN null ELSE p_qr_code_id END,
          v_clean_name,
          v_clean_phone,
          nullif(trim(coalesce(p_email, '')), ''),
          v_program_title,
          v_base_fee,
          v_discount,
          v_coupon_code,
          v_coupon_id,
          v_payable,
          v_clean_utr,
          v_payment_status,
          v_verified_by,
          v_verified_at
        );

        RETURN jsonb_build_object(
          'applicationId', v_app_id,
          'programTitle', v_program_title,
          'baseAmount', v_base_fee,
          'discountAmount', v_discount,
          'payableAmount', v_payable,
          'couponCode', v_coupon_code,
          'paymentStatus', v_payment_status,
          'utrNumber', v_clean_utr
        );
      END;
      $$;

      CREATE OR REPLACE FUNCTION public.crm_admin_list_coupons(
        p_server_proof text
      )
      RETURNS jsonb
      LANGUAGE plpgsql
      SECURITY DEFINER
      SET search_path = public, private
      AS $$
      DECLARE
        v_rows jsonb;
      BEGIN
        PERFORM private.assert_crm_leadership_caller(
          p_server_proof,
          ARRAY['super_admin', 'manager']
        );

        SELECT coalesce(jsonb_agg(row_to_json(item)), '[]'::jsonb)
        INTO v_rows
        FROM (
          SELECT
            c.id,
            c.code,
            c.description,
            c.discount_type,
            c.discount_value,
            c.max_uses,
            c.used_count,
            c.is_active,
            c.expires_at,
            c.created_at,
            c.updated_at,
            greatest(c.used_count, (
              SELECT count(*)::int FROM public.applications a WHERE a.coupon_id = c.id
            )) AS recorded_uses,
            (
              SELECT coalesce(sum(a.discount_amount), 0)::int
              FROM public.applications a
              WHERE a.coupon_id = c.id OR (a.coupon_id IS NULL AND upper(coalesce(a.coupon_code, '')) = upper(c.code))
            ) AS total_discount_given,
            (
              SELECT count(*)::int
              FROM public.applications a
              WHERE (a.coupon_id = c.id OR upper(coalesce(a.coupon_code, '')) = upper(c.code))
                AND a.payment_status = 'success'
            ) AS verified_uses
          FROM public.coupon_codes c
          ORDER BY c.is_active DESC, c.created_at DESC
        ) item;

        RETURN v_rows;
      END;
      $$;

      CREATE OR REPLACE FUNCTION public.crm_admin_create_coupon(
        p_server_proof text,
        p_code text,
        p_description text,
        p_discount_type text,
        p_discount_value numeric,
        p_max_uses integer,
        p_expires_at timestamptz,
        p_is_active boolean DEFAULT true
      )
      RETURNS jsonb
      LANGUAGE plpgsql
      SECURITY DEFINER
      SET search_path = public, private
      AS $$
      DECLARE
        v_caller_id uuid;
        v_clean_code text := upper(regexp_replace(trim(coalesce(p_code, '')), '\\s+', '', 'g'));
        v_id uuid;
      BEGIN
        v_caller_id := private.assert_crm_leadership_caller(
          p_server_proof,
          ARRAY['super_admin', 'manager']
        );

        IF v_clean_code !~ '^[A-Z0-9_-]{3,32}$' THEN
          RAISE EXCEPTION 'Coupon code must be 3-32 letters/numbers/dashes (no spaces).' USING ERRCODE = '22023';
        END IF;

        IF p_discount_type NOT IN ('flat', 'percent') THEN
          RAISE EXCEPTION 'Discount type must be flat or percent.' USING ERRCODE = '22023';
        END IF;

        IF p_discount_value IS NULL OR p_discount_value <= 0 THEN
          RAISE EXCEPTION 'Discount value must be greater than 0.' USING ERRCODE = '22023';
        END IF;

        IF p_discount_type = 'percent' AND p_discount_value > 100 THEN
          RAISE EXCEPTION 'Percentage discount cannot exceed 100%%.' USING ERRCODE = '22023';
        END IF;

        IF EXISTS (SELECT 1 FROM public.coupon_codes WHERE upper(code) = v_clean_code) THEN
          RAISE EXCEPTION 'Coupon code "%" already exists.', v_clean_code USING ERRCODE = '23505';
        END IF;

        INSERT INTO public.coupon_codes (
          code,
          description,
          discount_type,
          discount_value,
          max_uses,
          is_active,
          expires_at,
          created_by
        ) VALUES (
          v_clean_code,
          nullif(trim(coalesce(p_description, '')), ''),
          p_discount_type,
          p_discount_value,
          p_max_uses,
          coalesce(p_is_active, true),
          p_expires_at,
          v_caller_id
        )
        RETURNING id INTO v_id;

        RETURN jsonb_build_object('id', v_id, 'code', v_clean_code);
      END;
      $$;

      CREATE OR REPLACE FUNCTION public.crm_admin_toggle_coupon(
        p_server_proof text,
        p_coupon_id uuid,
        p_is_active boolean
      )
      RETURNS jsonb
      LANGUAGE plpgsql
      SECURITY DEFINER
      SET search_path = public, private
      AS $$
      DECLARE
        v_code text;
      BEGIN
        PERFORM private.assert_crm_leadership_caller(
          p_server_proof,
          ARRAY['super_admin', 'manager']
        );

        UPDATE public.coupon_codes
        SET is_active = p_is_active, updated_at = now()
        WHERE id = p_coupon_id
        RETURNING code INTO v_code;

        IF NOT FOUND THEN
          RAISE EXCEPTION 'Coupon not found.' USING ERRCODE = 'P0002';
        END IF;

        RETURN jsonb_build_object('id', p_coupon_id, 'code', v_code, 'is_active', p_is_active);
      END;
      $$;

      CREATE OR REPLACE FUNCTION public.crm_admin_delete_coupon(
        p_server_proof text,
        p_coupon_id uuid
      )
      RETURNS jsonb
      LANGUAGE plpgsql
      SECURITY DEFINER
      SET search_path = public, private
      AS $$
      BEGIN
        PERFORM private.assert_crm_leadership_caller(
          p_server_proof,
          ARRAY['super_admin', 'manager']
        );

        DELETE FROM public.coupon_codes WHERE id = p_coupon_id;
        IF NOT FOUND THEN
          RAISE EXCEPTION 'Coupon not found.' USING ERRCODE = 'P0002';
        END IF;

        RETURN jsonb_build_object('id', p_coupon_id, 'deleted', true);
      END;
      $$;

      REVOKE ALL ON FUNCTION public.crm_validate_coupon(text, text, integer) FROM PUBLIC;
      GRANT EXECUTE ON FUNCTION public.crm_validate_coupon(text, text, integer) TO anon, authenticated;

      REVOKE ALL ON FUNCTION public.crm_submit_application_with_coupon(text, uuid, text, text, text, text, text, text, text, uuid, text) FROM PUBLIC;
      GRANT EXECUTE ON FUNCTION public.crm_submit_application_with_coupon(text, uuid, text, text, text, text, text, text, text, uuid, text) TO anon, authenticated;

      REVOKE ALL ON FUNCTION public.crm_admin_list_coupons(text) FROM PUBLIC, anon;
      GRANT EXECUTE ON FUNCTION public.crm_admin_list_coupons(text) TO authenticated;

      REVOKE ALL ON FUNCTION public.crm_admin_create_coupon(text, text, text, text, numeric, integer, timestamptz, boolean) FROM PUBLIC, anon;
      GRANT EXECUTE ON FUNCTION public.crm_admin_create_coupon(text, text, text, text, numeric, integer, timestamptz, boolean) TO authenticated;

      REVOKE ALL ON FUNCTION public.crm_admin_toggle_coupon(text, uuid, boolean) FROM PUBLIC, anon;
      GRANT EXECUTE ON FUNCTION public.crm_admin_toggle_coupon(text, uuid, boolean) TO authenticated;

      REVOKE ALL ON FUNCTION public.crm_admin_delete_coupon(text, uuid) FROM PUBLIC, anon;
      GRANT EXECUTE ON FUNCTION public.crm_admin_delete_coupon(text, uuid) TO authenticated;
    `)

    await pg.query('COMMIT')
    await pg.query("NOTIFY pgrst, 'reload schema'")
    console.log('Successfully created coupon_codes table, columns, and HTTPS RPCs.')
  } catch (err) {
    await pg.query('ROLLBACK').catch(() => {})
    throw err
  } finally {
    await pg.end()
  }
}

migrate().catch((err) => {
  console.error('Coupon migration failed:', err)
  process.exit(1)
})
