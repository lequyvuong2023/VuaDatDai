export function characterDisplayName(raw: string) {
  const short = raw.includes("@") ? raw.split("@")[0] ?? "Người chơi" : raw;
  const name = short.trim();
  return Array.from(name).length > 18 ? `${Array.from(name).slice(0, 17).join("")}…` : name || "Người chơi";
}

export function nameplateOffset(rect: { left: number; top: number; width: number; height: number }, bounds: { left: number; top: number; right: number; bottom: number }) {
  return {
    x: Math.max(bounds.left - rect.left, Math.min(0, bounds.right - rect.left - rect.width)),
    y: Math.max(bounds.top - rect.top, Math.min(0, bounds.bottom - rect.top - rect.height)),
  };
}