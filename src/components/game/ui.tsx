import type { ReactNode } from "react";

export type Run = (fn: () => PromiseLike<{ error: unknown; data?: unknown }>, ok?: string) => Promise<unknown>;

export function Btn({ children, onClick, disabled, variant = "primary" }: { children: ReactNode; onClick: () => void; disabled?: boolean; variant?: "primary" | "soft" | "danger" }) {
  const v = { primary: "bg-primary text-primary-foreground", soft: "bg-muted text-foreground border-2", danger: "bg-destructive text-destructive-foreground" }[variant];
  return <button onClick={onClick} disabled={disabled} className={`flex w-full items-center justify-between gap-2 rounded-xl px-4 py-2.5 text-sm font-bold shadow-tile transition active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40 ${v}`}>{children}</button>;
}

export function Card({ title, children }: { title: string; children: ReactNode }) {
  return <section className="rounded-2xl border-2 bg-background p-3"><h2 className="mb-2 text-lg font-bold">{title}</h2><div className="space-y-2 text-sm">{children}</div></section>;
}

export function MoneyInput({ value, onChange, placeholder = "Số tiền (VNĐ)" }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return <input inputMode="numeric" className="w-full rounded-xl border-2 bg-card px-3 py-2" placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value.replace(/[^\d-]/g, ""))} />;
}
