# Roadmap

## 12 bộ Hoàng Đạo
- [ ] Nạp dữ liệu thật 12 bộ Lv50 Thần Thoại — chờ kết nối Lovable Cloud được khôi phục; hai lần migration lỗi DNS, chưa áp dụng. SQL và kiểm thử cô lập đã sẵn sàng, giữ Cự Giải Lv20, chỉ chủ Boss roll.
- [x] Icon từ 12 concept gốc; mô hình từ builder đã gửi gắn vào nhân vật, dùng chung trong Túi đồ/Chợ; thêm 12 nút xem mẫu không cấp đồ. Hình 3D chưa đạt độ chi tiết concept.
- [x] Kiểm thử cô lập chỉ số và rơi đồ; nghiệm thu khung thật với dữ liệu mẫu ở 844×390 và 740×360, chọn 12 mẫu/xoay/trở về. Chưa kiểm tra đồ thật hoặc hai điện thoại do dữ liệu chưa nạp.
- [ ] Nội tại 6 món, chiêu 7 món và cộng hưởng tổ đội từ tài liệu: chưa kích hoạt; cần thiết kế chiến đấu riêng, không thay thế bằng chỉ số tự bịa.

## Hình quảng bá trước khi vào game
- [ ] Nền minh họa chibi và đảo bay, bố cục giới thiệu/quảng bá riêng của Avatar 2027; giữ nguyên đăng nhập, kiểm tra hai cỡ ngang.

## Khôi phục đăng nhập quản trị viên
- [ ] Đặt lại mật khẩu tài khoản quản trị viên hiện có — chờ phương thức khôi phục qua Auth; công cụ hiện tại không hỗ trợ đặt mật khẩu trực tiếp. Chưa thay đổi mật khẩu hoặc quyền quản trị.

## Quái và Boss có hành vi theo tình huống
- [x] Quái phát hiện/rượt người trong tầm, bị bắn thì phản ứng, không vượt phạm vi riêng; mất dấu đi về chỗ và hồi đầy, hồi sinh tại điểm xuất hiện.
- [x] Boss săn người có sát thương cao nhất, đổi người khi mục tiêu gục; chọn chiêu theo cự ly/số người áp sát; dưới 20% HP săn người yếu máu và tăng tốc 50%. Giữ luật đấu trường, PK và thưởng.
- [x] Hình riêng cho Aibatt, Mushpang, Rồng Gió và Boss: cánh màng, đuôi/giáp, chân/tay/móng/răng; hoạt cảnh rượt, gồng chiêu, trúng đòn và gục. Dấu mục tiêu và góc nhìn đấu Boss.
- [x] 457 kiểm thử đạt, biên dịch đạt; quái rượt thật và Boss thật nhắm tài khoản thử/tung Vùng Đỏ; hình các pha bằng mẫu ở 844×390 và 740×360, không lỗi trang.
- [ ] Đo độ mượt trên điện thoại thật và nghiệm thu trọn trận nhiều người (đổi mục tiêu, Bùng Nổ, Cuồng Sát) — chờ thiết bị và phiên thử chung; chưa coi bản mẫu hình là trọn trận thật.

## Typed customizable equipment attributes
- [x] Typed stat arrays, immutable flat/percentage totals and authoritative live updates on equip/unequip.
- [x] Green dynamic stat lines and admin-only add/remove attribute editor in the existing upgrade window.
- [x] Max HP/Speed integration, tests and landscape browser verification.

## Trang bị ARPG 10 ô
- [x] Danh mục 5 bộ Lv10–50, dòng phụ theo độ hiếm, kích bộ 2/4/6/8, giữ đồ cũ và giao dịch.
- [x] Túi đồ, nhân vật 10 ô, chi tiết/so sánh và Chợ theo loại.
- [x] Kháng hiệu ứng theo xác suất miễn nhiễm (người dùng chốt), không giảm thời gian.
- [x] Hoàn thiện mọi chỉ số chiến đấu và mở tiến trình tới Lv50; kiểm thử và nghiệm thu ngang.

- [x] 412 regression tests passed; build OK. Live empty-inventory/market checks plus isolated attribute/equip/editor fixtures at 740×360 and 844×390; no real player item edits. Physical-device performance remains unmeasured.

