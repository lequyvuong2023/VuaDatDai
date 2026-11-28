import { describe, it, expect } from "vitest";
import { CHAT_TTL_MS, isRecentMessage } from "@/lib/chat";
import { joystickVector, keyboardVector } from "@/lib/movement";
describe('mobile movement', () => {
  it('drag up moves forward', () => expect(joystickVector(0, -38, 38)).toEqual({forward:1,strafe:0}));
  it('drag right moves screen right', () => expect(joystickVector(38, 0, 38).strafe).toBe(1));
  it('diagonal is not faster', () => expect(Math.hypot(...Object.values(joystickVector(38, -38, 38)))).toBeCloseTo(1));
  it('neutral does not drift', () => expect(joystickVector(1, 1, 38)).toEqual({forward:0,strafe:0}));
  it('keyboard and joystick share signs', () => expect(keyboardVector({KeyW:true,KeyD:true})).toEqual(joystickVector(38,-38,38)));
});
describe('chat lifetime', () => {
  const now=Date.parse('2026-11-28T09:00:00Z');
  it('retains messages under two hours', () => expect(isRecentMessage(new Date(now-CHAT_TTL_MS+1).toISOString(),now)).toBe(true));
  it('expires messages at two hours', () => expect(isRecentMessage('2026-11-28T07:00:00Z',now)).toBe(false));
  it('rejects older messages', () => expect(isRecentMessage('2026-11-28T06:59:59Z',now)).toBe(false));
});