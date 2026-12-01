import { useEffect, useRef, useState, type ReactNode } from "react";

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

/** Bowl + three dice. When the result is ready the player drags the bowl away ("nặn bát") to peek and reveal. */
export function DiceBowl({ phase, dice, face, covered = false, onOpen }: { phase: "bet" | "roll" | "show"; dice: number[]; face?: (n: number) => ReactNode; covered?:boolean; onOpen?:()=>void }) {
  const [off,setOff]=useState({x:0,y:0});
  const drag=useRef<{x:number;y:number;id:number}|null>(null);
  const [dragging,setDragging]=useState(false);
  const canOpen=phase==="show"&&covered&&!!onOpen;
  useEffect(()=>{if(covered)setOff({x:0,y:0});},[covered]);
  const showLid=phase==="bet"||covered;
  const end=()=>{if(!drag.current)return;drag.current=null;setDragging(false);if(Math.hypot(off.x,off.y)>70)onOpen?.();else setOff({x:0,y:0});};
  return (
    <div className="relative flex h-32 touch-none select-none items-center justify-center gap-3 overflow-hidden rounded-xl bg-linear-to-b from-game-felt to-game-felt/70">
      {[0, 1, 2].map((i) => <Die key={i} value={dice[i] ?? 1} rolling={phase === "roll" || !dice.length} face={face} delay={i * 120} />)}
      {showLid && <div aria-label="Mở bát" role="button" tabIndex={canOpen?0:-1}
        onKeyDown={(e)=>{if(canOpen&&(e.key==="Enter"||e.key===" "))onOpen?.();}}
        onPointerDown={(e)=>{if(!canOpen)return;e.currentTarget.setPointerCapture(e.pointerId);drag.current={x:e.clientX-off.x,y:e.clientY-off.y,id:e.pointerId};setDragging(true);}}
        onPointerMove={(e)=>{if(drag.current?.id!==e.pointerId)return;setOff({x:e.clientX-drag.current.x,y:e.clientY-drag.current.y});}}
        onPointerUp={end} onPointerCancel={end}
        className={`absolute inset-0 flex items-center justify-center ${canOpen?"cursor-grab active:cursor-grabbing":""}`}>
        <span style={{transform:`translate(${off.x}px,${off.y}px)`}} className={`relative flex size-28 items-center justify-center rounded-full border-4 border-playing-card-shade bg-[radial-gradient(circle_at_35%_30%,var(--playing-card),var(--playing-card-shade))] text-foreground shadow-card ${dragging?"":"transition-transform duration-200"} ${phase==="roll"?"animate-pulse":""}`}>
          <span className="flex size-16 items-center justify-center rounded-full border-2 border-playing-card-shade/70 text-center whitespace-pre-line text-[10px] font-bold leading-tight">{phase==="show"?"KÉO ĐỂ\nNẶN BÁT":phase==="roll"?"ĐANG LẮC":"ĐẶT CƯỢC"}</span>
        </span>
      </div>}
    </div>
  );
}
