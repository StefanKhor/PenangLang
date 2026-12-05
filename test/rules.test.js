import test from 'node:test';
import assert from 'node:assert/strict';
import { routeClaim, tally, splitTally } from '../src/rules.js';

const crack = { type: 'crack', severity: 'severe', confidence: 0.92 };
const ev = (supports) => ({ check: 'chat', headline: 'Conflicting statements', finding: 'x', supports, strength: 'moderate' });

test('clear matching damage with nothing against the buyer is approved', () => {
  assert.equal(routeClaim({ defects: [crack], evidence: [ev('buyer')], matchesComplaint: true }), 'approve');
});
test('no damage and nothing for the buyer is rejected', () => {
  assert.equal(routeClaim({ defects: [], evidence: [ev('seller')], matchesComplaint: false }), 'reject');
});
test('damage plus evidence for the seller goes to the jury', () => {
  assert.equal(routeClaim({ defects: [crack], evidence: [ev('seller')], matchesComplaint: true }), 'jury');
});
test('low confidence goes to the jury', () => {
  assert.equal(routeClaim({ defects: [{ ...crack, confidence: 0.59 }], evidence: [], matchesComplaint: true }), 'jury');
});
test('damage that does not match the complaint goes to the jury', () => {
  assert.equal(routeClaim({ defects: [crack], evidence: [], matchesComplaint: false }), 'jury');
});
test('no damage but evidence for the buyer goes to the jury', () => {
  assert.equal(routeClaim({ defects: [], evidence: [ev('buyer')], matchesComplaint: false }), 'jury');
});
test('majority wins', () => {
  const t = tally(['refund_buyer', 'refund_buyer', 'side_with_seller']);
  assert.deepEqual(t.counts, { refund_buyer: 2, side_with_seller: 1, partial_refund: 0 });
  assert.equal(t.total, 3);
  assert.equal(t.decision, 'refund_buyer');
});
test('a tie for first place becomes a partial refund', () => {
  assert.equal(tally(['refund_buyer', 'side_with_seller']).decision, 'partial_refund');
});
test('no votes gives no decision', () => {
  assert.equal(tally([]).decision, null);
});
const v = (role, choice) => ({ role, choice });
test('buyers and sellers who reach the same majority agree', () => {
  const s = splitTally([v('buyer', 'refund_buyer'), v('seller', 'refund_buyer'), v('seller', 'side_with_seller'), v('seller', 'refund_buyer')]);
  assert.equal(s.buyer.decision, 'refund_buyer');
  assert.equal(s.seller.decision, 'refund_buyer');
  assert.equal(s.all.total, 4);
  assert.equal(s.consensus, 'agree');
});
test('different majorities are a split, and the combined majority decides', () => {
  const s = splitTally([v('buyer', 'refund_buyer'), v('buyer', 'refund_buyer'), v('seller', 'side_with_seller')]);
  assert.equal(s.consensus, 'split');
  assert.equal(s.all.decision, 'refund_buyer');
});
test('a group with no votes means no agreement claim', () => {
  assert.equal(splitTally([v('buyer', 'refund_buyer')]).consensus, null);
});
