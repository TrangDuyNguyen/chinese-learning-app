import { requireAuth, sendJson, parseJsonBody } from './_lib/authMiddleware.js';

export const STUDENT_DAILY_LIMIT = 20;
const GEMINI_MODEL = 'gemini-2.5-flash';

function getVietnamDateString() {
  // UTC+7 daily reset boundary
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
}

function buildUsagePayload(usedCount, isAdmin) {
  return {
    used: usedCount,
    limit: isAdmin ? null : STUDENT_DAILY_LIMIT,
    remaining: isAdmin ? null : Math.max(0, STUDENT_DAILY_LIMIT - usedCount),
    isUnlimited: isAdmin,
  };
}

function buildGrammarCheckPrompt({ lessonTitle, formula, userSentence }) {
  return `Bạn là Gia sư Tiếng Trung giàu kinh nghiệm chuyên dạy học viên người Việt Nam.
Bài ngữ pháp đang học: "${lessonTitle || 'Ngữ pháp tiếng Trung'}"
Công thức mục tiêu: "${formula || 'Chuẩn trật tự từ tiếng Trung'}"
Câu học viên vừa đặt: "${userSentence}"

Hãy chấm điểm và nhận xét theo tư duy đối chiếu Việt - Trung (đặc biệt chỉ ra nếu học viên mắc lỗi dịch từng từ word-by-word từ tiếng Việt sang tiếng Trung, sai vị trí trạng ngữ thời gian/địa điểm, thiếu trợ từ/bổ ngữ, hoặc dùng từ chưa tự nhiên).

Trả về ĐÚNG JSON hợp lệ theo schema sau (không kèm markdown):
{
  "isCorrect": boolean,
  "score": number (0..100),
  "feedbackVi": "Nhận xét ngắn gọn, dễ hiểu bằng tiếng Việt, chỉ rõ điểm đúng hoặc lỗi dịch từng từ nếu có",
  "correctedZh": "Câu tiếng Trung chuẩn xác nhất (chữ Hán giản thể)",
  "correctedPinyin": "Pinyin có dấu thanh điệu chuẩn cho câu correctedZh",
  "naturalSuggestion": "Một cách diễn đạt tự nhiên hơn của người bản xứ Bắc Kinh (kèm Pinyin và nghĩa Việt ngắn)"
}`;
}

function buildRoleplayPrompt({ scenario, hskLevel, history, userMessage }) {
  const historyLines = (Array.isArray(history) ? history.slice(-8) : [])
    .map((m) => `${m.role === 'ai' ? 'Đối tác (AI)' : 'Học viên'}: ${String(m.text || '').slice(0, 200)}`)
    .join('\n');

  return `Bạn đang đóng vai người bản xứ Trung Quốc giao tiếp thực tế với học viên người Việt.
Tình huống hội thoại: "${scenario}"
Trình độ mục tiêu: "${hskLevel || 'HSK 2'}" (chỉ dùng từ vựng và cấu trúc câu phù hợp trình độ này, câu ngắn gọn tự nhiên 1-2 câu).
${historyLines ? `Lịch sử hội thoại gần nhất:\n${historyLines}\n` : ''}
Học viên vừa nói: "${userMessage}"

Hãy phản hồi tự nhiên đúng vai diễn trong tình huống, đồng thời nếu câu của học viên có lỗi ngữ pháp/dùng từ nhỏ thì nhắc nhẹ 1 dòng bằng tiếng Việt, và gợi ý 1 câu trả lời tiếp theo cho học viên.

Trả về ĐÚNG JSON hợp lệ theo schema sau (không kèm markdown):
{
  "replyZh": "Câu đáp lại bằng chữ Hán giản thể tự nhiên",
  "replyPinyin": "Pinyin có dấu thanh điệu của replyZh",
  "replyVi": "Nghĩa tiếng Việt của câu replyZh",
  "feedbackVi": "Góp ý ngắn bằng tiếng Việt nếu câu học viên vừa nói chưa tự nhiên (hoặc khen ngắn nếu đã chuẩn)",
  "hintForUser": "Gợi ý 1 câu chữ Hán (kèm Pinyin + nghĩa Việt) để học viên có thể nói ở lượt tiếp theo"
}`;
}

async function callGeminiJson(prompt, apiKey) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.4,
        maxOutputTokens: 700,
        responseMimeType: 'application/json',
      },
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.message || `Gemini API lỗi (${res.status})`;
    throw new Error(msg);
  }

  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  if (!rawText) {
    throw new Error('Gemini không trả về nội dung.');
  }

  const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
  return JSON.parse(cleaned);
}

