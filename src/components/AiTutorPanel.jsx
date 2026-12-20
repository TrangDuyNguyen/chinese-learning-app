import React, { useState, useEffect } from 'react';
import {
  Bot,
  Send,
  Volume2,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  MessageSquare,
  PenLine,
  Eye,
  EyeOff,
  Loader2,
  RotateCcw,
  Crown,
} from 'lucide-react';
import { api } from '../services/api';
import { speakChinese } from '../utils/speech';
import { useAuth } from '../context/AuthContext';

const ROLEPLAY_SCENARIOS = [
  {
    id: 'restaurant',
    title: 'Gọi món tại nhà hàng Bắc Kinh',
    level: 'HSK 1',
    openingZh: '你好！欢迎光临，请问你想吃什么？',
    openingPinyin: 'Nǐ hǎo! Huānyíng guānglín, qǐngwèn nǐ xiǎng chī shénme?',
    openingVi: 'Xin chào! Chào mừng quý khách, xin hỏi bạn muốn ăn gì?',
    sampleReply: '我想吃北京烤鸭和一碗米饭。',
  },
  {
    id: 'shopping',
    title: 'Mua sắm & mặc cả ở cửa hàng',
    level: 'HSK 2',
    openingZh: '你好！这件衣服很适合你，要试试吗？',
    openingPinyin: 'Nǐ hǎo! Zhè jiàn yīfu hěn shìhé nǐ, yào shìshi ma?',
    openingVi: 'Chào bạn! Bộ đồ này rất hợp với bạn, bạn muốn thử không?',
    sampleReply: '这件衣服多少钱？可以便宜一点儿吗？',
  },
  {
    id: 'directions',
    title: 'Hỏi đường & bắt tàu điện ngầm',
    level: 'HSK 3',
    openingZh: '你好，我看你好像迷路了，需要帮忙吗？',
    openingPinyin: 'Nǐ hǎo, wǒ kàn nǐ hǎoxiàng mílù le, xūyào bāngmáng ma?',
    openingVi: 'Chào bạn, trông bạn hình như bị lạc đường, có cần giúp đỡ không?',
    sampleReply: '请问去北京火车站怎么走？坐地铁方便吗？',
  },
  {
    id: 'interview',
    title: 'Phỏng vấn xin việc công ty Trung Quốc',
    level: 'HSK 4',
    openingZh: '你好，请先用中文简单介绍一下你自己和你的工作经验。',
    openingPinyin: 'Nǐ hǎo, qǐng xiān yòng Zhōngwén jiǎndān jièshào yíxià nǐ zìjǐ hé nǐ de gōngzuò jīngyàn.',
    openingVi: 'Xin chào, mời bạn giới thiệu ngắn gọn về bản thân và kinh nghiệm làm việc bằng tiếng Trung.',
    sampleReply: '您好，我叫明英，大学毕业两年了，对这份工作非常感兴趣。',
  },
];

