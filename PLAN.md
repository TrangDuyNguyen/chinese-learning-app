# Kế Hoạch Phát Triển Tổng Thể — Hán Ngữ Zero to Hero

> Tài liệu này tổng hợp kiến trúc kỹ thuật và lộ trình triển khai từ **Giai đoạn 1** đến **Giai đoạn 5**, được thống nhất theo tiêu chuẩn gọn nhẹ trên **Vercel Serverless + Firebase**, tối ưu chi phí và giữ bundle Frontend nhỏ gọn.

---

## Kiến Trúc Tổng Thể Hệ Thống

```mermaid
flowchart LR
  subgraph FE["Frontend (React + Vite + Tailwind)"]
    UI["Navbar Tabs + URL Routing"]
    LEARN["Pinyin / Hanzi / Flashcard SM-2 / Grammar / Planner"]
    DASH["Dashboard Tiến Độ + Sổ Tay Cá Nhân + AI Tutor"]
    STATIC["Dữ liệu tĩnh tách chunk (HSK 1-4: 1200+ từ, 50 Bộ thủ)"]
  end

  subgraph BE["Vercel Serverless API (/api/*)"]
    ME["/api/me (Auth & Profile)"]
    ADMIN["/api/admin/users (RBAC & Phê duyệt)"]
    PROG["/api/progress (Milestones, Streak, Bảng Phấn)"]
    SRS["/api/srs (SM-2 & Quiz History)"]
    NOTE["/api/notebook (Bookmarks, Notes, Custom Decks)"]
    TTS["/api/tts (Edge TTS Proxy + Storage Cache)"]
    AI["/api/ai (Gemini 2.5 Flash + Rate Limit)"]
  end

  subgraph CLOUD["Cloud Services"]
    FA["Firebase Auth + Admin SDK"]
    FS["Firestore (Locked Rules)"]
    ST["Firebase Storage (Cache MP3)"]
    GEM["Google Gemini API"]
  end

  UI --> LEARN
  UI --> DASH
  LEARN --> STATIC
  LEARN --> BE
  DASH --> BE
  BE --> FA
  BE --> FS
  TTS --> ST
  AI --> GEM
```

---

## Giai đoạn 1: Bảo Mật, Backend Nền Tảng & Đồng Bộ Cốt Lõi (Đã hoàn thành ✅)
- **Backend (`/api/*`)**:
  - `api/_lib/firebaseAdmin.js`, `api/_lib/authMiddleware.js`, `api/_lib/srs.js`
  - `api/me.js`, `api/admin/users.js`, `api/progress.js`, `api/srs.js`
  - `firestore.rules` khóa hoàn toàn truy cập trực tiếp từ client.
- **Frontend**:
  - Xóa bypass `?test_mode=1`, `norm.includes('admin')`, `VITE_ADMIN_PASSCODE`, và `onSnapshot` toàn bộ user.
  - Bổ sung màn hình **Chờ phê duyệt** / **Bị từ chối** trong `AuthGate.jsx`.
  - Tạo `ProgressContext.jsx` đồng bộ Cloud (Milestones, Study Plan, Daily Streak, thống kê Bảng Phấn) tách cache theo `uid`.
  - Nâng cấp `FlashcardDeck.jsx` với thuật toán **SM-2 SRS**, lưu lịch sử Quiz và sửa bug đổi cấp độ HSK khi đang Quiz.
  - Code-splitting giảm bundle chính xuống ~365 kB (~99.8 kB gzip).

---

## Giai đoạn 2: Kho Học Liệu Đầy Đủ (1.200+ Từ HSK 1–4 & 50 Bộ Thủ)
**Mục tiêu**: Nạp đầy đủ học liệu chuẩn như cam kết trên giao diện (không cần làm Admin CMS), chia chunk dữ liệu để không làm nặng lần tải đầu.

### Thay đổi dự kiến
1. **Dữ liệu 50 Bộ Thủ (`src/data/radicalsData.js`)**:
   - Bổ sung thêm 26 bộ thủ cốt lõi để đủ **50 bộ thủ** thường gặp nhất (đầy đủ nét, pinyin, âm Hán-Việt, ý nghĩa, chữ ví dụ).