export default async function handler(req, res) {
  const ctx = await requireAuth(req, res, { requireApproved: true });
  if (!ctx) return;

  const { uid, user, db } = ctx;
  const isAdmin = user.role === 'admin';
  const today = getVietnamDateString();
  const usageRef = db.collection('ai_usage').doc(uid);

  if (req.method === 'GET') {
    try {
      const snap = await usageRef.get();
      const data = snap.exists ? snap.data() : null;
      const used = data && data.date === today ? Number(data.count) || 0 : 0;
      return sendJson(res, 200, {
        usage: buildUsagePayload(used, isAdmin),
        configured: Boolean(process.env.GEMINI_API_KEY),
      });
    } catch (err) {
      console.error('GET /api/ai error:', err);
      return sendJson(res, 500, { error: 'Không thể kiểm tra hạn mức AI.' });
    }
  }

  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method Not Allowed' });
  }

  const body = await parseJsonBody(req);
  const mode = String(body.mode || '').trim();

  if (mode !== 'grammar-check' && mode !== 'roleplay') {
    return sendJson(res, 400, { error: 'Chế độ AI không hợp lệ (grammar-check hoặc roleplay).' });
  }

  if (mode === 'grammar-check') {
    const userSentence = String(body.userSentence || '').trim();
    if (!userSentence || Array.from(userSentence).length > 250) {
      return sendJson(res, 400, { error: 'Vui lòng nhập câu cần chấm (1–250 ký tự).' });
    }
  } else {
    const scenario = String(body.scenario || '').trim();
    const userMessage = String(body.userMessage || '').trim();
    if (!scenario || !userMessage || Array.from(userMessage).length > 250) {
      return sendJson(res, 400, { error: 'Thiếu tình huống hoặc lời thoại (tối đa 250 ký tự).' });
    }
  }

  // Enforce daily rate limit (20/day for students, unlimited for Admin) BEFORE calling Gemini
  let currentUsed = 0;
  try {
    const snap = await usageRef.get();
    const prev = snap.exists ? snap.data() : null;
    currentUsed = prev && prev.date === today ? Number(prev.count) || 0 : 0;

    if (!isAdmin && currentUsed >= STUDENT_DAILY_LIMIT) {
      return sendJson(res, 429, {
        error: `Bạn đã dùng hết ${STUDENT_DAILY_LIMIT} lượt AI Gia sư miễn phí trong ngày hôm nay. Hẹn gặp lại bạn vào ngày mai!`,
        code: 'RATE_LIMITED',
        usage: buildUsagePayload(currentUsed, false),
      });
    }
  } catch (err) {
    console.error('Rate limit read error:', err);
    return sendJson(res, 500, { error: 'Không thể kiểm tra lượt sử dụng AI.' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return sendJson(res, 503, {
      error: 'Máy chủ chưa cấu hình GEMINI_API_KEY cho AI Gia sư.',
      code: 'AI_NOT_CONFIGURED',
      usage: buildUsagePayload(currentUsed, isAdmin),
    });
  }

  try {
    const prompt =
      mode === 'grammar-check'
        ? buildGrammarCheckPrompt({
            lessonTitle: String(body.lessonTitle || '').slice(0, 140),
            formula: String(body.formula || '').slice(0, 200),
            userSentence: String(body.userSentence || '').trim(),
          })
        : buildRoleplayPrompt({
            scenario: String(body.scenario || '').trim().slice(0, 120),
            hskLevel: String(body.hskLevel || 'HSK 2').trim().slice(0, 20),
            history: body.history,
            userMessage: String(body.userMessage || '').trim(),
          });

    const aiResult = await callGeminiJson(prompt, apiKey);

    const nextUsed = currentUsed + 1;
    await usageRef.set(
      {
        uid,
        date: today,
        count: nextUsed,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );

    if (mode === 'grammar-check') {
      return sendJson(res, 200, {
        isCorrect: Boolean(aiResult.isCorrect),
        score: Math.max(0, Math.min(100, Number(aiResult.score) || 0)),
        feedbackVi: String(aiResult.feedbackVi || ''),
        correctedZh: String(aiResult.correctedZh || ''),
        correctedPinyin: String(aiResult.correctedPinyin || ''),
        naturalSuggestion: String(aiResult.naturalSuggestion || ''),
        usage: buildUsagePayload(nextUsed, isAdmin),
      });
    }

    return sendJson(res, 200, {
      replyZh: String(aiResult.replyZh || ''),
      replyPinyin: String(aiResult.replyPinyin || ''),
      replyVi: String(aiResult.replyVi || ''),
      feedbackVi: String(aiResult.feedbackVi || ''),
      hintForUser: String(aiResult.hintForUser || ''),
      usage: buildUsagePayload(nextUsed, isAdmin),
    });
  } catch (err) {
    console.error('POST /api/ai Gemini error:', err);
    return sendJson(res, 502, {
      error: 'AI Gia sư tạm thời không phản hồi được. Vui lòng thử lại sau giây lát.',
      code: 'AI_UPSTREAM_ERROR',
      usage: buildUsagePayload(currentUsed, isAdmin),
    });
  }
}
