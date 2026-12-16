// Pure authorization/validation rules — no platform imports, so they are unit-testable.
export type Role = 'Super Admin' | 'Associations Supervisor' | 'Content Editor' | 'Association Manager' | 'Student Affairs Deputy' | 'Security Director' | 'Group Manager' | 'Faculty Dean' | 'University President';
export const ROLES = ['Super Admin', 'Associations Supervisor', 'Content Editor', 'Association Manager', 'Student Affairs Deputy', 'Security Director', 'Group Manager', 'Faculty Dean', 'University President'] as const;

export const ROLE_ENTITIES: Record<Role, string[]> = {
  'Super Admin': ['associations', 'faculties', 'majors', 'news', 'events', 'categories', 'media', 'members', 'settings', 'messages', 'audit', 'years', 'associationYears', 'associationMajors', 'positions', 'terms', 'elections', 'candidates', 'voters', 'proposals', 'activityReports', 'archive', 'decrees', 'advisors', 'assocReports', 'certificates', 'ranking'],
  // مسئول انجمن‌ها: همه‌ی انجمن‌ها و محتوایشان، بدون انتخابات/واجدین/کاربران/تنظیمات/گزارش رخدادها
  'Associations Supervisor': ['associations', 'faculties', 'majors', 'news', 'events', 'categories', 'media', 'messages', 'associationYears', 'associationMajors', 'positions', 'terms', 'proposals', 'activityReports', 'archive', 'decrees', 'advisors', 'assocReports', 'certificates', 'ranking'],
  'Content Editor': ['news', 'events', 'categories', 'media', 'messages'],
  'Association Manager': ['associations', 'news', 'events', 'media', 'proposals', 'decrees', 'advisors', 'assocReports', 'certificates'],
  // معاونت دانشجویی و فرهنگی و مدیریت حراست: فقط کارتابل درخواست‌ها (تأیید نهایی / تأیید صلاحیت)
  'Student Affairs Deputy': ['proposals', 'activityReports', 'archive', 'decrees', 'advisors', 'assocReports', 'certificates', 'ranking'],
  'Security Director': ['proposals', 'activityReports'],
  // مدیر گروه و رئیس دانشکده: کارتابل تأیید + گزارش و رتبه‌بندی دانشکده‌ی خود
  'Group Manager': ['proposals', 'activityReports', 'ranking'],
  'Faculty Dean': ['proposals', 'activityReports', 'ranking'],
  'University President': ['proposals', 'activityReports', 'archive', 'ranking'],
};

// ───────── Proposal workflow (فرم‌های رسمی دانشگاه) ─────────
export const PROPOSAL_KINDS = ['seminar', 'course', 'exhibition', 'visit', 'camp'] as const;
export type ProposalKind = (typeof PROPOSAL_KINDS)[number];
export const PROPOSAL_STATUSES = ['Draft', 'Group Review', 'Dean Review', 'Expert Review', 'Security Review', 'Deputy Review', 'President Review', 'Revision', 'Approved', 'Rejected'] as const;
// The chain itself (group manager ← dean ← security ← deputy, by hosting level) is defined at the end of this file.

/** Next status for a decision. `level` is the hosting level (faculty | university | national). */
export const nextProposalStatus = (level: string, status: string, decision: 'approve' | 'return' | 'reject') =>
  nextStatus(level, status, decision);

export const canReviewProposal = (role: Role | null | undefined, status: string) => roleMayActOn(role, status);

export const proposalEditable = (status: string) => status === 'Draft' || status === 'Revision';

export const canAccess = (role: Role | null | undefined, entity: string) =>
  !!role && (ROLE_ENTITIES[role] ?? []).includes(entity);

/** Bootstrap is allowed only when no admin exists AND the email is on the configured allowlist. */
export function canBootstrap(email: string, allowlist: string | undefined, existingAdmins: number) {
  if (existingAdmins > 0) return { ok: false, reason: 'closed' as const };
  const allowed = (allowlist ?? '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
  if (!allowed.length) return { ok: false, reason: 'not_configured' as const };
  if (!allowed.includes(email.trim().toLowerCase())) return { ok: false, reason: 'not_allowed' as const };
  return { ok: true, reason: 'ok' as const };
}

/** Association managers have no per-record ownership on media, so they may only add new media. */
export const managerMayMutateMedia = (role: Role, isUpdateOrDelete: boolean) =>
  !(role === 'Association Manager' && isUpdateOrDelete);

export function slugify(s: string) {
  return (
    s.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 80) ||
    Math.random().toString(36).slice(2, 8)
  );
}

