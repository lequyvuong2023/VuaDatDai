import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

// Asks phone players to hold the device sideways and offers a full-screen button.
export function LandscapeGuard({ fishing = false }: { fishing?: boolean }) {
  const [portrait, setPortrait] = useState(false);
  const [full, setFull] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(orientation: portrait) and (pointer: coarse) and (max-width: 900px)");
    const sync = () => { setPortrait(mq.matches); setFull(!!document.fullscreenElement); };
    sync();
    mq.addEventListener("change", sync);
    document.addEventListener("fullscreenchange", sync);
    const block = (e: Event) => e.preventDefault();
    document.addEventListener("gesturestart", block);
    document.addEventListener("contextmenu", block);
    return () => { mq.removeEventListener("change", sync); document.removeEventListener("fullscreenchange", sync); document.removeEventListener("gesturestart", block); document.removeEventListener("contextmenu", block); };
  }, []);
  const goFull = async () => {
    try {
      await document.documentElement.requestFullscreen?.();
      const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
      await o.lock?.("landscape").catch(() => undefined);
    } catch { /* Safari on iPhone has no full-screen API for pages */ }
  };
  const canFull = typeof document !== "undefined" && !!document.documentElement.requestFullscreen;
  return (<>
    {canFull && !full && !portrait && (
      <Button variant="secondary" size="sm" onClick={goFull} aria-label="Toàn màn hình" className={`pointer-events-auto absolute ${fishing ? "bottom-14" : "bottom-2"} left-1/2 z-30 h-auto -translate-x-1/2 rounded-full border bg-card/90 px-3 py-1 text-xs font-bold shadow-card`}>⛶ Toàn màn hình</Button>
    )}
    {portrait && (
      <div role="dialog" aria-label="Xoay ngang điện thoại" className="absolute inset-0 z-[100] flex flex-col items-center justify-center gap-4 bg-foreground/90 p-6 text-center text-background">
        <div className="animate-[spin_2.5s_ease-in-out_infinite] text-6xl">📱</div>
        <p className="text-lg font-bold">Xoay ngang điện thoại để chơi</p>
        <p className="text-sm opacity-80">Mẹo iPhone: bấm Chia sẻ → “Thêm vào MH chính” để mở game toàn màn hình, không còn thanh địa chỉ.</p>
        {canFull && <Button onClick={goFull} className="rounded-xl bg-primary px-4 py-2 font-bold text-primary-foreground">⛶ Toàn màn hình</Button>}
      </div>
    )}
  </>);
}
