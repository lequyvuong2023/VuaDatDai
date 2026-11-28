import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

export type Run = (fn: () => PromiseLike<{ error: unknown; data?: unknown }>, ok?: string) => Promise<unknown>;

export function Btn({ children, onClick, disabled, variant = "primary" }: { children: ReactNode; onClick: () => void; disabled?: boolean; variant?: "primary" | "soft" | "danger" }) {
  const v = { primary: "bg-primary text-primary-foreground", soft: "bg-muted text-foreground border-2", danger: "bg-destructive text-destructive-foreground" }[variant];
  return <Button onClick={onClick} disabled={disabled} className={`h-auto min-h-10 w-full justify-between gap-2 whitespace-normal rounded-lg px-3 py-2 text-sm font-bold ${v}`}>{children}</Button>;
}

export function Card({ title, children }: { title: string; children: ReactNode }) {
  return <section className="min-w-0 border-b pb-4 last:border-b-0"><h2 className="mb-3 text-base font-bold">{title}</h2><div className="space-y-3 text-sm">{children}</div></section>;
}

export function MoneyInput({ value, onChange, placeholder = "Số tiền (VNĐ)" }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return <input inputMode="numeric" className="w-full rounded-xl border-2 bg-card px-3 py-2" placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value.replace(/[^\d-]/g, ""))} />;
}
