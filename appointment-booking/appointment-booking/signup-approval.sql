BEGIN;

ALTER TABLE public.staff
  DROP CONSTRAINT IF EXISTS staff_assignment_valid;

ALTER TABLE public.staff
  ADD CONSTRAINT staff_assignment_valid
  CHECK (
    (role = 'super_admin' AND service_id IS NULL)
    OR (role = 'staff' AND (service_id IS NOT NULL OR is_active = false))
  );

CREATE OR REPLACE FUNCTION public.handle_new_staff_signup()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_full_name text;
BEGIN
  v_full_name := left(
    btrim(coalesce(new.raw_user_meta_data ->> 'full_name', '')),
    120
  );

  IF length(v_full_name) < 2 THEN
    v_full_name := left(
      btrim(split_part(coalesce(new.email, ''), '@', 1)),
      120
    );
  END IF;

  IF length(v_full_name) < 2 THEN
    v_full_name := 'Agent';
  END IF;

  INSERT INTO public.staff (id, full_name, role, service_id, is_active)
  VALUES (new.id, v_full_name, 'staff', NULL, false)
  ON CONFLICT (id) DO NOTHING;

  RETURN new;
END;
$$;

REVOKE EXECUTE
ON FUNCTION public.handle_new_staff_signup()
FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.reject_pending_staff_signup(p_staff_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE
  v_deleted int;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  DELETE FROM auth.users AS u
  WHERE u.id = p_staff_id
    AND EXISTS (
      SELECT 1
      FROM public.staff AS s
      WHERE s.id = u.id
        AND s.role = 'staff'
        AND s.is_active = false
    );

  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted = 1;
END;
$$;

REVOKE EXECUTE
ON FUNCTION public.reject_pending_staff_signup(uuid)
FROM PUBLIC, anon;

GRANT EXECUTE
ON FUNCTION public.reject_pending_staff_signup(uuid)
TO authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created_staff ON auth.users;

CREATE TRIGGER on_auth_user_created_staff
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.handle_new_staff_signup();

COMMIT;
