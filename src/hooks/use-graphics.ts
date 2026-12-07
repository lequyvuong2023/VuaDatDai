import { useEffect, useSyncExternalStore } from "react";
import { GRAPHICS, GRAPHICS_KEY, graphicsQuality, type GraphicsQuality } from "@/lib/graphics";

let quality: GraphicsQuality = "high";
const listeners = new Set<() => void>();
const notify = () => listeners.forEach(fn => fn());
function subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
export function setGraphicsQuality(value: GraphicsQuality) {
  quality = value;
  try { localStorage.setItem(GRAPHICS_KEY, value); } catch { /* Storage can be disabled. */ }
  notify();
}
export function useGraphics() {
  const value = useSyncExternalStore(subscribe, () => quality, () => "high" as GraphicsQuality);
  useEffect(() => {
    try { const next = graphicsQuality(localStorage.getItem(GRAPHICS_KEY)); if (quality !== next) { quality = next; notify(); } } catch { /* Keep the default. */ }
    const sync = (event: StorageEvent) => { if (event.key === GRAPHICS_KEY) { quality = graphicsQuality(event.newValue); notify(); } };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  return { quality: value, settings: GRAPHICS[value], setQuality: setGraphicsQuality };
}