## PK thởi gian thực khi săn Boss
- [x] Tự động mở PK giữa những thợ săn đang tham gia Boss; dùng đúng kỹ năng và hồi chiêu hiện tại.
- [x] Chọn đối thủ gần Boss, trừ HP do máy chủ tính, sự kiện thởi gian thực cho ngưởi nhận đòn; không thưởng EXP/vật phẩm từ PK.
- [x] 386 kiểm thử đạt; hai phiên thật đánh và phản đòn ở 740×360/844×390, HP và cảnh báo cập nhật ngay. Đòn PK xếp chờ thay vì mất khi đang cập nhật Boss.
- [x] Hồi sinh 3 giây được máy chủ bắt buộc, có đếm ngược và tự hồi sinh; kiểm thử SQL đạt. Trình duyệt ghi nhận tự hồi sinh nhưng chỉ kịp chụp mốc 0 giây do hai cảnh 3D chậm.

## Boss chung và tranh đoạt theo sát thương
- [x] Boss chung 7.200 HP, thêm 65% HP nền cho mỗi người/bot tham gia sau người đầu; giữ nguyên kỹ năng, cấp và nhân vật.
- [x] Bốn chiêu có báo trước; Bùng Nổ ở 70%/35%, bất tử và phản 55–85% trong 3,5–4,5 giây, sau đó Cuồng Nộ.
- [x] Sát thương thực tế, đổi chủ thời gian thực, Top 3 và toàn bộ thưởng chỉ cho chủ sở hữu lúc Boss chết.
- [x] 79 kiểm thử đạt, typecheck/build OK; tài khoản thử bay tới và gây sát thương thật, Top 3 cập nhật ở 740×360/844×390. Khiên/số phản/chùm đạn nghiệm thu hình bằng dữ liệu mô phỏng; chưa đánh một trận thật tới 70%/35% hoặc thử hai điện thoại thật.

## Tái cấu trúc giao diện theo mẫu game mobile
- [x] Quy chuẩn mới: chỉ xét và thử màn hình ngang 740×360, 844×390; không làm kiểm thử riêng cho màn hình dọc.
- [x] Khung cửa sổ dùng chung: nhân vật 3D đang mặc đồ luôn hiển thị, ô trang bị quanh người, nút bong bóng chuyển Nhân vật/Túi đồ/Lò rèn; không đổi giao dịch rèn/mặc đồ.
- [x] Thu gọn Chợ người chơi cùng khung và thanh mục cạnh ngón tay; giữ nguyên giao dịch Penya.
- [x] Gom Minigame và Tài chính; dải nút bong bóng trên HUD, không thay đổi luật từng trò.
- [x] 58 kiểm thử đạt, build OK; nghiệm thu bằng tài khoản thử ở 740×360 và 844×390: chuyển hub/tab, nhân vật/túi/rèn, nút cược ≥44px, bốn mục Chợ trọn khung, lối tắt HUD bấm được, không lỗi trang. Chưa đo trên điện thoại thật.

## Nhánh 1 — ưu tiên điện thoại
- [x] Lò rèn riêng: đe búa, tỷ lệ, vật liệu, kết quả thật và chặn lặp thao tác; từ +4 xịt mất nguyên liệu và tụt một cấp.
- [x] Túi đồ, so sánh chỉ số, mặc/khóa trang bị Boss và hiển thị ngoài nhân vật.
- [x] Kiểm thử: 44 kiểm thử đạt, biên dịch đạt; phiên thật mở rèn/túi/chỉ số ở 844×390 không tiêu tiền thật của tài khoản; mẫu giao diện thử nhịp búa, xịt -1, một lượt gửi, so sánh/mặc/khóa đồ, 740×360 và 1280×1800.
- [ ] Đo độ mượt/âm thanh trên điện thoại thật và đồng bộ hai điện thoại — cần thiết bị thật, chưa coi là đã nghiệm thu; giao dịch rèn thử trong SQL cô lập và giao diện mẫu, không cấp đồ hay tiêu Penya của người chơi để thử.