2. **Dữ liệu 1.200+ Từ Vựng HSK 1–4 (tách file theo cấp độ)**:
   - Tạo thư mục `src/data/hsk/`:
     - `src/data/hsk/hsk1.js` (~150 từ)
     - `src/data/hsk/hsk2.js` (~150 từ)
     - `src/data/hsk/hsk3.js` (~300 từ)
     - `src/data/hsk/hsk4.js` (~600+ từ)
   - Mỗi từ có đủ: `id`, `char`, `traditional`, `pinyin`, `hvd` (âm Hán-Việt), `meaning`, `type`, `category`, `level`, `example` (`zh`, `pinyin`, `vi`).
   - Dùng **Dynamic Import** (`import('./hsk/hsk1.js')`, ...) trong `FlashcardDeck.jsx` và `ChalkboardWriter.jsx` để chỉ tải cấp độ người học chọn.
3. **Cập nhật UI bộ lọc & phân trang nhẹ**:
   - Thêm tab lọc **HSK 4** trong `FlashcardDeck.jsx` và `ChalkboardWriter.jsx`.
   - Thêm tìm kiếm nhanh theo Hán tự / Pinyin / Hán-Việt / Nghĩa Việt và phân trang danh sách từ ở Bảng Phấn để render mượt 1.200+ từ.

### Kiểm thử GĐ 2
- `npm run build` kiểm tra bundle chính không phình to, các chunk `hsk1..hsk4` tách riêng.
- Script kiểm tra tính hợp lệ dữ liệu (đủ 50 bộ thủ, ≥ 1.200 từ, không trùng `id`, không thiếu trường bắt buộc).

---

## Giai đoạn 3: Sổ Tay Cá Nhân, URL Routing & Dashboard Tiến Độ
**Mục tiêu**: Cá nhân hóa trải nghiệm học tập, trực quan hóa tiến độ và hỗ trợ điều hướng URL chuẩn web app.

### Thay đổi dự kiến
1. **Backend `api/notebook.js`** *(lưu tại Firestore `notebooks/{uid}`)*:
   - `GET /api/notebook`: Lấy danh sách từ đã bookmark, ghi chú cá nhân và bộ thẻ tự tạo (`customDecks`).
   - `POST /api/notebook`: Toggle bookmark từ vựng, lưu/sửa ghi chú mẹo nhớ Hán-Việt, tạo/sửa `customDecks`.
   - `DELETE /api/notebook`: Xóa từ khỏi sổ tay hoặc xóa bộ thẻ riêng.
2. **Mở rộng `api/progress.js` & `ProgressContext.jsx`**:
   - Lưu thêm `pinyinMastered` (các âm Pinyin đã đánh dấu thuộc) và `grammarMastered` (các bài ngữ pháp đã hoàn thành).
   - Ghi nhận `dailyActivity[YYYY-MM-DD]` (số thẻ ôn, số chữ viết, số câu quiz) để vẽ biểu đồ 14 ngày.
3. **Giao diện mới**:
   - `src/components/ProgressDashboard.jsx` (**Tab "Tiến Độ"**):
     - Thẻ tổng quan: Daily Streak, số từ đã thuộc / cần ôn hôm nay, tiến độ Lộ trình, điểm Quiz trung bình.
     - Biểu đồ hoạt động 14 ngày gần nhất.
     - Danh sách **"Chữ Hán hay viết sai nét"** (lấy từ `writingStats.chars`), bấm vào mở thẳng trên Bảng Phấn để luyện lại.
   - `src/components/NotebookView.jsx` (**Tab "Sổ Tay"**):
     - Quản lý từ đã đánh dấu ⭐, sửa ghi chú cá nhân, tạo bộ thẻ ôn tập riêng (chạy SM-2 hoặc gửi sang Bảng Phấn).
   - Thêm nút **⭐ Lưu vào Sổ Tay** trên thẻ `FlashcardDeck.jsx`.
4. **URL Routing (`App.jsx` & `Navbar.jsx`)**:
   - Đồng bộ `activeTab` với đường dẫn URL (`/roadmap`, `/pinyin`, `/hanzi`, `/vocabulary`, `/grammar`, `/planner`, `/dashboard`, `/notebook`, `/resources`) bằng History API (`pushState` / `popstate`).

