export const CHAT_TTL_MS = 2 * 60 * 60 * 1000;
export const isRecentMessage = (createdAt: string, now: number) => Number.isFinite(Date.parse(createdAt)) && Date.parse(createdAt) > now - CHAT_TTL_MS;