import { FISH } from "@/lib/fishing";
export function FishArt({ id, hidden = false }: { id: string; hidden?: boolean }) {
  const fish = FISH.find(f => f.id === id);
  const long = fish?.shape !== "round";
  return <svg viewBox="0 0 160 100" role="img" aria-label={hidden ? "Cá chưa khám phá" : fish?.name} className={`h-full w-full fish-art rarity-${fish?.rarity ?? 1} ${hidden ? "opacity-25 grayscale" : ""}`}>
    <ellipse cx="80" cy="87" rx="42" ry="5" className="fill-foreground/10" />
    <path d="M112 45Q140 20 148 27L141 50L150 74Q132 79 111 59" className="fish-fin" />
    <path d="M54 32Q77 7 100 25L97 39" className="fish-fin" />
    <ellipse cx="77" cy="50" rx={long ? 53 : 46} ry={long ? 24 : 32} className="fish-body" />
    <ellipse cx="72" cy="61" rx="35" ry="12" className="fill-playing-card/40" />
    <path d="M75 49Q94 60 78 73Q65 60 75 49" className="fish-fin" />
    <path d="M82 33Q87 40 82 46M95 38Q100 45 95 51M96 55Q101 62 96 68" className="fish-scale" fill="none" strokeWidth="2" />
    <ellipse cx="46" cy="40" rx="12" ry="14" className="fill-playing-card" /><ellipse cx="43" cy="41" rx="7" ry="10" className="fill-piece-black" /><circle cx="41" cy="36" r="3" className="fill-playing-card" />
    <ellipse cx="39" cy="58" rx="7" ry="3" className="fill-style-cute/70" /><path d="M24 51q6 6 12 0" fill="none" className="stroke-piece-black" strokeWidth="2" />
    {hidden && <text x="80" y="58" textAnchor="middle" className="fill-foreground text-3xl font-bold">?</text>}
  </svg>;
}