// Computer players for card and board tables. Fixed ids that never match a real account.
export const NPCS = [
  { id: "00000000-0000-4000-8000-000000000001", name: "Bác Ba Phi", icon: "👴" },
  { id: "00000000-0000-4000-8000-000000000002", name: "Chị Tư Bún", icon: "👩" },
  { id: "00000000-0000-4000-8000-000000000003", name: "Anh Năm Xe Ôm", icon: "🧔" },
  { id: "00000000-0000-4000-8000-000000000004", name: "Cô Sáu Chợ", icon: "👵" },
] as const;
export const isNpc = (id: string | null | undefined) => !!id && NPCS.some((n) => n.id === id);
export const npcName = (id: string) => NPCS.find((n) => n.id === id);
export const NPC_JOIN_MS = 5000;
export const NPC_THINK_MS = 1500;
