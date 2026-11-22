-- 0022: هر جا در محتوای سایت «۲۳ آبان ۱۴۰۵» مانده، به «۱ آذر ۱۴۰۵» (روز واقعی رأی‌گیری) اصلاح می‌شود.
-- همه‌ی ستون‌های متنی/‌jsonb جدول‌های محتوا را می‌گردد؛ برگه‌های رأی و گزارش رخدادها دست نمی‌خورند. Idempotent.
DO $$
DECLARE r record; n integer; total integer := 0;
BEGIN
  FOR r IN
    SELECT c.table_name, c.column_name, c.data_type
    FROM information_schema.columns c
    JOIN information_schema.tables t ON t.table_schema = c.table_schema AND t.table_name = c.table_name AND t.table_type = 'BASE TABLE'
    WHERE c.table_schema = 'public'
      AND c.is_generated = 'NEVER' AND c.is_updatable = 'YES'
      AND c.data_type IN ('text', 'character varying', 'jsonb')
      AND c.table_name NOT IN ('Ballots', 'PendingBallots', 'VoterParticipation', 'AuditLog', 'AuditLogs', 'schema_migrations')
  LOOP
    IF r.data_type = 'jsonb' THEN
      EXECUTE format($q$UPDATE %I SET %I = replace(replace(replace(replace(%I::text,
          'یکشنبه ۲۳ آبان', '۱ آذر'), '۲۳ آبان', '۱ آذر'), '23 آبان', '1 آذر'), '۲۳ ابان', '۱ آذر')::jsonb
        WHERE %I::text ~ '(۲۳|23)\s*(آبان|ابان)'$q$, r.table_name, r.column_name, r.column_name, r.column_name);
    ELSE
      EXECUTE format($q$UPDATE %I SET %I = replace(replace(replace(replace(%I,
          'یکشنبه ۲۳ آبان', '۱ آذر'), '۲۳ آبان', '۱ آذر'), '23 آبان', '1 آذر'), '۲۳ ابان', '۱ آذر')
        WHERE %I ~ '(۲۳|23)\s*(آبان|ابان)'$q$, r.table_name, r.column_name, r.column_name, r.column_name);
    END IF;
    GET DIAGNOSTICS n = ROW_COUNT;
    total := total + n;
  END LOOP;
  RAISE NOTICE '0022: % مورد «۲۳ آبان» به «۱ آذر» اصلاح شد', total;
END $$;
