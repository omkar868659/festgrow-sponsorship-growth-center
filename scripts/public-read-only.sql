GRANT USAGE ON SCHEMA public TO anon;

DO $$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'brands',
    'sponsor_contacts',
    'sponsor_campaigns',
    'sponsor_interactions',
    'brand_qualification',
    'partner_opportunities',
    'opportunity_history',
    'sponsor_activations',
    'tasks',
    'targets'
  ]
  LOOP
    EXECUTE format(
      'ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',
      table_name
    );
    EXECUTE format(
      'DROP POLICY IF EXISTS public_read_only ON public.%I',
      table_name
    );
    EXECUTE format(
      'CREATE POLICY public_read_only ON public.%I FOR SELECT TO anon USING (true)',
      table_name
    );
    EXECUTE format(
      'REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.%I FROM PUBLIC, anon, authenticated',
      table_name
    );
    EXECUTE format(
      'GRANT SELECT ON TABLE public.%I TO anon',
      table_name
    );
  END LOOP;
END
$$;

REVOKE INSERT, UPDATE, DELETE
  ON TABLE public.dashboard_metrics
  FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.dashboard_metrics TO anon;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON TABLE public.ai_conversations, public.ai_messages
  FROM PUBLIC, anon, authenticated;

DO $$
DECLARE
  function_signature text;
BEGIN
  FOR function_signature IN
    SELECT procedure.oid::regprocedure::text
    FROM pg_proc AS procedure
    INNER JOIN pg_namespace AS namespace
      ON namespace.oid = procedure.pronamespace
    WHERE namespace.nspname = 'public'
      AND procedure.proname = 'create_sponsor_with_contact'
  LOOP
    EXECUTE format(
      'REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated',
      function_signature
    );
  END LOOP;
END
$$;
