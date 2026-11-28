import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { JOBS, type Job } from "@/lib/game";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Đăng nhập — Đế Chế Đất Vàng" },
      { name: "description", content: "Tạo tài khoản, chọn nghề và bước vào thành phố Đế Chế Đất Vàng." },
      { property: "og:title", content: "Đăng nhập — Đế Chế Đất Vàng" },
      { property: "og:description", content: "Tạo tài khoản, chọn nghề và bắt đầu với 100 triệu." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

const GOOGLE_SVG = (
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
);

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("up");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [job, setJob] = useState<Job>("shipper");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => { if (data.user) navigate({ to: "/play", replace: true }); });
    const { data } = supabase.auth.onAuthStateChange((e, s) => { if (e === "SIGNED_IN" && s) navigate({ to: "/play", replace: true }); });
    return () => data.subscription.unsubscribe();
  }, [navigate]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    if (mode === "up") {
      if (!username.trim()) { toast.error("Nhập tên nhân vật"); setBusy(false); return; }
      const { data, error } = await supabase.auth.signUp({
        email, password,
        options: { emailRedirectTo: window.location.origin + "/play", data: { username: username.trim(), job } },
      });
      if (error) toast.error(error.message);
      else if (!data.session) setSent(true);
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) toast.error("Sai email hoặc mật khẩu");
    }
    setBusy(false);
  }

  async function social(p: "google" | "lovable") {
    const r = await lovable.auth.signInWithOAuth(p, { redirect_uri: window.location.origin + "/auth" });
    if (r.error) toast.error("Đăng nhập không thành công");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border-2 bg-card p-6 shadow-card">
        <h1 className="text-center text-4xl font-extrabold text-primary">Đế Chế Đất Vàng</h1>
        <p className="mb-5 text-center text-sm text-muted-foreground">Khởi nghiệp với 100 triệu và một mảnh đất</p>
        {sent ? (
          <p className="rounded-xl bg-secondary p-4 text-center">📧 Kiểm tra email <b>{email}</b> và bấm vào đường dẫn xác nhận để vào game.</p>
        ) : (
          <>
            <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
              {(["up", "in"] as const).map((m) => (
                <button key={m} onClick={() => setMode(m)} className={`rounded-lg py-2 font-bold ${mode === m ? "bg-card shadow-tile" : "text-muted-foreground"}`}>
                  {m === "up" ? "Đăng ký" : "Đăng nhập"}
                </button>
              ))}
            </div>
            <form onSubmit={submit} className="space-y-3">
              {mode === "up" && (
                <input className="w-full rounded-xl border-2 bg-background px-3 py-2" placeholder="Tên nhân vật" value={username} onChange={(e) => setUsername(e.target.value)} maxLength={24} />
              )}
              <input className="w-full rounded-xl border-2 bg-background px-3 py-2" type="email" placeholder="Email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              <input className="w-full rounded-xl border-2 bg-background px-3 py-2" type="password" placeholder="Mật khẩu (ít nhất 6 ký tự)" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
              {mode === "up" && (
                <div>
                  <p className="mb-2 text-sm font-bold">Chọn nghề khởi đầu</p>
                  <div className="grid grid-cols-2 gap-2">
                    {(Object.keys(JOBS) as Job[]).map((j) => (
                      <button type="button" key={j} onClick={() => setJob(j)}
                        className={`rounded-xl border-2 p-2 text-left text-sm ${job === j ? "border-primary bg-secondary" : "bg-background"}`}>
                        <span className="text-lg">{JOBS[j].icon}</span> <b>{JOBS[j].name}</b>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <button disabled={busy} className="w-full rounded-xl bg-primary py-3 font-bold text-primary-foreground shadow-tile disabled:opacity-50">
                {mode === "up" ? "Tạo tài khoản" : "Vào game"}
              </button>
            </form>
            <div className="my-4 text-center text-xs text-muted-foreground">hoặc</div>
            <div className="space-y-2">
              <button onClick={() => social("google")} className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-google-border bg-google py-2.5 font-medium text-google-foreground">
                {GOOGLE_SVG} Continue with Google
              </button>
              <button onClick={() => social("lovable")} className="flex w-full items-center justify-center gap-2.5 rounded-xl border-2 bg-card py-2.5 font-medium">
                <LovableMark className="size-[18px]" /> Continue with Lovable
              </button>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
