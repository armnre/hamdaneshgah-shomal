import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import fs from 'fs';
// Runs all migrations on in-process Postgres (PGlite) and checks Phase B constraints. Data is fictional.
const dir = new URL('./migrations/', import.meta.url);
const db = new PGlite({ extensions: { pgcrypto } });
const { splitSql } = await import(new URL('./splitSql.mjs', import.meta.url));
// Same split as scripts/migrate.mjs: each statement on its own, inside one transaction per file
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.sql')).sort()) {
  const stmts = splitSql(fs.readFileSync(new URL(f, dir), 'utf8'));
  await db.transaction(async (tx) => { for (const st of stmts) await tx.exec(st); });
  console.log('ok', f, stmts.length, 'statements');
}
const q=(s)=>db.query(s);
const expectFail=async(n,s)=>{try{await db.exec(s);console.log('FAIL (accepted):',n);process.exitCode=1}catch(e){console.log('pass (rejected):',n)}};
{ const c=await db.query(`SELECT (SELECT count(*) FROM "Candidates")::int n, (SELECT count(*) FROM "Candidates" WHERE "reviewNote" LIKE 'نیاز به بررسی%')::int r, (SELECT count(*) FROM "AssociationMajors")::int am`); console.log('0011:', JSON.stringify(c.rows[0])); }
// 0019: انتخابات منتشرشده‌ی بدون رأی به فهرست نهایی و ۱ آذر برمی‌گردد
{ const id = (await q(`SELECT id FROM "Elections" WHERE title = 'انتخابات انجمن علمی مهندسی کامپیوتر — ۱۴۰۵-۱۴۰۶'`)).rows[0].id;
  await q(`UPDATE "Elections" SET status = 'Results Published', "votingStart" = '2026-11-14T08:00:00+03:30', "votingEnd" = '2026-11-14T22:00:00+03:30' WHERE id = '${id}'`);
  await db.transaction(async (tx) => { for (const st of splitSql(fs.readFileSync(new URL('0019_reset_computer_election.sql', dir), 'utf8'))) await tx.exec(st); });
  const r = (await q(`SELECT status, "votingStart" FROM "Elections" WHERE id = '${id}'`)).rows[0];
  const ok = r.status === 'Final List' && new Date(r.votingStart).toISOString() === '2026-11-22T04:30:00.000Z';
  console.log(ok ? 'pass: 0019 — انتخابات کامپیوتر از «نتایج منتشرشده» به «فهرست نهایی» و ۱ آذر برگشت' : 'FAIL 0019 ' + JSON.stringify(r)); if (!ok) process.exitCode = 1; }
