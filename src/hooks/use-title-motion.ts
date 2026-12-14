import { useEffect, useSyncExternalStore } from "react";
let enabled = false;
let initialized = false;
const listeners = new Set<() => void>();
function subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
export function setTitleMotion(value: boolean) {
  enabled = value;
  document.documentElement.dataset["titleMotion"] = value ? "on" : "off";
  listeners.forEach(fn => fn());
}
export function useTitleMotion() {
  const playing = useSyncExternalStore(subscribe, () => enabled, () => false);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!initialized) { initialized = true; setTitleMotion(!media.matches); }
    const reduce = () => { if (media.matches) setTitleMotion(false); };
    media.addEventListener("change",reduce);
    return () => media.removeEventListener("change",reduce);
  }, []);
  return { playing, setPlaying: setTitleMotion };
}
