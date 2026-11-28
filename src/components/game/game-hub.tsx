import { useState } from "react";
import { Button } from "@/components/ui/button";
import { CardsPanel } from "./cards-panel";
import { BoardsPanel } from "./boards-panel";
import { MiniGames } from "./minigames";

type Mode = "cards" | "boards" | "taixiu" | "horse" | "stock";
const MODES: [Mode, string][] = [["cards", "🃏 Bài"], ["boards", "♟️ Cờ"], ["taixiu", "🎲 Tài xỉu"], ["horse", "🐎 Đua ngựa"], ["stock", "📈 Cổ phiếu"]];
export function GameHub({ me, profiles }: { me: string; profiles: { id: string; username: string; coins: number; outfit: string | null }[] }) {
  const [mode, setMode] = useState<Mode>("cards");
  return <div className="min-w-0 space-y-4">
    <div role="tablist" aria-label="Chọn trò chơi" className="grid grid-cols-3 gap-1 border-b pb-3">
      {MODES.map(([key, name]) => <Button key={key} role="tab" aria-selected={mode === key} variant={mode === key ? "default" : "ghost"} onClick={() => setMode(key)} className="min-w-0 rounded-lg px-1 text-xs">{name}</Button>)}
    </div>
    {mode === "cards" && <CardsPanel me={me} profiles={profiles} />}
    {mode === "boards" && <BoardsPanel me={me} profiles={profiles} />}
    {(mode === "taixiu" || mode === "horse" || mode === "stock") && <MiniGames game={mode} profiles={profiles} />}
  </div>;
}