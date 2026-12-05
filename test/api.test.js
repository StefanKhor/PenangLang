import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../src/app.js';

let server, base, id;
const fakes = {
  inspect: async () => { throw new Error('Not needed for sample cases'); },
  writeBrief: async () => { throw new Error('Not needed for sample cases'); }
};

before(async () => {
  server = createApp(fakes).listen(0);
  await once(server, 'listening');
  base = 'http://127.0.0.1:' + server.address().port;
});
after(async () => {
  await new Promise((resolve, reject) => server.close(err => err ? reject(err) : resolve()));
});

async function request(path, body, status = 200) {
  const response = await fetch(base + path, body === undefined ? {} : {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  assert.equal(response.status, status);
  return response.json();
}
const get = (path, status) => request(path, undefined, status);
const post = (path, body = {}, status) => request(path, body, status);
const join = (id, voterId) => post('/api/cases/' + id + '/jurors', { voterId });
const vote = (id, voterId, choice, status) => post('/api/cases/' + id + '/votes', { voterId, choice }, status);
const close = (id, body) => post('/api/cases/' + id + '/close', body);
const viewCase = id => get('/api/cases/' + id);

beforeEach(async () => {
  const c = await post('/api/cases/sample', {}, 201);
  id = c.caseId;
});

test('sample case opens for voting and hides the AI recommendation', async () => {
  const v = await viewCase(id);
  assert.match(id, /^[a-z0-9]{4}$/);
  assert.equal(v.sample, true);
  assert.equal(v.route, 'jury');
  assert.equal(v.voting.open, true);
  assert.equal(v.result, null);
  assert.ok(!JSON.stringify(v).includes('aiRecommendation'));
  assert.ok(!JSON.stringify(v).includes('recommendation'));
});

test('a second vote from the same phone replaces the first', async () => {
  await vote(id, 'phone-1', 'refund_buyer');
  const r = await vote(id, 'phone-1', 'side_with_seller');
  assert.deepEqual(r.voting.counts, { refund_buyer: 0, side_with_seller: 1, partial_refund: 0 });
});

test('an unknown choice is refused', async () => {
  await vote(id, 'phone-1', 'unknown', 400);
  assert.equal((await viewCase(id)).voting.total, 0);
});

test('roles alternate and a phone keeps its role', async () => {
  assert.equal((await join(id, 'phone-1')).role, 'buyer');
  assert.equal((await join(id, 'phone-2')).role, 'seller');
  assert.equal((await join(id, 'phone-3')).role, 'buyer');
  assert.equal((await join(id, 'phone-1')).role, 'buyer');
});

test('a phone cannot pick its own role', async () => {
  await join(id, 'phone-1');
  await post('/api/cases/' + id + '/votes', { voterId: 'phone-1', role: 'seller', choice: 'refund_buyer' });
  const view = await viewCase(id);
  assert.equal(view.voting.byRole.buyer.total, 1);
  assert.equal(view.voting.byRole.seller.total, 0);
});

test('votes are counted per role and closing reports the split', async () => {
  await vote(id, 'phone-1', 'refund_buyer');
  await vote(id, 'phone-2', 'side_with_seller');
  await vote(id, 'phone-3', 'refund_buyer');
  const view = await viewCase(id);
  assert.equal(view.voting.byRole.buyer.total, 2);
  assert.equal(view.voting.byRole.seller.counts.side_with_seller, 1);
  const closed = await close(id);
  assert.equal(closed.result.buyerDecision, 'refund_buyer');
  assert.equal(closed.result.sellerDecision, 'side_with_seller');
  assert.equal(closed.result.consensus, 'split');
  assert.equal(closed.result.juryDecision, 'refund_buyer');
});

test('an unknown case is 404', async () => {
  await get('/api/cases/unknown', 404);
  await vote('unknown', 'phone-1', 'refund_buyer', 404);
});

test('closing reveals the jury decision and the AI recommendation', async () => {
  await vote(id, 'phone-1', 'refund_buyer');
  await vote(id, 'phone-2', 'refund_buyer');
  const closed = await close(id);
  assert.equal(closed.voting.open, false);
  assert.equal(closed.result.juryDecision, 'refund_buyer');
  assert.equal(closed.result.aiRecommendation.decision, 'partial_refund');
  assert.equal(closed.result.agree, false);
});

test('a vote after closing gets 409', async () => {
  await close(id);
  await vote(id, 'phone-1', 'refund_buyer', 409);
});

test('show-of-hands counts replace phone votes', async () => {
  await vote(id, 'phone-1', 'refund_buyer');
  const manualCounts = { refund_buyer: 1, side_with_seller: 4, partial_refund: 0 };
  const closed = await close(id, { manualCounts });
  assert.equal(closed.result.juryDecision, 'side_with_seller');
  assert.equal(closed.result.buyerDecision, null);
  assert.equal(closed.result.sellerDecision, null);
  assert.equal(closed.result.consensus, null);
  assert.deepEqual(closed.voting.counts, manualCounts);
  assert.equal(closed.voting.total, 5);
  assert.equal(closed.voting.byRole.buyer.total, 0);
});

test('a body over 25 MB gets 413 with a readable message', async () => {
  const body = await post('/api/cases/sample', { photos: ['x'.repeat(25 * 1024 * 1024)] }, 413);
  assert.equal(typeof body.error, 'string');
});
