// Visual motion only: never changes inventory, income or authoritative position.
export const CHARACTER_FEEL = {
  turnRate: 12, cameraFollowRate: 8, runRate: 11,
  runBounce: 0.032, jumpDuration: 0.85, jumpHeight: 0.3,
  cameraDistance: 2.8, cameraHeight: 1.65, cameraTarget: 0.28,
} as const;

export function damping(rate: number, dt: number) {
  return 1 - Math.exp(-rate * Math.max(0, Math.min(dt, 0.05)));
}

export function turnTowards(current: number, target: number, dt: number) {
  const difference = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return current + difference * damping(CHARACTER_FEEL.turnRate, dt);
}

export function jumpPose(elapsed: number) {
  const p = elapsed / CHARACTER_FEEL.jumpDuration;
  if (p < 0 || p >= 1) return { height: 0, squash: 1, tuck: 0, active: false };
  if (p < 0.12) return { height: 0, squash: 1 - Math.sin(p / 0.12 * Math.PI / 2) * 0.16, tuck: 0, active: true };
  if (p < 0.82) {
    const flight = (p - 0.12) / 0.7;
    const arc = 4 * flight * (1 - flight);
    return { height: arc * CHARACTER_FEEL.jumpHeight, squash: 1 + arc * 0.04, tuck: arc * 0.8, active: true };
  }
  return { height: 0, squash: 1 - Math.sin((p - 0.82) / 0.18 * Math.PI) * 0.14, tuck: 0, active: true };
}

/** Cosmetic eyelid motion only, with a stable per-avatar phase. */
export function blinkScale(seconds: number, phase = 0) {
  const cycle = ((seconds + phase) % 4.7 + 4.7) % 4.7;
  return cycle < 0.2 ? 1 - Math.sin(cycle / 0.2 * Math.PI) * 0.94 : 1;
}