import express from 'express';
import QRCode from 'qrcode';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createStore } from './store.js';
import { routeClaim } from './rules.js';
import { fetchScan } from './scanner.js';
import { labelDefects } from './defects.js';

const sampleRecord = JSON.parse(readFileSync(new URL('../data/orders/EARBUDS-1001.json', import.meta.url), 'utf8'));
const sampleOutput = JSON.parse(readFileSync(new URL('../data/sample-output.json', import.meta.url), 'utf8'));
const webDir = fileURLToPath(new URL('../web/dist/', import.meta.url));
const publicDir = fileURLToPath(new URL('../public/', import.meta.url));

function phoneBrief(record) {
  return {
    agreedFacts: ['Delivered on ' + record.order.deliveredOn + ' with a 7-day return window.'],
    buyerPosition: 'The buyer reports lines across the screen immediately after unboxing.',
    sellerPosition: 'The seller says the screen was undamaged before shipping.',
    evidenceForBuyer: ['The buyer reported damage on the delivery date.'],
    evidenceForSeller: ['The seller reports testing the screen before shipping.'],
    uncertainties: ['The affected screen layer, depth, and cause of the marks are unverified.']
  };
}

function phoneFallback(record, defects = []) {
  return {
    item: record.order.item, defects, matchesComplaint: defects.length > 0,
    evidence: [
      { check: 'timeline', headline: 'Complaint on delivery day', finding: 'Buyer reported screen lines on the delivery date, within the return window.', quote: '', supports: 'buyer', strength: 'weak' },
      { check: 'chat', headline: 'Seller reports pre-shipping test', finding: 'Seller states that the screen was perfect before shipping.', quote: 'Tested before shipping, screen is perfect, no lines or cracks', supports: 'seller', strength: 'weak' }
    ],
    recommendation: { decision: 'partial_refund', reasons: ['The timing and cause of damage remain uncertain.'] }
  };
}

