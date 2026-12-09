-- Additive catalog data; applied through the Cloud row-change tool.
-- These are game-balanced values, not claimed Play Together source statistics.
INSERT INTO public.fishing_species(id,name,rarity,min_cm,max_cm,price,spot,size_tier,bite_window_ms,stylized) VALUES
('pink-dolphin','Cá Heo Hồng',3,140,260,1100,'river',4,900,true),
('humpback-whale','Cá Voi Lưng Gù',4,600,1500,2800,'river',5,740,true),
('ocean-sunfish','Cá Mặt Trăng',3,100,250,1050,'river',4,900,true),
('megalodon','Cá Mập Megalodon',4,800,1800,3500,'river',5,720,true),
('axolotl','Kỳ Nhông Axolotl',2,15,35,300,'lake',2,1200,true),
('electric-eel','Cá Chình Điện',3,80,200,750,'lake',3,950,true)
ON CONFLICT (id) DO NOTHING;