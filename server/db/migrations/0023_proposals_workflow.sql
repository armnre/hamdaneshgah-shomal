-- 0023: فرم‌های رسمی دانشگاه (همایش، دوره آموزشی، نمایشگاه، بازدید، اردو) + گردش‌کار تأیید
--       و نقش‌های «معاون دانشجویی و فرهنگی» و «مدیر حراست». Idempotent.

ALTER TABLE "AdminMembers" DROP CONSTRAINT IF EXISTS "AdminMembers_role_ck";
ALTER TABLE "AdminMembers" ADD CONSTRAINT "AdminMembers_role_ck"
  CHECK ("role" IN ('Super Admin', 'Associations Supervisor', 'Content Editor', 'Association Manager', 'Student Affairs Deputy', 'Security Director')) NOT VALID;

CREATE SEQUENCE IF NOT EXISTS "Proposals_number_seq" START 1;

CREATE TABLE IF NOT EXISTS "Proposals" (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "number" integer NOT NULL DEFAULT nextval('"Proposals_number_seq"'),
  "kind" text NOT NULL CHECK ("kind" IN ('seminar', 'course', 'exhibition', 'visit', 'camp')),
  "title" text NOT NULL,
  "associationId" text REFERENCES "Associations"(id) ON DELETE SET NULL,
  "status" text NOT NULL DEFAULT 'Draft' CHECK ("status" IN ('Draft', 'Expert Review', 'Revision', 'Security Review', 'Deputy Review', 'Approved', 'Rejected')),
  "data" jsonb NOT NULL DEFAULT '{}',
  "createdBy" text,
  "createdByEmail" text,
  "submittedAt" timestamptz,
  "decidedAt" timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS "Proposals_number_uq" ON "Proposals" ("number");
CREATE INDEX IF NOT EXISTS "Proposals_status_idx" ON "Proposals" ("status", updated_at DESC);
CREATE INDEX IF NOT EXISTS "Proposals_assoc_idx" ON "Proposals" ("associationId");

-- Every action on a proposal (submit / approve / return / reject) — append-only signature trail
CREATE TABLE IF NOT EXISTS "ProposalReviews" (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "proposalId" text NOT NULL REFERENCES "Proposals"(id) ON DELETE CASCADE,
  "stage" text NOT NULL,
  "decision" text NOT NULL CHECK ("decision" IN ('submit', 'approve', 'return', 'reject')),
  "note" text,
  "data" jsonb NOT NULL DEFAULT '{}',
  "actorId" text,
  "actorEmail" text,
  "actorName" text,
  "actorRole" text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "ProposalReviews_proposal_idx" ON "ProposalReviews" ("proposalId", created_at);
