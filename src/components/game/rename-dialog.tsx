import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Pencil, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogPortal, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { supabase } from "@/integrations/supabase/client";
import { renameValidation } from "@/lib/rename";

export function RenameDialog({ id, current, coins, onClose }: { id: string; current: string; coins: number; onClose: () => void }) {
  const qc = useQueryClient();
  const [raw, setRaw] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const inFlight = useRef(false);
  const checked = renameValidation(raw, current, coins);
  const money = (value: number) => `${value.toLocaleString("vi-VN")} VND`;
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (inFlight.current || checked.error) return;
    inFlight.current = true; setBusy(true); setFailure(null);
    try {
      const { data, error } = await supabase.rpc("rename_character", { _name: checked.name, _expected: current });
      if (error) throw error;
      const row = data as { username: string; coins: number };
      await qc.cancelQueries({ queryKey: ["profiles"] });
      qc.setQueryData<{ id: string; username: string; coins: number }[]>(["profiles"], (old) => old?.map((p) => p.id === id ? { ...p, username: row.username, coins: row.coins } : p));
      void qc.invalidateQueries({ queryKey: ["profiles"] });
      void qc.invalidateQueries({ queryKey: ["gambleRank"] });
      void qc.invalidateQueries({ queryKey: ["treasury"] });
      toast.success("Đổi tên thành công, đã trừ 5.000.000 VND");
      onClose();
    } catch (error) {
      setFailure((error as { message?: string }).message ?? "Không thể đổi tên, vui lòng thử lại");
    } finally { inFlight.current = false; setBusy(false); }
  }
  return <Dialog open onOpenChange={(open) => { if (!open && !inFlight.current) onClose(); }}>
    <DialogPortal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-foreground/30 backdrop-blur-[2px]" />
      <DialogPrimitive.Content onKeyDown={(e) => e.stopPropagation()} className="fixed left-1/2 top-1/2 z-50 w-[calc(100%_-_1rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-lg border bg-card p-4 shadow-card">
        <div className="mb-4 flex items-center justify-between gap-2">
          <DialogTitle className="flex items-center gap-2"><Pencil className="size-4" />Đổi tên nhân vật</DialogTitle>
          <Button type="button" size="icon" disabled={busy} onClick={onClose} aria-label="Đóng đổi tên" className="shrink-0 rounded-full bg-teal text-teal-foreground"><X /></Button>
        </div>
        <DialogDescription className="mb-3 break-words">Tên hiện tại: <b className="text-foreground">{current}</b></DialogDescription>
        <form onSubmit={submit} className="space-y-3">
          <label className="block space-y-1 text-sm font-bold">Tên mới
            <Input autoFocus value={raw} disabled={busy} maxLength={36} onChange={(e) => { setRaw(e.target.value); setFailure(null); }} onBlur={() => setRaw((v) => v.trim())} placeholder="Tên mới (2–18 ký tự)" autoComplete="off" aria-invalid={!!raw && !!checked.error} />
          </label>
          <p className="text-sm font-bold">Phí đổi tên: 5.000.000 VND</p>
          <p className="text-sm text-muted-foreground">Số dư hiện tại: <b>{money(coins)}</b></p>
          {(failure || (raw && checked.error) || coins < 5_000_000) && <p role="alert" className="text-sm text-destructive">{failure ?? (coins < 5_000_000 ? "Không đủ 5.000.000 VND để đổi tên" : checked.error)}</p>}
          <Button type="submit" className="w-full touch-manipulation" disabled={busy || !!checked.error}><Pencil />{busy ? "Đang lưu…" : "Xác nhận đổi tên"}</Button>
        </form>
      </DialogPrimitive.Content>
    </DialogPortal>
  </Dialog>;
}