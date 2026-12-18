import { createFileRoute, Link } from "@tanstack/react-router";
import worldArt from "@/assets/avatar-2027-world.webp.asset.json";
import { ArrowRight, Compass, Fish, Swords } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Avatar 2027 — Game đất đai online 3D" },
      { name: "description", content: "Game online 3D: khởi đầu 100 triệu, chọn nghề, làm nhiệm vụ, mua đất, xây nhà cho NPC thuê, vay ngân hàng và đầu tư." },
      { property: "og:title", content: "Avatar 2027 — Game đất đai online 3D" },
      { property: "og:description", content: "Chọn nghề, mua đất, xây chung cư và trở thành Vua Đất Đai." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

function Landing() {
  return (
    <main className="entry-world">
      <img src={worldArt.url} alt="Ba nhà thám hiểm chibi trước thành phố, hồ nước và đảo bay" width={1792} height={1008} fetchPriority="high" className="entry-world-art" />
      <div className="entry-world-shade" />
      <header className="entry-header"><span>AVATAR <b>2027</b></span><span className="entry-header-note">THẾ GIỚI CỦA BẠN</span></header>
      <section className="entry-copy">
        <p className="entry-eyebrow"><span /> PHIÊU LƯU · KẾT NỐI · KHÁM PHÁ</p>
        <h1>Avatar <span>2027</span></h1>
        <h2>Một thế giới.<br />Vô vàn cuộc phiêu lưu.</h2>
        <p className="entry-description">Săn Boss trên đảo bay, câu cá bên hồ và xây dựng cuộc sống của riêng bạn.</p>
        <div className="entry-actions"><Link to="/play" className="entry-play">Vào chơi <ArrowRight size={20} /></Link><span>Chơi ngay trên trình duyệt</span></div>
      </section>
      <aside className="entry-promo" aria-label="Khám phá game">
        <span className="entry-promo-kicker">KHÁM PHÁ AVATAR 2027</span>
        <div className="entry-promo-items"><span><Swords size={18} /> Săn Boss</span><span><Fish size={18} /> Câu cá</span><span><Compass size={18} /> Thế giới chung</span></div>
      </aside>
      <footer className="entry-footer"><span>Chơi theo cách của bạn.</span><span>Chỉ dùng tiền ảo · Không nạp, không đổi tiền thật</span></footer>
    </main>
  );
}
