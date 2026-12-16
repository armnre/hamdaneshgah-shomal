// Approval notifications: SMS (Kavenegar / Melipayamak) + email, each with a direct link to the form.
// Every attempt is logged in "Notifications" so the trail shows who was told and when.
import { query } from 'zitejs/db';
import { sendMail } from '../platform/mail';
import { STAGE_LABEL, STAGE_ROLE, inScope, isStage } from './policy';
import type { Role } from './policy';

const appUrl = () => (process.env.APP_URL ?? process.env.ZITE_APP_URL ?? 'https://anjoman.shomal.ac.ir').replace(/\/$/, '');
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function normalizeMobile(raw: unknown) {
  const d = String(raw ?? '').replace(/[۰-۹]/g, (x) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(x))).replace(/\D/g, '');
  const m = d.replace(/^0098/, '0').replace(/^98/, '0');
  const n = m.startsWith('9') ? `0${m}` : m;
  return /^09\d{9}$/.test(n) ? n : null;
}

/** Sends one SMS. Returns 'sent', or 'skipped' when no provider is configured. Throws on provider errors. */
export async function sendSms(to: string, text: string): Promise<'sent' | 'skipped'> {
  const provider = (process.env.SMS_PROVIDER ?? 'none').toLowerCase();
  const key = process.env.SMS_API_KEY ?? '';
  if (provider === 'kavenegar' && key) {
    const body = new URLSearchParams({ receptor: to, message: text, ...(process.env.SMS_SENDER ? { sender: process.env.SMS_SENDER } : {}) });
    const res = await fetch(`https://api.kavenegar.com/v1/${encodeURIComponent(key)}/sms/send.json`, { method: 'POST', body });
    const json = (await res.json().catch(() => ({}))) as { return?: { status?: number; message?: string } };
    if (!res.ok || json.return?.status !== 200) throw new Error(`kavenegar ${res.status}: ${json.return?.message ?? ''}`);
    return 'sent';
  }
  if (provider === 'melipayamak' && process.env.SMS_USERNAME) {
    const res = await fetch('https://rest.payamak-panel.com/api/SendSMS/SendSMS', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ username: process.env.SMS_USERNAME, password: process.env.SMS_PASSWORD ?? '', to, from: process.env.SMS_SENDER ?? '', text, isflash: 'false' }),
    });
    const json = (await res.json().catch(() => ({}))) as { RetStatus?: number; StrRetStatus?: string };
    if (!res.ok || json.RetStatus !== 1) throw new Error(`melipayamak ${res.status}: ${json.StrRetStatus ?? ''}`);
    return 'sent';
  }
  return 'skipped';
}

type Recipient = { id: string; name: string; email: string | null; phone: string | null };

/** Active approvers for the proposal's current stage (group managers / deans scoped to the faculty). */
export async function approversFor(p: { status: string; facultyId: string | null; associationId: string | null }): Promise<Recipient[]> {
  if (!isStage(p.status)) return [];
  const role = STAGE_ROLE[p.status];
  const rows = await query(
    `SELECT m.id, m."role", m."label", m."phone", m."association"->>0 AS "associationId", m."faculty"->>0 AS "facultyId", u."email", u."name"
     FROM "AdminMembers" m LEFT JOIN "ziteUsers" u ON m."member" ? u.id
     WHERE m."active" AND m."role" = $1`, [role]);
  return rows
    .filter((r) => inScope({ role: r.role as Role, facultyId: r.facultyId ?? null, associationId: r.associationId ?? null }, p))
    .map((r) => ({ id: String(r.id), name: String(r.label && !String(r.label).includes('@') ? r.label : r.name || r.email || ''), email: r.email ?? null, phone: normalizeMobile(r.phone) }));
}

