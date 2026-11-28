import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { joystickVector, touchMove } from "@/lib/movement";
export function Joystick() {
  const stick = useRef<HTMLSpanElement>(null), pointer = useRef<number | null>(null);
  const reset = () => { pointer.current = null; touchMove.forward = 0; touchMove.strafe = 0; if (stick.current) stick.current.style.transform = 'translate(0px, 0px)'; };
  useEffect(() => { window.addEventListener('blur', reset); return () => { reset(); window.removeEventListener('blur', reset); }; }, []);
  return <Button aria-label="Di chuyển nhân vật" title="Di chuyển nhân vật" variant="ghost" className="absolute bottom-[max(3.5rem,env(safe-area-inset-bottom))] left-4 z-10 size-28 touch-none select-none rounded-full border-2 border-card bg-card/50 p-0 shadow-sm hover:bg-card/60"
    onPointerDown={e => { if (pointer.current !== null) return; pointer.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); const r = e.currentTarget.getBoundingClientRect(); const v = joystickVector(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2, 38); Object.assign(touchMove, v); }}
    onPointerMove={e => { if (pointer.current !== e.pointerId) return; const r = e.currentTarget.getBoundingClientRect(); const v = joystickVector(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2, 38); Object.assign(touchMove, v); if (stick.current) stick.current.style.transform = `translate(${v.strafe * 32}px, ${-v.forward * 32}px)`; }}
    onPointerUp={e => { if (pointer.current === e.pointerId) reset(); }} onPointerCancel={reset} onLostPointerCapture={reset}>
    <span className="absolute top-2 text-xs text-foreground/60">▲</span><span className="absolute bottom-2 text-xs text-foreground/60">▼</span><span className="absolute left-2 text-xs text-foreground/60">◀</span><span className="absolute right-2 text-xs text-foreground/60">▶</span><span ref={stick} className="size-14 rounded-full border-2 border-card bg-teal shadow-tile" />
  </Button>;
}