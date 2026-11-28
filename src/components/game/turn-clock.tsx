import { useEffect, useState } from "react";
import { Timer } from "lucide-react";
import { TURN_MS, turnLeft, type TimedGame } from "@/lib/turns";

export function TurnClock({ game, start, name, mine }: { game: TimedGame; start: number; name: string; mine: boolean }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(id); }, []);
  const left = turnLeft(game, start, now);
  return <div role="timer" aria-label="Thời gian lượt chơi" className={`space-y-2 rounded-lg border p-3 ${left <= 10 ? "border-destructive bg-destructive/10" : "border-primary/30 bg-secondary"}`}>
    <div className="flex min-w-0 items-center gap-2"><Timer className="size-4 shrink-0" /><span className="min-w-0 flex-1 truncate text-sm font-bold">{mine ? "Lượt của bạn" : name}</span><b className={`text-lg tabular-nums ${left <= 10 ? "text-destructive" : "text-primary"}`}>{left}s</b></div>
    <progress aria-label="Thời gian còn lại" max={TURN_MS[game] / 1000} value={left} className="turn-progress h-1.5 w-full" />
  </div>;
}