## Đợt nghiệm thu mỹ thuật hiện tại
- [x] Bốn phần rà soát và phản biện chéo; duyệt phạm vi trình bày, không giả Boss chung hay phần thưởng.
- [x] Nhân vật: vũ khí/khiên gắn tay, ván riêng ở chân, chớp mắt và cử động nghỉ; bỏ đường hiển thị trang bị trùng. Ba nghề thử bằng mẫu hiển thị, chưa kiểm tra hai máy.
- [x] Chiến đấu: phản hồi trúng đòn và hiệu ứng nhận đồ từ kết quả; vòng cảnh báo Boss giữ vùng đánh thật. Kiểm thử SQL thật trong môi trường cô lập đạt, hiệu ứng trình duyệt bằng mẫu, chưa nghiệm thu trọn trận Boss thật.
- [x] Thế giới, bước đầu: hậu cảnh ba lớp ghép hình học, nền lát gạch/cỏ ít nhiễu, khung nổi/cửa dày/mái hai dốc công trình, đá đảo phân tầng; giữ đường đi và tài sản. Không coi là hoàn tất đại tu toàn bộ map.
- [x] Kỹ năng: nút tròn có biểu tượng vector riêng theo nghề, vòng hồi chiêu, không đổi luật đánh; đã thử nút bị khóa hồi chiêu bằng mẫu.
- [x] Giao diện: nút có độ nổi và trạng thái bấm rõ, giữ lưới 4 cột và cửa sổ rèn/túi riêng. Nhãn sảnh không hiện ở tầng đảo.
- [x] Kiểm tra: 28 kiểm thử đạt, biên dịch đạt; phiên thật mở menu/rèn/túi, bay tới đảo/quay về ở 1280×1800, 844×390, 862×655; mẫu 3 nghề/Boss không lỗi trang. Chụp toàn cảnh desktop có lần quá hạn; không tuyên bố hiệu năng máy thật đạt.
- [ ] Nghiệm thu toàn diện: trọn trận Boss thật, hai máy đồng bộ trang bị và hiệu năng điện thoại thật — cần phiên nghiệm thu riêng, chưa đo được từ kiểm tra hình và máy giả lập.

