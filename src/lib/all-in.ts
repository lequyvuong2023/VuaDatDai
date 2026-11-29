// Client mirror of the shared-round All-in split. The server settlement is authoritative.
export function splitAllInPool(pool: number, winningStakes: readonly number[]) {
  const safePool = Math.max(0, Math.floor(pool));
  const stakes = winningStakes.map((stake) => Math.max(0, Math.floor(stake)));
  const winnerStake = stakes.reduce((sum, stake) => sum + stake, 0);
  const share = Math.floor(safePool / 3);
  const bonuses = winnerStake > 0
    ? stakes.map((stake) => Math.floor((share * stake) / winnerStake))
    : stakes.map(() => 0);
  const shared = bonuses.reduce((sum, bonus) => sum + bonus, 0);
  return { bonuses, treasury: safePool - shared };
}
