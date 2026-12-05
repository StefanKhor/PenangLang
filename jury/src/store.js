import { randomInt } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { CHOICES, ROLES, tally, splitTally } from './rules.js';
import { labelDefects } from './defects.js';

const minRating = 4.5;
const profiles = JSON.parse(readFileSync(new URL('../data/juror-pool.json', import.meta.url), 'utf8'));
const eligibleProfiles = Object.fromEntries(ROLES.map(role => [role, profiles[role].filter(p => p.rating >= minRating)]));
// The pool and selection statistics are fictional demo data.
const selectionRules = ['Rating 4.5★ or higher', 'Account older than 6 months', '20+ completed orders',
  'Never traded with either party', 'Drawn at random'];

const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';

function error(status, message) {
  return Object.assign(new Error(message), { status });
}

function voteTotals(c) {
  return splitTally([...c.votes].map(([voterId, choice]) => ({
    role: c.jurors.get(voterId).role, choice
  })));
}

function countManual(counts) {
  if (!counts || typeof counts !== 'object' || Array.isArray(counts) ||
      Object.keys(counts).length !== CHOICES.length ||
      !CHOICES.every(choice => Number.isSafeInteger(counts[choice]) && counts[choice] >= 0)) {
    throw error(400, 'manualCounts must contain three non-negative integer vote counts');
  }
  const total = CHOICES.reduce((sum, choice) => sum + counts[choice], 0);
  if (!Number.isSafeInteger(total)) throw error(400, 'Vote total is too large');
  const max = Math.max(...CHOICES.map(choice => counts[choice]));
  const leaders = CHOICES.filter(choice => counts[choice] === max);
  return {
    counts: Object.fromEntries(CHOICES.map(choice => [choice, counts[choice]])),
    total,
    decision: total === 0 ? null : leaders.length === 1 ? leaders[0] : 'partial_refund'
  };
}

function outcome(decision, order) {
  if (!decision) return null;
  const { price = 189, currency = 'RM' } = order ?? {};
  const refundAmount = decision === 'refund_buyer' ? price :
    decision === 'partial_refund' ? Math.round(price * 50) / 100 : 0;
  const steps = decision === 'side_with_seller'
    ? ['Claim closed', 'Buyer notified with the evidence report']
    : ['Refund issued to buyer', 'Seller notified with the evidence report'];
  if (decision === 'refund_buyer') steps.push('Return label sent');
  return { refundAmount, currency, steps };
}

function countsOnly({ counts, total }) {
  return { counts, total };
}

export function publicView(c) {
  const { id, item, complaint, photos, defects, evidence, brief, route, sample, open, result, model } = c;
  const { all, buyer, seller } = c.closedTotals ?? voteTotals(c);
  return {
    id, item, complaint, photos: photos.map(({ side, source }, i) => ({ side, source, url: "/api/cases/" + id + "/photos/" + i })), defects: labelDefects(defects), evidence: evidence.map(e => ({ ...e, juryVisible: e.check !== "history" })), brief, route, sample, ...(model ? { model: { url: "/api/cases/" + id + "/model.glb", annotations: model.annotations } } : {}),
    selection: {
      simulated: true, minRating, eligiblePool: 1284, drawn: c.jurors.size,
      excludedForConflict: 3, rules: selectionRules
    },
    voting: {
      open,
      jurors: [...c.jurors].map(([voterId, { role, profile }]) => ({
        role, name: profile.name, rating: profile.rating, voted: c.votes.has(voterId)
      })),
      ...countsOnly(all),
      byRole: { buyer: countsOnly(buyer), seller: countsOnly(seller) }
    },
    result: open ? null : result
  };
}

export function createStore() {
  const cases = new Map();

  function createCase(data) {
    let id;
    do {
      id = Array.from({ length: 4 }, () => alphabet[randomInt(alphabet.length)]).join('');
    } while (cases.has(id));
    const c = { ...structuredClone(data), id, jurors: new Map(), votes: new Map(), open: true, result: null };
    cases.set(id, c);
    return c;
  }

  function getCase(id) {
    return cases.get(id);
  }

  function requireCase(id) {
    const c = getCase(id);
    if (!c) throw error(404, 'Case not found');
    return c;
  }

  function joinJuror(id, voterId) {
    const c = requireCase(id);
    if (typeof voterId !== 'string' || !voterId.trim()) throw error(400, 'voterId is required');
    if (!c.jurors.has(voterId)) {
      const role = ROLES[c.jurors.size % ROLES.length];
      const pool = eligibleProfiles[role];
      const assigned = Math.floor(c.jurors.size / ROLES.length);
      c.jurors.set(voterId, { role, profile: pool[assigned % pool.length] });
    }
    return c.jurors.get(voterId);
  }

  function addVote(id, voterId, choice) {
    const c = requireCase(id);
    if (!c.open) throw error(409, 'Voting has closed');
    if (!CHOICES.includes(choice)) throw error(400, 'Unknown vote choice');
    joinJuror(id, voterId);
    c.votes.set(voterId, choice);
    return c;
  }

  function closeVoting(id, manualCounts) {
    const c = requireCase(id);
    if (!c.open) return c;
    const totals = manualCounts === undefined ? voteTotals(c) : {
      all: countManual(manualCounts), buyer: tally([]), seller: tally([]), consensus: null
    };
    c.closedTotals = totals;
    c.result = {
      juryDecision: totals.all.decision,
      outcome: outcome(totals.all.decision, c.order),
      buyerDecision: totals.buyer.decision,
      sellerDecision: totals.seller.decision,
      consensus: totals.consensus,
      aiRecommendation: c.recommendation,
      agree: totals.all.decision === c.recommendation.decision
    };
    c.open = false;
    return c;
  }

  // Clears the jury for a case: jurors, votes and any verdict. Voting reopens.
  function resetVoting(id) {
    const c = requireCase(id);
    c.jurors.clear();
    c.votes.clear();
    delete c.closedTotals;
    c.result = null;
    c.open = true;
    return c;
  }

  return { createCase, getCase, joinJuror, addVote, closeVoting, resetVoting, publicView };
}

export const { createCase, getCase, joinJuror, addVote, closeVoting, resetVoting } = createStore();