async function log(proposalId: string | null, r: Recipient, channel: 'sms' | 'email', target: string, subject: string, fn: () => Promise<'sent' | 'skipped' | void>) {
  let status = 'sent', error: string | null = null;
  try {
    const out = await fn();
    if (out === 'skipped') status = 'skipped';
  } catch (e) {
    status = 'failed';
    error = (e instanceof Error ? e.message : String(e)).slice(0, 500);
    console.error(`[notify] ${channel} → ${target}: ${error}`);
  }
  await query(
    `INSERT INTO "Notifications" ("proposalId", "recipientId", "recipientName", "channel", "target", "subject", "status", "error") VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [proposalId, r.id, r.name, channel, target, subject, status, error]);
}

/** Tells everyone who must act on the proposal now. Call after each status change. */
export async function notifyStage(proposalId: string, opts: { reminder?: boolean } = {}) {
  const rows = await query(
    `SELECT p.id, p."number", p."title", p."kind", p."status", p."facultyId", p."associationId", p."createdByEmail", a."name" AS "associationName"
     FROM "Proposals" p LEFT JOIN "Associations" a ON a.id = p."associationId" WHERE p.id = $1`, [proposalId]);
  const p = rows[0];
  if (!p) return 0;
  const link = `${appUrl()}/${['Revision', 'Approved', 'Rejected'].includes(p.status) ? 'panel' : 'admin'}/proposals/${p.id}`;
  const no = String(p.number).padStart(4, '0');

  // Back to the secretary (returned / final decision)
  if (['Revision', 'Approved', 'Rejected'].includes(p.status)) {
    if (!p.createdByEmail) return 0;
    const word = p.status === 'Revision' ? 'برای اصلاح بازگشت' : p.status === 'Approved' ? 'تأیید نهایی شد' : 'رد شد';
    const subject = `درخواست «${p.title}» ${word}`;
    const sec: Recipient = { id: '', name: 'دبیر انجمن', email: p.createdByEmail, phone: null };
    const secPhone = await query(`SELECT m."phone" FROM "AdminMembers" m JOIN "ziteUsers" u ON m."member" ? u.id WHERE lower(u."email") = lower($1) LIMIT 1`, [p.createdByEmail]);
    sec.phone = normalizeMobile(secPhone[0]?.phone);
    await log(p.id, sec, 'email', p.createdByEmail, subject, () => sendMail({ to: p.createdByEmail, subject, text: `${subject}\nشماره ثبت: ${no}\n${link}`, html: mailHtml(subject, `شماره ثبت ${esc(no)} — انجمن ${esc(p.associationName)}`, link, 'مشاهده درخواست') }));
    if (sec.phone) await log(p.id, sec, 'sms', sec.phone, subject, () => sendSms(sec.phone!, `هم‌دانشگاهی: ${subject}\n${link}`));
    return 1;
  }

  const recipients = await approversFor(p);
  const stage = STAGE_LABEL[p.status] ?? p.status;
  const subject = `${opts.reminder ? 'یادآوری: ' : ''}درخواست «${p.title}» در انتظار تأیید شما (${stage})`;
  for (const r of recipients) {
    if (r.email) await log(p.id, r, 'email', r.email, subject, () => sendMail({
      to: r.email!, subject,
      text: `${subject}\nانجمن: ${p.associationName ?? ''}\nشماره ثبت: ${no}\nبرای تأیید، بازگشت یا ثبت نظر: ${link}`,
      html: mailHtml(subject, `انجمن علمی ${esc(p.associationName)} · شماره ثبت ${esc(no)}<br/>از همین لینک می‌توانید درخواست را تأیید کنید، با ذکر دلیل بازگردانید یا نظر خود را ثبت کنید.`, link, 'بررسی و تأیید درخواست'),
    }));
    if (r.phone) await log(p.id, r, 'sms', r.phone, subject, () => sendSms(r.phone!, `هم‌دانشگاهی\n${opts.reminder ? 'یادآوری: ' : ''}درخواست «${String(p.title).slice(0, 60)}» در انتظار تأیید شما (${stage}).\n${link}`));
  }
  return recipients.length;
}

function mailHtml(title: string, body: string, link: string, cta: string) {
  return `<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;max-width:560px;margin:auto;padding:24px;border:1px solid #e5e7eb;border-radius:12px">
<h2 style="font-size:17px;margin:0 0 12px">${esc(title)}</h2>
<p style="font-size:14px;line-height:1.9;color:#374151">${body}</p>
<p style="margin:24px 0"><a href="${esc(link)}" style="background:#0f5132;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-size:14px">${esc(cta)}</a></p>
<p style="font-size:12px;color:#6b7280">سامانه‌ی هم‌دانشگاهی — معاونت دانشجویی و فرهنگی دانشگاه شمال</p></div>`;
}
