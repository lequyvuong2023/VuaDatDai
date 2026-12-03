import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useGameData } from "@/hooks/use-game-data";
import { AdminPanel } from "@/components/game/extra-panels";
import { JOBS, SCHOOL_LEVELS, plotValue, setMarketBase, vnd, type Job } from "@/lib/game";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Quản trị — Đế Chế Đất Vàng" },
      { name: "description", content: "Trang quản trị: duyệt tài khoản, phân quyền, quản lý người chơi và thị trường." },
      { property: "og:title", content: "Quản trị — Đế Chế Đất Vàng" },
      { property: "og:description", content: "Quản lý người chơi và quyền truy cập game." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminPage,
});

type Filter = "pending" | "all" | "banned" | "admins";

function AdminPage() {
  const { userId: me } = Route.useRouteContext();
  const qc = useQueryClient();
  const d = useGameData(me);
  const [filter, setFilter] = useState<Filter>("pending");
  const [search, setSearch] = useState("");
  const [jailMinutes, setJailMinutes] = useState("30");
  const accounts = useQuery({
    queryKey: ["adminUsers"], enabled: !!d.isAdmin.data,
    queryFn: async () => { const { data, error } = await supabase.rpc("admin_list_users"); if (error) throw error; return data; },
  });

  if (d.isAdmin.isLoading) return <div className="p-10 text-center text-muted-foreground">Đang kiểm tra quyền…</div>;
  if (!d.isAdmin.data) return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 text-center">
      <h1 className="text-3xl font-extrabold">Không có quyền truy cập</h1>
      <p className="text-muted-foreground">Trang này chỉ dành cho quản trị viên.</p>
      <Link to="/play" className="underline">Về game</Link>
    </div>
  );

  if (d.market.data) setMarketBase(Number(d.market.data.base_index));
  const plots = d.plots.data ?? [];
  const profiles = d.profiles.data ?? [];
  const rows = (accounts.data ?? []).map((a) => {
    const p = profiles.find((x) => x.id === a.id);
    const worth = p ? Number(p.coins) + Number(p.savings) + plots.filter((x) => x.owner_id === a.id).reduce((s, x) => s + plotValue(plots, x), 0) : 0;
    return { ...a, p, worth };
  }).filter((r) => r.p)
    .filter((r) => filter === "all" ? true : filter === "pending" ? !r.p!.approved : filter === "banned" ? r.p!.banned : r.is_admin)
    .filter((r) => !search || `${r.email} ${r.p!.username} ${r.p!.player_code}`.toLowerCase().includes(search.toLowerCase()));
  const pending = profiles.filter((p) => !p.approved).length;

  async function act(action: string, user: string, ok: string, amount?: number) {
    const args: { _action: string; _user: string; _amount?: number } = { _action: action, _user: user };
    if (amount !== undefined) args._amount = amount;
    const { error } = await supabase.rpc("admin_action", args);
    if (error) toast.error(error.message); else toast.success(ok);
    qc.invalidateQueries({ queryKey: ["profiles"] }); qc.invalidateQueries({ queryKey: ["adminUsers"] });
  }
  const run = async (fn: () => PromiseLike<{ error: unknown; data?: unknown }>, ok?: string) => {
    const { error, data } = await fn();
    if (error) { toast.error((error as { message?: string }).message ?? "Lỗi"); return null; }
    if (ok) toast.success(ok);
    qc.invalidateQueries(); return data ?? true;
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-6">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-4xl font-extrabold text-primary">🛡️ Quản trị Đế Chế Đất Vàng</h1>
          <p className="text-sm text-muted-foreground">{profiles.length} người chơi · {pending} chờ duyệt · Thị trường {d.market.data ? Number(d.market.data.base_index).toFixed(3) : "…"}</p>
        </div>
        <Link to="/play" className="rounded-xl bg-primary px-4 py-2 font-bold text-primary-foreground shadow-tile">🎮 Vào game</Link>
      </header>

      <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
        <section className="rounded-2xl border-2 bg-card p-4 shadow-card">
          <div className="mb-3 flex flex-wrap gap-2">
            {([["pending", `⏳ Chờ duyệt (${pending})`], ["all", "Tất cả"], ["banned", "🚫 Bị khóa"], ["admins", "🛡️ Quản trị viên"]] as [Filter, string][]).map(([k, l]) => (
              <button key={k} onClick={() => setFilter(k)} className={`rounded-lg px-3 py-1.5 text-sm font-bold ${filter === k ? "bg-primary text-primary-foreground" : "bg-muted"}`}>{l}</button>
            ))}
            <label className="flex items-center gap-2 rounded-lg bg-muted px-3 py-1.5 text-xs font-bold">
              Giam (phút)
              <input aria-label="Số phút giam" type="number" min={1} max={10080} step={1} className="w-24 rounded-md border-2 bg-background px-2 py-1" value={jailMinutes} onChange={(e) => setJailMinutes(e.target.value)} />
            </label>
            <input className="ml-auto min-w-48 rounded-xl border-2 bg-background px-3 py-1.5 text-sm" placeholder="Tìm email, tên, ID" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase text-muted-foreground">
                <tr><th className="p-2">Người chơi</th><th className="p-2">Trạng thái</th><th className="p-2">Tài sản</th><th className="p-2">Hồ sơ</th><th className="p-2 text-right">Thao tác</th></tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const p = r.p!;
                  return (
                    <tr key={r.id} className="border-t-2">
                      <td className="p-2"><b>#{p.player_code} {p.username}</b><div className="text-xs text-muted-foreground">{r.email}</div>
                        <div className="text-xs text-muted-foreground">Đăng ký {new Date(r.created_at).toLocaleDateString("vi-VN")}</div></td>
                      <td className="p-2">
                        {p.banned ? <Badge tone="danger">Bị khóa</Badge> : p.approved ? <Badge tone="ok">Đã duyệt</Badge> : <Badge tone="warn">Chờ duyệt</Badge>}
                        {r.is_admin && <Badge tone="admin">Admin</Badge>}
                        {p.jail_until && new Date(p.jail_until).getTime() > Date.now() && <>
                          <Badge tone="warn">Đang giam</Badge>
                          <div className="mt-1 text-xs text-muted-foreground">Đến {new Date(p.jail_until).toLocaleString("vi-VN")}</div>
                        </>}
                      </td>
                      <td className="p-2 font-bold">{vnd(r.worth)}<div className="text-xs font-normal text-muted-foreground">Tiền mặt {vnd(Number(p.coins))}</div></td>
                      <td className="p-2 text-xs">{p.job ? `${JOBS[p.job as Job].icon} ${JOBS[p.job as Job].name}` : "Chưa có nghề"}<br />{p.edu_level ? `Tốt nghiệp ${SCHOOL_LEVELS[p.edu_level]}` : "Chưa có bằng"}</td>
                      <td className="p-2">
                        <div className="flex flex-wrap justify-end gap-1">
                          {!p.approved
                            ? <Act onClick={() => act("approve", r.id, "Đã duyệt vào game")} tone="ok">Duyệt</Act>
                            : r.id !== me && <Act onClick={() => act("unapprove", r.id, "Đã hủy duyệt")}>Hủy duyệt</Act>}
                          {r.id !== me && (p.banned
                            ? <Act onClick={() => act("unban", r.id, "Đã mở khóa")}>Mở khóa</Act>
                            : <Act tone="danger" onClick={() => { if (confirm(`Khóa ${p.username}?`)) act("ban", r.id, "Đã khóa"); }}>Khóa</Act>)}
                          {r.id !== me && (p.jail_until && new Date(p.jail_until).getTime() > Date.now()
                            ? <Act tone="ok" onClick={() => act("unjail", r.id, `Đã mở tạm giam cho ${p.username}`)}>Mở giam</Act>
                            : <Act tone="danger" onClick={() => {
                              const minutes = Number(jailMinutes);
                              if (!Number.isInteger(minutes) || minutes < 1 || minutes > 10080) { toast.error("Nhập số phút từ 1 đến 10080"); return; }
                              if (confirm(`Giam ${p.username} trong ${minutes} phút?`)) void act("jail", r.id, `Đã giam ${p.username} ${minutes} phút`, minutes);
                            }}>Giam</Act>)}
                          {r.id !== me && (r.is_admin
                            ? <Act onClick={() => act("revoke_admin", r.id, "Đã gỡ quyền quản trị")}>Gỡ admin</Act>
                            : <Act onClick={() => { if (confirm(`Cấp quyền quản trị cho ${p.username}?`)) act("grant_admin", r.id, "Đã cấp quyền quản trị"); }}>Cấp admin</Act>)}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {rows.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-muted-foreground">Không có ai trong mục này.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
        <aside className="space-y-3">
          <AdminPanel plots={plots} profiles={profiles} market={d.market.data} run={run} />
        </aside>
      </div>
    </main>
  );
}

function Badge({ tone, children }: { tone: "ok" | "warn" | "danger" | "admin"; children: string }) {
  const c = { ok: "bg-secondary text-primary", warn: "bg-accent text-accent-foreground", danger: "bg-destructive text-destructive-foreground", admin: "bg-primary text-primary-foreground" }[tone];
  return <span className={`mr-1 inline-block rounded-full px-2 py-0.5 text-xs font-bold ${c}`}>{children}</span>;
}

function Act({ onClick, children, tone }: { onClick: () => void; children: string; tone?: "ok" | "danger" }) {
  const c = tone === "ok" ? "bg-primary text-primary-foreground" : tone === "danger" ? "bg-destructive text-destructive-foreground" : "bg-muted";
  return <button onClick={onClick} className={`rounded-lg px-2.5 py-1 text-xs font-bold shadow-tile ${c}`}>{children}</button>;
}
