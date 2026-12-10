import { Fish, Coins, Crown, Archive, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fishSize, type FishCatch } from "@/lib/fishing";
import { fishName, fishRarity } from "@/lib/fishing/art";
import { RARITY_NAMES } from "@/lib/fishing/catalog";
import { vnd } from "@/lib/game";
import { Fish3DView } from "./fish-3d-view";

export function FishingResult({
  fish,
  record,
  price,
  busy,
  onKeep,
  onShow,
  onSell,
}: {
  fish: FishCatch;
  record: number;
  price: number;
  busy: boolean;
  onKeep: () => void;
  onShow: () => void;
  onSell: () => void;
}) {
  return (
    <aside role="dialog" aria-label="Kết quả câu cá" className="fishing-result">
      <h2 className="fishing-result-name">{fishName(fish.fish_id)}</h2>
      <div
        className={`fishing-result-art fishing-rarity-${fishRarity(fish.fish_id).toLowerCase()}`}
      >
        {fish.new_record && (
          <span className="fishing-new">
            <Crown className="size-4" /> MỚI
          </span>
        )}
        <Fish3DView id={fish.fish_id} sizeCm={fishSize(fish)} />
      </div>
      <p className="fishing-result-rarity">{RARITY_NAMES[fishRarity(fish.fish_id)]}</p>
      <div className="fishing-result-price">
        <Coins className="size-5" />
        {vnd(price)}
      </div>
      <dl className="fishing-records">
        <div>
          <dt>Kích thước</dt>
          <dd>{fishSize(fish).toFixed(1)} cm</dd>
        </div>
        <div>
          <dt>Kỷ lục cao nhất</dt>
          <dd>{record.toFixed(1)} cm</dd>
        </div>
      </dl>
      {fish.new_record && <span className="fishing-record-ribbon">KỶ LỤC MỚI!</span>}
      <div className="fishing-result-actions">
        <Button disabled={busy} className="fishing-store-button" onClick={onKeep}>
          <Archive className="size-4" />
          Bảo quản
        </Button>
        <Button disabled={busy} className="fishing-show-button" onClick={onShow}>
          <Share2 className="size-4" />
          Khoe
        </Button>
      </div>
      <Button
        variant="ghost"
        size="sm"
        className="fishing-sell-button"
        disabled={busy}
        onClick={onSell}
      >
        <Fish className="size-3.5" />
        Bán ngay
      </Button>
    </aside>
  );
}
