import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextProposalStatus, canReviewProposal, proposalEditable, canAccess } from '../src/lib/policy.ts';

test('seminar passes expert → security → deputy → approved', () => {
  assert.equal(nextProposalStatus('seminar', 'Expert Review', 'approve'), 'Security Review');
  assert.equal(nextProposalStatus('seminar', 'Security Review', 'approve'), 'Deputy Review');
  assert.equal(nextProposalStatus('seminar', 'Deputy Review', 'approve'), 'Approved');
});
test('camp skips the security stage', () => {
  assert.equal(nextProposalStatus('camp', 'Expert Review', 'approve'), 'Deputy Review');
});
test('return and reject from any stage', () => {
  assert.equal(nextProposalStatus('course', 'Security Review', 'return'), 'Revision');
  assert.equal(nextProposalStatus('visit', 'Deputy Review', 'reject'), 'Rejected');
  assert.equal(nextProposalStatus('visit', 'Draft', 'approve'), null);
});
test('only the stage owner (or super admin) reviews', () => {
  assert.ok(canReviewProposal('Associations Supervisor', 'Expert Review'));
  assert.ok(!canReviewProposal('Associations Supervisor', 'Security Review'));
  assert.ok(canReviewProposal('Security Director', 'Security Review'));
  assert.ok(canReviewProposal('Student Affairs Deputy', 'Deputy Review'));
  assert.ok(!canReviewProposal('Association Manager', 'Expert Review'));
  assert.ok(canReviewProposal('Super Admin', 'Deputy Review'));
  assert.ok(!canReviewProposal('Super Admin', 'Approved'));
});
test('editing only in draft / revision; new roles see only proposals', () => {
  assert.ok(proposalEditable('Revision'));
  assert.ok(!proposalEditable('Security Review'));
  assert.ok(canAccess('Security Director', 'proposals'));
  assert.ok(!canAccess('Security Director', 'news'));
  assert.ok(!canAccess('Student Affairs Deputy', 'members'));
});
