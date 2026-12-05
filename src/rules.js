export const CHOICES = ['refund_buyer', 'side_with_seller', 'partial_refund'];
export const ROLES = ['buyer', 'seller'];

export function routeClaim({ defects, evidence, matchesComplaint }) {
  if (defects.some((defect) => defect.confidence < 0.6)) return 'jury';

  const supportsBuyer = evidence.some((item) => item.supports === 'buyer');
  const supportsSeller = evidence.some((item) => item.supports === 'seller');

  if (defects.length === 0) return supportsBuyer ? 'jury' : 'reject';
  if (matchesComplaint && !supportsSeller) return 'approve';
  return 'jury';
}

export function tally(votes) {
  const counts = { refund_buyer: 0, side_with_seller: 0, partial_refund: 0 };
  for (const choice of votes) counts[choice]++;

  const total = votes.length;
  if (total === 0) return { counts, total, decision: null };

  const max = Math.max(...CHOICES.map((choice) => counts[choice]));
  const leaders = CHOICES.filter((choice) => counts[choice] === max);
  const decision = leaders.length === 1 ? leaders[0] : 'partial_refund';

  return { counts, total, decision };
}

export function splitTally(votes) {
  const all = tally(votes.map(({ choice }) => choice));
  const buyer = tally(votes.filter(({ role }) => role === 'buyer').map(({ choice }) => choice));
  const seller = tally(votes.filter(({ role }) => role === 'seller').map(({ choice }) => choice));
  const consensus = buyer.total === 0 || seller.total === 0
    ? null
    : buyer.decision === seller.decision ? 'agree' : 'split';

  return { all, buyer, seller, consensus };
}
