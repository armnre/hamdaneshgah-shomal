-- 0024: زنجیره‌ی تأیید پنج‌مرحله‌ای سه‌سطحی، اعلان‌ها، حکم مسئولیت با امضای الکترونیکی،
--       پرونده‌ی استاد مشاور، گزارش عملکرد/مالی، گواهی (ماده ۳۱)، بایگانی سالانه، رتبه‌بندی ترمی.
--       Idempotent — safe to run more than once.

-- ───────── نقش‌های جدید تأییدکنندگان ─────────
ALTER TABLE "AdminMembers" DROP CONSTRAINT IF EXISTS "AdminMembers_role_ck";
ALTER TABLE "AdminMembers" ADD CONSTRAINT "AdminMembers_role_ck"
  CHECK ("role" IN ('Super Admin', 'Associations Supervisor', 'Content Editor', 'Association Manager',
                    'Student Affairs Deputy', 'Security Director', 'Group Manager', 'Faculty Dean', 'University President')) NOT VALID;
ALTER TABLE "AdminMembers" ADD COLUMN IF NOT EXISTS "faculty" jsonb NOT NULL DEFAULT '[]';
ALTER TABLE "AdminMembers" ADD COLUMN IF NOT EXISTS "phone" text;
CREATE INDEX IF NOT EXISTS "AdminMembers_role_idx" ON "AdminMembers" ("role") WHERE "active";

-- ───────── گردش کار درخواست‌ها ─────────
ALTER TABLE "Proposals" DROP CONSTRAINT IF EXISTS "Proposals_status_check";
ALTER TABLE "Proposals" ADD CONSTRAINT "Proposals_status_check"
  CHECK ("status" IN ('Draft', 'Group Review', 'Dean Review', 'Expert Review', 'Security Review', 'Deputy Review', 'President Review', 'Revision', 'Approved', 'Rejected'));
ALTER TABLE "Proposals" ADD COLUMN IF NOT EXISTS "level" text NOT NULL DEFAULT 'university';
ALTER TABLE "Proposals" DROP CONSTRAINT IF EXISTS "Proposals_level_ck";
ALTER TABLE "Proposals" ADD CONSTRAINT "Proposals_level_ck" CHECK ("level" IN ('faculty', 'university', 'national'));
ALTER TABLE "Proposals" ADD COLUMN IF NOT EXISTS "facultyId" text;
ALTER TABLE "Proposals" ADD COLUMN IF NOT EXISTS "academicYear" text;
ALTER TABLE "Proposals" ADD COLUMN IF NOT EXISTS "budget" numeric NOT NULL DEFAULT 0;
ALTER TABLE "Proposals" ADD COLUMN IF NOT EXISTS "stageEnteredAt" timestamptz;
ALTER TABLE "Proposals" ADD COLUMN IF NOT EXISTS "locked" boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS "Proposals_year_idx" ON "Proposals" ("academicYear");
CREATE INDEX IF NOT EXISTS "Proposals_faculty_idx" ON "Proposals" ("facultyId");

-- backfill faculty / year / stage time for existing rows
UPDATE "Proposals" p SET "facultyId" = a."faculty"->>0 FROM "Associations" a WHERE a.id = p."associationId" AND p."facultyId" IS NULL;
UPDATE "Proposals" SET "stageEnteredAt" = COALESCE("submittedAt", updated_at) WHERE "stageEnteredAt" IS NULL;

ALTER TABLE "ProposalReviews" ADD COLUMN IF NOT EXISTS "waitHours" numeric;

-- سوابق قفل‌شده (بایگانی سالانه) قابل تغییر یا حذف نیستند — حتی با دسترسی مستقیم به پایگاه داده از طریق برنامه
CREATE OR REPLACE FUNCTION hd_block_locked_proposal() RETURNS trigger AS $$
BEGIN
  IF OLD."locked" THEN
    RAISE EXCEPTION 'proposal % is archived and locked', OLD.id USING ERRCODE = 'check_violation';
  END IF;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS "Proposals_locked_guard" ON "Proposals";
CREATE TRIGGER "Proposals_locked_guard" BEFORE UPDATE OR DELETE ON "Proposals"
  FOR EACH ROW EXECUTE FUNCTION hd_block_locked_proposal();

CREATE OR REPLACE FUNCTION hd_block_review_change() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'proposal reviews are append-only' USING ERRCODE = 'check_violation';
END $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS "ProposalReviews_append_only" ON "ProposalReviews";
CREATE TRIGGER "ProposalReviews_append_only" BEFORE UPDATE ON "ProposalReviews"
  FOR EACH ROW EXECUTE FUNCTION hd_block_review_change();