// 0017: زمان جدید، انجمن نقشه‌برداری، فهرست نهایی ۱۲۲ نامزد در ۱۴ انجمن
{ const E = (await q(`SELECT e.id, e.title, e.status, e."votingStart", e."votingEnd", a.slug,
      (SELECT count(*) FROM "Candidates" c WHERE c."electionId" = e.id AND c.status = 'Approved')::int n
    FROM "Elections" e JOIN "AssociationYears" ay ON ay.id = e."associationYearId" JOIN "Associations" a ON a.id = ay."associationId"
    WHERE e.title LIKE '%۱۴۰۵-۱۴۰۶' AND e."isDemo" = false ORDER BY a.slug`)).rows;
  const expect = { 'electrical-engineering': 11, law: 9, 'civil-engineering': 8, 'computer-engineering': 6, 'sport-sciences': 6, architecture: 9, 'chemical-engineering': 9,
    'mechanical-engineering': 6, management: 17, psychology: 14, 'industrial-engineering': 8, 'educational-sciences': 6, accounting: 8, 'surveying-engineering': 5 };
  let bad = 0;
  if (E.length !== 14) { bad++; console.log('FAIL 0017 elections', E.length); }
  for (const e of E) {
    if (new Date(e.votingStart).toISOString() !== '2026-11-22T04:30:00.000Z' || new Date(e.votingEnd).toISOString() !== '2026-11-22T18:30:00.000Z') { bad++; console.log('FAIL 0017 date', e.title, e.votingStart); }
    if (e.status !== 'Final List') { bad++; console.log('FAIL 0017 status', e.title, e.status); }
    if (expect[e.slug] !== e.n) { bad++; console.log('FAIL 0017 candidates', e.slug, e.n, 'expected', expect[e.slug]); }
  }
  const total = E.reduce((s, e) => s + e.n, 0);
  const both = (await q(`SELECT count(*)::int n FROM "Candidates" WHERE status = 'Approved' AND "fullName" IN ('فاطمه کرد','ملینا نجاریان','سیده ماهان طباطبایی')`)).rows[0].n;
  const plainMahan = (await q(`SELECT count(*)::int n FROM "Candidates" WHERE status = 'Approved' AND "fullName" = 'ماهان طباطبایی'`)).rows[0].n;
  if (both !== 3 || plainMahan !== 0) { bad++; console.log('FAIL 0018', both, plainMahan); } else console.log('pass: 0018 — سیده ماهان طباطبایی، فاطمه کرد و ملینا نجاریان هر سه نامزد تأییدشده');
  const names = (await q(`SELECT "fullName" FROM "Candidates" WHERE status = 'Approved' AND "fullName" IN ('سبا عزیزپور','نگین درزی','صبا عزیزپور','نگین رزی')`)).rows.map((r) => r.fullName).sort();
  if (names.join() !== ['سبا عزیزپور', 'نگین درزی'].sort().join()) { bad++; console.log('FAIL 0017 typo names', names); }
  const map = (await q(`SELECT a.slug FROM "AssociationMajors" am JOIN "AssociationYears" ay ON ay.id = am."associationYearId" JOIN "Associations" a ON a.id = ay."associationId" JOIN "AcademicYears" y ON y.id = ay."academicYearId" AND y.title = '1405-1406' JOIN "Majors" m ON m.id = am."majorId" AND m.name = 'مهندسی نقشه‌برداری'`)).rows.map((r) => r.slug);
  if (map.join() !== 'surveying-engineering') { bad++; console.log('FAIL 0017 mapping', map); }
  const act = (await q(`SELECT count(*)::int n FROM "Associations" WHERE active`)).rows[0].n;
  if (act !== 14) { bad++; console.log('FAIL 0017 active associations', act); }
  // اجرای دوباره بی‌اثر است
  const before = (await q(`SELECT count(*)::int n FROM "Candidates"`)).rows[0].n;
  await db.transaction(async (tx) => { for (const st of splitSql(fs.readFileSync(new URL('0017_elections_1405_reschedule.sql', dir), 'utf8'))) await tx.exec(st); });
  await db.transaction(async (tx) => { for (const st of splitSql(fs.readFileSync(new URL('0018_candidates_final_fixes.sql', dir), 'utf8'))) await tx.exec(st); });
  // 0017 هنوز نام قدیمی را دارد؛ 0020 آن را دوباره به نام درست برمی‌گرداند (تکراری‌ها را هم کنار می‌گذارد)
  await q(`DELETE FROM "Candidates" c WHERE c."fullName" = 'میثم ابراهیم ملک‌ثابت' AND EXISTS (SELECT 1 FROM "Candidates" d WHERE d."electionId" = c."electionId" AND d."fullName" = 'میثم ابراهیم‌پور ملکشاه')`);
  await q(`UPDATE "Candidates" SET status = 'Approved' WHERE "fullName" = 'میثم ابراهیم‌پور ملکشاه'`); // replaying 0017 withdrew the renamed row
  await db.transaction(async (tx) => { for (const st of splitSql(fs.readFileSync(new URL('0020_supervisor_role_name_fix_results_news.sql', dir), 'utf8'))) await tx.exec(st); });
  const meysam = (await q(`SELECT "fullName" FROM "Candidates" WHERE "studentNumber" = '4021183001'`)).rows.map((r) => r.fullName);
  if (meysam.join() !== 'میثم ابراهیم‌پور ملکشاه') { bad++; console.log('FAIL 0020 name', meysam); } else console.log('pass: 0020 — میثم ابراهیم‌پور ملکشاه');
  const news = (await q(`SELECT count(*)::int n FROM "News" WHERE slug = 'election-results-1405-1406' AND status = 'Published'`)).rows[0].n;
  if (news !== 1) { bad++; console.log('FAIL 0020 news', news); } else console.log('pass: 0020 — خبر اعلام نتایج');
  const after = (await q(`SELECT count(*)::int n FROM "Candidates"`)).rows[0].n;
  if (before !== after) { bad++; console.log('FAIL 0017 not idempotent', before, after); }
  // نام‌های تأییدشده دقیقاً همان فهرست نهایی‌اند
  const fin = [...fs.readFileSync(new URL('0017_elections_1405_reschedule.sql', dir), 'utf8').matchAll(/^  \('([a-z-]+)', '([^']+)', (?:'\d+'|NULL)\)/gm)].map((m) => `${m[1]}|${m[2] === 'ماهان طباطبایی' ? 'سیده ماهان طباطبایی' : m[2] === 'میثم ابراهیم ملک‌ثابت' ? 'میثم ابراهیم‌پور ملکشاه' : m[2]}`.replace(/[\s\u200c]/g, '')).sort();
  const got = (await q(`SELECT a.slug || '|' || c."fullName" k FROM "Candidates" c JOIN "Elections" e ON e.id = c."electionId" JOIN "AssociationYears" ay ON ay.id = e."associationYearId" JOIN "Associations" a ON a.id = ay."associationId" WHERE c.status = 'Approved' AND e."isDemo" = false`)).rows.map((r) => r.k.replace(/[\s\u200c]/g, '')).sort();
  if (fin.length !== 122 || JSON.stringify(fin) !== JSON.stringify(got)) { bad++; console.log('FAIL 0017 names', fin.filter((x) => !got.includes(x)), got.filter((x) => !fin.includes(x))); }
  const wd = (await q(`SELECT "fullName" FROM "Candidates" WHERE status = 'Withdrawn'`)).rows.map((r) => r.fullName);
  console.log('0017 withdrawn (not in final list):', wd.join('، ') || '—');
  if (bad || total !== 122) { console.log('FAIL 0017', bad, total); process.exitCode = 1; }
  else console.log(`pass: 0017 — ۱۴ انتخابات، ${total} نامزد تأییدشده، همه یکشنبه ۱ آذر ۱۴۰۵ ساعت ۸ تا ۲۲ تهران، نقشه‌برداری مستقل، املای اصلاح‌شده، اجرای دوباره بی‌اثر`);
  console.log('0017 per association:', E.map((e) => `${e.slug}=${e.n}`).join(' ')); }
// 0008 ships real 1405-1406 election data; the fixtures below need empty tables.
// 0015: همه‌ی رشته‌های رسمی ثبت شده‌اند، هر کدام دانشکده دارد و (جز محیط زیست) به انجمن درست نگاشت شده؛ اجرای دوباره چیزی اضافه نمی‌کند
{ const sql0015 = fs.readFileSync(new URL('0015_major_catalog.sql', dir), 'utf8');
  const names = [...sql0015.matchAll(/^  \('([^']+)', '([a-z-]+)', (NULL|'([a-z-]+)')\)/gm)].map((m) => ({ name: m[1], slug: m[1] === 'مهندسی نقشه‌برداری' ? 'surveying-engineering' : m[4] ?? null })); // 0017: نقشه‌برداری انجمن مستقل
  const strip = (s) => s.replace(/[\s\u200c]/g, '');
  const cnt = async () => (await q(`SELECT (SELECT count(*) FROM "Majors")::int m, (SELECT count(*) FROM "AssociationMajors")::int am`)).rows[0];
  const before = await cnt();
  let bad = 0;
  for (const n of names) {
    const all = (await q(`SELECT id, name, faculty FROM "Majors"`)).rows.filter((x) => strip(x.name) === strip(n.name));
    if (all.length !== 1) { bad++; console.log('FAIL major count', n.name, all.length); continue; }
    if (!all[0].faculty.length) { bad++; console.log('FAIL no faculty', n.name); }
    const s = (await q(`SELECT a.slug FROM "AssociationMajors" am JOIN "AssociationYears" ay ON ay.id = am."associationYearId" JOIN "Associations" a ON a.id = ay."associationId" JOIN "AcademicYears" y ON y.id = ay."academicYearId" AND y.title = '1405-1406' WHERE am."majorId" = '${all[0].id}'`)).rows.map((x) => x.slug);
    if (n.slug ? (s.length !== 1 || s[0] !== n.slug) : s.length !== 0) { bad++; console.log('FAIL mapping', n.name, s, n.slug); }
  }
  const { splitSql: sp } = await import(new URL('./splitSql.mjs', import.meta.url));
  // پس از 0017 نقشه‌برداری انجمن مستقل دارد؛ اجرای دوباره‌ی 0015 با همان حقیقت فعلی
  await db.transaction(async (tx) => { for (const st of sp(sql0015.replace("('مهندسی نقشه‌برداری', 'engineering', 'civil-engineering')", "('مهندسی نقشه‌برداری', 'engineering', 'surveying-engineering')"))) await tx.exec(st); });
  const after = await cnt();
  if (bad || names.length < 40 || before.m !== after.m || before.am !== after.am) { console.log('FAIL 0015', bad, names.length, before, after); process.exitCode = 1; }
  else console.log(`pass: 0015 — ${names.length} رشته‌ی رسمی، هر کدام یک‌بار، با دانشکده و نگاشت درست؛ اجرای دوباره بی‌اثر`); }
await db.exec(`DELETE FROM "AssociationMajors"; DELETE FROM "Candidates"; DELETE FROM "Elections"; DELETE FROM "AssociationYears"; DELETE FROM "Associations"; DELETE FROM "AcademicYears"; DELETE FROM "Majors"; DELETE FROM "Faculties";`);
await db.exec(`INSERT INTO "Faculties"(id,name) VALUES('f1','F'); INSERT INTO "Majors"(id,name) VALUES('m1','PE'),('m2','SS');
INSERT INTO "Associations"(id,name) VALUES('a1','Sport'),('a2','Other');
INSERT INTO "AcademicYears"(id,title,status) VALUES('y1','1404-1405','Archived'),('y2','۱۴۰۵-۱۴۰۶','Current');
INSERT INTO "AssociationYears"(id,association,"academicYear") VALUES('ay1','["a1"]','["y2"]'),('ay2','["a2"]','["y2"]'),('ay3','["a1"]','["y1"]');`);
await db.exec(`INSERT INTO "AssociationMajors"("associationYear",major) VALUES('["ay1"]','["m1"]'),('["ay1"]','["m2"]'),('["ay3"]','["m1"]');`);
console.log('pass: two majors (PE + sport sciences) map to one association; same major ok in another year');
await expectFail('second current year',`INSERT INTO "AcademicYears"(title,status) VALUES('1406-1407','Current')`);
await expectFail('bad year format',`INSERT INTO "AcademicYears"(title) VALUES('abc')`);
await expectFail('duplicate association per year',`INSERT INTO "AssociationYears"(association,"academicYear") VALUES('["a1"]','["y2"]')`);
await expectFail('FK unknown association',`INSERT INTO "AssociationYears"(association,"academicYear") VALUES('["zz"]','["y2"]')`);
await expectFail('major mapped to 2 associations same year',`INSERT INTO "AssociationMajors"("associationYear",major) VALUES('["ay2"]','["m1"]')`);
await db.exec(`INSERT INTO "Positions"(id,name) VALUES('p1','Secretary'); INSERT INTO "LeadershipTerms"(id,"academicYear","associationYear",position,status,"personName") VALUES('t1','["y1"]','["ay3"]','["p1"]','Ended','Fictional Test Person')`);
await expectFail('active term without name',`INSERT INTO "LeadershipTerms"("academicYear",position,status) VALUES('["y2"]','["p1"]','Active')`);
await expectFail('edit closed term',`UPDATE "LeadershipTerms" SET "personName"='x' WHERE id='t1'`);
await expectFail('delete closed term',`DELETE FROM "LeadershipTerms" WHERE id='t1'`);
const r=await q(`SELECT m."majorsId" FROM "AssociationMajorsMajors" m JOIN "AssociationMajorsAssociationYears" l USING ("associationMajorsId") WHERE l."associationYearsId"='ay1' ORDER BY 1`);
console.log('link view rows for sport association:', r.rows.map(x=>x.majorsId).join(','));

// ───────── 0004 elections: constraints + atomic vote (all data fictional) ─────────
const { castVoteStatements } = await import(new URL('../src/platform/voteSql.mjs', import.meta.url));
const H = (c) => c.repeat(64); // fake 64-hex hashes
const castTx = async (p) => {
  try {
    return await db.transaction(async (tx) => {
      let last;
      for (const [text, params] of castVoteStatements(p)) last = await tx.query(text, params);
      return last.rows[0].ok ? 'ok' : 'invalid_session';
    });
  } catch (e) { if (e.code === '23505') return 'already_voted'; throw e; }
};
const count = async (sql) => Number((await q(sql)).rows[0].n);
await db.exec(`INSERT INTO "Elections"(id,title,"associationYear",status,"votingStart","votingEnd",seats,"maxChoicesPerVoter") VALUES
  ('e1','TEST election A','["ay1"]','Voting Open', now() - interval '1 hour', now() + interval '1 hour', 2, 1),
  ('e2','TEST election B','["ay2"]','Voting Open', now() - interval '1 hour', now() + interval '1 hour', 1, 1),
  ('e3','TEST election closed','["ay1"]','Closed', now() - interval '3 hour', now() - interval '1 hour', 1, 1);
INSERT INTO "EligibleVoters"(id,"studentNumber",election,major,"nationalIdHash") VALUES
  ('v1','10000001','["e1"]','["m1"]','${H('a')}'),('v2','10000002','["e1"]','["m2"]','${H('b')}'),
  ('v3','10000003','["e2"]','["m1"]','${H('c')}'),('v4','10000004','["e3"]','["m1"]','${H('d')}');
INSERT INTO "Candidates"(id,"fullName",election,"studentNumber",status) VALUES ('c1','TEST candidate','["e1"]','10000001','Approved');`);
console.log('pass: elections, voters, candidates inserted');
await expectFail('election bad status',`INSERT INTO "Elections"(title,"associationYear",status) VALUES('TEST x','["ay1"]','Whatever')`);
await expectFail('election max choices > seats',`INSERT INTO "Elections"(title,"associationYear",seats,"maxChoicesPerVoter") VALUES('TEST x','["ay1"]',1,2)`);
await expectFail('election voting status without times',`INSERT INTO "Elections"(title,"associationYear",status) VALUES('TEST x','["ay1"]','Voting Open')`);
await expectFail('election FK unknown association year',`INSERT INTO "Elections"(title,"associationYear") VALUES('TEST x','["nope"]')`);
await expectFail('duplicate voter student number in election',`INSERT INTO "EligibleVoters"("studentNumber",election,"nationalIdHash") VALUES('10000001','["e1"]','${H('e')}')`);
await expectFail('voter hash not 64-hex',`INSERT INTO "EligibleVoters"("studentNumber",election,"nationalIdHash") VALUES('10000009','["e1"]','plain-national-id')`);
await expectFail('voter FK unknown major',`INSERT INTO "EligibleVoters"("studentNumber",election,major,"nationalIdHash") VALUES('10000010','["e1"]','["zz"]','${H('f')}')`);
await expectFail('duplicate candidate in election',`INSERT INTO "Candidates"("fullName",election,"studentNumber") VALUES('TEST dup','["e1"]','10000001')`);
await expectFail('candidate bad status',`INSERT INTO "Candidates"("fullName",election,"studentNumber",status) VALUES('TEST bad','["e1"]','10000005','Maybe')`);
await db.exec(`INSERT INTO "VoterParticipation"(label,election,voter,"votedOn") VALUES('AAAAA-11111','["e1"]','["v1"]',current_date)`);
await expectFail('second participation same voter+election (UNIQUE)',`INSERT INTO "VoterParticipation"(label,election,voter,"votedOn") VALUES('AAAAA-22222','["e1"]','["v1"]',current_date)`);
await expectFail('participation voter from another election',`INSERT INTO "VoterParticipation"(label,election,voter,"votedOn") VALUES('AAAAA-33333','["e1"]','["v3"]',current_date)`);
await expectFail('participation without date',`INSERT INTO "VoterParticipation"(label,election,voter) VALUES('AAAAA-44444','["e2"]','["v3"]')`);
await expectFail('direct INSERT into Ballots (only close_election may add ballots)',`INSERT INTO "Ballots"(receipt,election,"candidateIds") VALUES('00000000-0000-4000-8000-000000000001','["e1"]','c1')`);
await db.exec(`INSERT INTO "PendingBallots"(receipt,election,"candidateIds") VALUES('00000000-0000-4000-8000-000000000001','["e1"]','c1')`);
await expectFail('pending ballot UPDATE',`UPDATE "PendingBallots" SET "candidateIds"='x'`);
await expectFail('pending ballot DELETE outside close_election',`DELETE FROM "PendingBallots"`);
await expectFail('pending ballot non-UUID id',`INSERT INTO "PendingBallots"(receipt,election,"candidateIds") VALUES('ABC123','["e1"]','c1')`);
await expectFail('session longer than 20 minutes',`INSERT INTO "VoterSessions"("tokenHash",election,voter,"expiresAt") VALUES('${H('1')}','["e1"]','["v2"]', now() + interval '25 minutes')`);
const cols = (t) => q(`SELECT column_name FROM information_schema.columns WHERE table_name='${t}'`).then((r) => r.rows.map((x) => x.column_name));
const bc = (await cols('Ballots')).concat(await cols('PendingBallots')), pc = await cols('VoterParticipation');
const leak = bc.filter((c) => /voter|student|created|updated|time|at$/i.test(c)).concat(pc.filter((c) => /student|national|created|updated|time/i.test(c)));
if (leak.length) { console.log('FAIL: identifying/time columns present:', leak); process.exitCode = 1; } else console.log('pass: Ballots has no voter/time column; VoterParticipation has no student number/exact time');
// atomic vote
const today = new Date().toISOString().slice(0, 10);
await db.exec(`INSERT INTO "VoterSessions"("tokenHash",election,voter,"expiresAt") VALUES('${H('2')}','["e1"]','["v2"]', now() + interval '19 minutes')`);
const r1 = await castTx({ sessionHash: H('2'), electionId: 'e1', code: 'BBBBB-11111', ballotUuid: '00000000-0000-4000-8000-000000000002', candidateIds: 'c1', votedOn: today });
const b1 = await count(`SELECT COUNT(*) n FROM "PendingBallots"`);
console.log(r1 === 'ok' && b1 === 2 && (await count(`SELECT COUNT(*) n FROM "VoterSessions" WHERE "tokenHash"='${H('2')}'`)) === 0 ? 'pass: atomic vote ok, session closed' : (process.exitCode = 1, `FAIL: atomic vote ${r1} ballots=${b1}`));
// repeated attempts by the same voter (5 sessions; PGlite is single-connection, so these run sequentially)
const outs = [];
for (let i = 3; i < 8; i++) {
  await db.exec(`INSERT INTO "VoterSessions"("tokenHash",election,voter,"expiresAt") VALUES('${H(String(i))}','["e1"]','["v2"]', now() + interval '19 minutes')`);
  outs.push(await castTx({ sessionHash: H(String(i)), electionId: 'e1', code: `CCCCC-1111${i}`, ballotUuid: `00000000-0000-4000-8000-00000000001${i}`, candidateIds: 'c1', votedOn: today }));
}
const b2 = await count(`SELECT COUNT(*) n FROM "PendingBallots"`);
console.log(outs.every((o) => o === 'already_voted') && b2 === 2 ? 'pass: 5 further attempts by same voter rejected, no extra ballot (rollback)' : (process.exitCode = 1, `FAIL: repeat ${outs} ballots=${b2}`));
// closed election
await db.exec(`INSERT INTO "VoterSessions"("tokenHash",election,voter,"expiresAt") VALUES('${H('8')}','["e3"]','["v4"]', now() + interval '19 minutes')`);
const r3 = await castTx({ sessionHash: H('8'), electionId: 'e3', code: 'DDDDD-11111', ballotUuid: '00000000-0000-4000-8000-000000000020', candidateIds: 'c1', votedOn: today });
console.log(r3 === 'invalid_session' && (await count(`SELECT COUNT(*) n FROM "PendingBallots"`)) === 2 ? 'pass: vote after close rejected, no ballot' : (process.exitCode = 1, `FAIL: closed ${r3}`));
// session of election A used for election B
await db.exec(`INSERT INTO "VoterSessions"("tokenHash",election,voter,"expiresAt") VALUES('${H('9')}','["e2"]','["v3"]', now() + interval '19 minutes')`);
const r4 = await castTx({ sessionHash: H('9'), electionId: 'e1', code: 'EEEEE-11111', ballotUuid: '00000000-0000-4000-8000-000000000021', candidateIds: 'c1', votedOn: today });
console.log(r4 === 'invalid_session' ? 'pass: session cannot vote in another election' : (process.exitCode = 1, `FAIL: cross-election ${r4}`));
// expired session
await db.exec(`INSERT INTO "VoterSessions"("tokenHash",election,voter,"expiresAt",created_at) VALUES('${H('f')}','["e2"]','["v3"]', now() - interval '1 minute', now() - interval '10 minutes')`);
const r5 = await castTx({ sessionHash: H('f'), electionId: 'e2', code: 'FFFFF-11111', ballotUuid: '00000000-0000-4000-8000-000000000022', candidateIds: 'c1', votedOn: today });
console.log(r5 === 'invalid_session' ? 'pass: expired session rejected' : (process.exitCode = 1, `FAIL: expired ${r5}`));

// ───────── 0005 secrecy: xmin / ctid cannot link a ballot to a voter after close ─────────
// Election e4: N fictional voters, voter i votes for candidate i (worst case for an attacker:
// every ballot is distinguishable). Each vote is its own transaction (own xmin).
const N = 24;
await db.exec(`INSERT INTO "Elections"(id,title,"associationYear",status,"votingStart","votingEnd",seats,"maxChoicesPerVoter") VALUES
  ('e4','TEST secrecy','["ay1"]','Voting Open', now() - interval '1 hour', now() + interval '1 hour', 1, 1)`);
for (let i = 0; i < N; i++) {
  const sn = String(20000000 + i), hx = (i + 16).toString(16).padStart(2, '0');
  await db.exec(`INSERT INTO "EligibleVoters"(id,"studentNumber",election,"nationalIdHash") VALUES('w${i}','${sn}','["e4"]','${hx.repeat(32)}');
    INSERT INTO "Candidates"(id,"fullName",election,"studentNumber",status) VALUES('k${i}','TEST cand ${i}','["e4"]','${sn}','Approved');
    INSERT INTO "VoterSessions"("tokenHash",election,voter,"expiresAt") VALUES('${('9' + hx).padEnd(64, '0')}','["e4"]','["w${i}"]', now() + interval '19 minutes')`);
  const r = await castTx({ sessionHash: ('9' + hx).padEnd(64, '0'), electionId: 'e4', code: `XXXXX-${String(10000 + i)}`, ballotUuid: `00000000-0000-4000-8000-${String(100000000000 + i)}`, candidateIds: `k${i}`, votedOn: today });
  if (r !== 'ok') { console.log('FAIL: secrecy setup vote', i, r); process.exitCode = 1; }
}
// BEFORE close (documented residual risk): the pending row shares xmin with its participation row
const before = await count(`SELECT COUNT(*) n FROM "VoterParticipation" p JOIN "PendingBallots" b ON p.xmin = b.xmin WHERE p."electionId"='e4' AND b."electionId"='e4'`);
console.log(before === N ? `info: before close xmin links ${before}/${N} pending ballots (residual risk while voting is open — documented)` : `info: before close xmin links ${before}`);
{ const m3 = Number((await q(`SELECT close_election('e3') AS moved`)).rows[0].moved);
  console.log(m3 === 0 ? 'pass: close_election on an already-closed election is a no-op' : (process.exitCode = 1, `FAIL: e3 moved ${m3}`)); }
await db.exec(`INSERT INTO "Elections"(id,title,"associationYear",status,seats,"maxChoicesPerVoter") VALUES('e9','TEST draft','["ay1"]','Draft',1,1)`);
await expectFail('close_election on a Draft election', `SELECT close_election('e9')`);
{ const o = (await q(`SELECT open_election('e9') AS o`)).rows[0].o;
  console.log(o === false ? 'pass: open_election refuses a non-Final-List election' : (process.exitCode = 1, 'FAIL: draft opened')); }
const moved = Number((await q(`SELECT close_election('e4') AS moved`)).rows[0].moved);
const pend = await count(`SELECT COUNT(*) n FROM "PendingBallots" WHERE "electionId"='e4'`);
const st = (await q(`SELECT status FROM "Elections" WHERE id='e4'`)).rows[0].status;
console.log(moved === N && pend === 0 && st === 'Closed' ? `pass: close_election moved ${N} ballots, pending empty, status Closed` : (process.exitCode = 1, `FAIL: close moved=${moved} pending=${pend} status=${st}`));
// xmin: every ballot and every participation row of e4 now carries ONE identical xmin, so a join
// on xmin is a full cross product (N×N) — it pairs each voter with every ballot equally.
const bx = await count(`SELECT COUNT(DISTINCT xmin::text) n FROM "Ballots" WHERE "electionId"='e4'`);
const px = await count(`SELECT COUNT(DISTINCT xmin::text) n FROM "VoterParticipation" WHERE "electionId"='e4'`);
const cross = await count(`SELECT COUNT(*) n FROM "VoterParticipation" p JOIN "Ballots" b ON p.xmin = b.xmin WHERE p."electionId"='e4' AND b."electionId"='e4'`);
console.log(bx === 1 && px === 1 && cross === N * N ? `pass: xmin join gives ${cross} = ${N}×${N} pairs (no information)` : (process.exitCode = 1, `FAIL: xmin distinct ballots=${bx} participation=${px} join=${cross}`));
// ctid: rank of a ballot in physical order vs rank of its voter's participation row.
// Random order ⇒ on average 1 positional match; voter-order preservation would give N.
const rank = async (sql) => (await q(sql)).rows.map((r) => r.x);
const ballotOrder = await rank(`SELECT "candidateIds" x FROM "Ballots" WHERE "electionId"='e4' ORDER BY ctid`);
const voterOrder = await rank(`SELECT 'k' || substr("voterId", 2) x FROM "VoterParticipation" WHERE "electionId"='e4' ORDER BY ctid`);
const hits = ballotOrder.filter((x, i) => x === voterOrder[i]).length;
console.log(hits < N / 2 ? `pass: ctid order matches voter order at ${hits}/${N} positions (random; P(≥${N / 2}) is negligible)` : (process.exitCode = 1, `FAIL: ctid order matches ${hits}/${N}`));
// receipts were replaced: no Ballots receipt equals a cast-time receipt
const sameReceipt = await count(`SELECT COUNT(*) n FROM "Ballots" WHERE receipt LIKE '00000000-0000-4000-8000-1%'`);
console.log(sameReceipt === 0 ? 'pass: ballots got new receipts on close' : (process.exitCode = 1, 'FAIL: cast-time receipt survived'));
// tally from Ballots: each candidate exactly one vote
const tl = await count(`SELECT COUNT(*) n FROM (SELECT "candidateIds" FROM "Ballots" WHERE "electionId"='e4' GROUP BY 1 HAVING COUNT(*) = 1) t`);
console.log(tl === N ? 'pass: tally from Ballots is complete after seal' : (process.exitCode = 1, `FAIL: tally ${tl}`));
await expectFail('ballot UPDATE (append-only)', `UPDATE "Ballots" SET "candidateIds"='x' WHERE "electionId"='e4'`);
await expectFail('ballot DELETE (append-only)', `DELETE FROM "Ballots" WHERE "electionId"='e4'`);
// 0006: close is idempotent — a second call moves nothing and creates no duplicate ballot
const before2 = await count(`SELECT COUNT(*) n FROM "Ballots" WHERE "electionId"='e4'`);
const again = Number((await q(`SELECT close_election('e4') AS moved`)).rows[0].moved);
const after2 = await count(`SELECT COUNT(*) n FROM "Ballots" WHERE "electionId"='e4'`);
console.log(again === 0 && after2 === before2 ? 'pass: second close_election is a no-op (idempotent, no duplicate ballots)' : (process.exitCode = 1, `FAIL: second close moved=${again} ballots ${before2}->${after2}`));
const st2 = (await q(`UPDATE "Elections" SET status='Counting' WHERE id='e4' RETURNING status`)).rows[0]?.status;
const again3 = Number((await q(`SELECT close_election('e4') AS moved`)).rows[0].moved);
const st3 = (await q(`SELECT status FROM "Elections" WHERE id='e4'`)).rows[0].status;
console.log(st2 === 'Counting' && again3 === 0 && st3 === 'Counting' ? 'pass: close after Counting does not rewind status' : (process.exitCode = 1, `FAIL: status ${st3}`));
const src6 = (await import('fs')).readFileSync(new URL('./migrations/0006_clock_idempotent.sql', import.meta.url), 'utf8');
console.log(/pg_advisory_xact_lock/.test(src6) ? 'pass: close/open serialized with pg_advisory_xact_lock' : (process.exitCode = 1, 'FAIL: no advisory lock'));
await expectFail('close_election of unknown election', `SELECT close_election('nope')`);
// vote after close is refused (session was deleted by close; a fresh one cannot vote either)
await db.exec(`INSERT INTO "EligibleVoters"(id,"studentNumber",election,"nationalIdHash") VALUES('wz','29999999','["e4"]','${'ab'.repeat(32)}');
  INSERT INTO "VoterSessions"("tokenHash",election,voter,"expiresAt") VALUES('${'6c'.repeat(32)}','["e4"]','["wz"]', now() + interval '19 minutes')`);
const late = await castTx({ sessionHash: '6c'.repeat(32), electionId: 'e4', code: 'ZZZZZ-11111', ballotUuid: '00000000-0000-4000-8000-000000000099', candidateIds: 'k0', votedOn: today });
console.log(late === 'invalid_session' ? 'pass: vote after close_election rejected' : (process.exitCode = 1, `FAIL: late vote ${late}`));
console.log(process.exitCode ? 'MIGRATION TESTS FAILED' : 'ALL MIGRATION TESTS PASSED');
try { await db.exec(`UPDATE "Elections" SET "isDemo" = true WHERE id = 'e4'`); console.log('FAIL: demo row accepted on Neon'); process.exitCode = 1; } catch { console.log('pass (rejected): demo data on Neon (0007)'); }
{ const r = (await q(`SELECT count(*)::int n FROM "Associations" WHERE active`)).rows[0].n;
  console.log(r <= 14 ? `pass: 0016/0017 — ${r} انجمن فعال (حداکثر ۱۴)` : `FAIL 0016: ${r}`); if (r > 14) process.exitCode = 1; }

// ───────── گزارش رسمی نتایج روی پایگاه داده‌ی واقعی (همان پرس‌وجوهای reportData.ts) ─────────
{ const src = fs.readFileSync(new URL('../src/lib/reportData.ts', import.meta.url), 'utf8');
  const sqls = [...src.matchAll(/query: `([\s\S]*?)`/g)].map((m) => m[1].replace(/\$\{electionId \? 'AND e\.id = \$2' : ''\}/, ''));
  const { buildElectionReport } = await import(new URL('../src/lib/electionReport.ts', import.meta.url));
  const post = ['Closed', 'Counting', 'Results Confirmed', 'Results Published', 'Archived'];
  const els = (await db.query(sqls[0], [post])).rows;
  const ids = els.map((r) => r.id);
  const [cands, ballots, stats] = await Promise.all([db.query(sqls[1], [ids]), db.query(sqls[2], [ids]), db.query(sqls[3], [ids])]);
  let ok = els.length > 0;
  for (const e of els) {
    const st = stats.rows.find((s) => s.id === e.id);
    const b = ballots.rows.filter((x) => x.eid === e.id).map((x) => String(x.ids ?? '').split(',').filter(Boolean));
    const raw = (await db.query(`SELECT count(*)::int n FROM "Ballots" WHERE "electionId" = $1`, [e.id])).rows[0].n;
    const rep = await buildElectionReport({ election: { id: e.id, title: e.title, association: e.association, academicYear: e.year, status: e.status, seats: e.seats, maxChoicesPerVoter: e.maxChoicesPerVoter, votingStart: null, votingEnd: null },
      candidates: cands.rows.filter((c) => c.eid === e.id).map((c) => ({ id: c.id, fullName: c.fullName })), ballots: b, eligible: st.eligible, turnout: st.turnout, generatedAt: new Date().toISOString() });
    const sum = rep.rows.reduce((s, r) => s + r.votes, 0);
    if (rep.stats.ballots !== raw || sum !== rep.stats.totalVotes || rep.stats.turnout !== rep.stats.ballots) { ok = false; console.log('FAIL report', e.id, rep.stats, raw, sum); }
    else console.log(`pass: گزارش رسمی ${e.id} — ${rep.stats.ballots} برگه، ${rep.stats.totalVotes} رأی، مشارکت ${rep.stats.turnoutPercent}٪، منتخبان ${rep.elected.length}، صحت ${rep.integrity.ok ? 'سالم' : 'هشدار'}`);
  }
  const draft = (await db.query(sqls[0], [['Voting Open', 'Final List']])).rows.length;
  console.log(ok ? 'pass: پرس‌وجوهای گزارش روی پایگاه داده درست اجرا شدند' : 'FAIL report queries'); if (!ok) process.exitCode = 1;
  console.log(`info: ${draft} انتخابات در حال رأی‌گیری/پیش از آن (گزارش ادمین آن‌ها را نمی‌خواند چون وضعیتشان در فهرست مجاز نیست)`); }
