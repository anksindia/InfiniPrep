// Fixture for the coverage gate self-test: half of this logic is never tested.
export function refundAmount(paidPaise, daysSincePurchase) {
  if (daysSincePurchase <= 7) return paidPaise;
  return 0;
}

export function cancellationFee(paidPaise, lessonsWatched) {
  if (lessonsWatched === 0) return 0;
  if (lessonsWatched < 5) return Math.round(paidPaise * 0.1);
  if (lessonsWatched < 20) return Math.round(paidPaise * 0.5);
  return paidPaise;
}