-- ───────── اعلان‌ها (پیامک و ایمیل) ─────────
CREATE TABLE IF NOT EXISTS "Notifications" (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "proposalId" text REFERENCES "Proposals"(id) ON DELETE CASCADE,
  "recipientId" text,
  "recipientName" text,
  "channel" text NOT NULL CHECK ("channel" IN ('sms', 'email')),
  "target" text NOT NULL,
  "subject" text,
  "status" text NOT NULL DEFAULT 'queued' CHECK ("status" IN ('queued', 'sent', 'failed', 'skipped')),
  "error" text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "Notifications_proposal_idx" ON "Notifications" ("proposalId", created_at DESC);

-- ───────── حکم مسئولیت انجمن ─────────
CREATE SEQUENCE IF NOT EXISTS "Decrees_number_seq" START 1;
CREATE TABLE IF NOT EXISTS "AssociationDecrees" (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "number" integer NOT NULL DEFAULT nextval('"Decrees_number_seq"'),
  "associationId" text NOT NULL REFERENCES "Associations"(id) ON DELETE RESTRICT,
  "academicYear" text NOT NULL,
  "personName" text NOT NULL,
  "personEmail" text,
  "studentNumber" text,
  "position" text NOT NULL,
  "startDate" date,
  "endDate" date,
  "body" text NOT NULL DEFAULT '',
  "status" text NOT NULL DEFAULT 'Draft' CHECK ("status" IN ('Draft', 'Signed', 'Revoked')),
  "signerId" text,
  "signerName" text,
  "signerRole" text,
  "signatureImage" text,
  "contentHash" text,
  "verifyCode" text UNIQUE,
  "signedAt" timestamptz,
  "revokedReason" text,
  "createdBy" text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "AssociationDecrees_assoc_idx" ON "AssociationDecrees" ("associationId", "academicYear");

-- ───────── پرونده‌ی استاد مشاور (حکم یک‌ساله) ─────────
CREATE TABLE IF NOT EXISTS "AdvisorFiles" (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "associationId" text NOT NULL REFERENCES "Associations"(id) ON DELETE RESTRICT,
  "academicYear" text NOT NULL,
  "fullName" text NOT NULL,
  "academicRank" text,
  "email" text,
  "phone" text,
  "decreeNumber" text,
  "startDate" date NOT NULL,
  "endDate" date NOT NULL,
  "decreeUrl" text,
  "notes" text,
  "renewalWarnedAt" timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ("endDate" > "startDate"),
  CHECK ("endDate" <= "startDate" + INTERVAL '1 year')
);
CREATE INDEX IF NOT EXISTS "AdvisorFiles_assoc_idx" ON "AdvisorFiles" ("associationId", "endDate" DESC);

-- ───────── گزارش عملکرد و گزارش مالی ─────────
CREATE TABLE IF NOT EXISTS "AssociationReports" (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "associationId" text NOT NULL REFERENCES "Associations"(id) ON DELETE RESTRICT,
  "academicYear" text NOT NULL,
  "term" text NOT NULL CHECK ("term" IN ('1', '2', 'annual')),
  "kind" text NOT NULL CHECK ("kind" IN ('performance', 'financial')),
  "data" jsonb NOT NULL DEFAULT '{}',
  "status" text NOT NULL DEFAULT 'Draft' CHECK ("status" IN ('Draft', 'Submitted', 'Accepted', 'Returned')),
  "submittedAt" timestamptz,
  "reviewedBy" text,
  "reviewNote" text,
  "reviewedAt" timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE ("associationId", "academicYear", "term", "kind")
);

-- ───────── گواهی دبیر و اعضای شورا (ماده ۳۱) ─────────
CREATE SEQUENCE IF NOT EXISTS "Certificates_number_seq" START 1;
CREATE TABLE IF NOT EXISTS "Certificates" (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "number" integer NOT NULL DEFAULT nextval('"Certificates_number_seq"'),
  "associationId" text NOT NULL REFERENCES "Associations"(id) ON DELETE RESTRICT,
  "academicYear" text NOT NULL,
  "personName" text NOT NULL,
  "studentNumber" text,
  "role" text NOT NULL,
  "reportId" text NOT NULL REFERENCES "AssociationReports"(id),
  "verifyCode" text NOT NULL UNIQUE,
  "issuedBy" text,
  "issuedByName" text,
  "issuedAt" timestamptz NOT NULL DEFAULT now()
);

-- ───────── بایگانی سالانه ─────────
CREATE TABLE IF NOT EXISTS "YearArchives" (
  "academicYear" text PRIMARY KEY,
  "lockedAt" timestamptz NOT NULL DEFAULT now(),
  "lockedBy" text,
  "auto" boolean NOT NULL DEFAULT false,
  "metrics" jsonb NOT NULL DEFAULT '{}'
);

-- ───────── رتبه‌بندی ترمی ─────────
CREATE TABLE IF NOT EXISTS "TermRankings" (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "academicYear" text NOT NULL,
  "term" text NOT NULL,
  "associationId" text NOT NULL REFERENCES "Associations"(id) ON DELETE CASCADE,
  "scores" jsonb NOT NULL DEFAULT '{}',
  "total" numeric NOT NULL DEFAULT 0,
  "rank" integer,
  "publishedAt" timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE ("academicYear", "term", "associationId")
);
