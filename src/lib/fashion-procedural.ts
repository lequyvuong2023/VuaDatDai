import { avatarById } from "./avatar/catalog";
import { OUTFIT_PATTERN, type Look, type Pattern, type WearKind } from "./fashion";
export function itemVariant(id: string | null): number {
  let hash = 0;
  for (const c of id ?? "") hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  return hash % 6;
}
export function itemPattern(id: string | null): Pattern {
  return (
    OUTFIT_PATTERN[id ?? ""] ??
    (avatarById.has(id ?? "")
      ? ((["plain", "stripe", "plaid", "star"] as const)[itemVariant(id) % 4] ?? "plain")
      : "plain")
  );
}
export function itemShape(id: string | null, kind: WearKind) {
  const name = avatarById.get(id ?? "")?.name ?? id ?? "";
  if (kind === "pants") return /váy|vay|dress/i.test(name) ? "skirt" : "pants";
  if (kind === "hat")
    return /tóc|toc|dựng|hair|mái/i.test(name)
      ? "hair"
      : /vương|crown/i.test(name)
        ? "crown"
        : /tai|thỏ|mèo/i.test(name)
          ? "ears"
          : "hat";
  if (kind === "outfit")
    return /dài|choàng|dress/i.test(name)
      ? "coat"
      : /sơ mi|vest|khoác/i.test(name)
        ? "jacket"
        : "shirt";
  return kind;
}
export function completeLook(profile: Partial<Look> | undefined): Look {
  return {
    outfit: profile?.outfit ?? null,
    pants: profile?.pants ?? null,
    shoes: profile?.shoes ?? null,
    jewelry: profile?.jewelry ?? null,
    hat: profile?.hat ?? null,
    glasses: profile?.glasses ?? null,
    wings: profile?.wings ?? null,
    backpack: profile?.backpack ?? null,
    pet: profile?.pet ?? null,
  };
}
