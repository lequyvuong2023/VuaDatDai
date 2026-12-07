import { Monitor, Battery } from "lucide-react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useGraphics } from "@/hooks/use-graphics";

export function GraphicsSettings() {
  const { quality, setQuality } = useGraphics();
  return <div className="flex items-center justify-between gap-2 border-t pt-2">
    <span className="text-xs font-bold">Đồ họa</span>
    <ToggleGroup type="single" value={quality} onValueChange={v => { if (v === "high" || v === "battery") setQuality(v); }} aria-label="Chất lượng đồ họa" className="gap-1">
      <ToggleGroupItem value="high" aria-label="Đồ họa cao" className="h-8 gap-1 px-2 text-xs"><Monitor className="size-3.5" />Cao</ToggleGroupItem>
      <ToggleGroupItem value="battery" aria-label="Đồ họa tiết kiệm" className="h-8 gap-1 px-2 text-xs"><Battery className="size-3.5" />Tiết kiệm</ToggleGroupItem>
    </ToggleGroup>
  </div>;
}