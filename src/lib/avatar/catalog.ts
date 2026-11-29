import records from "./catalog.json";
import frames from "./frames.json";
export type AvatarItem = (typeof records)[number];
export const avatarCatalog: AvatarItem[] = records;
export const avatarById = new Map(avatarCatalog.map(i => [i.id, i]));
export const avatarFrames = frames as Record<string, {page:number;x:number;y:number;w:number;h:number;originalW:number;originalH:number}>;
export function avatarColor(id: string | null) { return id ? avatarById.get(id)?.color : undefined; }