- [x] Phần 1 nhập vai: đảo bay trong cùng thành phố, bay/chạm, ba nghề cấp 5, chiến đấu/quái bay/Boss, nâng +10, đồ siêu hiếm xác suất 0,001 (0,1%), tiến trình theo tài khoản.
- [x] Kiểm thử Phần 1: 40 kiểm thử liên quan đạt; bay/hạ quái/EXP/Penya/tải lại/túi/đóng về thành phố đạt 844×390 và 1280×1800, không lỗi trang. Tài khoản thử cấp 5 chuyển Pháp sư, rèn vũ khí +3/ ván +1, hạ Boss từ mẫu 1 HP và nhận Đá Rèn Cự Nhân thật. Quái riêng từng người; chưa đo hiệu năng máy thật, chưa thử hai máy hoặc trọn trận Boss 1.800 HP.
- [ ] Phần 2 nhập vai: giao dịch/chợ người chơi, chế tác cá/nông sản, tổ đội/Boss chung, kinh tế liên thông, cốt truyện mở rộng và endgame.
- [x] Danh hiệu mới: 12 danh hiệu Top 1–3 Nông trại/Câu cá/Bida/Tài sản mỗi 5 phút thật, 12 thành tựu vĩnh viễn và giữ danh hiệu tuần cũ; chọn/tháo/đổi trong Hồ sơ, không nút sét. 26 kiểm thử đạt; lịch thật đã chạy, thử đeo/đổi/tháo/tải lại với tài khoản thử.
- [x] Danh hiệu chuyển động: khung/cánh/lấp lánh và vương miện/ngọc 3D trong cảnh hiện có, nút dừng/bật và giảm chuyển động; kiểm tra 1280×1800/844×390 không lỗi trang. Vương miện Top 1 thử bằng mẫu hiển thị trong trình duyệt, không cấp Top giả; chưa đo độ mượt máy thật hoặc thử hai máy thật.
- [x] Sảnh nhà thật và camera che khuất: bảy công trình có kiến trúc/cửa đúng công năng, cửa Home Town/Bờ hồ thay cổng trơ ở Plaza; nhà luôn đục, camera tự rút trước vật chắn khi đủ chỗ và không đổi zoom vĩnh viễn. 15 kiểm thử đạt; đã đi sau Game Center, mở đủ 6 trò từ cửa, đi Plaza → Home Town → Plaza → Bờ hồ ở 844×390, không lỗi trang.
- [x] Nông trại Điền viên Làng Việt giai đoạn 1: cảnh 3D nhà/tre/ao sen/cầu/chum/bếp, 9 luống và 3 chuồng giữ mã cũ; trợ thủ hoạt cảnh, camera xoay/zoom. 5 kiểm thử đạt; đã gieo bắp, tưới, bắt sâu, chặn thu sớm, tải lại giữ cây; kho/bếp/danh sách thăm bạn/đóng cửa và 844×390 đạt, không lỗi trang. Chưa thử thu khi cây chín, thăm vườn hai máy hoặc hiệu năng điện thoại thật.
- [ ] Nông trại giai đoạn sau: cây Việt mới, chuỗi bếp quê mở rộng, trợ thủ tự làm việc, đơn hàng và giúp bạn — cần triển khai quy tắc giao dịch riêng, không giả lập thưởng.
- [x] Đăng nhập chỉ tên + mật khẩu: đã thử đăng ký vào ngay, trùng tên, sai mật khẩu, tải lại giữ phiên, đăng nhập và đăng xuất trên điện thoại; không email/Google/admin duyệt. Giữ tài khoản cũ, quyền admin cũ; không khôi phục mật khẩu qua email cho tài khoản tên đăng nhập.
- [ ] Nâng Bờ Hồ theo ảnh IMG_5443: hồ xanh có cầu gỗ/đèn/dây thừng, thuyền nan, lều, lửa trại, bàn picnic, rừng và đường mòn; giữ các luật câu và kiểm tra cảnh ngang máy tính/điện thoại.
- [x] Thêm sáu loài cá đã bàn: 22 loài hiện đại + 2 rác, giữ 10 loài cũ; sáu hình riêng 3D xem trong sổ, đã câu Cá Heo Hồng 259,2cm, thắng kéo giằng, cất và tải lại thấy trong túi; 69 kiểm thử đạt. Danh sách do người dùng chốt, không tuyên bố đầy đủ video.
- [x] Tỷ lệ cá đúng số cm: chuẩn hóa chiều dài mô hình (100cm = 1 đơn vị cảnh), giữ tỷ lệ từng loài khi cầm/kéo/khoe; camera riêng người đang cầm tự lùi cho cá khổng lồ. Đã so sánh Axolotl 30cm và cá voi 1500cm trên 1280×720/844×390; 74 kiểm thử liên quan đạt, không lỗi trang.
- [x] Nâng nền đồ họa mọi cảnh 3D: Cao/Tiết kiệm dùng chung, DPR tối đa 2, bóng 2048 bám nhân vật, ánh sáng/hậu kỳ, hồ/đài phun nước chuyển động, đom đóm, chất liệu cá bóng; giữ luật/tài sản/minigame 2D. 51 kiểm thử đạt; đã thử Plaza/hồ/nhà/tủ đồ, đổi cấu hình và tải lại, 1280×720 và 844×390; không lỗi trang. Độ mượt/GPU/Safari cần đo trên máy thật; chọn Menu → Đồ họa Cao.
- [x] Gộp thế giới: Plaza chung, Home Town mọi tài sản, Bờ hồ; cổng đi bộ, Game Center 6 trò, danh bạ đến nhà; 29 kiểm thử đạt, đã thử chuyển khu và tìm nhà bằng tài khoản thật kiểm thử; giữ mã tài sản và hệ số kinh tế cũ, chỉ ẩn đất trống. Độ mượt/chạm cần kiểm tra điện thoại thật.
- [x] Cử chỉ và góc nhìn: camera thấp bám mượt, xoay/zoom không mở nhầm đất, nhà che khuất thật và camera tự né khi đủ chỗ, chạy nhún và nút Nhảy/Space; 27 kiểm thử đạt, thử tài khoản kiểm thử trên máy tính và 844×390; độ mượt/chạm trên điện thoại thật chưa xác minh
- [x] Hạng mục 1: nhắc xoay ngang, toàn màn hình (Android), chặn phóng to/bôi đen/kéo nảy
- [x] Hạng mục 2 (bước 1): Quảng trường trung tâm phía tây thành phố — đài phun nước, cọ, đèn đêm, ghế, 4 cửa hàng
- [ ] Hạng mục 1b: sắp lại nút cho màn hình ngang
- [x] Hạng mục 2b: cửa hàng ở quảng trường mở đúng chức năng khi đến gần
- [x] Câu cá 3D: bóng cá lượn quanh phao, nước bắn khi cắn, hồ có bờ cát/đá/lau sậy/lá sen/cầu gỗ
- [ ] Cá 3D khối thật thay hình phẳng khi kéo lên; Bida/Nông trại sang 3D
- [ ] Hạng mục 3: câu cá kiểu Play Together (bóng cá, dấu !, giằng co, thông báo cá hiếm)
- [ ] Hạng mục 4: nhà riêng + bể cá
- [ ] Hạng mục 5: thêm loài cá, nội thất, thời trang, xe
- [x] Ngày game 1 phút thật; giá đất nền và mọi mức thuê tăng gấp 5 lần; đồng bộ thu nhập, lãi ngân hàng, công ty; 5 kiểm thử chuyên biệt và xác minh máy chủ đạt, đã thấy mô tả mới trong game
- [x] Admin giam người chơi 1–10080 phút và mở tạm giam ngay; kiểm tra quyền ở máy chủ, 8 kiểm thử đạt và đã thử giam/mở giam bằng hai tài khoản kiểm thử
- [x] Đổi ngày game thành 5 phút: ngày/đêm, thời tiết, thuê nhà, lãi ngân hàng và công ty; giữ ngày học 20 phút và lịch theo ngày thật; 20 kiểm thử đạt, xác nhận cấu hình máy chủ và đồng hồ bằng tài khoản kiểm thử
- [x] Hoàn tất mở bát Tài xỉu/Bầu cua: che kín 3 xúc xắc khi lắc, chỉ mở bằng thao tác người chơi; đặt cửa 20 giây, lắc 5 giây; 43 kiểm thử đạt, thử trọn ván thắng/thua khớp tiền và màn hình 440×807
- [x] Tài xỉu: ván cũ chưa trả thưởng (mọi người rời trước lúc trả) được tự trả khi mở trò chơi; đã trả hết 15 ván kẹt
- [x] Không chồng nút: menu gọn trên màn hình thấp, ẩn nút cảm xúc/nhạc hội khi menu hay cửa sổ mở; đo 440×807, 360×640, 844×390
- [x] Câu cá trên bản đồ chung: joystick/phím, Thả Cần quay về hồ, chạy đi tự thu cần; đã thử trên điện thoại
- [x] Khoe cá khi chạy: người cùng tỉnh/khu chỉ thấy cá thật đang cầm; cất cá thì tắt; chưa thử bằng hai máy thật
- [x] Nâng hình cá dùng chung: vây tách rời chuyển động, vảy, mắt bóng, rim light, hào quang theo độ hiếm
- [x] Chỉnh HUD theo IMG_5217.jpeg: cảnh tràn màn hình, cá lớn, thẻ trắng kích thước/kỷ lục, Bảo quản xanh/Khoe vàng; kiểm tra dọc 440×807, ngang 844×390 và máy tính
- [x] File Câu Cá: 16 loài + 2 rác, 4 cần, phản xạ theo loài; giữ 10 loài và cần cũ; 55 kiểm thử đạt, gồm SQL thật chống giật sớm/bán trùng/nhận đồ người khác
- [x] File Câu Cá: cảnh/cá/cần tự dựng, 1–4 nhấp giả, âm thanh tổng hợp, kết quả, cầm/khoe/lưu cá; đã câu thật, Bảo quản, Khoe, tải lại, xuất thẻ, gửi chat và bán
- [x] File Câu Cá: 3.672 trang phục cũ dùng hình dựng, đồng bộ tủ đồ/Chibi/hồ; đã mua/mặc/cởi/mặc lại/xoay và tải lại; màn hình nhỏ 360×640 không tràn
- Âm thanh nghe thực tế, phản hồi chạm và độ mượt trên thiết bị thật chưa được kiểm tra trong sandbox; mở Câu Cá để nghe và thử Quăng Cần/GIẬT NGAY.
- [x] Cược thường trên 10 tỷ/cả ván: chọn người tổng cược cao nhất, nhánh thua 95%, không hiện thông báo; 22 kiểm thử đạt, thử 6+5 tỷ trong cùng ván và mở lại để kiểm tra kết quả/tiền không trả lặp
- [x] Làm lại hình nông trại bằng tài nguyên gốc avatar2D.rar: cảnh vườn, đất/lối đi/cây xanh và sprite gà bò; giữ mọi thao tác và một màn hình trên điện thoại
- [x] Tiếp tục: nút X/Escape/thoát phòng đều rời ghế đúng cách; hủy thoát giữ nguyên bàn, đóng bàn trống và mở lại không kẹt — đã thử bài/cờ trên điện thoại, 24 kiểm thử đạt
- [x] Tiếp tục: xác minh thách đấu → đến bàn → chia bài → lượt đánh giữa hai người; tải bàn theo ID và không đọc lại bài riêng mỗi lượt của đối thủ
- [x] Tiếp tục: kiểm tra 10 phiên mở Tài xỉu (2 tài khoản, 2 cược đồng thời), kết quả trước tiền sau, không lỗi/không tràn màn hình; chưa phải kiểm thử 10 tài khoản độc lập
- [x] Giảm tải: cập nhật bàn/hồ sơ theo từng bản ghi, bầu một người chạy việc kinh tế chung, ngừng gọi trả thưởng sau khi xác minh đã trả
- Ngân sách lượt này: người dùng có 80 credit; tái sử dụng tài nguyên, không gọi AI trong vòng lặp gameplay; không cam kết tổng phí cố định.
- [x] Gói Avatar — 1. Nông trại: ảnh đã gửi, gieo/chăm/thu hoạch, vật nuôi, kho/bán/chế biến, thăm và trộm nông sản
- [x] Gói Avatar — 2. Kho thời trang: phân loại 3.672 món hợp lệ, shop/tủ đồ, thử đồ và đồng bộ nhân vật; Chibi hiển thị màu/áo, không chuyển nguyên sprite 2D thành mô hình 360 độ
- [x] Gói Avatar — 3. Tài xỉu: mở bát riêng, kết quả trước tiền sau, mở cược, dọn phòng trống và giảm tải
- [x] Gói Avatar — 4. Tương tác: bạn bè, quà, cảm xúc, thách đấu và khu vực xã hội
- [x] Gói Avatar — 5. Mix ảnh bờ hồ và giật cá 1 chạm kiểu cũ, không gọi kéo cá liên tục
- [x] Tối ưu minigame khi nhiều người cùng chơi: delta cache, một người dẫn nhịp mỗi bàn, khóa chia sẻ đặt cược và điểm tài sản theo delta
- [ ] Đọc file danh hiệu đã tải, dịch tên sang tiếng Việt và cập nhật nhãn trong game — chờ file danh hiệu riêng, thư mục tải lên hiện chỉ có ảnh và avatar2D.rar
- [x] All-in Tài xỉu/Bầu cua/Đua ngựa: kết quả chung và tiền thưởng khớp nhau; 99% ván chọn kết quả làm cửa All-in thua, 1% giữ ngẫu nhiên; chia 1/3 tiền thua cho người thắng, không hiện xác suất
- [x] Danh hiệu chỉ dành cho top 1 từng bảng tuần; chốt thứ Hai giờ Việt Nam, thu hồi và trao cho top 1 tiếp theo
- [x] Nhãn Avatar cổ điển: danh hiệu cánh vàng, tên viền đậm, theo nhân vật ở thành phố/nhà/câu cá
- [x] Chọn đeo và đồng bộ danh hiệu top 1 tuần theo Câu cá, Đất/Doanh nghiệp, Sâm lốc
- [x] Đổi tên từ Hồ sơ/thẻ nhân vật: phí 5 triệu, kiểm tra tên/số dư, lưu và đồng bộ ngay
- [ ] Đồng hồ mọi lượt bài/cờ; hết giờ bỏ lượt tự động; gọn chat và khu trò chơi
- [ ] Nhiều người chơi chung bản đồ, đăng nhập (email, Google, Lovable)
- [ ] Lưu game theo tài khoản trên máy chủ
- [ ] Nghề nghiệp (shipper, bán hàng, thầy xây dựng...) chọn khi đăng ký, đổi được trong game
- [ ] NPC giao nhiệm vụ theo nghề để kiếm xu
- [ ] Đầu tư: chứng khoán, đua ngựa, tài xỉu (xu ảo)
- [ ] Ngân hàng: gửi tiết kiệm, vay có thế chấp đất, lãi suất thực tế
- [ ] Tiền VNĐ: khởi đầu 100 triệu + 1 ô đất miễn phí
- [ ] Giá đất biến động theo thị trường và độ náo nhiệt khu vực
- [ ] NPC thuê nhà/cửa hàng ở khu náo nhiệt, trả tiền thuê cho chủ
- [ ] Người chơi thuê nhà/cửa hàng/chung cư của người chơi khác
- [ ] Giá xây nhà ở và chung cư khác nhau, tăng theo ngày như Việt Nam
- [ ] Đồ họa thành phố 3D
- [ ] Trường học: tiểu học → cấp 2 → cấp 3 → đại học, 30 ngày học (1 ngày = 20 phút), 5 bài/ngày, thiếu thì đúp học lại từ đầu cấp
- [ ] Tốt nghiệp đại học thưởng 20 triệu
- [ ] AI điều chỉnh chỉ số thị trường đất, chống lạm phát
- [ ] Chuyển tiền trong game giữa người chơi qua ID
- [ ] Trang quản trị riêng /admin: quản lý người chơi, phân quyền, duyệt tài khoản mới vào game
- [ ] Bảng xếp hạng
- [x] Cân bằng kinh tế: ngày game 5 phút, thuê/thưởng nhiệm vụ mức triệu
- [x] Ngày/đêm, thời tiết, NPC đi bộ, đèn đường
- [x] Toà nhà đẹp hơn, đất rộng hơn; đồ trang trí nhà
- [x] Công ty trong chung cư, mini bar nhiệm vụ công ty, góp vốn chia lợi nhuận, NPC AI mua bán cung cầu
- [x] Bản đồ Việt Nam đủ tỉnh, giá đất/lương theo vùng, đi taxi/máy bay giữa tỉnh
- [x] Tài xỉu/đua ngựa/chứng khoán realtime có đếm giờ chung
- [x] Tiến lên miền Bắc, sâm lốc trực tuyến (hiện tên, nhân vật, tiền)
- [x] Thuế VN + kho bạc nhà nước, sự kiện âm nhạc nhạc AI tiếng Việt
- [x] Nhân vật riêng đi bằng phím, shop quần áo, shop xe do nhà nước AI quản lý
- [x] Trang phục chi tiết (áo, quần, giày, trang sức), chat + bong bóng, chạm để đi, nghề ăn trộm + giam 3 ngày, nhà nước kiểm tra tài sản ≥10 tỷ
- [x] NPC tự vào bàn bài sau 5 giây không có người
- [x] Cờ tướng trực tuyến (có NPC)
- [x] Cờ cá ngựa trực tuyến (có NPC)
- [x] Thoát phòng mọi trò chơi, sửa cuộn, HUD gọn, đồ họa đẹp hơn
- [x] Đấu giá & chuyển nhượng đất, chat toàn server, nhiệm vụ ngày/tuần, thành tựu đeo danh hiệu, vòng quay, xem hồ sơ
- [x] Menu chính 1 màn hình: thẻ người dùng, lưới 4 cột, nút dưới, thanh đáy; mỗi mục mở cửa sổ riêng
- [x] Lịch sử kết quả ván dưới Tài xỉu và Bầu cua
- [x] Nhân vật chibi + hiệu ứng, cảm xúc
- [x] Tủ đồ kiểu Play Together + phòng thử đồ xoay được
- [x] Nhà riêng 2.5D: đặt/xoay/di chuyển/cất nội thất, mời bạn thăm
- [x] Hoàn thiện Câu cá: khung riêng một màn hình, quăng/cắn/kéo, sổ cá lưu tài khoản, bán cá, cần & mồi, người câu chung và chat
- [x] Kiểm tra lưu nhà, góc xoay nội thất, trang phục, cá, tiền/vật phẩm khi tải lại
- [x] Tối ưu chạm và di chuyển đa hướng trên điện thoại, không chồng nút
- [x] Chat bong bóng có báo mới, mở ở tin mới nhất, tự xóa tin quá 2 giờ
- [x] Cải cách thuế lợi nhuận lũy tiến, miễn giảm thu nhập thấp, cảnh báo & lịch sử
- [x] AI điều tiết thuế/trợ cấp/lương/giá cá/cổ tức và hợp đồng vừa sức; thông báo trong cửa sổ Thuế
- [x] Đưa bong bóng/cửa sổ chat sát dưới thanh thông tin phía trên, tách khỏi nút di chuyển
- [x] Thêm nút Câu cá vào menu chính, mở màn hình câu riêng

