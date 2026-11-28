export type MoveInput = { forward: number; strafe: number };
export const touchMove: MoveInput = { forward: 0, strafe: 0 };
export const normalizeMove = (forward: number, strafe: number): MoveInput => {
  const length = Math.hypot(forward, strafe);
  return length > 1 ? { forward: forward / length, strafe: strafe / length } : { forward, strafe };
};
export function joystickVector(dx: number, dy: number, radius: number): MoveInput {
  if (Math.hypot(dx, dy) < radius * 0.12) return { forward: 0, strafe: 0 };
  return normalizeMove(-dy / radius, dx / radius);
}
export function keyboardVector(keys: Record<string, boolean>): MoveInput {
  return normalizeMove(Number(!!(keys['KeyW'] || keys['ArrowUp'])) - Number(!!(keys['KeyS'] || keys['ArrowDown'])), Number(!!(keys['KeyD'] || keys['ArrowRight'])) - Number(!!(keys['KeyA'] || keys['ArrowLeft'])));
}