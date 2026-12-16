import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { query } from 'zitejs/db';
import { requireEntity } from '../lib/governance';

export default createEndpoint({
  description: 'Builds the yearly achievement dossier of one association for the International Harekat Festival from approved activities, reports, decrees and rankings',
  authenticated: true,
  inputSchema: z.object({ associationId: z.string().min(1), academicYear: z.string().regex(/^\d{4}-\d{4}$/) }),
  outputSchema: z.any(),
  execute: async ({ input, context }) => {
    await requireEntity(context.user, 'archive');
    const [assoc, activities, reports, advisor, council, ranks, certs] = await Promise.all([
      query(`SELECT a.id, a."name", a."logoUrl", a."shortDescription", f."name" AS "facultyName" FROM "Associations" a LEFT JOIN "Faculties" f ON f.id = a."faculty"->>0 WHERE a.id = $1`, [input.associationId]),
      query(`SELECT p."number", p."kind", p."title", p."level", p."budget"::float AS "budget", p."decidedAt", p."data"->>'startDate' AS "startDate", p."data"->>'place' AS "place",
               jsonb_array_length(CASE WHEN jsonb_typeof(p."data"->'participants') = 'array' THEN p."data"->'participants' ELSE '[]' END) AS "participantCount"
             FROM "Proposals" p WHERE p."associationId" = $1 AND p."academicYear" = $2 AND p."status" = 'Approved' ORDER BY p."decidedAt"`, [input.associationId, input.academicYear]),
      query(`SELECT "term", "kind", "status", "data" FROM "AssociationReports" WHERE "associationId" = $1 AND "academicYear" = $2 AND "status" IN ('Submitted', 'Accepted')`, [input.associationId, input.academicYear]),
      query(`SELECT "fullName", "academicRank", "startDate", "endDate" FROM "AdvisorFiles" WHERE "associationId" = $1 AND "academicYear" = $2 ORDER BY "startDate" DESC LIMIT 1`, [input.associationId, input.academicYear]),
      query(`SELECT "personName", "position" FROM "AssociationDecrees" WHERE "associationId" = $1 AND "academicYear" = $2 AND "status" = 'Signed' ORDER BY "number"`, [input.associationId, input.academicYear]),
      query(`SELECT "term", "rank", "total" FROM "TermRankings" WHERE "associationId" = $1 AND "academicYear" = $2 AND "publishedAt" IS NOT NULL ORDER BY "term"`, [input.associationId, input.academicYear]),
      query(`SELECT count(*)::int n FROM "Certificates" WHERE "associationId" = $1 AND "academicYear" = $2`, [input.associationId, input.academicYear]),
    ]);
    // Harekat festival axes: scientific, cultural, entrepreneurial, publications, research
    const perf = reports.find((r) => r.kind === 'performance')?.data ?? {};
    const byKind: Record<string, number> = {};
    for (const a of activities) byKind[a.kind] = (byKind[a.kind] ?? 0) + 1;
    return {
      association: assoc[0] ?? null,
      academicYear: input.academicYear,
      activities,
      totals: {
        activities: activities.length,
        participants: activities.reduce((s, a) => s + (Number(a.participantCount) || 0), 0),
        budget: activities.reduce((s, a) => s + (Number(a.budget) || 0), 0),
        national: activities.filter((a) => a.level === 'national').length,
        byKind,
        certificates: certs[0]?.n ?? 0,
      },
      advisor: advisor[0] ?? null,
      council,
      ranks,
      highlights: {
        publications: perf.publications ?? '', publicationTitles: perf.publicationTitles ?? '',
        entrepreneurship: perf.entrepreneurship ?? '', entrepreneurshipDetails: perf.entrepreneurshipDetails ?? '',
        research: perf.research ?? '', awards: perf.awards ?? '', summary: perf.summary ?? '',
      },
      reportsSubmitted: reports.map((r) => ({ term: r.term, kind: r.kind, status: r.status })),
    };
  },
});
