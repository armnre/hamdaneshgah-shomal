-- 0020: (۱) نقش «مسئول انجمن‌ها»  (۲) اصلاح نام نامزد مکانیک  (۳) خبر رسمی اعلام نتایج انتخابات ۱۴۰۵-۱۴۰۶. Idempotent.

-- (۱) نقش جدید در CHECK
ALTER TABLE "AdminMembers" DROP CONSTRAINT IF EXISTS "AdminMembers_role_ck";
ALTER TABLE "AdminMembers" ADD CONSTRAINT "AdminMembers_role_ck"
  CHECK ("role" IN ('Super Admin', 'Associations Supervisor', 'Content Editor', 'Association Manager')) NOT VALID;

-- (۲) «میثم ابراهیم ملک‌ثابت» ← «میثم ابراهیم‌پور ملکشاه» (نامزد مهندسی مکانیک، ش.د ۴۰۲۱۱۸۳۰۰۱)
UPDATE "Candidates" SET "fullName" = 'میثم ابراهیم‌پور ملکشاه', updated_at = now()
WHERE "studentNumber" = '4021183001' OR "fullName" IN ('میثم ابراهیم ملک‌ثابت', 'میثم ابراهیم ملک ثابت');
UPDATE "EligibleVoters" SET "fullName" = 'میثم ابراهیم‌پور ملکشاه', updated_at = now()
WHERE "studentNumber" = '4021183001' AND "fullName" IS NOT NULL;
UPDATE "LeadershipTerms" SET "personName" = 'میثم ابراهیم‌پور ملکشاه', updated_at = now()
WHERE "personName" IN ('میثم ابراهیم ملک‌ثابت', 'میثم ابراهیم ملک ثابت');
INSERT INTO "AuditLogs" ("action", "entity", "entityId", "details", "actorEmail")
SELECT 'update', 'candidates', c.id, 'migration 0020: اصلاح نام به «میثم ابراهیم‌پور ملکشاه»', 'migration'
FROM "Candidates" c WHERE c."studentNumber" = '4021183001'
  AND NOT EXISTS (SELECT 1 FROM "AuditLogs" a WHERE a."entityId" = c.id AND a."details" LIKE 'migration 0020%');

-- (۳) خبر رسمی اعلام نتایج — آمار مشارکت از داده‌ی واقعی همین پایگاه محاسبه می‌شود
DO $$
DECLARE
  fa text := '۰۱۲۳۴۵۶۷۸۹';
  tot_el int; tot_v int; n_el int;
  hi_name text; hi_pct numeric; lo_name text; lo_pct numeric;
  overall numeric; rows_md text; body text;
