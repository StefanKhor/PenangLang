import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeInspect, makeWriteBrief, openaiCallModel } from '../src/ai.js';

const record = JSON.parse(readFileSync(new URL('../data/sample-record.json', import.meta.url)));
const p0 = { side: 'front', dataUrl: 'data:image/jpeg;base64,AA==', source: 'captured' };
const p1 = { ...p0, side: 'back' };
const crack = { type: 'crack', severity: 'severe', photo: 0, x: 0.42, y: 0.31, confidence: 0.92, description: 'Cracked lid' };
const scannerDefect = { ...crack, x: 0.5 };
const goodReply = {
  item: 'earbuds', defects: [crack],
  evidence: [{ check: 'chat', headline: 'Conflicting statements', finding: 'Conflicting statements', quote: '', supports: 'seller', strength: 'moderate' }],
  matchesComplaint: true,
  recommendation: { decision: 'partial_refund', reasons: ['Timing uncertain'] }
};

test('inspect sends every photo, the complaint and the case record to the model', async () => {
  let seen;
  const inspect = makeInspect(async req => { seen = req; return goodReply; });
  assert.deepEqual(await inspect({ photos: [p0, p1], complaint: 'lid broken', record }), goodReply);
  assert.deepEqual(seen.content.filter(c => c.type === 'image_url').map(c => c.image_url.url), [p0.dataUrl, p1.dataUrl]);
  const text = seen.content.find(c => c.type === 'text').text;
  assert.ok(text.includes('lid broken'));
  assert.ok(text.includes('packed that batch in a hurry'));
});

test('inspect keeps defects the scanner already found', async () => {
  const out = await makeInspect(async () => goodReply)({ photos: [p0], complaint: 'x', record, defects: [scannerDefect] });
  assert.deepEqual(out.defects, [scannerDefect]);
});

test('inspect rejects a reply with an unknown check or supports value', async () => {
  for (const bad of [{ check: 'unknown' }, { supports: 'unknown' }]) {
    const badReply = { ...goodReply, evidence: [{ ...goodReply.evidence[0], ...bad }] };
    await assert.rejects(makeInspect(async () => badReply)({ photos: [p0], complaint: 'x', record }));
  }
});

test('inspect rejects a defect that points at a photo that was not sent', async () => {
  await assert.rejects(makeInspect(async () => ({ ...goodReply, defects: [{ ...crack, photo: 3 }] }))({ photos: [p0], complaint: 'x', record }));
});

test('inspect rejects off-schema coordinate and missing fields', async () => {
  for (const badReply of [{ ...goodReply, defects: [{ ...crack, x: 1.1 }] }, { ...goodReply, recommendation: undefined }]) {
    await assert.rejects(makeInspect(async () => badReply)({ photos: [p0], complaint: 'x', record }));
  }
});

test('missing API key rejects without attempting a live call', async () => {
  const previous = process.env.OPENAI_API_KEY;
  delete process.env.OPENAI_API_KEY;
  try {
    await assert.rejects(openaiCallModel({}), /OPENAI_API_KEY/);
  } finally {
    if (previous !== undefined) process.env.OPENAI_API_KEY = previous;
  }
});

const goodBrief = {
  agreedFacts: ['Delivered on November 25'],
  buyerPosition: 'The buyer reports a broken lid.',
  sellerPosition: 'The seller cites the earlier chat.',
  evidenceForBuyer: ['Visible crack'],
  evidenceForSeller: ['Earlier chat'],
  uncertainties: ['Timing of damage']
};
const briefInput = {
  item: goodReply.item, complaint: 'lid broken', record,
  defects: goodReply.defects, evidence: goodReply.evidence
};

test('the brief call never receives the recommendation or the route', async () => {
  let seen;
  const writeBrief = makeWriteBrief(async req => { seen = req; return goodBrief; });
  assert.deepEqual(await writeBrief({
    ...briefInput, recommendation: { decision: 'refund_buyer' }, route: 'jury'
  }), goodBrief);
  const sent = JSON.stringify(seen);
  assert.ok(!sent.includes('refund_buyer'));
  assert.ok(!sent.includes('recommendation'));
  assert.ok(!sent.includes('"route"'));
  const { history, ...juryRecord } = record;
  assert.deepEqual(JSON.parse(seen.content[0].text), { ...briefInput, record: juryRecord });
  assert.ok(!sent.includes('history'));
  assert.ok(!sent.includes('buyerDamageClaimsLast30Days'));
  assert.ok(!sent.includes('listingComplaintsLast30Days'));
});

test('a brief missing a section is rejected', async () => {
  const { sellerPosition, ...incomplete } = goodBrief;
  await assert.rejects(makeWriteBrief(async () => incomplete)(briefInput));
});

test('inspection requires a non-empty headline of eight words or fewer', async () => {
  for (const headline of [undefined, '', '   ', 42, 'one two three four five six seven eight nine']) {
    const evidence = [{ ...goodReply.evidence[0], headline }];
    await assert.rejects(makeInspect(async () => ({ ...goodReply, evidence }))({ photos: [p0], complaint: 'x', record }));
  }
});

test('inspection requires a valid evidence strength', async () => {
  for (const strength of [undefined, 'extreme', 3]) {
    const evidence = [{ ...goodReply.evidence[0], strength }];
    await assert.rejects(makeInspect(async () => ({ ...goodReply, evidence }))({ photos: [p0], complaint: 'x', record }));
  }
});

test('brief excludes history evidence even when called directly', async () => {
  let seen;
  await makeWriteBrief(async req => { seen = req; return goodBrief; })({
    ...briefInput, evidence: [...briefInput.evidence, { check: 'history', finding: 'Five claims' }]
  });
  assert.ok(!JSON.stringify(seen).includes('Five claims'));
});

test('scanner defects may have unknown type and severity', async () => {
  const unknown = { ...scannerDefect, type: 'unknown', severity: 'unknown' };
  const result = await makeInspect(async () => goodReply)({ photos: [p0], complaint: 'x', record, defects: [unknown] });
  assert.deepEqual(result.defects, [unknown]);
});