export default function AiTutorPanel({ selectedLesson, speechRate = 'normal' }) {
  const { currentUser, isAdmin } = useAuth();

  const [tab, setTab] = useState('grammar-check'); // 'grammar-check' | 'roleplay'
  const [usage, setUsage] = useState({
    used: 0,
    limit: isAdmin ? null : 20,
    remaining: isAdmin ? null : 20,
    isUnlimited: isAdmin,
  });

  // Grammar Checker state
  const [userSentence, setUserSentence] = useState('');
  const [checkingGrammar, setCheckingGrammar] = useState(false);
  const [grammarResult, setGrammarResult] = useState(null);
  const [grammarError, setGrammarError] = useState('');

  // Roleplay state
  const [scenarioId, setScenarioId] = useState(ROLEPLAY_SCENARIOS[0].id);
  const activeScenario =
    ROLEPLAY_SCENARIOS.find((s) => s.id === scenarioId) || ROLEPLAY_SCENARIOS[0];
  const [messages, setMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const [chatError, setChatError] = useState('');
  const [showRoleplayPinyin, setShowRoleplayPinyin] = useState(true);
  const [showRoleplayVi, setShowRoleplayVi] = useState(true);

  // Load initial quota
  useEffect(() => {
    if (!currentUser || currentUser.isLocalDevFallback) return;
    api
      .getAiUsage()
      .then((res) => {
        if (res?.usage) setUsage(res.usage);
      })
      .catch(() => {});
  }, [currentUser]);

  // Reset grammar feedback when switching grammar lessons
  useEffect(() => {
    setGrammarResult(null);
    setGrammarError('');
  }, [selectedLesson?.id]);

  // Initialize roleplay greeting whenever scenario changes
  useEffect(() => {
    setMessages([
      {
        role: 'ai',
        zh: activeScenario.openingZh,
        pinyin: activeScenario.openingPinyin,
        vi: activeScenario.openingVi,
        hint: activeScenario.sampleReply,
      },
    ]);
    setChatError('');
    setChatInput('');
  }, [activeScenario]);

  const handleGrammarCheck = async (e) => {
    e.preventDefault();
    const trimmed = userSentence.trim();
    if (!trimmed || checkingGrammar) return;

    setCheckingGrammar(true);
    setGrammarError('');
    setGrammarResult(null);

    try {
      const res = await api.checkGrammarSentence({
        lessonTitle: selectedLesson?.title,
        formula: selectedLesson?.formula,
        userSentence: trimmed,
      });
      setGrammarResult(res);
      if (res?.usage) setUsage(res.usage);
    } catch (err) {
      if (err?.payload?.usage) setUsage(err.payload.usage);
      setGrammarError(
        err?.message || 'Không thể kết nối tới AI Gia sư. Hãy chắc chắn máy chủ đã cấu hình GEMINI_API_KEY.'
      );
    } finally {
      setCheckingGrammar(false);
    }
  };

  const handleSendRoleplay = async (e) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed || sendingChat) return;

    const nextHistory = [
      ...messages.map((m) => ({
        role: m.role,
        text: m.role === 'ai' ? m.zh : m.text,
      })),
    ];

    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setChatInput('');
    setSendingChat(true);
    setChatError('');

    try {
      const res = await api.sendRoleplayMessage({
        scenario: activeScenario.title,
        hskLevel: activeScenario.level,
        history: nextHistory,
        userMessage: trimmed,
      });
      if (res?.usage) setUsage(res.usage);
      setMessages((prev) => [
        ...prev,
        {
          role: 'ai',
          zh: res.replyZh,
          pinyin: res.replyPinyin,
          vi: res.replyVi,
          feedbackVi: res.feedbackVi,
          hint: res.hintForUser,
        },
      ]);
    } catch (err) {
      if (err?.payload?.usage) setUsage(err.payload.usage);
      setChatError(
        err?.message || 'AI Gia sư chưa phản hồi được. Hãy kiểm tra kết nối hoặc GEMINI_API_KEY.'
      );
    } finally {
      setSendingChat(false);
    }
  };

  return (
    <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-red-950 rounded-3xl border border-slate-800 p-6 sm:p-8 text-white shadow-xl space-y-6">
      {/* Header & Daily Quota Badge */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/30 text-amber-300 text-xs font-bold">
            <Bot className="w-3.5 h-3.5" />
            <span>AI Gia Sư Tiếng Trung • Gemini 2.5 Flash</span>
          </div>
          <h3 className="text-xl sm:text-2xl font-black text-white">
            Thực Hành Đặt Câu & Hội Thoại Phản Xạ Thực Tế
          </h3>
          <p className="text-xs text-slate-300">
            Chấm lỗi dịch từng từ (word-by-word) theo tư duy người Việt và đóng vai giao tiếp chuẩn Bắc Kinh.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Quota Pill */}
          <div className="px-3 py-1.5 rounded-xl bg-white/10 border border-white/15 text-xs font-semibold flex items-center gap-1.5">
            {usage.isUnlimited || isAdmin ? (
              <>
                <Crown className="w-3.5 h-3.5 text-amber-400" />
                <span className="text-amber-300">Admin: Không giới hạn lượt AI</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>
                  Lượt AI hôm nay:{' '}
                  <strong className={usage.remaining === 0 ? 'text-rose-400' : 'text-emerald-300'}>
                    còn {usage.remaining ?? 20}/{usage.limit ?? 20}
                  </strong>
                </span>
              </>
            )}
          </div>

          {/* Mode Tabs */}
          <div className="inline-flex bg-white/10 p-1 rounded-xl border border-white/10">
            <button
              type="button"
              onClick={() => setTab('grammar-check')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                tab === 'grammar-check'
                  ? 'bg-amber-400 text-slate-950 shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <PenLine className="w-3.5 h-3.5" />
              AI Chấm Câu
            </button>
            <button
              type="button"
              onClick={() => setTab('roleplay')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                tab === 'roleplay'
                  ? 'bg-amber-400 text-slate-950 shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              AI Roleplay
            </button>
          </div>
        </div>
      </div>

      {/* MODE 1: GRAMMAR SENTENCE CHECKER */}
      {tab === 'grammar-check' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1">
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
              Bài đang luyện: {selectedLesson?.title}
            </div>
            <div className="text-xs font-mono text-slate-200">
              Công thức: {selectedLesson?.formula}
            </div>
          </div>

          <form onSubmit={handleGrammarCheck} className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={userSentence}
                onChange={(e) => setUserSentence(e.target.value)}
                maxLength={250}
                placeholder="Tự đặt 1 câu tiếng Trung áp dụng công thức trên (vd: 我明天在家看书)..."
                className="flex-1 px-4 py-3 rounded-xl bg-white/10 border border-white/20 focus:border-amber-400 outline-none text-sm text-white placeholder:text-slate-400 font-hanzi"
              />
              <button
                type="submit"
                disabled={checkingGrammar || !userSentence.trim() || (!isAdmin && usage.remaining === 0)}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 font-extrabold text-xs shadow-lg transition-all shrink-0"
              >
                {checkingGrammar ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Đang chấm...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>AI Chấm Bài</span>
                  </>
                )}
              </button>
            </div>

            {selectedLesson?.examples?.[0]?.zh && (
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                <span> Thử nhanh mẫu câu:</span>
                <button
                  type="button"
                  onClick={() => setUserSentence(selectedLesson.examples[0].zh)}
                  className="px-2.5 py-0.5 rounded-lg bg-white/10 hover:bg-white/15 text-slate-200 font-hanzi transition-colors"
                >
                  {selectedLesson.examples[0].zh}
                </button>
              </div>
            )}
          </form>

          {grammarError && (
            <div className="p-3.5 rounded-2xl bg-rose-500/20 border border-rose-400/30 flex items-start gap-2.5 text-xs text-rose-200">
              <AlertCircle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
              <span>{grammarError}</span>
            </div>
          )}

          {grammarResult && (
            <div className="p-5 rounded-2xl bg-white/10 border border-white/15 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {grammarResult.isCorrect ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-xs font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Chuẩn ngữ pháp!
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 text-amber-200 border border-amber-400/30 text-xs font-bold">
                      <AlertCircle className="w-3.5 h-3.5" /> Cần chỉnh sửa thêm
                    </span>
                  )}
                </div>
                <div className="text-sm font-black text-amber-300">
                  Điểm AI: {grammarResult.score}/100
                </div>
              </div>

              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                {grammarResult.feedbackVi}
              </p>

              {grammarResult.correctedZh && (
                <div className="p-4 rounded-xl bg-slate-950/60 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                      Câu chuẩn bản xứ:
                    </div>
                    <div className="font-hanzi text-lg font-bold text-white">
                      {grammarResult.correctedZh}
                    </div>
                    {grammarResult.correctedPinyin && (
                      <div className="text-xs text-amber-200">{grammarResult.correctedPinyin}</div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => speakChinese(grammarResult.correctedZh, { rate: speechRate })}
                    className="self-start sm:self-center inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs shrink-0"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    Nghe đọc
                  </button>
                </div>
              )}

              {grammarResult.naturalSuggestion && (
                <div className="text-xs text-slate-300 border-t border-white/10 pt-3">
                  <strong className="text-amber-300">Gợi ý diễn đạt tự nhiên hơn:</strong>{' '}
                  {grammarResult.naturalSuggestion}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* MODE 2: AI ROLEPLAY CONVERSATION */}
      {tab === 'roleplay' && (
        <div className="space-y-4">
          {/* Scenario selector + Display toggles */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {ROLEPLAY_SCENARIOS.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => setScenarioId(sc.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                    scenarioId === sc.id
                      ? 'bg-red-600 text-white border-red-500 shadow'
                      : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                  }`}
                >
                  {sc.title} ({sc.level})
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => setShowRoleplayPinyin((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-slate-200"
              >
                {showRoleplayPinyin ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                <span>Pinyin</span>
              </button>
              <button
                type="button"
                onClick={() => setShowRoleplayVi((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-slate-200"
              >
                {showRoleplayVi ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                <span>Dịch Việt</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setMessages([
                    {
                      role: 'ai',
                      zh: activeScenario.openingZh,
                      pinyin: activeScenario.openingPinyin,
                      vi: activeScenario.openingVi,
                      hint: activeScenario.sampleReply,
                    },
                  ])
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-slate-200"
                title="Bắt đầu lại hội thoại"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Làm mới</span>
              </button>
            </div>
          </div>

          {/* Chat Thread */}
          <div className="max-h-80 overflow-y-auto space-y-3 p-4 rounded-2xl bg-slate-950/60 border border-white/10">
            {messages.map((msg, idx) =>
              msg.role === 'ai' ? (
                <div key={idx} className="flex flex-col items-start gap-1.5 max-w-xl">
                  <div className="p-3.5 rounded-2xl rounded-tl-sm bg-white/10 border border-white/10 space-y-1">
                    <div className="flex items-start justify-between gap-3">
                      <span className="font-hanzi text-base font-bold text-white">{msg.zh}</span>
                      <button
                        type="button"
                        onClick={() => speakChinese(msg.zh, { rate: speechRate })}
                        className="p-1.5 rounded-lg bg-white/10 hover:bg-amber-400 hover:text-slate-950 text-amber-300 transition-colors shrink-0"
                        title="Nghe câu thoại AI"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {showRoleplayPinyin && msg.pinyin && (
                      <div className="text-xs text-amber-200 font-medium">{msg.pinyin}</div>
                    )}
                    {showRoleplayVi && msg.vi && (
                      <div className="text-xs text-slate-300">{msg.vi}</div>
                    )}
                    {msg.feedbackVi && (
                      <div className="mt-1.5 pt-1.5 border-t border-white/10 text-[11px] text-emerald-300">
                        💡 Góp ý: {msg.feedbackVi}
                      </div>
                    )}
                  </div>

                  {msg.hint && idx === messages.length - 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        const hanziOnly = msg.hint.split('(')[0].trim();
                        setChatInput(hanziOnly || msg.hint);
                      }}
                      className="text-[11px] text-amber-300/90 hover:text-amber-200 bg-amber-400/10 px-2.5 py-1 rounded-lg border border-amber-400/20 text-left"
                    >
                      Gợi ý trả lời: {msg.hint} (Bấm để điền nhanh)
                    </button>
                  )}
                </div>
              ) : (
                <div key={idx} className="flex justify-end">
                  <div className="px-4 py-2.5 rounded-2xl rounded-tr-sm bg-red-600 text-white font-hanzi text-sm font-semibold max-w-md">
                    {msg.text}
                  </div>
                </div>
              )
            )}
            {sendingChat && (
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                <span>Đối tác bản xứ đang trả lời...</span>
              </div>
            )}
          </div>

          {chatError && (
            <div className="p-3 rounded-xl bg-rose-500/20 border border-rose-400/30 flex items-start gap-2 text-xs text-rose-200">
              <AlertCircle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
              <span>{chatError}</span>
            </div>
          )}

          {/* Chat Input */}
          <form onSubmit={handleSendRoleplay} className="flex gap-2">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              maxLength={250}
              placeholder="Nhập câu trả lời bằng tiếng Trung..."
              className="flex-1 px-4 py-3 rounded-xl bg-white/10 border border-white/20 focus:border-amber-400 outline-none text-sm text-white placeholder:text-slate-400 font-hanzi"
            />
            <button
              type="submit"
              disabled={sendingChat || !chatInput.trim() || (!isAdmin && usage.remaining === 0)}
              className="inline-flex items-center gap-1.5 px-5 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 font-extrabold text-xs shadow transition-all shrink-0"
            >
              <Send className="w-4 h-4" />
              <span>Gửi</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
