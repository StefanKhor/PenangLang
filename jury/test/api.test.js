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
  server = createApp({
    inspect: input => fakes.inspect(input),
    writeBrief: input => fakes.writeBrief(input),
    scannerFetch: (...args) => fakes.scannerFetch(...args)
  }).listen(0);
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
  assert.ok(v.evidence.every(e => typeof e.headline === 'string' && e.headline.trim() && e.headline.trim().split(/\s+/).length <= 8));
  assert.ok(v.evidence.every(e => ['weak', 'moderate', 'strong'].includes(e.strength)));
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

test('juror profiles are eligible, stable, and unique within each role until the pool wraps', async () => {
  const assigned = { buyer: [], seller: [] };
  for (let i = 0; i < 26; i++) {
    const joined = await join(id, 'juror-' + i);
    assert.deepEqual(Object.keys(joined).sort(), ['profile', 'role']);
    const { profile, role } = joined;
    assert.ok(profile.rating >= 4.5 && profile.rating <= 5);
    assert.ok(profile.orders >= 40 && profile.orders <= 900);
    assert.ok(profile.memberSince >= 2019 && profile.memberSince <= 2024);
    assert.deepEqual(await join(id, 'juror-' + i), joined);
    assigned[role].push(profile);
  }
  for (const profiles of Object.values(assigned)) {
    assert.equal(new Set(profiles.slice(0, 12).map(p => p.name)).size, 12);
    assert.deepEqual(profiles[12], profiles[0]);
  }
});

