import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Đế Chế Đất Vàng — Game đất đai online 3D" },
      { name: "description", content: "Game online 3D: khởi đầu 100 triệu, chọn nghề, làm nhiệm vụ, mua đất, xây nhà cho NPC thuê, vay ngân hàng và đầu tư." },
      { property: "og:title", content: "Đế Chế Đất Vàng — Game đất đai online 3D" },
      { property: "og:description", content: "Chọn nghề, mua đất, xây chung cư và trở thành Vua Đất Đai." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const FEATURES = [
  ["🛵", "Nghề nghiệp", "Shipper, bán hàng, thầy xây dựng… nhận nhiệm vụ từ NPC"],
  ["🏙️", "Bất động sản", "Mua đất, xây nhà ở, cửa hàng, chung cư cho NPC và người chơi thuê"],
  ["🏦", "Ngân hàng", "Gửi tiết kiệm 5%/năm, vay 9%/năm có thế chấp đất"],
  ["📈", "Đầu tư", "Chứng khoán, đua ngựa, tài xỉu bằng tiền trong game"],
];

function Landing() {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col items-center justify-center px-4 py-12 text-center">
      <p className="mb-2 rounded-full bg-accent px-4 py-1 text-sm font-bold text-accent-foreground">Game online · Chơi ngay trên web</p>
      <h1 className="text-5xl font-extrabold text-primary sm:text-7xl">Đế Chế Đất Vàng</h1>
      <p className="mt-3 max-w-xl text-lg text-muted-foreground">Khởi nghiệp với <b className="text-foreground">100 triệu</b> và một mảnh đất. Làm việc, đầu tư, xây cả một thành phố cùng người chơi khác.</p>
      <Link to="/play" className="mt-7 rounded-2xl bg-primary px-8 py-4 text-xl font-extrabold text-primary-foreground shadow-card transition hover:-translate-y-0.5">Vào chơi</Link>
      <div className="mt-12 grid w-full gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {FEATURES.map(([i, t, d]) => (
          <div key={t} className="rounded-2xl border-2 bg-card p-4 text-left shadow-card">
            <div className="text-3xl">{i}</div>
            <h2 className="mt-1 text-xl font-bold">{t}</h2>
            <p className="text-sm text-muted-foreground">{d}</p>
          </div>
        ))}
      </div>
      <p className="mt-8 text-xs text-muted-foreground">Mọi tiền trong game là tiền ảo, không nạp và không đổi ra tiền thật.</p>
    </main>
  );
}
