import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextProposalStatus, canReviewProposal, proposalEditable, canAccess } from '../src/lib/policy.ts';
import { chainFor, firstStage, inScope, parseLevel, academicYearOf, termOf, rankingScore, certificateAllowed, advisorNeedsRenewal, yearsToAutoLock } from '../src/lib/policy.ts';

test('university level: group → dean → security → deputy → approved (all five kinds)', () => {
  for (const kind of ['seminar', 'course', 'exhibition', 'visit', 'camp']) {
    assert.equal(firstStage('university'), 'Group Review', kind);
    assert.equal(nextProposalStatus('university', 'Group Review', 'approve'), 'Dean Review');
    assert.equal(nextProposalStatus('university', 'Dean Review', 'approve'), 'Security Review');
    assert.equal(nextProposalStatus('university', 'Security Review', 'approve'), 'Deputy Review');
    assert.equal(nextProposalStatus('university', 'Deputy Review', 'approve'), 'Approved');
  }
});
test('three hosting levels have their own final approver', () => {
  assert.deepEqual(chainFor('faculty'), ['Group Review', 'Dean Review', 'Security Review']);
  assert.equal(nextProposalStatus('faculty', 'Security Review', 'approve'), 'Approved');
  assert.equal(nextProposalStatus('national', 'Deputy Review', 'approve'), 'President Review');
  assert.equal(nextProposalStatus('national', 'President Review', 'approve'), 'Approved');
});
test('legacy expert stage continues into security', () => {
  assert.equal(nextProposalStatus('university', 'Expert Review', 'approve'), 'Security Review');
});
test('return and reject from any stage; nothing moves from a non-review status', () => {
  assert.equal(nextProposalStatus('university', 'Dean Review', 'return'), 'Revision');
  assert.equal(nextProposalStatus('national', 'President Review', 'reject'), 'Rejected');
  assert.equal(nextProposalStatus('university', 'Draft', 'approve'), null);
  assert.equal(nextProposalStatus('university', 'Approved', 'approve'), null);
});
test('only the stage owner (or super admin) reviews', () => {
  assert.ok(canReviewProposal('Group Manager', 'Group Review'));
  assert.ok(!canReviewProposal('Group Manager', 'Dean Review'));
  assert.ok(canReviewProposal('Faculty Dean', 'Dean Review'));
  assert.ok(canReviewProposal('Security Director', 'Security Review'));
  assert.ok(canReviewProposal('Student Affairs Deputy', 'Deputy Review'));
  assert.ok(canReviewProposal('University President', 'President Review'));
  assert.ok(!canReviewProposal('Association Manager', 'Group Review'));
  assert.ok(canReviewProposal('Super Admin', 'Deputy Review'));
  assert.ok(!canReviewProposal('Super Admin', 'Approved'));
});
test('group managers and deans act only within their faculty', () => {
  const p = { facultyId: 'F1', associationId: 'A1' };
  assert.ok(inScope({ role: 'Faculty Dean', facultyId: 'F1', associationId: null }, p));
  assert.ok(!inScope({ role: 'Faculty Dean', facultyId: 'F2', associationId: null }, p));
  assert.ok(!inScope({ role: 'Faculty Dean', facultyId: null, associationId: null }, p));
  assert.ok(inScope({ role: 'Group Manager', facultyId: 'F2', associationId: 'A1' }, p));
  assert.ok(!inScope({ role: 'Group Manager', facultyId: 'F1', associationId: 'A9' }, p));
  assert.ok(inScope({ role: 'Security Director', facultyId: null, associationId: null }, p));
});
test('level parsing accepts codes and Persian labels', () => {
  assert.equal(parseLevel('دانشکده‌ای'), 'faculty');
  assert.equal(parseLevel('فرادانشگاهی'), 'national');
  assert.equal(parseLevel('university'), 'university');
  assert.equal(parseLevel(''), null);
});
test('academic year starts on 1 Mehr; terms', () => {
  assert.equal(academicYearOf(new Date('2025-10-01T12:00:00Z')), '1404-1405');
  assert.equal(academicYearOf(new Date('2025-09-10T12:00:00Z')), '1403-1404');
  assert.equal(termOf(new Date('2025-11-01T12:00:00Z')), '1');
  assert.equal(termOf(new Date('2026-03-01T12:00:00Z')), '2');
  assert.deepEqual(yearsToAutoLock(['1403-1404', '1404-1405'], new Date('2025-10-01T12:00:00Z')), ['1403-1404']);
});
test('ranking score is 0–100 and rewards the best association fully', () => {
  const max = { approvedCount: 4, levelPoints: 8, documented: 4, publications: 2, entrepreneurship: 1 };
  const best = rankingScore({ approvedCount: 4, qualityAvg: 5, levelPoints: 8, documented: 4, publications: 2, entrepreneurship: 1, onTimeRatio: 1 }, max);
  assert.equal(best.total, 100);
  assert.equal(rankingScore({ approvedCount: 0, qualityAvg: 0, levelPoints: 0, documented: 0, publications: 0, entrepreneurship: 0, onTimeRatio: 0 }, max).total, 0);
});
test('article 31 + advisor renewal', () => {
  assert.ok(certificateAllowed('Accepted'));
  assert.ok(!certificateAllowed('Submitted'));
  assert.ok(!certificateAllowed(null));
  assert.ok(advisorNeedsRenewal('2025-10-20', new Date('2025-10-01')));
  assert.ok(!advisorNeedsRenewal('2026-06-01', new Date('2025-10-01')));
});
test('editing only in draft / revision; approver roles see only their sections', () => {
  assert.ok(proposalEditable('Revision'));
  assert.ok(!proposalEditable('Dean Review'));
  assert.ok(canAccess('Faculty Dean', 'proposals'));
  assert.ok(!canAccess('Faculty Dean', 'news'));
  assert.ok(!canAccess('Group Manager', 'archive'));
  assert.ok(canAccess('Student Affairs Deputy', 'archive'));
  assert.ok(!canAccess('Security Director', 'members'));
});
