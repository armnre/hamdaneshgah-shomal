-- 0021: خبر اعلام نتایج ۱۴۰۵-۱۴۰۶ — بدون درصد، رتبه‌بندی بر اساس «تعداد» شرکت‌کنندگان، بدون تصویر و خلاصه‌ی آماری. Idempotent.
DO $$
DECLARE
  fa text := '۰۱۲۳۴۵۶۷۸۹';
  n_el int; tot_v int; hi_name text; hi_v int; lo_name text; lo_v int; rows_md text; new_body text;
BEGIN
  CREATE TEMP TABLE _p ON COMMIT DROP AS
  SELECT regexp_replace(e."title", '^انتخابات (.*) — .*$', '\1') AS name,
         (SELECT count(*) FROM "VoterParticipation" p WHERE p."electionId" = e.id)::int AS voted
  FROM "Elections" e
  WHERE e."title" LIKE 'انتخابات انجمن علمی % — ۱۴۰۵-۱۴۰۶' AND COALESCE(e."isDemo", false) = false AND e."status" <> 'Cancelled';

  SELECT count(*), COALESCE(sum(voted), 0) INTO n_el, tot_v FROM _p;
  SELECT name, voted INTO hi_name, hi_v FROM _p ORDER BY voted DESC, name LIMIT 1;
  SELECT name, voted INTO lo_name, lo_v FROM _p ORDER BY voted ASC, name LIMIT 1;
  SELECT string_agg(format('| %s | %s | %s |', translate(rk::text, '0123456789', fa), name, translate(voted::text, '0123456789', fa)), E'\n' ORDER BY rk, name)
    INTO rows_md FROM (SELECT name, voted, rank() OVER (ORDER BY voted DESC) rk FROM _p) t;

  new_body := concat_ws(E'\n\n',
    'به گزارش روابط عمومی شبکه‌ی دانشجویی **هم‌دانشگاهی**، با پایان رأی‌گیری الکترونیکی و شمارش آرا، **نتایج رسمی انتخابات انجمن‌های علمی دانشجویی دانشگاه شمال برای سال تحصیلی ۱۴۰۵-۱۴۰۶** اعلام شد.',
    'این دوره به‌صورت کاملاً برخط و با رأی مخفی برگزار شد؛ هویت رأی‌دهندگان با شماره‌ی دانشجویی و کد ملی احراز شد و برگه‌های رأی بدون هیچ شناسه‌ای ذخیره شدند. صورت‌جلسه‌ی رسمی نتایج هر انجمن نیز با اثر انگشت رمزنگاری‌شده قابل راستی‌آزمایی است.',
    '## مشاهده‌ی نتایج رشته‌ی شما',
    'برای دیدن منتخبان و آرای هر نامزد، به صفحه‌ی **[انتخابات انجمن‌های علمی](/elections)** بروید و انجمن رشته‌ی خود را انتخاب کنید.',
    '## حضور دانشجویان',
    format('- در **%s** انجمن علمی، در مجموع **%s** دانشجو پای صندوق رأی برخط آمدند.', translate(n_el::text, '0123456789', fa), translate(tot_v::text, '0123456789', fa)),
    CASE WHEN hi_name IS NOT NULL THEN format('- 🏆 **پرشورترین حضور:** %s با **%s** شرکت‌کننده — دست‌مریزاد به دانشجویان این رشته!', hi_name, translate(hi_v::text, '0123456789', fa)) END,
    CASE WHEN lo_name IS NOT NULL AND lo_name <> hi_name THEN format('- **کمترین حضور:** %s با **%s** شرکت‌کننده — امیدواریم در دوره‌ی بعد حضور پررنگ‌تری داشته باشیم.', lo_name, translate(lo_v::text, '0123456789', fa)) END,
    CASE WHEN rows_md IS NOT NULL THEN E'### تعداد شرکت‌کنندگان به تفکیک انجمن\n\n| رتبه | انجمن | شرکت‌کنندگان |\n|---|---|---|\n' || rows_md END,
    '## گام بعدی',
    'منتخبان هر انجمن پس از تأیید نهایی دانشگاه، در نخستین جلسه دبیر و سمت‌های اجرایی را تعیین می‌کنند و ترکیب نهایی در صفحه‌ی همان انجمن منتشر می‌شود.',
    'از همه‌ی نامزدها، رأی‌دهندگان و همکاران برگزاری صمیمانه سپاسگزاریم و برای منتخبان آرزوی موفقیت داریم. پرسش یا اعتراضی دارید؟ از صفحه‌ی **[ارتباط با ما](/contact)** با ما در میان بگذارید.'
  );

  UPDATE "News" SET "body" = new_body, "coverUrl" = NULL,
    "excerpt" = 'نتایج رسمی انتخابات انجمن‌های علمی دانشگاه شمال اعلام شد؛ منتخبان رشته‌ی خود را در صفحه‌ی انتخابات ببینید.',
    updated_at = now()
  WHERE "slug" = 'election-results-1405-1406';
END $$;
