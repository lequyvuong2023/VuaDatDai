import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { loginCredentials } from "@/lib/login";
import worldArt from "@/assets/avatar-2027-world.webp.asset.json";

export const Route = createFileRoute("/auth")({
  // Keep this small entry screen in the main bundle: a stale lazy URL must not
  // prevent players from signing in after a preview update or deployment.
  codeSplitGroupings: [],
  head: () => ({
    meta: [
      { title: "Đăng nhập — Avatar 2027" },
      { name: "description", content: "Tạo tài khoản, chọn nghề và bước vào thành phố Avatar 2027." },
      { property: "og:title", content: "Đăng nhập — Avatar 2027" },
      { property: "og:description", content: "Tạo tài khoản, chọn nghề và bắt đầu với 100 triệu." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("up");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [formError, setFormError] = useState("");

  function showError(message: string) {
    setFormError(message);
    toast.error(message);
  }

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) void navigate({ to: "/play", replace: true });
    }).finally(() => setReady(true));
  }, [navigate]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setFormError("");
    setBusy(true);
    try {
      const { email, loginName } = await loginCredentials(username, mode === "up");
      if (mode === "up") {
        const { data, error } = await supabase.auth.signUp({
          email, password,
          options: { data: { username: username.normalize("NFKC").trim().replace(/\s+/gu, " "), login_name: loginName } },
        });
        if (error) {
          const messages: Record<string, string> = {
            weak_password: "Mật khẩu quá dễ đoán hoặc đã xuất hiện trong dữ liệu bị lộ. Hãy chọn mật khẩu khác, dài hơn và kết hợp chữ, số, ký hiệu.",
            user_already_exists: "Tên đăng nhập đã được sử dụng. Hãy đăng nhập hoặc chọn tên khác.",
            email_exists: "Tên đăng nhập đã được sử dụng. Hãy đăng nhập hoặc chọn tên khác.",
            over_request_rate_limit: "Bạn đã thử quá nhiều lần. Hãy đợi một lát rồi đăng ký lại.",
            over_email_send_rate_limit: "Bạn đã thử quá nhiều lần. Hãy đợi một lát rồi đăng ký lại.",
            signup_disabled: "Đăng ký đang tạm đóng. Vui lòng thử lại sau.",
          };
          showError(messages[error.code ?? ""] ?? "Chưa tạo được tài khoản do lỗi kết nối hoặc xử lý. Vui lòng thử lại; nếu vẫn lỗi, gửi nội dung thông báo này để kiểm tra.");
          return;
        }
        if (!data.session) { showError("Chưa tạo được phiên đăng nhập. Hãy thử đăng nhập bằng tên và mật khẩu vừa chọn; nếu chưa vào được, cần kiểm tra đăng ký."); return; }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) { showError(error.code === "over_request_rate_limit" ? "Bạn đã thử quá nhiều lần. Hãy đợi một lát rồi đăng nhập lại." : "Sai tên đăng nhập hoặc mật khẩu"); return; }
      }
      await navigate({ to: "/play", replace: true });
    } catch (error) {
      showError(error instanceof Error ? error.message : "Không thể kết nối. Vui lòng thử lại.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="entry-world entry-auth">
      <img src={worldArt.url} alt="" width={1792} height={1008} fetchPriority="high" className="entry-world-art" />
      <div className="entry-world-shade" />
      <section className="entry-auth-promo" aria-label="Thế giới Avatar 2027"><p className="entry-eyebrow">CHÀO MỪNG ĐẾN VỚI</p><h2>Avatar <span>2027</span></h2><p>Cuộc phiêu lưu của bạn<br />bắt đầu từ đây.</p><span>Săn Boss · Câu cá · Kết nối bạn bè</span></section>
      <div className="entry-auth-card w-full rounded-3xl border-2 bg-card shadow-card">
        <h1 className="text-center text-3xl font-extrabold text-primary">Avatar 2027</h1>
        <p className="mb-5 text-center text-sm text-muted-foreground">Khởi nghiệp với 100 triệu và một mảnh đất</p>
          <>
            <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
              {(["up", "in"] as const).map((m) => (
                <button key={m} disabled={busy} onClick={() => { setMode(m); setFormError(""); }} className={`rounded-lg py-2 font-bold ${mode === m ? "bg-card shadow-tile" : "text-muted-foreground"}`}>
                  {m === "up" ? "Đăng ký" : "Đăng nhập"}
                </button>
              ))}
            </div>
            <form onSubmit={submit} className="space-y-3">
              <input aria-label="Tên đăng nhập" autoComplete="username" autoCapitalize="none" spellCheck={false} className="w-full rounded-xl border-2 bg-background px-3 py-2" placeholder="Tên đăng nhập" required value={username} onChange={(e) => setUsername(e.target.value)} />
              <input aria-label="Mật khẩu" aria-describedby={mode === "up" ? "password-help" : undefined} autoComplete={mode === "up" ? "new-password" : "current-password"} className="w-full rounded-xl border-2 bg-background px-3 py-2" type="password" placeholder="Mật khẩu (ít nhất 6 ký tự)" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
              {mode === "up" && <p id="password-help" className="text-xs text-muted-foreground">Ít nhất 6 ký tự. Nên dùng mật khẩu dài, kết hợp chữ, số và ký hiệu; mật khẩu phổ biến hoặc đã bị lộ sẽ bị từ chối.</p>}
              {formError && <p role="alert" className="rounded-xl border border-destructive p-3 text-sm text-destructive">{formError}</p>}
              <button disabled={busy || !ready} className="w-full rounded-xl bg-primary py-3 font-bold text-primary-foreground shadow-tile disabled:opacity-50">
                {mode === "up" ? "Tạo tài khoản" : "Vào game"}
              </button>
            </form>
            <p className="mt-4 text-center text-xs text-muted-foreground">Không cần email hay chờ duyệt. Hãy ghi nhớ tên đăng nhập và mật khẩu; không thể lấy lại mật khẩu qua email.</p>
            {mode === "in" && <p className="mt-2 text-center text-xs text-muted-foreground">Tài khoản cũ: nhập email đã dùng vào ô Tên đăng nhập.</p>}
          </>
      </div>
    </main>
  );
}
