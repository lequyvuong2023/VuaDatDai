import { useState } from "react";
import { Button } from "@/components/ui/button";
import { CardsPanel } from "./cards-panel";
import { BoardsPanel } from "./boards-panel";
import { MiniGames } from "./minigames";

type Mode = "cards" | "boards" | "taixiu" | "horse" | "stock";
const MODES: [Mode, string, string][] = [["cards", "🃏 Bài", "Tiến lên, Sâm lốc"], ["boards", "♟️ Cờ", "Cờ tướng, cá ngựa"], ["taixiu", "🎲 Tài xỉu", "Ván chung 60 giây"], ["horse", "🐎 Đua ngựa", "Ván chung 90 giây"], ["stock", "📈 Cổ phiếu", "Giá cập nhật liên tục"]];

// Lobby of all games. Leaving a game unmounts it, which clears its timers and live listeners.
export function GameHub({ me, profiles }: { me: string; profiles: { id: string; username: string; coins: number; outfit: string | null }[] }) {
  const [mode, setMode] = useState<Mode | null>(null);
  if (!mode) return (
    <div className="grid grid-cols-2 gap-2">
      {MODES.map(([key, name, desc]) => (
        <Button key={key} variant="outline" onClick={() => setMode(key)} className="h-auto flex-col items-start gap-0.5 whitespace-normal rounded-xl border-2 p-3 text-left">
          <span className="text-base font-bold">{name}</span><span className="text-xs font-normal text-muted-foreground">{desc}</span>
        </Button>
      ))}
    </div>
  );
  const current = MODES.find((m) => m[0] === mode);
  return <div className="min-w-0 space-y-4">
    <div className="flex items-center justify-between gap-2 border-b pb-3">
      <Button variant="ghost" onClick={() => setMode(null)} className="h-9 px-2 text-xs font-bold">← Sảnh trò chơi</Button>
      <span className="text-sm font-bold">{current?.[1]}</span>
    </div>
    {mode === "cards" && <CardsPanel me={me} profiles={profiles} />}
    {mode === "boards" && <BoardsPanel me={me} profiles={profiles} />}
    {(mode === "taixiu" || mode === "horse" || mode === "stock") && <MiniGames game={mode} profiles={profiles} />}
  </div>;
}
