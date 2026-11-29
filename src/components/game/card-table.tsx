import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { GAME_NAME, HAND_SIZE, classify, beats, findMove, isRed, label, playableCards, rank, suit, type CardGame } from "@/lib/cards";
import { vnd } from "@/lib/game";
import { TURN_MS, turnStart, turnExpired, type TimedGame } from "@/lib/turns";
import { Button } from "@/components/ui/button";

export type TableRow = { id: string; game: string; name: string; stake: number; seats: (string | null)[]; status: string; turn: number; last_play: { seat: number; cards: number[] } | null; passed: number[]; counts: number[]; pot: number; winner: string | null; log: string | null; updated_at: string; sam_caller?: number | null };
type Person = { id: string; username: string; coins: number; outfit: string | null };
type Go = (data: { action: "start" | "play" | "pass" | "leave" | "bao_sam"; tableId: string; cards?: number[] }, ok?: string) => Promise<unknown>;

const OUTFIT_ICON: Record<string, string> = { ao_thun: "👕", ao_ba_ba: "👚", hoodie: "🧥", dong_phuc: "🦺", ao_dai: "👘", vest: "🤵" };
type Pos = "bottom" | "left" | "top" | "right";
const POS: Pos[] = ["bottom", "left", "top", "right"];
const FLY: Record<Pos, [string, string]> = { bottom: ["0", "40vh"], top: ["0", "-30vh"], left: ["-40vw", "0"], right: ["40vw", "0"] };
const SAM_WINDOW_MS = 15_000;

function useNow(ms = 250) { const [n, set] = useState(Date.now()); useEffect(() => { const t = setInterval(() => set(Date.now()), ms); return () => clearInterval(t); }, [ms]); return n; }

function beep(on: boolean, f = 520) {
  if (!on || typeof window === "undefined") return;
  try { const a = new AudioContext(); const o = a.createOscillator(); const g = a.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0.08, a.currentTime); g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + 0.15); o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + 0.16); } catch { /* audio blocked */ }
}

function PlayingCard({ c, size = "md", className = "", style, onClick, ariaPressed }: { c: number; size?: "sm" | "md" | "lg"; className?: string; style?: React.CSSProperties; onClick?: () => void; ariaPressed?: boolean }) {
  const dims = size === "lg" ? "h-24 w-16 text-base" : size === "sm" ? "h-14 w-10 text-xs" : "h-[5.25rem] w-14 text-sm";
  const Tag = onClick ? "button" : "div";
  return (
    <Tag type={onClick ? "button" : undefined} aria-label={label(c)} aria-pressed={ariaPressed} onClick={onClick} style={style}
      className={`relative shrink-0 rounded-lg border border-foreground/15 bg-linear-to-br from-playing-card to-playing-card-shade font-bold shadow-[0_3px_8px_-2px_oklch(0_0_0/0.45)] ${isRed(c) ? "text-piece-red" : "text-piece-black"} ${dims} ${className}`}>
      <span className="absolute left-1 top-0.5 leading-none">{label(c).slice(0, -1)}<br />{label(c).slice(-1)}</span>
      <span className="absolute inset-0 flex items-center justify-center text-2xl">{label(c).slice(-1)}</span>
    </Tag>
  );
}