export function createApp({ inspect, writeBrief, scannerFetch = fetch }) {
  const app = express();
  const { createCase, getCase, joinJuror, addVote, closeVoting, resetVoting, publicView } = createStore();

  app.use('/api', (req, res, next) => {
    res.set({
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      // Live tallies must never come from a browser cache.
      'Cache-Control': 'no-store'
    });
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });
  app.use(express.json({ limit: '25mb' }));

  app.post('/api/cases/sample', (req, res) => {
    const c = createCase({
      ...sampleOutput,
      complaint: sampleRecord.complaint,
      order: sampleRecord.order,
      route: routeClaim(sampleOutput),
      sample: true
    });
    const { id, item, defects, route } = publicView(c);
    res.status(201).json({ caseId: id, caseUrl: '/case/' + id, item, defects, route });
  });

  async function submitCase(input, res) {
    const { complaint, photos, defects, orderId = 'EARBUDS-1001', model, modelBytes } = input;
    let record = input.record;
    const isPhoneOrder = record === undefined && orderId === 'PHONE-2001';
    if (record === undefined) {
      if (typeof orderId !== 'string' || !/^[A-Z0-9-]+$/.test(orderId)) {
        return res.status(400).json({ error: 'Unknown order ID' });
      }
      const path = new URL('../data/orders/' + orderId + '.json', import.meta.url);
      if (!existsSync(path)) return res.status(400).json({ error: 'Unknown order ID: ' + orderId });
      record = JSON.parse(readFileSync(path, 'utf8'));
    }
    if (typeof complaint !== 'string' || !Array.isArray(photos) ||
        photos.length < 1 || photos.length > 4 ||
        photos.some(photo => !photo || !['front', 'back', 'left', 'right'].includes(photo.side) ||
          !['captured', 'uploaded'].includes(photo.source) ||
          typeof photo.dataUrl !== 'string' || !photo.dataUrl.startsWith('data:image/'))) {
      return res.status(400).json({ error: 'A complaint and 1–4 valid photos are required' });
    }

    let inspection;
    let sample = false;
    let brief = isPhoneOrder ? phoneBrief(record) : sampleOutput.brief;
    try {
      inspection = await inspect({ photos, complaint, record, defects });
    } catch {
      inspection = isPhoneOrder ? phoneFallback(record, Array.isArray(defects) ? defects : []) : { ...sampleOutput, ...(Array.isArray(defects) ? { defects } : {}) };
      inspection = { ...inspection, defects: labelDefects(inspection.defects, [], Array.isArray(defects)) };
      sample = true;
    }

    if (!sample) {
      const { item, defects, evidence } = inspection;
      try {
        const { history, ...juryRecord } = record;
        brief = await writeBrief({ item, complaint, record: juryRecord, defects, evidence: evidence.filter(e => e.check !== "history") });
      } catch {
        sample = true;
      }
    }

    const c = createCase({
      ...inspection,
      complaint, photos, model, modelBytes,
      order: record?.order ?? sampleRecord.order,
      brief,
      route: routeClaim(inspection),
      sample
    });
    const { id, item, defects: found, route } = publicView(c);
    res.status(201).json({ caseId: id, caseUrl: '/case/' + id, item, defects: found, route });
  }

  // On a public host anyone with the link can start a paid AI run, so AI_DAILY_LIMIT
  // caps how many new claims are accepted per day. Unset means no cap (local use).
  const aiRuns = { day: '', count: 0 };
  function overDailyLimit(res) {
    const limit = Number(process.env.AI_DAILY_LIMIT);
    if (!Number.isFinite(limit) || limit <= 0) return false;
    const today = new Date().toISOString().slice(0, 10);
    if (aiRuns.day !== today) { aiRuns.day = today; aiRuns.count = 0; }
    if (aiRuns.count >= limit) {
      res.status(429).json({ error: 'Daily limit for new claims reached on this demo. Try again tomorrow.' });
      return true;
    }
    aiRuns.count += 1;
    return false;
  }

  app.post('/api/cases', (req, res) => {
    if (overDailyLimit(res)) return;
    const { complaint, photos, defects, orderId, record } = req.body ?? {};
    return submitCase({ complaint, photos, defects, orderId, record }, res);
  });

  app.post('/api/cases/import-scan', async (req, res) => {
    if (overDailyLimit(res)) return;
    let scan;
    try {
      scan = await fetchScan(scannerFetch);
    } catch (error) {
      return res.status(502).json({ error: 'Could not import from scanner: ' + error.message });
    }
    return submitCase({ ...scan, orderId: 'PHONE-2001' }, res);
  });

  app.use('/api/cases/:id', (req, res, next) => {
    const c = getCase(req.params.id);
    if (!c) return res.status(404).json({ error: 'Case not found' });
    req.case = c;
    next();
  });

  app.get('/api/cases/:id/photos/:n', (req, res) => {
    const photo = /^\d+$/.test(req.params.n) && req.case.photos?.[Number(req.params.n)];
    const match = photo && /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.*)$/.exec(photo.dataUrl);
    if (!match) return res.status(404).json({ error: 'Photo not found' });
    res.set('Cache-Control', 'public, max-age=31536000, immutable');
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Content-Security-Policy', "sandbox; default-src 'none'");
    res.type(match[1]).send(Buffer.from(match[2], 'base64'));
  });

  app.get('/api/cases/:id/model.glb', (req, res) => {
    if (!req.case.modelBytes) return res.status(404).json({ error: 'Model not found' });
    res.set('Cache-Control', 'public, max-age=31536000, immutable');
    res.type('model/gltf-binary').send(Buffer.from(req.case.modelBytes));
  });

  app.get('/api/cases/:id', (req, res) => res.json(publicView(req.case)));

  app.post('/api/cases/:id/jurors', (req, res) => {
    res.json(joinJuror(req.params.id, req.body?.voterId));
  });

  app.post('/api/cases/:id/votes', (req, res) => {
    const c = addVote(req.params.id, req.body?.voterId, req.body?.choice);
    res.json({ voting: publicView(c).voting });
  });

  app.post('/api/cases/:id/reset', (req, res) => {
    res.json(publicView(resetVoting(req.params.id)));
  });

  app.post('/api/cases/:id/close', (req, res) => {
    res.json(publicView(closeVoting(req.params.id, req.body?.manualCounts)));
  });

  app.get('/api/cases/:id/qr', async (req, res) => {
    // A quick tunnel gets a new address whenever it restarts. When one is running on this
    // machine, ask it for its current address so the QR code never points at a dead link.
    let tunnelUrl = '';
    try {
      const r = await fetch('http://127.0.0.1:20241/quicktunnel', { signal: AbortSignal.timeout(400) });
      const { hostname } = await r.json();
      if (hostname) tunnelUrl = 'https://' + hostname;
    } catch { /* no local tunnel running */ }
    const publicUrl = (tunnelUrl || process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:3000').replace(/\/+$/, '');
    const svg = await QRCode.toString(publicUrl + '/vote/' + req.params.id, { type: 'svg' });
    res.type('svg').send(svg);
  });

  if (existsSync(webDir + 'index.html')) {
    app.use(express.static(webDir));
    app.get(['/', '/case/:id', '/vote/:id'], (req, res) => res.sendFile('index.html', { root: webDir }));
  }

  app.get('/case/:id', (req, res) => res.sendFile('case.html', { root: publicDir }));
  app.get('/vote/:id', (req, res) => res.sendFile('vote.html', { root: publicDir }));
  app.use(express.static(publicDir));

  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err.status === 413) return res.status(413).json({ error: 'Request body exceeds the 25 MB limit' });
    const status = err.status || 500;
    res.status(status).json({ error: status >= 500 ? 'Internal server error' : err.message });
  });

  return app;
}