- [x] Bida 8 Pool: menu, tập với Bot, phòng cược 2 người + NPC, lượt 15 giây
- [x] Nâng bot Bida lên khó nhất: tìm cú ăn bi, kiểm soát bi cái, nhìn trước lượt sau, phòng thủ khi cần; tách tính toán khỏi giao diện — 14 kiểm thử đạt, bot tự phá và ăn bi trên màn hình điện thoại

- [x] Trang phục: 22 mẫu phối / 148 món từ 16 ảnh, hình 3D tự dựng mặc được, cửa hàng Kim Cương theo giá duyệt; đã thử mua/trừ 80, tải lại giữ đồ, đồng bộ hai người Plaza, desktop/điện thoại ngang. Chưa đo độ mượt điện thoại thật; không cam kết sao chép hình 100%, không thêm tiền cho người chơi thật.

## Nhánh 3 — Chợ người chơi, ưu tiên điện thoại
- [x] Chợ công khai và đề nghị bán riêng theo ID; chọn đồ, nhập giá, xem chi tiết và xác nhận; món/giá/người nhận ghim cạnh nút xác nhận.
- [x] Giao dịch nguyên tử, giữ serial/cấp rèn; chặn bán đồ đang mặc/khóa/tiêu hao và bán trùng.
- [x] Kiểm thử SQL cô lập và mẫu giao diện 740×360, 844×390, 1280×1800: mua/xác nhận/đăng/hủy/đề nghị riêng/lịch sử; mở chợ công khai/riêng bằng phiên thật, không tiêu tài sản người chơi.
- [x] Người dùng chốt Penya và đồ đổi tiền; không đổi vật phẩm hai chiều trong đợt này.
- [ ] Nghiệm thu giao dịch đồng thời giữa hai điện thoại thật và bàn phím/độ mượt trên thiết bị thật — cần thiết bị, chưa khẳng định đã đạt.

