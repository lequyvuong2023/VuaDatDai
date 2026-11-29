import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

// Face index 1..6 -> rotation that brings that face to the front.
const ROT: Record<number, string> = {
  1: "rotateX(0deg) rotateY(0deg)", 2: "rotateX(0deg) rotateY(-90deg)", 3: "rotateX(-90deg) rotateY(0deg)",
  4: "rotateX(90deg) rotateY(0deg)", 5: "rotateX(0deg) rotateY(90deg)", 6: "rotateX(0deg) rotateY(180deg)",
};
const PLACE = ["", "translateZ(var(--h))", "rotateY(90deg) translateZ(var(--h))", "rotateX(90deg) translateZ(var(--h))",
  "rotateX(-90deg) translateZ(var(--h))", "rotateY(-90deg) translateZ(var(--h))", "rotateY(180deg) translateZ(var(--h))"];
const PIPS: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

function Pips({ n }: { n: number }) {
  return <div className="grid size-full grid-cols-3 grid-rows-3 p-1.5">{Array.from({ length: 9 }, (_, i) =>
    <span key={i} className="flex items-center justify-center">{PIPS[n]?.includes(i) && <span className={`block size-2 rounded-full ${n === 1 || n === 4 ? "bg-piece-red" : "bg-foreground"}`} />}</span>)}</div>;
}

/** One 3D die. rolling = tumbling animation; otherwise settles on `value` (1..6). */
export function Die({ value, rolling, face, delay = 0 }: { value: number; rolling: boolean; face?: ((n: number) => ReactNode) | undefined; delay?: number }) {
  return (
    <div className="size-14 [perspective:400px]" style={{ ["--h" as string]: "1.75rem" }}>
      <div className={`relative size-full [transform-style:preserve-3d] ${rolling ? "animate-dice-roll" : "transition-transform duration-1000 ease-out"}`}
        style={{ transform: rolling ? undefined : ROT[value] ?? ROT[1], animationDelay: `${delay}ms` }}>
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <div key={n} className="absolute inset-0 flex items-center justify-center rounded-lg border border-foreground/10 bg-linear-to-br from-playing-card to-playing-card-shade text-3xl shadow-inner [backface-visibility:hidden]"
            style={{ transform: PLACE[n] }}>{face ? face(n) : <Pips n={n} />}</div>
        ))}
      </div>
    </div>
  );
}

/** Bowl + three dice: bowl covers during betting, dice tumble while shaking, then land on the result. */
export function DiceBowl({ phase, dice, face, covered = false, onOpen }: { phase: "bet" | "roll" | "show"; dice: number[]; face?: (n: number) => ReactNode; covered?:boolean; onOpen?:()=>void }) {
  return (
    <div className="relative flex h-24 items-center justify-center gap-3 overflow-hidden rounded-xl bg-linear-to-b from-game-felt to-game-felt/70">
      {[0, 1, 2].map((i) => <Die key={i} value={dice[i] ?? 1} rolling={phase === "roll" || !dice.length} face={face} delay={i * 120} />)}
      {(phase === "bet" || covered) && <Button aria-label="Mở bát" disabled={phase!=="show" || !onOpen} variant="ghost" onClick={onOpen} className={`absolute inset-0 h-full w-full rounded-xl bg-game-felt p-0 opacity-100 disabled:opacity-100 ${phase==="roll"?"animate-pulse":""}`}><span className="relative flex h-20 w-36 items-center justify-center rounded-t-[70%] rounded-b-[30%] border-4 border-playing-card-shade bg-linear-to-b from-playing-card to-playing-card-shade text-foreground shadow-card"><span className="text-xs font-bold">{phase==="show"?"MỞ BÁT":phase==="roll"?"ĐANG LẮC":"ĐẶT CƯỢC"}</span></span></Button>}
    </div>
  );
}