### Kiểm thử GĐ 3
- Test API `api/notebook.js` (`401` khi thiếu token, CRUD bookmark & custom deck).
- Kiểm tra reload / Back / Forward trình duyệt giữ đúng tab theo URL; đồng bộ Sổ tay & Dashboard giữa 2 trình duyệt.

---

## Giai đoạn 4: Audio Phát Âm Chuẩn Bắc Kinh (Edge TTS + Firebase Storage Cache)
**Mục tiêu**: Phát âm mượt mà, chuẩn giọng Bắc Kinh (`zh-CN-XiaoxiaoNeural` / `zh-CN-YunxiNeural`) trên mọi thiết bị, miễn phí API TTS và cache MP3 vĩnh viễn.

### Thay đổi dự kiến
1. **Backend `api/tts.js`**:
   - Xác thực Firebase ID Token (chống lạm dụng endpoint).
   - Validate input: `text` (1–120 ký tự), `voice` (`female` | `male`), `rate` (`slow` | `normal`).
   - Tạo key hash `sha256(text + voice + rate)` → kiểm tra file `tts-cache/{hash}.mp3` trên **Firebase Storage**.
   - Nếu đã có cache → trả về Signed URL / Public Cache URL ngay.
   - Nếu chưa có → gọi **Edge TTS** sinh buffer MP3 → upload lên Firebase Storage → trả về URL.
2. **Frontend `src/utils/speech.js`**:
   - Ưu tiên gọi `/api/tts` (kèm bộ nhớ đệm URL phía client để bấm nghe lại phát tức thì không gọi lại API).
   - Tự động fallback sang `window.speechSynthesis` nếu mất mạng hoặc server TTS gặp sự cố.
   - Thêm nút chọn tốc độ đọc **Chậm (0.75x)** / **Chuẩn (1.0x)** trên `FlashcardDeck.jsx` và `GrammarMaster.jsx`.

### Kiểm thử GĐ 4
- Test `api/tts.js` trả `401` khi thiếu token, `400` khi text quá dài/rỗng, và xác nhận lần gọi thứ 2 hit cache Storage.
- Kiểm tra thực tế phát âm trên Desktop + Mobile (Safari iOS / Chrome Android).

---

## Giai đoạn 5: AI Gia Sư Tiếng Trung (Gemini 2.5 Flash)
**Mục tiêu**: Hỗ trợ học viên luyện đặt câu ngữ pháp và phản xạ hội thoại thực tế với giải thích theo tư duy người Việt.

### Thay đổi dự kiến
1. **Backend `api/ai.js`**:
   - Xác thực token + **Rate Limit** lưu tại Firestore (`ai_usage/{uid}`): giới hạn **20 lượt/ngày** cho học viên thường, **không giới hạn** cho Admin.
   - Mode `grammar-check`: Nhận `{ lessonTitle, formula, userSentence }` → gọi **Gemini API (`gemini-2.5-flash`)** chấm điểm, chỉ lỗi dịch từng từ (word-by-word), sửa câu chuẩn bản xứ (trả về JSON `{ isCorrect, score, feedbackVi, correctedZh, correctedPinyin, naturalSuggestion }`).
   - Mode `roleplay`: Hội thoại đóng vai theo chủ đề HSK 1–4 (gọi món, mua sắm, hỏi đường, phỏng vấn...) → trả về `{ replyZh, replyPinyin, replyVi, hintForUser }` kèm nút nghe đọc qua Edge TTS.
2. **Frontend `src/components/AiTutorPanel.jsx`**:
   - Gắn khung **"Tự đặt câu & AI chấm bài"** ngay bên dưới mỗi bài học trong `GrammarMaster.jsx`.
   - Giao diện luyện hội thoại **AI Roleplay** theo tình huống HSK 1–4 (có bật/tắt Pinyin, dịch nghĩa và hiển thị số lượt AI còn lại trong ngày).

### Kiểm thử GĐ 5
- Test `api/ai.js`: `401` khi thiếu token, `429` khi học viên vượt 20 lượt/ngày, Admin bypass rate limit.
- Kiểm tra thực tế trên `vercel dev` với `GEMINI_API_KEY`.