## Đấu trường Boss và bảng sát thương cá nhân
- [x] Đấu trường bán kính 12m quanh điểm xuất hiện; Boss ra ngoài thì về chỗ, đầy máu, xóa bảng.
- [x] Chỉ người trong đấu trường gây sát thương; ngoài vùng có thông báo và nút "Vào Đấu trường Boss".
- [x] Gục ngã / rời vùng / về sảnh chỉ xóa sát thương của người đó; đấu trường trống hoặc 10 giây không ai đánh thì đặt lại toàn bộ.
- [x] 13 kiểm thử SQL + 4 kiểm thử phía người chơi; nghiệm thu 844×390 bằng tài khoản thử (ngoài vùng, bị chặn, vào vùng).
- [ ] Nghiệm thu nhiều người thật cùng lúc (gục ngã và đổi chủ trên hai điện thoại) — cần thiết bị. Bán kính 12m và 10 giây là giá trị tạm.

## Sửa lỗi và Tách trang bị
- [x] Sửa lỗi "function sky_gear_damage(...) does not exist" khiến không đánh được Boss/quái tại đảo; thử thật bằng tài khoản thử: gây 28 sát thương và nhận đòn Boss, không còn lỗi.
- [x] Tách trang bị: hoàn đá 1 cấp = 1 viên (người dùng đã chốt, kể cả +1 đến +3), tự tháo đồ đang mặc, hộp xác nhận, thông báo nhận đá; 8 kiểm thử SQL, giao diện thử ở 844×390 và 740×360 bằng món mẫu (không đụng đồ thật).
- [ ] Tách một món thật đang mặc trên điện thoại thật — luật đã qua kiểm thử tự động, chưa thao tác bằng món thật trong game.
