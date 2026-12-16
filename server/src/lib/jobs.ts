// Hourly background jobs (started from src/index.ts). Every job is idempotent.
import { query } from 'zitejs/db';
import { sendMail } from '../platform/mail';
import { academicYearOf, yearsToAutoLock } from './policy';
import { lockYear } from './governance';
import { notifyStage, sendSms, normalizeMobile } from './notify';

export async function runDailyJobs(now = new Date()) {
  // 1) End of academic year → archive and lock every finished year (1 Mehr starts the new one).
  const years = await query(`SELECT DISTINCT "academicYear" AS y FROM "Proposals" WHERE "academicYear" IS NOT NULL AND NOT "locked"`);
  // (years that still have unlocked rows — a late edit to an archived year is impossible, the DB trigger refuses it)
  const toLock = yearsToAutoLock(years.map((r) => String(r.y)), now);
  const locked: string[] = [];
  for (const y of toLock) { await lockYear(y, null, true); locked.push(y); }

  // 2) Advisor decree (one year) — warn 30 days before it ends, once.
  const due = await query(
    `SELECT f.*, a."name" AS "associationName" FROM "AdvisorFiles" f JOIN "Associations" a ON a.id = f."associationId"
     WHERE f."renewalWarnedAt" IS NULL AND f."endDate" <= (now() + INTERVAL '30 days')::date
       AND NOT EXISTS (SELECT 1 FROM "AdvisorFiles" g WHERE g."associationId" = f."associationId" AND g."startDate" > f."startDate")`);
  let advisorWarnings = 0;
  if (due.length) {
    const supervisors = await query(
      `SELECT u."email", m."phone" FROM "AdminMembers" m JOIN "ziteUsers" u ON m."member" ? u.id
       WHERE m."active" AND m."role" IN ('Associations Supervisor', 'Student Affairs Deputy')`);
    for (const f of due) {
      const subject = `هشدار تمدید حکم استاد مشاور انجمن ${f.associationName}`;
      const text = `حکم یک‌ساله‌ی ${f.fullName} (استاد مشاور انجمن علمی ${f.associationName}) در تاریخ ${new Date(f.endDate).toLocaleDateString('fa-IR')} به پایان می‌رسد. لطفاً نسبت به تمدید یا صدور حکم جدید اقدام فرمایید.`;
      for (const s of supervisors) {
        if (s.email) await sendMail({ to: s.email, subject, text, html: `<div dir="rtl" style="font-family:Tahoma">${text}</div>` }).catch((e) => console.error('[jobs] mail', e));
        const ph = normalizeMobile(s.phone);
        if (ph) await sendSms(ph, `هم‌دانشگاهی: ${subject}`).catch((e) => console.error('[jobs] sms', e));
      }
      if (f.email) await sendMail({ to: f.email, subject, text, html: `<div dir="rtl" style="font-family:Tahoma">${text}</div>` }).catch(() => {});
      await query(`UPDATE "AdvisorFiles" SET "renewalWarnedAt" = now() WHERE id = $1`, [f.id]);
      advisorWarnings++;
    }
  }

  // 3) Reminder to approvers when a form waits longer than APPROVAL_REMINDER_HOURS (once per window).
  const hours = Number(process.env.APPROVAL_REMINDER_HOURS ?? 48);
  const late = await query(
    `SELECT p.id FROM "Proposals" p
     WHERE p."status" IN ('Group Review', 'Dean Review', 'Expert Review', 'Security Review', 'Deputy Review', 'President Review') AND NOT p."locked"
       AND p."stageEnteredAt" < now() - make_interval(hours => $1)
       AND NOT EXISTS (SELECT 1 FROM "Notifications" n WHERE n."proposalId" = p.id AND n."subject" LIKE 'یادآوری%' AND n.created_at > now() - make_interval(hours => $1))`, [hours]);
  for (const p of late) await notifyStage(String(p.id), { reminder: true }).catch((e) => console.error('[jobs] reminder', e));

  return { currentYear: academicYearOf(now), locked, advisorWarnings, reminders: late.length };
}
