# Theo Dõi Tiến Độ Dự Án — Hán Ngữ Zero to Hero

Cập nhật lần cuối: `2026-12-19`

## Tổng Quan Các Giai Đoạn

| Giai đoạn | Tên hạng mục | Trạng thái | Ghi chú |
| :--- | :--- | :---: | :--- |
| **GĐ 1** | Bảo mật, Backend API & Đồng bộ cốt lõi | ✅ Hoàn thành | Auth RBAC, Firestore Rules, Progress Sync, SM-2 SRS, Code-splitting |
| **GĐ 2** | Kho học liệu 1.200+ từ HSK 1–4 & 50 Bộ thủ | ⏳ Chưa làm | Chia chunk tĩnh theo HSK 1/2/3/4, tìm kiếm & phân trang |
| **GĐ 3** | Sổ tay cá nhân, Dashboard tiến độ & URL Routing | ⏳ Chưa làm | `/api/notebook`, 2 tab mới (`Tiến Độ`, `Sổ Tay`), History API routing |
| **GĐ 4** | Audio phát âm chuẩn Bắc Kinh (Edge TTS + Cache) | ⏳ Chưa làm | `/api/tts` + Firebase Storage cache + fallback Web Speech |
| **GĐ 5** | AI Gia sư tiếng Trung (Gemini 2.5 Flash) | ⏳ Chưa làm | `/api/ai` (20 lượt/ngày/học viên, Admin không giới hạn), Chấm câu & Roleplay |

---

## Checklist Chi Tiết Từng Giai Đoạn

### Giai đoạn 1: Bảo mật, Backend API & Đồng bộ cốt lõi ✅
- [x] Cài đặt `firebase-admin`, gỡ thư viện thừa (`@react-oauth/google`, `jwt-decode`)
- [x] Xây dựng `api/_lib/firebaseAdmin.js`, `api/_lib/authMiddleware.js`, `api/_lib/srs.js`
- [x] Tạo API `api/me.js`, `api/admin/users.js`, `api/progress.js`, `api/srs.js`
- [x] Khóa `firestore.rules` và cập nhật `vercel.json`
- [x] Vá toàn bộ lỗ hổng bảo mật trên FE (`AuthContext.jsx`, `AuthGate.jsx`, `AdminApprovalModal.jsx`, `firebase.js`)
- [x] Đồng bộ Milestones, Study Plan, Daily Streak, Bảng Phấn (`ProgressContext.jsx`)
- [x] Triển khai SM-2 SRS & sửa bug đổi cấp độ khi Quiz (`FlashcardDeck.jsx`)
- [x] Code-splitting (`React.lazy`) giảm bundle chính còn 365 kB
- [ ] *(Cấu hình Production)* Thêm `FIREBASE_SERVICE_ACCOUNT_KEY`, `ADMIN_EMAILS`, `AUTO_APPROVE_USERS` lên Vercel & Publish `firestore.rules`

---

### Giai đoạn 2: Kho Học Liệu 1.200+ Từ HSK 1–4 & 50 Bộ Thủ ⏳
- [ ] Bổ sung đủ **50 bộ thủ cốt lõi** trong `src/data/radicalsData.js`
- [ ] Tạo bộ từ vựng chuẩn tách chunk: `src/data/hsk/hsk1.js`, `hsk2.js`, `hsk3.js`, `hsk4.js` (tổng ≥ 1.200 từ)
- [ ] Tạo loader dynamic import `src/data/hsk/index.js` theo cấp độ HSK
- [ ] Cập nhật `FlashcardDeck.jsx` (thêm tab HSK 4, tải động theo cấp độ)
- [ ] Cập nhật `ChalkboardWriter.jsx` (thêm tab HSK 4, phân trang & tìm kiếm mượt 1.200+ từ)
- [ ] Cập nhật `HanziStrokes.jsx` hiển thị đủ 50 bộ thủ
- [ ] Viết script kiểm tra dữ liệu (`scripts/test_content.mjs`) & verify `npm run build`

---

### Giai đoạn 3: Sổ Tay Cá Nhân, Dashboard Tiến Độ & URL Routing ⏳
- [ ] Tạo `api/notebook.js` (Bookmarks, Ghi chú Hán-Việt, Custom Decks)
- [ ] Mở rộng `api/progress.js` & `ProgressContext.jsx` (Pinyin mastered, Grammar mastered, `dailyActivity[YYYY-MM-DD]`)
- [ ] Tạo `src/components/ProgressDashboard.jsx` (Streak, biểu đồ 14 ngày, top chữ hay viết sai, lịch sử Quiz)
- [ ] Tạo `src/components/NotebookView.jsx` (quản lý từ đã lưu, ghi chú, bộ thẻ riêng)
- [ ] Thêm nút bookmark ⭐ trên `FlashcardDeck.jsx` & nút đánh dấu đã thuộc trên `PinyinMaster.jsx` / `GrammarMaster.jsx`
- [ ] Tích hợp URL Routing (`pushState` / `popstate`) cho 9 tab trong `App.jsx` & `Navbar.jsx`
- [ ] Kiểm thử API `notebook` & `npm run build`

---

### Giai đoạn 4: Audio Phát Âm Chuẩn Bắc Kinh (Edge TTS + Storage Cache) ⏳
- [ ] Cài đặt thư viện Edge TTS tương thích Node/Vercel Serverless
- [ ] Tạo `api/tts.js` (verify token, hash `sha256`, cache MP3 trên Firebase Storage, fallback rõ ràng)
- [ ] Cập nhật `src/utils/speech.js` ưu tiên `/api/tts` + client audio cache + fallback `window.speechSynthesis`
- [ ] Thêm nút chọn tốc độ đọc (Chậm 0.75x / Chuẩn 1.0x) trên `FlashcardDeck.jsx` & `GrammarMaster.jsx`
- [ ] Kiểm thử `api/tts.js` & xác nhận cache hit trên Storage

---

### Giai đoạn 5: AI Gia Sư Tiếng Trung (Gemini 2.5 Flash) ⏳
- [ ] Tạo `api/ai.js` (verify token, rate limit 20 lượt/ngày cho học viên, Admin không giới hạn)
- [ ] Hỗ trợ mode `grammar-check` (chấm & sửa câu đặt theo tư duy tiếng Việt)
- [ ] Hỗ trợ mode `roleplay` (hội thoại đóng vai HSK 1–4 kèm Pinyin, dịch nghĩa, gợi ý)
- [ ] Tạo `src/components/AiTutorPanel.jsx` và tích hợp vào `GrammarMaster.jsx` + chế độ Roleplay
- [ ] Thêm biến `GEMINI_API_KEY` vào `.env.example` và hướng dẫn cấu hình Vercel
- [ ] Kiểm thử rate-limit (`429`), auth (`401`) và `npm run build`