test('public jury selection and participation reveal no individual vote or voter ID', async () => {
  const initial = await viewCase(id);
  assert.deepEqual(initial.selection, {
    simulated: true, minRating: 4.5, eligiblePool: 1284, drawn: 0, excludedForConflict: 3,
    rules: ['Rating 4.5★ or higher', 'Account older than 6 months', '20+ completed orders', 'Never traded with either party', 'Drawn at random']
  });
  assert.deepEqual(initial.voting.jurors, []);
  const buyer = await join(id, 'private-phone-1');
  const seller = await join(id, 'private-phone-2');
  await vote(id, 'private-phone-1', 'partial_refund');
  const view = await viewCase(id);
  assert.equal(view.selection.drawn, 2);
  assert.deepEqual(view.voting.jurors, [buyer, seller].map(({ role, profile }, i) => ({
    role, name: profile.name, rating: profile.rating, voted: i === 0
  })));
  assert.ok(!JSON.stringify(view).includes('private-phone'));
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

const capture = {
  complaint: 'my complaint',
  photos: [{ side: 'front', dataUrl: 'data:image/jpeg;base64,AA==', source: 'captured' }]
};
const liveInspection = {
  item: 'Test item',
  defects: [{ type: 'crack', severity: 'severe', photo: 0, x: 0.42, y: 0.31, confidence: 0.92, description: 'Cracked lid' }],
  evidence: [{ check: 'chat', headline: 'Conflicting statements', finding: 'Conflicting statements', quote: '', supports: 'seller', strength: 'moderate' }],
  matchesComplaint: true,
  recommendation: { decision: 'refund_buyer', reasons: ['Test reason'] }
};

test('POST /api/cases returns defects and a route, and does not leak the recommendation', async () => {
  const original = fakes.inspect;
  let seen;
  fakes.inspect = async input => { seen = input; return liveInspection; };
  try {
    const body = await post('/api/cases', capture, 201);
    assert.equal(body.route, 'jury');
    assert.deepEqual(body.defects, liveInspection.defects);
    assert.equal(body.item, liveInspection.item);
    assert.equal(body.caseUrl, '/case/' + body.caseId);
    assert.ok(!JSON.stringify(body).includes('recommendation'));
    assert.deepEqual(seen.photos, capture.photos);
    assert.equal(seen.record.order.deliveredOn, '2026-11-25');
    const view = await viewCase(body.caseId);
    assert.ok(!JSON.stringify(view).includes('recommendation'));
    assert.equal(view.result, null);
    assert.deepEqual(view.photos, [{ side: "front", source: "captured", url: "/api/cases/" + body.caseId + "/photos/0" }]);
    assert.equal((await close(body.caseId)).result.aiRecommendation.decision, 'refund_buyer');
  } finally {
    fakes.inspect = original;
  }
});

test('when inspection fails the case is created from sample output and labelled', async () => {
  const body = await post('/api/cases', capture, 201);
  const view = await viewCase(body.caseId);
  assert.equal(view.sample, true);
  assert.equal(view.complaint, 'my complaint');
  assert.deepEqual(view.photos, [{ side: "front", source: "captured", url: "/api/cases/" + body.caseId + "/photos/0" }]);
  assert.equal(view.route, 'jury');
  assert.equal(view.result, null);
});

test('a successful brief is generated separately and the case is not labelled sample', async () => {
  const original = { ...fakes };
  const brief = {
    agreedFacts: [], buyerPosition: 'Buyer position', sellerPosition: 'Seller position',
    evidenceForBuyer: [], evidenceForSeller: [], uncertainties: []
  };
  let seen;
  fakes.inspect = async () => ({ ...liveInspection, evidence: [...liveInspection.evidence,
    { check: 'history', headline: 'Five claims', finding: 'Five claims', quote: '', supports: 'seller', strength: 'weak' }] });
  fakes.writeBrief = async input => { seen = input; return brief; };
  try {
    const body = await post('/api/cases', capture, 201);
    const view = await viewCase(body.caseId);
    assert.deepEqual(view.brief, brief);
    assert.equal(view.sample, false);
    assert.deepEqual(Object.keys(seen).sort(), ['item', 'complaint', 'record', 'defects', 'evidence'].sort());
    assert.equal(seen.item, liveInspection.item);
    assert.ok(!JSON.stringify(seen).includes('history'));
    assert.ok(!JSON.stringify(seen).includes('buyerDamageClaimsLast30Days'));
    assert.ok(!JSON.stringify(seen).includes('listingComplaintsLast30Days'));
  } finally {
    Object.assign(fakes, original);
  }
});

test('a failed brief keeps the live inspection and uses the labelled sample brief', async () => {
  const original = { ...fakes };
  let called = false;
  fakes.inspect = async () => liveInspection;
  fakes.writeBrief = async () => { called = true; throw new Error('Brief failed'); };
  try {
    const body = await post('/api/cases', capture, 201);
    const view = await viewCase(body.caseId);
    assert.equal(called, true);
    assert.equal(view.sample, true);
    assert.equal(view.item, liveInspection.item);
    assert.deepEqual(view.defects, liveInspection.defects);
    assert.deepEqual(view.brief, (await viewCase(id)).brief);
  } finally {
    Object.assign(fakes, original);
  }
});

test('sample timeline supports eligibility with weak strength', async () => {
  const timeline = (await viewCase(id)).evidence.find(e => e.check === 'timeline');
  assert.equal(timeline.headline, 'Complaint made inside the 7-day return window');
  assert.equal(timeline.supports, 'buyer');
  assert.equal(timeline.strength, 'weak');
});

test('history is marked hidden and absent from the sample brief', async () => {
  const v = await viewCase(id);
  assert.ok(v.evidence.some(e => e.check === 'history'));
  assert.ok(v.evidence.every(e => e.juryVisible === (e.check !== 'history')));
  assert.ok(!JSON.stringify(v.brief).includes('five damage claims'));
});

test('closed voting includes the correct refund and resolution steps', async () => {
  for (const [choice, refundAmount, steps] of [
    ['refund_buyer', 189, ['Refund issued to buyer', 'Seller notified with the evidence report', 'Return label sent']],
    ['partial_refund', 94.5, ['Refund issued to buyer', 'Seller notified with the evidence report']],
    ['side_with_seller', 0, ['Claim closed', 'Buyer notified with the evidence report']]
  ]) {
    const { caseId } = await post('/api/cases/sample', {}, 201);
    await vote(caseId, 'phone', choice);
    assert.deepEqual((await close(caseId)).result.outcome, { refundAmount, currency: 'RM', steps });
  }
  assert.equal((await close(id)).result.outcome, null);
});

test('a live case uses its own order price and currency', async () => {
  const { caseId } = await post('/api/cases', { ...capture, record: { order: { price: 100, currency: 'USD' }, chat: [] } }, 201);
  await vote(caseId, 'phone', 'partial_refund');
  assert.equal((await close(caseId)).result.outcome.refundAmount, 50);
  assert.equal((await viewCase(caseId)).result.outcome.currency, 'USD');
});

test('order lookup, unknown order, and inline record precedence', async () => {
  const original = fakes.inspect;
  let record;
  fakes.inspect = async input => { record = input.record; return liveInspection; };
  try {
    const { caseId } = await post('/api/cases', { ...capture, orderId: 'PHONE-2001' }, 201);
    assert.equal(record.order.item, 'Smartphone, used, Grade A');
    assert.equal(record.history.listingComplaintsLast30Days, 3);
    await vote(caseId, 'phone', 'refund_buyer');
    assert.equal((await close(caseId)).result.outcome.refundAmount, 1299);
    await post('/api/cases', { ...capture, orderId: 'missing' }, 400);
    await post('/api/cases', { ...capture, orderId: '../sample-record' }, 400);
    const inline = { order: { price: 42 }, chat: [] };
    await post('/api/cases', { ...capture, orderId: 'missing', record: inline }, 201);
    assert.deepEqual(record, inline);
  } finally { fakes.inspect = original; }
});

const bigPhotos = ['front', 'back', 'left', 'right'].map(side => ({
  side, source: 'uploaded', dataUrl: 'data:image/jpeg;base64,' + Buffer.alloc(400 * 1024, 123).toString('base64')
}));
const unknownDefect = { ...liveInspection.defects[0], type: 'unknown', severity: 'unknown' };
test('polling four large photos returns small JSON and separately cached bytes', async () => {
  const { caseId } = await post('/api/cases', { ...capture, photos: bigPhotos }, 201);
  const response = await fetch(base + '/api/cases/' + caseId);
  const body = await response.text();
  assert.ok(Buffer.byteLength(body) < 100 * 1024);
  assert.ok(!body.includes('data:image'));
  const view = JSON.parse(body);
  assert.equal(view.photos.length, 4);
  const photo = await fetch(base + view.photos[0].url);
  assert.equal(photo.status, 200);
  assert.match(photo.headers.get('content-type'), /^image\/jpeg/);
  assert.match(photo.headers.get('cache-control'), /max-age=31536000/);
  assert.equal((await photo.arrayBuffer()).byteLength, 400 * 1024);
  await get('/api/cases/' + caseId + '/photos/4', 404);
});

test('scanner import preserves evidence and serves model bytes even on AI fallback', async () => {
  const viewerUrl = 'Products_models/' + 'a'.repeat(32) + '.glb';
  const annotations = [{ id: 1, label: 'Screen', observation: 'Line', position: [1, 2, 3], certainty: 'visible' }];
  const glb = Buffer.from('glTF-test');
  let urls = [];
  fakes.scannerFetch = async url => {
    urls.push(String(url));
    if (url.endsWith('/handoff.json')) return Response.json({ complaint: 'screen damage', photos: bigPhotos, defects: [unknownDefect], viewerUrl });
    if (url.endsWith('/demo.json')) return Response.json({ job: { annotations } });
    if (url.endsWith(viewerUrl)) return new Response(glb);
    throw new Error('Unexpected URL');
  };
  const { caseId } = await post('/api/cases/import-scan', undefined, 201);
  assert.equal(urls.length, 3);
  const view = await viewCase(caseId);
  assert.equal(view.sample, true);
  assert.equal(view.complaint, 'screen damage');
  assert.deepEqual(view.defects, [{ ...unknownDefect, type: 'Surface mark', severity: 'minor', assessedBy: 'ai' }]);
  assert.equal(view.item, 'Smartphone, used, Grade A');
  assert.deepEqual(view.model, { url: '/api/cases/' + caseId + '/model.glb', annotations: [{ label: 'Screen', observation: 'Line', position: [1, 2, 3] }] });
  const model = await fetch(base + view.model.url);
  assert.equal(model.status, 200);
  assert.equal(model.headers.get('content-type'), 'model/gltf-binary');
  assert.deepEqual(Buffer.from(await model.arrayBuffer()), glb);
  assert.ok(Buffer.byteLength(JSON.stringify(view)) < 100 * 1024);
  await vote(caseId, 'phone', 'refund_buyer');
  assert.equal((await close(caseId)).result.outcome.refundAmount, 1299);
});

test('unreachable scanner returns a readable 502', async () => {
  fakes.scannerFetch = async () => { throw new Error('connection refused'); };
  const result = await post('/api/cases/import-scan', {}, 502);
  assert.match(result.error, /scanner/i);
});

test('ordinary inspection fallback preserves supplied scanner geometry and labels unknown defects', async () => {
  const complete = liveInspection.defects[0];
  const { caseId, defects } = await post('/api/cases', { ...capture, defects: [unknownDefect, complete] }, 201);
  const expected = [
    { ...unknownDefect, type: 'Surface mark', severity: 'minor', assessedBy: 'ai' },
    { ...complete, assessedBy: 'scanner' }
  ];
  assert.deepEqual(defects, expected);
  assert.deepEqual((await viewCase(caseId)).defects, expected);
});

test('resetting a case clears jurors, votes and the verdict, and reopens voting', async () => {
  const app = createApp({ inspect: async () => { throw new Error('unused'); }, writeBrief: async () => { throw new Error('unused'); } });
  const server = app.listen(0);
  const url = `http://127.0.0.1:${server.address().port}`;
  const post = (path, body = {}) => fetch(url + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then((r) => r.json());
  try {
    const { caseId } = await post('/api/cases/sample');
    await post(`/api/cases/${caseId}/votes`, { voterId: 'phone-1', choice: 'refund_buyer' });
    await post(`/api/cases/${caseId}/close`);
    const view = await post(`/api/cases/${caseId}/reset`);
    assert.equal(view.voting.open, true);
    assert.equal(view.voting.total, 0);
    assert.equal(view.voting.jurors.length, 0);
    assert.equal(view.result, null);
    const again = await post(`/api/cases/${caseId}/votes`, { voterId: 'phone-1', choice: 'partial_refund' });
    assert.equal(again.voting.total, 1);
  } finally { server.close(); }
});

test('AI_DAILY_LIMIT caps new claims and answers 429 after the limit', async () => {
  process.env.AI_DAILY_LIMIT = '1';
  const app = createApp({ inspect: async () => { throw new Error('offline'); }, writeBrief: async () => { throw new Error('offline'); } });
  const server = app.listen(0);
  const url = `http://127.0.0.1:${server.address().port}`;
  const body = JSON.stringify({ complaint: 'x', photos: [{ side: 'front', dataUrl: 'data:image/jpeg;base64,/9j/4AAQ', source: 'uploaded' }] });
  const send = () => fetch(url + '/api/cases', { method: 'POST', headers: { 'content-type': 'application/json' }, body });
  try {
    assert.equal((await send()).status, 201);
    const second = await send();
    assert.equal(second.status, 429);
    assert.match((await second.json()).error, /Daily limit/);
  } finally { delete process.env.AI_DAILY_LIMIT; server.close(); }
});