function Seat({ p, pos, count, active, frac, passed, isMe, playing, winner, samCaller }: { p: Person | undefined; pos: Pos; count: number; active: boolean; frac: number; passed: boolean; isMe: boolean; playing: boolean; winner: boolean; samCaller: boolean }) {
  const R = 30, C = 2 * Math.PI * R;
  const place = { bottom: "bottom-2 left-2", top: "top-2 left-1/2 -translate-x-1/2", left: "left-1 top-1/2 -translate-y-1/2", right: "right-1 top-1/2 -translate-y-1/2" }[pos];
  return (
    <div className={`absolute z-10 flex w-24 flex-col items-center gap-0.5 text-center ${place}`}>
      <div className="relative size-16">
        <svg viewBox="0 0 68 68" className="absolute inset-0 size-full -rotate-90">
          <circle cx="34" cy="34" r={R} className="fill-none stroke-table-wood-dark/60" strokeWidth="4" />
          {active && <circle cx="34" cy="34" r={R} className={`fill-none transition-[stroke-dashoffset] duration-300 ${frac < 0.25 ? "stroke-piece-red" : "stroke-table-gold"}`} strokeWidth="4" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - frac)} />}
        </svg>
        <div className={`absolute inset-1.5 flex items-center justify-center rounded-full border-2 border-table-gold bg-linear-to-br from-table-wood to-table-wood-dark text-2xl ${active ? "shadow-[0_0_14px_var(--table-gold)]" : ""}`}>
          {p ? (p.coins < 0 ? "🤖" : OUTFIT_ICON[p.outfit ?? ""] ?? "🧑") : "💺"}
        </div>
        {playing && p && !isMe && (
          <span className={`absolute -right-2 -top-1 flex items-center gap-0.5 rounded-md border border-table-gold bg-felt-deep px-1 text-[10px] font-bold text-game-felt-foreground ${count === 1 ? "animate-pulse border-piece-red bg-piece-red" : ""}`}>🂠 {count}</span>
        )}
        {winner && <span className="absolute -left-2 -top-1 text-lg">🏆</span>}
        {samCaller && <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-sm bg-piece-red px-1 text-[9px] font-black text-game-felt-foreground">SÂM</span>}
      </div>
      <div className="w-full rounded-md bg-felt-deep/85 px-1 py-0.5 text-game-felt-foreground">
        <p className="truncate text-[11px] font-bold">{p ? `${p.username}${isMe ? " (bạn)" : ""}` : "Ghế trống"}</p>
        <p className="truncate text-[10px] text-table-gold">{p ? (p.coins >= 0 ? vnd(Number(p.coins)) : "NPC") : "NPC vào sau 5s"}{passed ? " · bỏ" : ""}</p>
      </div>
    </div>
  );
}

const RULES = [
  "Mỗi người 10 lá, 2–4 người. So bài chỉ theo số (3 nhỏ nhất, 2 lớn nhất), không xét chất.",
  "Bộ hợp lệ: lá lẻ, đôi, sám (3 lá), tứ quý, sảnh từ 3 lá liên tiếp (không có 2). Chặn bằng bộ cùng loại, cùng số lá, lớn hơn.",
  "Tứ quý chặt được heo (lá 2).",
  "Báo Sâm: trong 15 giây đầu ván, trước khi ai đánh. Người báo được đi trước; nếu đánh hết bài mà không ai chặn được thì thắng cả bàn, bị chặn 1 lần là thua, người chặn ăn cả tiền bàn.",
  "Còn 1 lá phải 'báo 1 lá' — game tự báo cho cả bàn.",
  "Mỗi lượt có 45 giây; hết giờ bị bỏ lượt. Người hết bài trước ăn cả tiền bàn, nộp 10% thuế phần thắng cho kho bạc.",
];