BEGIN
  IF EXISTS (SELECT 1 FROM "News" WHERE "slug" = 'election-results-1405-1406') THEN RETURN; END IF;

  CREATE TEMP TABLE _p ON COMMIT DROP AS
  SELECT regexp_replace(e."title", '^انتخابات (.*) — .*$', '\1') AS name,
         (SELECT count(*) FROM "EligibleVoters" v WHERE v."electionId" = e.id)::int AS eligible,
         (SELECT count(*) FROM "VoterParticipation" p WHERE p."electionId" = e.id)::int AS voted
  FROM "Elections" e
  WHERE e."title" LIKE 'انتخابات انجمن علمی % — ۱۴۰۵-۱۴۰۶' AND COALESCE(e."isDemo", false) = false AND e."status" <> 'Cancelled';

  SELECT count(*), COALESCE(sum(eligible), 0), COALESCE(sum(voted), 0) INTO n_el, tot_el, tot_v FROM _p;
  overall := CASE WHEN tot_el > 0 THEN round(100.0 * tot_v / tot_el, 1) ELSE 0 END;
  SELECT name, round(100.0 * voted / eligible, 1) INTO hi_name, hi_pct FROM _p WHERE eligible > 0 ORDER BY voted::numeric / eligible DESC, voted DESC LIMIT 1;
  SELECT name, round(100.0 * voted / eligible, 1) INTO lo_name, lo_pct FROM _p WHERE eligible > 0 ORDER BY voted::numeric / eligible ASC, voted ASC LIMIT 1;
  SELECT string_agg(format('| %s | %s | %s | ٪%s |', name, translate(eligible::text, '0123456789', fa), translate(voted::text, '0123456789', fa),
           translate(CASE WHEN eligible > 0 THEN round(100.0 * voted / eligible, 1)::text ELSE '0' END, '0123456789.', fa || '٫')), E'\n' ORDER BY voted::numeric / NULLIF(eligible, 0) DESC NULLS LAST)
    INTO rows_md FROM _p;

  body := concat_ws(E'\n\n',
    'به گزارش روابط عمومی شبکه‌ی دانشجویی **هم‌دانشگاهی**، با پایان رأی‌گیری الکترونیکی و انجام شمارش آرا، **نتایج رسمی انتخابات انجمن‌های علمی دانشجویی دانشگاه شمال برای سال تحصیلی ۱۴۰۵-۱۴۰۶** اعلام شد.',
    'این دوره از انتخابات به‌صورت کاملاً برخط و با رأی مخفی برگزار شد؛ هویت رأی‌دهنده با شماره‌ی دانشجویی و کد ملی احراز شد و برگه‌های رأی بدون هیچ شناسه‌ای ذخیره شدند تا رازداری آرا به‌طور کامل حفظ شود. صورت‌جلسه‌ی رسمی نتایج هر انجمن نیز با اثر انگشت رمزنگاری‌شده قابل راستی‌آزمایی است.',
    '## مشاهده‌ی نتایج رشته‌ی شما',
    'برای دیدن منتخبان و آرای هر نامزد، به صفحه‌ی **[انتخابات انجمن‌های علمی](/elections)** بروید و انجمن رشته‌ی خود را انتخاب کنید. نشانی مستقیم: **anjoman.shomal.ac.ir/elections**',
    '## مشارکت در یک نگاه',
    format('- **%s** انجمن علمی در این دوره انتخابات برگزار کردند.', translate(n_el::text, '0123456789', fa)),
    format('- از مجموع **%s** دانشجوی واجد شرایط، **%s** نفر در رأی‌گیری شرکت کردند؛ یعنی مشارکت کلی **٪%s**.',
      translate(tot_el::text, '0123456789', fa), translate(tot_v::text, '0123456789', fa), translate(overall::text, '0123456789.', fa || '٫')),
    CASE WHEN hi_name IS NOT NULL THEN format('- 🏆 **بیشترین مشارکت:** %s با **٪%s** — دست‌مریزاد به دانشجویان این رشته!', hi_name, translate(hi_pct::text, '0123456789.', fa || '٫')) END,
    CASE WHEN lo_name IS NOT NULL AND lo_name <> hi_name THEN format('- **کمترین مشارکت:** %s با **٪%s** — امیدواریم در دوره‌های بعد حضور پررنگ‌تری را شاهد باشیم.', lo_name, translate(lo_pct::text, '0123456789.', fa || '٫')) END,
    CASE WHEN rows_md IS NOT NULL THEN E'### مشارکت به تفکیک انجمن\n\n| انجمن | واجدان رأی | شرکت‌کنندگان | مشارکت |\n|---|---|---|---|\n' || rows_md END,
    '## گام بعدی',
    'منتخبان هر انجمن پس از تأیید نهایی دانشگاه، در نخستین جلسه‌ی انجمن، دبیر و سمت‌های اجرایی را تعیین خواهند کرد. ترکیب نهایی هر انجمن و برنامه‌های آن به‌زودی در صفحه‌ی همان انجمن در هم‌دانشگاهی منتشر می‌شود.',
    'از همه‌ی نامزدها، رأی‌دهندگان و همکارانی که در برگزاری سالم و شفاف این انتخابات نقش داشتند صمیمانه سپاسگزاریم و برای منتخبان آرزوی موفقیت داریم. پرسش یا اعتراضی دارید؟ از صفحه‌ی **[ارتباط با ما](/contact)** با ما در میان بگذارید.'
  );

  INSERT INTO "News" ("title", "slug", "excerpt", "body", "coverUrl", "status", "publishAt", "featured", "isAnnouncement")
  VALUES (
    'نتایج انتخابات انجمن‌های علمی ۱۴۰۵-۱۴۰۶ اعلام شد',
    'election-results-1405-1406',
    format('منتخبان انجمن‌های علمی دانشگاه شمال مشخص شدند؛ %s دانشجو با مشارکت ٪%s در انتخابات برخط شرکت کردند. نتایج رشته‌ی خود را در صفحه‌ی انتخابات ببینید.',
      translate(tot_v::text, '0123456789', fa), translate(overall::text, '0123456789.', fa || '٫')),
    body, '/shomal/hero-iwan.jpg', 'Published', now(), true, true);
END $$;