/** Only absolute http(s) URLs (blocks javascript:, data:, etc.). Uploaded files may also be same-origin /api/file/ paths. */
export function isSafeUrl(value: string, allowUploadPath = false) {
  const v = value.trim();
  if (allowUploadPath && /^\/api\/file\/(?!.*\.\.)[A-Za-z0-9/_.-]+$/.test(v)) return true;
  try {
    const u = new URL(v);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

/** Converts Persian/Arabic digits to ASCII and strips everything else. */
export const toAsciiDigits = (s: string) =>
  s.replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/\D/g, '');

/** Iranian national code (کد ملی) checksum. Returns the normalized 10-digit code or null. */
export function normalizeNationalId(raw: string): string | null {
  let c = toAsciiDigits(raw);
  if (c.length >= 8 && c.length < 10) c = c.padStart(10, '0');
  if (!/^\d{10}$/.test(c) || /^(\d)\1{9}$/.test(c)) return null;
  const sum = [...c.slice(0, 9)].reduce((s, d, i) => s + Number(d) * (10 - i), 0) % 11;
  const check = Number(c[9]);
  return (sum < 2 ? check === sum : check === 11 - sum) ? c : null;
}

/** Student numbers: digits only, 5–16 long. */
export function normalizeStudentNumber(raw: string): string | null {
  const c = toAsciiDigits(raw);
  return /^\d{5,16}$/.test(c) ? c : null;
}

/** Race-safe bootstrap: when concurrent claims each inserted a Super Admin row, only the earliest-created one survives. */
export function bootstrapWinner(rows: { id: string; createdAt?: string }[]) {
  return [...rows].sort((a, b) => String(a.createdAt ?? '').localeCompare(String(b.createdAt ?? '')) || a.id.localeCompare(b.id))[0]?.id ?? null;
}

// ───────── Voting security (pure, unit-testable) ─────────

/** Minimum pepper length (characters). Shorter or missing → voting and import are refused (fail closed). */
export const MIN_PEPPER_LENGTH = 32;
/** Voter session lifetime: at most 20 minutes, closed immediately after the ballot is cast. */
export const VOTER_SESSION_MINUTES = 20;
/** Temporary lock: failures per 15-minute window before the bucket is locked. */
export const ATTEMPT_WINDOW_MINUTES = 15;
export const MAX_FAILURES_PER_STUDENT = 5;
export const MAX_FAILURES_PER_IP = 20;

/** Reads the pepper. The same value is accepted under both names (Zite secret / Netlify env). */
export function readPepper(env: Record<string, string | undefined>): string | null {
  const p = env.ZITE_VOTER_PEPPER ?? env.VOTER_PEPPER;
  return p && p.length >= MIN_PEPPER_LENGTH ? p : null;
}

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

/** HMAC-SHA256 → lowercase hex. */
export async function hmacHex(key: string, message: string) {
  const enc = new TextEncoder();
  const k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, enc.encode(message)));
}

/** Per-election keyed hash of a (normalized) national ID. The raw ID is never stored. */
export const nationalIdHmac = (pepper: string, electionId: string, nationalId: string) =>
  hmacHex(pepper, `nid:v2:${electionId}:${nationalId}`);