export function CardTable({ table, me, cards, person, go, onExit }: { table: TableRow; me: string; cards: number[]; person: (id: string | null) => Person | undefined; go: Go; onExit: () => void }) {
  const now = useNow();
  const game = table.game as CardGame;
  const mySeat = table.seats.indexOf(me);
  const base = mySeat >= 0 ? mySeat : 0;
  const posOf = (i: number): Pos => POS[(i - base + 4) % 4] ?? "bottom";
  const playing = table.status === "playing";
  const myTurn = playing && table.turn === mySeat;
  const start = turnStart(table.updated_at);
  const frac = Math.max(0, Math.min(1, 1 - (now - start) / TURN_MS[game as TimedGame]));
  const last = table.last_play;
  const prev = last ? classify(last.cards) : null;

  const [pick, setPick] = useState<number[]>([]);
  const [bySuit, setBySuit] = useState(false);
  const [sound, setSound] = useState(true);
  const [rules, setRules] = useState(false);
  const [samDismissed, setSamDismissed] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ text: string; key: number } | null>(null);
  const [summary, setSummary] = useState<{ winner: string | null; pot: number; seats: (string | null)[]; log: string | null } | null>(null);
  useEffect(() => { setPick([]); }, [table.turn, table.updated_at]);

  // Event banners and end-of-hand summary, detected from table changes.
  const prevRef = useRef<TableRow | null>(null);
  useEffect(() => {
    const p = prevRef.current; prevRef.current = table;
    if (!p || p.id !== table.id) return;
    const show = (text: string) => setBanner({ text, key: Date.now() });
    if (table.sam_caller != null && p.sam_caller == null) { show("BÁO SÂM!"); beep(sound, 880); }
    const lp = table.last_play, pl = p.last_play;
    if (lp && JSON.stringify(lp) !== JSON.stringify(pl)) {
      beep(sound, 440);
      const k = classify(lp.cards);
      const pk = pl ? classify(pl.cards) : null;
      if (k?.type === "quad") show(pk && rank(pk.top) === 12 ? "CHẶT HEO!" : "TỨ QUÝ!");
    }
    table.counts.forEach((c, i) => { if (table.status === "playing" && c === 1 && p.counts[i] !== 1) show("BÁO 1 LÁ!"); });
    if (p.status === "playing" && table.status === "waiting") {
      setSummary({ winner: table.winner, pot: p.pot, seats: p.seats, log: table.log });
      beep(sound, 660);
    }
  }, [table, sound]);
  useEffect(() => { if (!banner) return; const t = setTimeout(() => setBanner(null), 2200); return () => clearTimeout(t); }, [banner]);

  const hand = useMemo(() => [...cards].sort((a, b) => bySuit ? suit(a) - suit(b) || a - b : a - b), [cards, bySuit]);
  const playable = useMemo(() => (myTurn ? playableCards(cards, prev, game) : null), [myTurn, cards, prev, game]);
  const pickCombo = pick.length ? classify(pick) : null;
  const pickOk = !!pickCombo && beats(prev, pickCombo, game);

  const samOpen = game === "sam" && playing && mySeat >= 0 && !last && table.sam_caller == null && samDismissed !== table.updated_at
    && table.counts.every((c, i) => !table.seats[i] || c === HAND_SIZE.sam) && now - start < SAM_WINDOW_MS;

  const n = hand.length;
  const overlap = `min(0px, calc((100vw - 1.5rem - ${n} * 3.5rem) / ${Math.max(1, n - 1)}))`;

  const body = (
    <div className="fixed inset-0 z-[60] flex h-dvh w-full flex-col overflow-hidden bg-linear-to-b from-table-wood-dark to-felt-deep text-game-felt-foreground">
      {/* toolbar */}
      <div className="flex shrink-0 items-center justify-between gap-2 px-3 pt-2">
        <button type="button" onClick={onExit} className="rounded-full border border-table-gold/60 bg-felt-deep px-3 py-1.5 text-xs font-bold">← Thoát</button>
        <p className="min-w-0 truncate text-xs text-table-gold">{table.name}</p>
        <div className="flex gap-1.5">
          <button type="button" aria-label={sound ? "Tắt âm thanh" : "Bật âm thanh"} onClick={() => setSound((s) => !s)} className="flex size-8 items-center justify-center rounded-full border border-table-gold/60 bg-felt-deep">{sound ? "🔊" : "🔇"}</button>
          <button type="button" aria-label="Hướng dẫn luật" onClick={() => setRules(true)} className="flex size-8 items-center justify-center rounded-full border border-table-gold/60 bg-felt-deep font-bold">?</button>
        </div>
      </div>

      {/* table */}
      <div className="relative min-h-0 flex-1 px-2 py-2">
        <div className="absolute inset-x-3 inset-y-6 rounded-[45%/40%] bg-linear-to-br from-table-wood to-table-wood-dark p-3 shadow-[0_20px_40px_-10px_oklch(0_0_0/0.7)]">
          <div className="relative size-full rounded-[45%/40%] border-2 border-table-gold/70 bg-[radial-gradient(ellipse_at_center,var(--felt-glow)_0%,var(--game-felt)_45%,var(--felt-deep)_100%)] shadow-[inset_0_0_30px_oklch(0_0_0/0.5)]">
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center opacity-25">
              <p className="font-serif text-3xl font-black tracking-[0.3em] text-table-gold">{GAME_NAME[game].toUpperCase()}</p>
              <p className="text-xs">Cược {vnd(table.stake)}{playing ? ` · Bàn ${vnd(table.pot)}` : ""}</p>
            </div>
            {/* center play */}
            <div className="absolute inset-0 flex items-center justify-center">
              {playing && last ? (
                <div key={JSON.stringify(last)} className="flex flex-col items-center gap-1">
                  <div className="flex">
                    {last.cards.map((c, i) => {
                      const [fx, fy] = FLY[posOf(last.seat)];
                      const r = (i - (last.cards.length - 1) / 2) * 6;
                      return <PlayingCard key={c} c={c} size="lg" className={`animate-card-fly ${i ? "-ml-8" : ""}`} style={{ ["--fx" as string]: fx, ["--fy" as string]: fy, ["--r" as string]: `${r}deg`, animationDelay: `${i * 40}ms` }} />;
                    })}
                  </div>
                  <p className="rounded-full bg-felt-deep/80 px-2 text-[11px]">{person(table.seats[last.seat] ?? null)?.username}</p>
                </div>
              ) : !playing ? (
                mySeat >= 0 ? <Button type="button" disabled={table.seats.filter(Boolean).length < 2} onClick={() => go({ action: "start", tableId: table.id }, "Chia bài!")} className="h-auto rounded-full bg-linear-to-b from-table-gold to-piece-gold px-6 py-3 text-base font-black text-table-wood-dark shadow-[0_0_20px_var(--table-gold)] disabled:opacity-50">CHIA BÀI</Button>
                  : <p className="text-sm">Đang chờ ván mới</p>
              ) : <p className="rounded-full bg-felt-deep/70 px-3 py-1 text-xs">{table.sam_caller != null ? "Đang đánh Sâm…" : "Vòng mới — đi đầu đánh bất kỳ"}</p>}
            </div>
            {banner && <div key={banner.key} className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
              <p className="animate-banner-glow rounded-2xl border-2 border-table-gold bg-piece-red/90 px-6 py-2 text-3xl font-black tracking-wider text-game-felt-foreground shadow-[0_0_30px_var(--table-gold)]">{banner.text}</p>
            </div>}
          </div>
        </div>
        {table.seats.map((s, i) => (
          <Seat key={i} p={person(s)} pos={posOf(i)} count={table.counts[i] ?? 0} active={playing && table.turn === i} frac={frac}
            passed={table.passed.includes(i)} isMe={s === me} playing={playing} winner={!playing && !!s && table.winner === s} samCaller={table.sam_caller === i} />
        ))}
      </div>

      {/* actions */}
      {playing && mySeat >= 0 && (
        <div className="grid shrink-0 grid-cols-4 gap-1.5 px-2 pb-2">
          <button type="button" disabled={!myTurn || !last} onClick={() => go({ action: "pass", tableId: table.id })} className="rounded-xl bg-piece-red py-2.5 text-xs font-bold text-game-felt-foreground disabled:opacity-40">Bỏ lượt</button>
          <button type="button" onClick={() => setBySuit((v) => !v)} className="rounded-xl bg-piece-blue py-2.5 text-xs font-bold text-game-felt-foreground">Xếp bài</button>
          <button type="button" disabled={!myTurn} onClick={() => { const m = findMove(cards, prev, game); if (m) setPick(m); else setPick([]); }} className="rounded-xl bg-piece-gold py-2.5 text-xs font-bold text-table-wood-dark disabled:opacity-40">Gợi ý</button>
          <button type="button" disabled={!myTurn || !pickOk} onClick={async () => { if (turnExpired(game as TimedGame, start)) return; if (await go({ action: "play", tableId: table.id, cards: pick })) setPick([]); }}
            className={`rounded-xl py-2.5 text-xs font-black disabled:opacity-40 ${pickOk && myTurn ? "bg-linear-to-b from-table-gold to-piece-green text-table-wood-dark shadow-[0_0_14px_var(--table-gold)]" : "bg-piece-green text-game-felt-foreground"}`}>{myTurn ? "Đánh bài" : "Chờ lượt"}</button>
        </div>
      )}

      {/* hand */}
      {mySeat >= 0 && n > 0 && (
        <div className="flex shrink-0 justify-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-4">
          {hand.map((c, i) => {
            const on = pick.includes(c);
            const dim = playable && !playable.has(c) && !on;
            const lit = playable?.has(c);
            const r = (i - (n - 1) / 2) * 2.5;
            return <PlayingCard key={c} c={c} ariaPressed={on} onClick={() => setPick((x) => x.includes(c) ? x.filter((y) => y !== c) : [...x, c])}
              style={{ marginLeft: i ? overlap : 0, transform: `rotate(${r}deg) translateY(${Math.abs(r) * 0.8}px)`, zIndex: i }}
              className={`transition-all duration-200 ${on ? "!-translate-y-4 ring-2 ring-table-gold shadow-[0_0_14px_var(--table-gold)]" : ""} ${dim ? "brightness-75 saturate-50" : ""} ${lit && !on ? "ring-1 ring-table-gold/60" : ""}`} />;
          })}
        </div>
      )}

      {/* Báo Sâm popup */}
      {samOpen && (
        <div className="absolute inset-x-4 top-1/3 z-30 mx-auto max-w-xs rounded-2xl border-2 border-table-gold bg-felt-deep/95 p-4 text-center shadow-[0_0_30px_var(--table-gold)]">
          <p className="text-lg font-black text-table-gold">Báo Sâm?</p>
          <p className="mb-3 text-xs">Còn {Math.max(0, Math.ceil((start + SAM_WINDOW_MS - now) / 1000))} giây. Bị chặn một lần là thua cả bàn.</p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => go({ action: "bao_sam", tableId: table.id })} className="rounded-xl bg-piece-red py-2 font-black">BÁO SÂM</button>
            <button type="button" onClick={() => setSamDismissed(table.updated_at)} className="rounded-xl bg-table-wood py-2 font-bold">Không Sâm</button>
          </div>
        </div>
      )}

      {/* end-of-hand summary */}
      {summary && !playing && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-table-wood-dark/70 p-4">
          <div className="w-full max-w-sm rounded-2xl border-2 border-table-gold bg-felt-deep p-4 shadow-[0_0_40px_var(--table-gold)]">
            <p className="text-center text-xl font-black text-table-gold">KẾT THÚC VÁN</p>
            <p className="mb-3 text-center text-xs">{summary.log} · Tiền lãi trước thuế; thực nhận theo bậc thuế ngày.</p>
            <div className="space-y-1.5">
              {summary.seats.map((s, i) => s && (
                <div key={i} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg bg-table-wood-dark/60 px-3 py-1.5 text-sm">
                  <span className="truncate">{summary.winner === s ? "🏆 " : ""}{person(s)?.username ?? "?"}{s === me ? " (bạn)" : ""}</span>
                  <b className={summary.winner === s ? "text-table-gold" : "text-piece-red"}>{summary.winner === s ? `+${vnd(Math.max(0, summary.pot - table.stake))}` : `-${vnd(table.stake)}`}</b>
                </div>
              ))}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => { setSummary(null); void go({ action: "start", tableId: table.id }, "Chia bài!"); }} className="rounded-xl bg-linear-to-b from-table-gold to-piece-gold py-2.5 font-black text-table-wood-dark">Chơi tiếp</button>
              <button type="button" onClick={() => { setSummary(null); onExit(); }} className="rounded-xl bg-table-wood py-2.5 font-bold">Thoát</button>
            </div>
          </div>
        </div>
      )}

      {/* rules */}
      {rules && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-table-wood-dark/70 p-4" onClick={() => setRules(false)}>
          <div role="dialog" aria-label="Luật chơi" onClick={(e) => e.stopPropagation()} className="max-h-full w-full max-w-sm overflow-y-auto rounded-2xl border-2 border-table-gold bg-felt-deep p-4">
            <div className="mb-2 flex items-center justify-between"><p className="font-black text-table-gold">Luật {GAME_NAME[game]}</p><button type="button" aria-label="Đóng luật" onClick={() => setRules(false)} className="flex size-8 items-center justify-center rounded-full bg-teal text-teal-foreground">✕</button></div>
            <ul className="list-disc space-y-1.5 pl-4 text-sm">{(game === "sam" ? RULES : ["Mỗi người 13 lá. Miền Bắc: chặn lá đơn phải cùng chất, đôi cùng màu, sảnh cùng chất.", "Tứ quý hoặc 3 đôi thông chặt heo.", "Mỗi lượt 45 giây; hết giờ bị bỏ lượt. Người hết bài trước ăn cả bàn."]).map((r) => <li key={r}>{r}</li>)}</ul>
          </div>
        </div>
      )}
    </div>
  );
  return typeof document === "undefined" ? body : createPortal(body, document.body);
}
