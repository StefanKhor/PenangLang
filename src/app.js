import express from 'express';
import QRCode from 'qrcode';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createStore } from './store.js';
import { routeClaim } from './rules.js';

const sampleRecord = JSON.parse(readFileSync(new URL('../data/sample-record.json', import.meta.url), 'utf8'));
const sampleOutput = JSON.parse(readFileSync(new URL('../data/sample-output.json', import.meta.url), 'utf8'));
const webDir = fileURLToPath(new URL('../web/dist/', import.meta.url));
const publicDir = fileURLToPath(new URL('../public/', import.meta.url));

export function createApp({ inspect, writeBrief }) {
  const app = express();
  const { createCase, getCase, joinJuror, addVote, closeVoting, publicView } = createStore();

  app.use('/api', (req, res, next) => {
    res.set({
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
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

  app.post('/api/cases', async (req, res) => {
    const { complaint, photos, defects, record = sampleRecord, viewerUrl } = req.body ?? {};
    if (typeof complaint !== 'string' || !Array.isArray(photos) ||
        photos.length < 1 || photos.length > 4 ||
        photos.some(photo => !photo || !['front', 'back', 'left', 'right'].includes(photo.side) ||
          !['captured', 'uploaded'].includes(photo.source) ||
          typeof photo.dataUrl !== 'string' || !photo.dataUrl.startsWith('data:image/'))) {
      return res.status(400).json({ error: 'A complaint and 1–4 valid photos are required' });
    }

    let inspection;
    let sample = false;
    let brief = sampleOutput.brief;
    try {
      inspection = await inspect({ photos, complaint, record, defects });
    } catch {
      inspection = sampleOutput;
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
      complaint, photos, viewerUrl,
      order: record?.order ?? sampleRecord.order,
      brief,
      route: routeClaim(inspection),
      sample
    });
    const { id, item, defects: found, route } = publicView(c);
    res.status(201).json({ caseId: id, caseUrl: '/case/' + id, item, defects: found, route });
  });

  app.use('/api/cases/:id', (req, res, next) => {
    const c = getCase(req.params.id);
    if (!c) return res.status(404).json({ error: 'Case not found' });
    req.case = c;
    next();
  });

  app.get('/api/cases/:id', (req, res) => res.json(publicView(req.case)));

  app.post('/api/cases/:id/jurors', (req, res) => {
    res.json({ role: joinJuror(req.params.id, req.body?.voterId) });
  });

  app.post('/api/cases/:id/votes', (req, res) => {
    const c = addVote(req.params.id, req.body?.voterId, req.body?.choice);
    res.json({ voting: publicView(c).voting });
  });

  app.post('/api/cases/:id/close', (req, res) => {
    res.json(publicView(closeVoting(req.params.id, req.body?.manualCounts)));
  });

  app.get('/api/cases/:id/qr', async (req, res) => {
    const publicUrl = (process.env.PUBLIC_URL || 'http://localhost:3000').replace(/\/+$/, '');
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