/** Constant-time string comparison (length is not secret: all hashes are 64 hex chars). */
export function timingSafeEqual(a: string, b: string) {
  let diff = a.length ^ b.length;
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

/** Masked student number for audit logs: keeps first 2 and last 2 digits. */
export function maskStudentNumber(sn: string) {
  return sn.length <= 4 ? '****' : `${sn.slice(0, 2)}${'*'.repeat(sn.length - 4)}${sn.slice(-2)}`;
}

/** Random URL-safe token (default 32 bytes). */
export function randomToken(bytes = 32) {
  return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(bytes)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Short human-readable participation confirmation code (no relation to ballot content). */
export function participationCode() {
  const alphabet = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  const r = crypto.getRandomValues(new Uint8Array(10));
  const s = [...r].map((b) => alphabet[b % alphabet.length]).join('');
  return `${s.slice(0, 5)}-${s.slice(5)}`;
}

/** Normalizes a Persian major name for matching (Arabic ي/ك, ZWNJ, spaces, diacritics). */
export function normalizeMajorName(s: string) {
  return s.replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[\u200c\u200f\u200e]/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Known synonyms → canonical major name in the system. Physical education and sport sciences are one association. */
export const MAJOR_ALIASES: Record<string, string> = {
  'تربیت بدنی': 'علوم ورزشی',
  'تربیت بدنی و علوم ورزشی': 'علوم ورزشی',
  'علوم ورزشی و تربیت بدنی': 'علوم ورزشی',
};

/** Resolves a raw major name to a mapped major id, or null (→ rejected / manual review). */
export function resolveMajor(raw: string | undefined | null, mapped: { id: string; name: string }[]) {
  if (!raw) return null;
  const n = normalizeMajorName(raw);
  const canonical = MAJOR_ALIASES[n] ?? n;
  return mapped.find((m) => normalizeMajorName(m.name) === canonical)?.id ?? null;
}

/** Start of the fixed attempt window containing `now`. */
export function attemptWindowStart(now: Date) {
  const w = ATTEMPT_WINDOW_MINUTES * 60_000;
  return new Date(Math.floor(now.getTime() / w) * w);
}

/** Calendar date in Asia/Tehran (YYYY-MM-DD) — participation keeps only the date, never the exact time. */
export function tehranDate(now: Date) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

// ───────── Election lifecycle ─────────
export const ELECTION_FLOW = ['Draft', 'Candidacy Open', 'Candidate Review', 'Final List', 'Voting Open', 'Closed', 'Counting', 'Results Confirmed', 'Results Published', 'Archived'] as const;
export type ElectionStatus = (typeof ELECTION_FLOW)[number] | 'Cancelled';

/** Allowed moves: one step forward; Cancelled from any stage before counting. No way back once voting has opened. */
export function canTransition(from: string, to: string) {
  if (from === to) return true;
  if (to === 'Cancelled') return ELECTION_FLOW.indexOf(from as never) >= 0 && ELECTION_FLOW.indexOf(from as never) <= ELECTION_FLOW.indexOf('Closed');
  const i = ELECTION_FLOW.indexOf(from as never), j = ELECTION_FLOW.indexOf(to as never);
  if (i < 0 || j < 0) return false;
  if (j === i + 1) return true;
  // before voting, an admin may step back one stage to fix the candidate list
  return j === i - 1 && j >= 0 && i <= ELECTION_FLOW.indexOf('Final List');
}

/** Where the schedule says an election should be now, or null if its stored status is already right. */
export function clockTarget(status: string, votingStart: unknown, votingEnd: unknown, now: Date): 'Voting Open' | 'Closed' | null {
  if (!votingStart || !votingEnd) return null;
  const s = new Date(String(votingStart)), e = new Date(String(votingEnd));
  if (status === 'Final List' && s <= now && now < e) return 'Voting Open';
  if (status === 'Voting Open' && now > e) return 'Closed';
  return null;
}

/** Candidate rule: approved only when listed among the election's eligible voters (and the list is not empty). */
export const candidateApprovable = (eligibleCount: number, isListed: boolean) => eligibleCount > 0 && isListed;

/** Results (even counts) are visible to admins only after voting has closed — never live during voting. */
export const tallyAllowed = (status: string) => ['Closed', 'Counting', 'Results Confirmed', 'Results Published', 'Archived'].includes(status);
/** Voter list and candidate list are frozen from the final list onwards. */
export const listsLocked = (status: string) => !['Draft', 'Candidacy Open', 'Candidate Review'].includes(status);

/** Fisher–Yates with crypto randomness — order of ballots moved Pending → Ballots on the Zite path. */
export function secureShuffle<T>(items: readonly T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const r = new Uint32Array(1);
    crypto.getRandomValues(r);
    const j = r[0] % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Stages in which official results are public (results are never shown before publication). */
export const RESULT_STAGES = ['Results Published', 'Archived'] as const;

// Approval chain rules (pure, unit-testable — no platform imports).
// Chain per the Student & Cultural Deputy's directive and the Ministry's student scientific association bylaw:
//   دبیر انجمن ← مدیر گروه ← رئیس دانشکده ← حراست ← معاونت (← ریاست دانشگاه برای برنامه‌های فرادانشگاهی)
// for all five activity kinds (seminar, course, exhibition, visit, camp). The hosting level decides the last approver.

export const LEVELS = ['faculty', 'university', 'national'] as const;
export type Level = (typeof LEVELS)[number];
export const LEVEL_LABEL: Record<Level, string> = { faculty: 'دانشکده‌ای', university: 'دانشگاهی', national: 'فرادانشگاهی' };

/** Accepts the stored code or the Persian label the form shows. */
export function parseLevel(v: unknown): Level | null {
  const s = String(v ?? '').trim();
  if ((LEVELS as readonly string[]).includes(s)) return s as Level;
  const hit = (Object.entries(LEVEL_LABEL) as [Level, string][]).find(([, l]) => l === s);
  return hit ? hit[0] : null;
}

export type Stage = 'Group Review' | 'Dean Review' | 'Expert Review' | 'Security Review' | 'Deputy Review' | 'President Review';

/** Who acts on each stage. Super Admin may act on any stage. */
export const STAGE_ROLE: Record<Stage, Role> = {
  'Group Review': 'Group Manager',
  'Dean Review': 'Faculty Dean',
  'Expert Review': 'Associations Supervisor', // legacy stage, kept for proposals submitted before migration 0024
  'Security Review': 'Security Director',
  'Deputy Review': 'Student Affairs Deputy',
  'President Review': 'University President',
};

export const STAGE_LABEL: Record<string, string> = {
  Secretary: 'دبیر انجمن',
  'Group Review': 'مدیر گروه آموزشی',
  'Dean Review': 'رئیس دانشکده',
  'Expert Review': 'کارشناس امور انجمن‌های علمی',
  'Security Review': 'حراست دانشگاه',
  'Deputy Review': 'معاون دانشجویی و فرهنگی',
  'President Review': 'ریاست دانشگاه',
};

/**
 * Review stages for a hosting level.
 * - دانشکده‌ای: مدیر گروه ← رئیس دانشکده ← حراست (مجوز در سطح دانشکده صادر می‌شود)
 * - دانشگاهی: مدیر گروه ← رئیس دانشکده ← حراست ← معاونت
 * - فرادانشگاهی: … ← معاونت ← ریاست دانشگاه
 */
export function chainFor(level: string): Stage[] {
  const base: Stage[] = ['Group Review', 'Dean Review', 'Security Review'];
  if (level === 'faculty') return base;
  if (level === 'national') return [...base, 'Deputy Review', 'President Review'];
  return [...base, 'Deputy Review'];
}

export const isStage = (s: string): s is Stage => s in STAGE_ROLE;

/** First stage after the secretary submits. */
export const firstStage = (level: string): Stage => chainFor(level)[0];

/** Next status after a decision. Legacy 'Expert Review' continues into the new chain at security. */
export function nextStatus(level: string, status: string, decision: 'approve' | 'return' | 'reject'): string | null {
  if (!isStage(status)) return null;
  if (decision === 'reject') return 'Rejected';
  if (decision === 'return') return 'Revision';
  if (status === 'Expert Review') return 'Security Review';
  const chain = chainFor(level);
  const i = chain.indexOf(status);
  if (i < 0) return null;
  return chain[i + 1] ?? 'Approved';
}

export const roleMayActOn = (role: Role | null | undefined, status: string) =>
  !!role && isStage(status) && (role === 'Super Admin' || STAGE_ROLE[status] === role);

/** Stages a role acts on (for "pending my approval"). */
export const stagesOfRole = (role: Role): Stage[] =>
  (Object.keys(STAGE_ROLE) as Stage[]).filter((s) => role === 'Super Admin' || STAGE_ROLE[s] === role);

/** Group managers / deans act only inside their own faculty (and a group manager bound to an association, only on it). */
export function inScope(
  approver: { role: Role; facultyId: string | null; associationId: string | null },
  p: { facultyId: string | null; associationId: string | null },
) {
  if (approver.role === 'Group Manager') {
    if (approver.associationId) return approver.associationId === p.associationId;
    return !!approver.facultyId && approver.facultyId === p.facultyId;
  }
  if (approver.role === 'Faculty Dean') return !!approver.facultyId && approver.facultyId === p.facultyId;
  return true;
}

/** Hours between two instants, one decimal. */
export const hoursBetween = (from: unknown, to: Date) => {
  const t = new Date(String(from ?? '')).getTime();
  return Number.isFinite(t) ? Math.max(0, Math.round(((to.getTime() - t) / 36e5) * 10) / 10) : null;
};

// ───────── Academic calendar (Iranian academic year starts 1 Mehr) ─────────
function jalaliParts(d: Date) {
  const parts = new Intl.DateTimeFormat('en-u-ca-persian', { timeZone: 'Asia/Tehran', year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(d);
  const n = (t: string) => Number(parts.find((p) => p.type === t)?.value.replace(/\D/g, ''));
  return { y: n('year'), m: n('month'), d: n('day') };
}

/** e.g. 2025-10-01 → "1404-1405". */
export function academicYearOf(d: Date) {
  const { y, m } = jalaliParts(d);
  const start = m >= 7 ? y : y - 1;
  return `${start}-${start + 1}`;
}

/** Term of a date: 1 = Mehr–Dey, 2 = Bahman–Khordad, summer counts toward term 2. */
export function termOf(d: Date): '1' | '2' {
  const { m } = jalaliParts(d);
  return m >= 7 && m <= 10 ? '1' : '2';
}

/** Years strictly before the current one may be locked automatically. */
export function yearsToAutoLock(existing: string[], now: Date) {
  const current = academicYearOf(now);
  return existing.filter((y) => /^\d{4}-\d{4}$/.test(y) && y < current);
}

// ───────── Term ranking (شاخص‌های رتبه‌بندی) ─────────
export type RankingInput = {
  approvedCount: number;
  qualityAvg: number; // 0–5, from deputy/supervisor rating on approved activities (default 3)
  levelPoints: number; // Σ faculty=1, university=2, national=3
  documented: number; // approved activities with report/attachments
  publications: number;
  entrepreneurship: number;
  onTimeRatio: number; // 0–1, share of proposals submitted ≥ 7 days before start
};
export const RANKING_WEIGHTS = { count: 25, quality: 20, level: 15, documentation: 15, publication: 10, entrepreneurship: 10, deadlines: 5 } as const;

/** 0–100 score. Count-like indices are normalised against the best association of the term. */
export function rankingScore(x: RankingInput, max: { approvedCount: number; levelPoints: number; documented: number; publications: number; entrepreneurship: number }) {
  const r = (v: number, m: number) => (m > 0 ? Math.min(1, v / m) : 0);
  const parts = {
    count: r(x.approvedCount, max.approvedCount) * RANKING_WEIGHTS.count,
    quality: Math.min(1, Math.max(0, x.qualityAvg / 5)) * RANKING_WEIGHTS.quality,
    level: r(x.levelPoints, max.levelPoints) * RANKING_WEIGHTS.level,
    documentation: r(x.documented, max.documented) * RANKING_WEIGHTS.documentation,
    publication: r(x.publications, max.publications) * RANKING_WEIGHTS.publication,
    entrepreneurship: r(x.entrepreneurship, max.entrepreneurship) * RANKING_WEIGHTS.entrepreneurship,
    deadlines: Math.min(1, Math.max(0, x.onTimeRatio)) * RANKING_WEIGHTS.deadlines,
  };
  const total = Math.round(Object.values(parts).reduce((a, b) => a + b, 0) * 10) / 10;
  return { parts, total };
}

/** Article 31: certificates only after the association's performance report for that year is accepted. */
export const certificateAllowed = (reportStatus: string | null | undefined) => reportStatus === 'Accepted';

/** Advisor decree is one year; warn 30 days before it ends. */
export const advisorNeedsRenewal = (endDate: unknown, now: Date, days = 30) => {
  const e = new Date(String(endDate ?? '')).getTime();
  return Number.isFinite(e) && e - now.getTime() <= days * 864e5;
};

