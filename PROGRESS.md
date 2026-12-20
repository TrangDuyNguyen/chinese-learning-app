# Theo Dõi Tiến Độ Dự Án — Hán Ngữ Zero to Hero

Cập nhật lần cuối: `2026-12-20`

## Tổng Quan Các Giai Đoạn

| Giai đoạn | Tên hạng mục | Trạng thái | Ghi chú |
| :--- | :--- | :---: | :--- |
| **GĐ 1** | Bảo mật, Backend API & Đồng bộ cốt lõi | ✅ Hoàn thành | Auth RBAC, Firestore Rules, Progress Sync, SM-2 SRS, Code-splitting |
| **GĐ 2** | Kho học liệu 1.200+ từ HSK 1–4 & 50 Bộ thủ | ✅ Hoàn thành | 50 Bộ thủ, 1.200 từ HSK 1–4 chia 4 chunk động, tìm kiếm & phân trang |
| **GĐ 3** | Sổ tay cá nhân, Dashboard tiến độ & URL Routing | ✅ Hoàn thành | `/api/notebook`, 2 tab mới (`Tiến Độ`, `Sổ Tay`), History API routing 9 tab |
| **GĐ 4** | Audio phát âm chuẩn Bắc Kinh (Edge TTS + Cache) | ✅ Hoàn thành | `/api/tts` (Sec-MS-GEC v2) + Firebase Storage cache + tốc độ 0.75x/1.0x |
| **GĐ 5** | AI Gia sư tiếng Trung (Gemini 2.5 Flash) | ✅ Hoàn thành | `/api/ai` (20 lượt/ngày/học viên, Admin không giới hạn), Chấm câu & Roleplay |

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
- [x] Code-splitting (`React.lazy`) giảm bundle chính còn ~378 kB (~103.5 kB gzip)
- [x] *(Cấu hình Production)* Thêm `FIREBASE_SERVICE_ACCOUNT_KEY`, `ADMIN_EMAILS`, `AUTO_APPROVE_USERS` lên Vercel & Publish `firestore.rules`

---

### Giai đoạn 2: Kho Học Liệu 1.200+ Từ HSK 1–4 & 50 Bộ Thủ ✅
- [x] Bổ sung đủ **50 bộ thủ cốt lõi** trong `src/data/radicalsData.js`
- [x] Tạo bộ từ vựng chuẩn tách chunk: `src/data/hsk/hsk1.js` (150), `hsk2.js` (150), `hsk3.js` (300), `hsk4.js` (600) — tổng 1.200 từ
- [x] Tạo loader dynamic import `src/data/hsk/index.js` theo cấp độ HSK kèm bộ đệm RAM
- [x] Cập nhật `FlashcardDeck.jsx` (thêm tab HSK 4, tìm kiếm nhanh, tải động theo cấp độ)
- [x] Cập nhật `ChalkboardWriter.jsx` (thêm tab HSK 4, phân trang 25 mục/trang & tìm kiếm mượt 1.200 từ)
- [x] Cập nhật `HanziStrokes.jsx` hiển thị đủ 50 bộ thủ
- [x] Viết script kiểm tra dữ liệu (`scripts/test_content.mjs`) & verify `npm run build`

---

### Giai đoạn 3: Sổ Tay Cá Nhân, Dashboard Tiến Độ & URL Routing ✅
- [x] Tạo `api/notebook.js` (Bookmarks, Ghi chú Hán-Việt, Custom Decks)
- [x] Mở rộng `api/progress.js`, `api/srs.js` & `ProgressContext.jsx` (`pinyinMastered`, `grammarMastered`, `dailyActivity[YYYY-MM-DD]`)
- [x] Tạo `src/components/ProgressDashboard.jsx` (Streak, biểu đồ 14 ngày, top chữ hay viết sai, lịch sử Quiz)
- [x] Tạo `src/components/NotebookView.jsx` (quản lý từ đã lưu ⭐, ghi chú Hán-Việt, tạo bộ thẻ riêng & ôn SM-2)
- [x] Thêm nút bookmark ⭐ trên `FlashcardDeck.jsx` & nút đánh dấu đã thuộc trên `PinyinMaster.jsx` / `GrammarMaster.jsx`
- [x] Tích hợp URL Routing (`pushState` / `popstate`) cho 9 tab trong `App.jsx` & `Navbar.jsx`
- [x] Kiểm thử API `notebook` (`scripts/test_api.mjs`) & E2E Browser (`scripts/test_browser_e2e.mjs`)

---

### Giai đoạn 4: Audio Phát Âm Chuẩn Bắc Kinh (Edge TTS + Storage Cache) ✅
- [x] Xây dựng client Edge Neural TTS (`api/_lib/edgeTts.js` chuẩn `Sec-MS-GEC` v2) tương thích Node/Vercel Serverless
- [x] Tạo `api/tts.js` (verify token, hash `sha256`, cache MP3 trên Firebase Storage + `/tmp` fallback)
- [x] Cập nhật `src/utils/speech.js` ưu tiên `/api/tts` + client audio cache + fallback `window.speechSynthesis`
- [x] Thêm nút chọn tốc độ đọc (Chậm 0.75x / Chuẩn 1.0x) đồng bộ trên `FlashcardDeck.jsx` & `GrammarMaster.jsx`
- [x] Kiểm thử `api/tts.js` (401, 400, tổng hợp Edge TTS thực tế & xác nhận cache hit trên Storage)

---

### Giai đoạn 5: AI Gia Sư Tiếng Trung (Gemini 2.5 Flash) ✅
- [x] Tạo `api/ai.js` (verify token, rate limit 20 lượt/ngày cho học viên tại `ai_usage/{uid}`, Admin không giới hạn)
- [x] Hỗ trợ mode `grammar-check` (chấm & sửa câu đặt theo tư duy tiếng Việt)
- [x] Hỗ trợ mode `roleplay` (hội thoại đóng vai HSK 1–4 kèm Pinyin, dịch nghĩa, gợi ý câu tiếp theo)
- [x] Tạo `src/components/AiTutorPanel.jsx` và tích hợp vào `GrammarMaster.jsx` + chế độ Roleplay
- [x] Thêm biến `GEMINI_API_KEY` và `FIREBASE_STORAGE_BUCKET` vào `.env.example`
- [x] Kiểm thử rate-limit (`429`), Admin bypass, auth (`401`), Browser E2E và `npm run build`
