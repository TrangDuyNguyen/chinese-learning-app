import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Layers,
  RotateCw,
  ChevronLeft,
  ChevronRight,
  Volume2,
  Eye,
  EyeOff,
  Shuffle,
  CheckCircle2,
  XCircle,
  Award,
  Clock,
  Brain,
} from 'lucide-react';
import { vocabularyList } from '../data/vocabularyHsk';
import { speakChinese } from '../utils/speech';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';

function generateQuizOptions(correct) {
  if (!correct) return [];
  const wrong = vocabularyList
    .filter((w) => w.id !== correct.id)
    .sort(() => 0.5 - Math.random())
    .slice(0, 3);
  return [correct, ...wrong].sort(() => 0.5 - Math.random());
}

function getSrsCacheKey(uid) {
  return uid ? `mandarin_srs_${uid}` : null;
}

const SRS_RATINGS = [
  { rating: 1, label: 'Quên', hint: '10 phút', cls: 'bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 border-rose-400/40' },
  { rating: 2, label: 'Khó', hint: '1 ngày+', cls: 'bg-amber-500/20 hover:bg-amber-500/35 text-amber-200 border-amber-400/40' },
  { rating: 3, label: 'Tốt', hint: '1–6 ngày', cls: 'bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-200 border-emerald-400/40' },
  { rating: 4, label: 'Dễ', hint: '4–10 ngày', cls: 'bg-sky-500/20 hover:bg-sky-500/35 text-sky-200 border-sky-400/40' },
];

export default function FlashcardDeck() {
  const { currentUser } = useAuth();
  const uid = currentUser?.uid || null;

  const [mode, setMode] = useState('flashcard'); // 'flashcard' | 'quiz'
  const [filterLevel, setFilterLevel] = useState('ALL');
  const [dueOnly, setDueOnly] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [showPinyin, setShowPinyin] = useState(true);

  // SRS state synced with /api/srs
  const [srsCards, setSrsCards] = useState({});
  const [quizHistory, setQuizHistory] = useState([]);
  const [isSubmittingSrs, setIsSubmittingSrs] = useState(false);

  // Quiz state
  const [quizIndex, setQuizIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState(null);
  const [quizScore, setQuizScore] = useState(0);
  const [isQuizSubmitted, setIsQuizSubmitted] = useState(false);
  const [quizFinished, setQuizFinished] = useState(false);

  // Load SRS data on mount / user change
  useEffect(() => {
    if (!uid) return;
    const cacheKey = getSrsCacheKey(uid);
    try {
      const cached = cacheKey ? localStorage.getItem(cacheKey) : null;
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed.cards) setSrsCards(parsed.cards);
        if (parsed.quizHistory) setQuizHistory(parsed.quizHistory);
      }
    } catch {
      // ignore
    }

    if (currentUser?.isLocalDevFallback) return;

    api
      .getSrs()
      .then((data) => {
        setSrsCards(data.cards || {});
        setQuizHistory(data.quizHistory || []);
        if (cacheKey) {
          try {
            localStorage.setItem(cacheKey, JSON.stringify({ cards: data.cards || {}, quizHistory: data.quizHistory || [] }));
          } catch {
            // ignore
          }
        }
      })
      .catch((err) => console.warn('Could not load SRS from backend:', err));
  }, [uid, currentUser?.isLocalDevFallback]);

  const isWordDue = useCallback(
    (wordId) => {
      const card = srsCards[String(wordId)];
      if (!card || !card.nextReviewAt) return true;
      return Date.parse(card.nextReviewAt) <= Date.now();
    },
    [srsCards]
  );

  const levelWords = useMemo(
    () => (filterLevel === 'ALL' ? vocabularyList : vocabularyList.filter((w) => w.level === filterLevel)),
    [filterLevel]
  );

  const dueCount = useMemo(
    () => levelWords.filter((w) => isWordDue(w.id)).length,
    [levelWords, isWordDue]
  );

  const filteredWords = useMemo(() => {
    if (!dueOnly) return levelWords;
    const dueList = levelWords.filter((w) => isWordDue(w.id));
    return dueList.length > 0 ? dueList : levelWords;
  }, [levelWords, dueOnly, isWordDue]);

  const safeCardIndex = filteredWords.length > 0 ? Math.min(currentIndex, filteredWords.length - 1) : 0;
  const currentWord = filteredWords[safeCardIndex] || filteredWords[0];
  const currentSrsCard = currentWord ? srsCards[String(currentWord.id)] : null;

  // Quiz words always use levelWords
  const safeQuizIndex = levelWords.length > 0 ? Math.min(quizIndex, levelWords.length - 1) : 0;
  const currentQuizWord = levelWords[safeQuizIndex] || levelWords[0];
  const [quizOptions, setQuizOptions] = useState(() => generateQuizOptions(levelWords[0]));

  // Fix Quiz filter bug: always reset quiz cleanly when filterLevel changes
  const resetQuizForWords = useCallback((words) => {
    setQuizIndex(0);
    setQuizScore(0);
    setSelectedOption(null);
    setIsQuizSubmitted(false);
    setQuizFinished(false);
    setQuizOptions(generateQuizOptions(words[0]));
  }, []);

  const handleChangeFilterLevel = (lvl) => {
    const nextWords = lvl === 'ALL' ? vocabularyList : vocabularyList.filter((w) => w.level === lvl);
    setFilterLevel(lvl);
    setCurrentIndex(0);
    setIsFlipped(false);
    resetQuizForWords(nextWords);
  };

  const handleNext = () => {
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev + 1) % filteredWords.length);
  };

  const handlePrev = () => {
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev - 1 + filteredWords.length) % filteredWords.length);
  };

  const handleShuffle = () => {
    setIsFlipped(false);
    setCurrentIndex(Math.floor(Math.random() * filteredWords.length));
  };

  const handleSrsRating = async (e, rating) => {
    e.stopPropagation();
    if (!currentWord || isSubmittingSrs) return;
    const wordId = String(currentWord.id);
    setIsSubmittingSrs(true);

    // Optimistic local fallback calculation if offline/dev
    const nextDueMs =
      rating === 1
        ? Date.now() + 10 * 60 * 1000
        : Date.now() + (rating === 2 ? 1 : rating === 3 ? 3 : 7) * 24 * 60 * 60 * 1000;

    const optimisticCard = {
      ...(srsCards[wordId] || {}),
      lastRating: rating,
      lastReviewedAt: new Date().toISOString(),
      nextReviewAt: new Date(nextDueMs).toISOString(),
    };

    try {
      let updatedCards = { ...srsCards, [wordId]: optimisticCard };
      if (!currentUser?.isLocalDevFallback) {
        const res = await api.submitSrsReview(wordId, rating);
        if (res?.cards) {
          updatedCards = res.cards;
        } else if (res?.card) {
          updatedCards = { ...srsCards, [wordId]: res.card };
        }
      }
      setSrsCards(updatedCards);
      const cacheKey = getSrsCacheKey(uid);
      if (cacheKey) {
        try {
          localStorage.setItem(cacheKey, JSON.stringify({ cards: updatedCards, quizHistory }));
        } catch {
          // ignore
        }
      }
    } catch (err) {
      console.warn('SRS review sync failed:', err);
      setSrsCards((prev) => ({ ...prev, [wordId]: optimisticCard }));
    } finally {
      setIsSubmittingSrs(false);
      handleNext();
    }
  };

  const handleAnswer = (option) => {
    if (isQuizSubmitted || !currentQuizWord) return;
    setSelectedOption(option);
    setIsQuizSubmitted(true);
    if (option.id === currentQuizWord.id) {
      setQuizScore((prev) => prev + 1);
    }
  };

  const nextQuizQuestion = () => {
    if (safeQuizIndex + 1 >= levelWords.length) {
      setQuizFinished(true);
      if (!currentUser?.isLocalDevFallback) {
        api
          .submitQuizResult(quizScore, levelWords.length, filterLevel)
          .then((res) => {
            if (res?.quizHistory) setQuizHistory(res.quizHistory);
          })
          .catch(() => {});
      }
      return;
    }
    const nextIdx = safeQuizIndex + 1;
    setQuizIndex(nextIdx);
    setSelectedOption(null);
    setIsQuizSubmitted(false);
    setQuizOptions(generateQuizOptions(levelWords[nextIdx]));
  };

  const formatSrsStatus = (card) => {
    if (!card || !card.nextReviewAt) return { text: 'Từ mới', due: true };
    const diffMs = Date.parse(card.nextReviewAt) - Date.now();
    if (diffMs <= 0) return { text: 'Cần ôn ngay', due: true };
    const diffHours = Math.ceil(diffMs / (1000 * 60 * 60));
    if (diffHours < 24) return { text: `Ôn lại sau ${diffHours}g`, due: false };
    const diffDays = Math.ceil(diffHours / 24);
    return { text: `Ôn lại sau ${diffDays} ngày`, due: false };
  };

  const srsBadge = formatSrsStatus(currentSrsCard);

  return (
    <div className="space-y-8 pb-12">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-100 text-red-700 text-xs font-bold mb-2">
              <Layers className="w-3.5 h-3.5" />
              <span>Chặng 1 & 2: Vốn Từ Thực Chiến (SM-2 SRS)</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              Thẻ Ghi Nhớ Từ Vựng Flashcard & Trắc Nghiệm
            </h1>
            <p className="text-sm text-slate-500 mt-1 max-w-2xl">
              Học từ vựng qua thuật toán lặp lại ngắt quãng <strong>SM-2 (Spaced Repetition)</strong> đồng bộ Cloud, kết hợp đối chiếu <strong>Âm Hán - Việt</strong> để nhớ lâu dài.
            </p>
          </div>

          {/* Mode Switcher */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setMode('flashcard')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                mode === 'flashcard'
                  ? 'bg-red-600 text-white shadow-md shadow-red-600/25'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Lật Thẻ Flashcard
            </button>
            <button
              onClick={() => {
                setMode('quiz');
                resetQuizForWords(levelWords);
              }}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                mode === 'quiz'
                  ? 'bg-red-600 text-white shadow-md shadow-red-600/25'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Làm Bài Trắc Nghiệm
            </button>
          </div>
        </div>

        {/* Level Filters + SRS Due Filter */}
        <div className="flex flex-wrap items-center gap-2 mt-6 pt-6 border-t border-slate-100">
          <span className="text-xs font-semibold text-slate-400 mr-2">Cấp độ HSK:</span>
          {['ALL', 'HSK 1', 'HSK 2', 'HSK 3'].map((lvl) => (
            <button
              key={lvl}
              onClick={() => handleChangeFilterLevel(lvl)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                filterLevel === lvl
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {lvl === 'ALL' ? 'Tất cả từ vựng' : lvl}
            </button>
          ))}

          {mode === 'flashcard' && (
            <button
              onClick={() => {
                setDueOnly((v) => !v);
                setCurrentIndex(0);
                setIsFlipped(false);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold border transition-all ${
                dueOnly
                  ? 'bg-amber-500 text-slate-950 border-amber-500'
                  : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Cần ôn hôm nay ({dueCount})</span>
            </button>
          )}

          <span className="ml-auto text-xs text-slate-400">
            {levelWords.length} từ vựng cốt lõi
          </span>
        </div>
      </div>

      {/* FLASHCARD MODE */}
      {mode === 'flashcard' && currentWord && (
        <div className="max-w-xl mx-auto space-y-6">
          {/* Card Controls Bar */}
          <div className="flex items-center justify-between text-xs text-slate-500 px-2">
            <div>
              Thẻ số <strong className="text-slate-800">{safeCardIndex + 1}</strong> / {filteredWords.length}
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowPinyin(!showPinyin)}
                className="flex items-center gap-1 hover:text-slate-900 transition-colors"
                title="Ẩn / Hiện Pinyin"
              >
                {showPinyin ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                <span>{showPinyin ? 'Ẩn Pinyin' : 'Hiện Pinyin'}</span>
              </button>
              <button
                onClick={handleShuffle}
                className="flex items-center gap-1 hover:text-slate-900 transition-colors"
                title="Trộn ngẫu nhiên"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>Trộn thẻ</span>
              </button>
            </div>
          </div>

          {/* Interactive Flip Card */}
          <div
            onClick={() => setIsFlipped(!isFlipped)}
            className="relative min-h-[25rem] w-full cursor-pointer perspective select-none"
          >
            <div
              className={`w-full min-h-[25rem] rounded-3xl border-2 transition-transform duration-500 transform-style-3d p-7 sm:p-8 shadow-xl flex flex-col justify-between gap-4 ${
                isFlipped
                  ? 'bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white border-slate-700'
                  : 'bg-white border-slate-200 hover:border-red-400'
              }`}
            >
              {/* Card Top Badges */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                      isFlipped ? 'bg-white/10 text-amber-300' : 'bg-red-50 text-red-700'
                    }`}
                  >
                    {currentWord.level}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 ${
                      srsBadge.due
                        ? isFlipped
                          ? 'bg-amber-400/20 text-amber-200'
                          : 'bg-amber-50 text-amber-700'
                        : isFlipped
                        ? 'bg-emerald-400/20 text-emerald-200'
                        : 'bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    <Brain className="w-3 h-3" />
                    {srsBadge.text}
                  </span>
                  <span className={`text-xs ${isFlipped ? 'text-slate-400' : 'text-slate-500'}`}>
                    {currentWord.category}
                  </span>
                </div>

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    speakChinese(currentWord.char);
                  }}
                  className={`p-2 rounded-xl transition-all shrink-0 ${
                    isFlipped
                      ? 'bg-white/10 hover:bg-white/20 text-white'
                      : 'bg-slate-100 hover:bg-red-50 hover:text-red-600 text-slate-600'
                  }`}
                  title="Nghe phát âm"
                >
                  <Volume2 className="w-5 h-5" />
                </button>
              </div>

              {/* Card Center Content */}
              {!isFlipped ? (
                <div className="text-center space-y-4 my-auto py-4">
                  <div className="font-hanzi text-7xl font-bold tracking-wider text-slate-900">
                    {currentWord.char}
                  </div>

                  {showPinyin ? (
                    <div className="text-2xl font-semibold text-red-600 tracking-wide">
                      {currentWord.pinyin}
                    </div>
                  ) : (
                    <div className="text-xs text-slate-400 italic">
                      (Pinyin đang bị ẩn - Bấm để lật thẻ xem đáp án)
                    </div>
                  )}

                  <div className="text-xs text-slate-400 flex items-center justify-center gap-1 pt-2">
                    <RotateCw className="w-3.5 h-3.5" /> Bấm vào thẻ để xem nghĩa & tự chấm mức độ nhớ
                  </div>
                </div>
              ) : (
                <div className="space-y-4 my-auto">
                  <div className="space-y-1 text-center border-b border-white/10 pb-3">
                    <div className="text-2xl font-bold text-amber-400">{currentWord.meaning}</div>
                    <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-slate-300">
                      <span>
                        Âm Hán-Việt: <strong className="text-white">{currentWord.hvd}</strong>
                      </span>
                      <span>•</span>
                      <span>
                        Từ loại: <strong className="text-white">{currentWord.type}</strong>
                      </span>
                      {currentWord.traditional !== currentWord.char && (
                        <>
                          <span>•</span>
                          <span>
                            Phồn thể: <strong>{currentWord.traditional}</strong>
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  {currentWord.example && (
                    <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-amber-300 uppercase tracking-wider">
                          Ví dụ ứng dụng:
                        </span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            speakChinese(currentWord.example.zh);
                          }}
                          className="p-1 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="font-hanzi text-base font-semibold text-white">
                        {currentWord.example.zh}
                      </div>
                      <div className="text-xs text-amber-200/90 font-medium">
                        {currentWord.example.pinyin}
                      </div>
                      <div className="text-xs text-slate-300">{currentWord.example.vi}</div>
                    </div>
                  )}

                  {/* SM-2 SRS Self-Rating Buttons */}
                  <div className="pt-1 space-y-2" onClick={(e) => e.stopPropagation()}>
                    <div className="text-[11px] text-center text-slate-400 font-semibold">
                      Đánh giá mức độ ghi nhớ (lên lịch ôn tập SM-2):
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {SRS_RATINGS.map((r) => (
                        <button
                          key={r.rating}
                          type="button"
                          disabled={isSubmittingSrs}
                          onClick={(e) => handleSrsRating(e, r.rating)}
                          className={`py-2 px-1.5 rounded-xl border text-center transition-all disabled:opacity-50 ${r.cls}`}
                        >
                          <div className="text-xs font-bold">{r.label}</div>
                          <div className="text-[10px] opacity-80">{r.hint}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Card Footer */}
              <div className="text-center text-[11px] text-slate-400 border-t border-slate-100/10 pt-2">
                {isFlipped ? 'Chọn mức độ nhớ phía trên hoặc bấm để lật lại' : 'Bấm để xem mặt sau'}
              </div>
            </div>
          </div>

          {/* Navigation Controls */}
          <div className="flex items-center justify-between gap-4">
            <button
              onClick={handlePrev}
              className="flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 font-semibold text-sm shadow-sm transition-all"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Từ Trước</span>
            </button>

            <button
              onClick={handleNext}
              className="flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl bg-red-600 hover:bg-red-500 text-white font-semibold text-sm shadow-md shadow-red-600/25 transition-all"
            >
              <span>Từ Tiếp Theo</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* QUIZ MODE */}
      {mode === 'quiz' && currentQuizWord && (
        <div className="max-w-xl mx-auto space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
            {quizFinished ? (
              <div className="text-center py-6 space-y-4">
                <div className="w-16 h-16 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center mx-auto">
                  <Award className="w-8 h-8" />
                </div>
                <h2 className="text-2xl font-black text-slate-900">Hoàn Thành Bài Trắc Nghiệm!</h2>
                <p className="text-sm text-slate-600">
                  Bạn đạt{' '}
                  <strong className="text-red-600">
                    {quizScore}/{levelWords.length}
                  </strong>{' '}
                  câu đúng ({Math.round((quizScore / levelWords.length) * 100)}%). Kết quả đã được lưu vào tài khoản.
                </p>
                <button
                  onClick={() => resetQuizForWords(levelWords)}
                  className="px-6 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-sm shadow transition-all"
                >
                  Làm lại bài này
                </button>
              </div>
            ) : (
              <>
                {/* Progress & Score */}
                <div className="flex items-center justify-between text-xs text-slate-500 border-b border-slate-100 pb-4">
                  <div>
                    Câu hỏi <strong className="text-slate-800">{safeQuizIndex + 1}</strong> / {levelWords.length}
                  </div>
                  <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 font-bold">
                    <Award className="w-3.5 h-3.5 text-amber-600" />
                    <span>Điểm: {quizScore}</span>
                  </div>
                </div>

                {/* Question Card */}
                <div className="text-center space-y-3 py-4">
                  <span className="text-xs text-slate-400 uppercase tracking-wider font-semibold">
                    Chọn ý nghĩa chính xác của từ:
                  </span>
                  <div className="font-hanzi text-6xl font-bold text-slate-900">
                    {currentQuizWord.char}
                  </div>
                  <div className="text-xl font-semibold text-red-600">{currentQuizWord.pinyin}</div>
                  <button
                    onClick={() => speakChinese(currentQuizWord.char)}
                    className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-red-600 pt-1"
                  >
                    <Volume2 className="w-4 h-4" /> Nghe phát âm
                  </button>
                </div>

                {/* Options List */}
                <div className="space-y-2.5">
                  {quizOptions.map((opt, idx) => {
                    const isSelected = selectedOption?.id === opt.id;
                    const isCorrect = opt.id === currentQuizWord.id;

                    let btnStyle = 'bg-slate-50 border-slate-200 text-slate-800 hover:border-red-400';
                    if (isQuizSubmitted) {
                      if (isCorrect) {
                        btnStyle = 'bg-emerald-50 border-emerald-400 text-emerald-900 font-bold';
                      } else if (isSelected) {
                        btnStyle = 'bg-rose-50 border-rose-400 text-rose-900';
                      }
                    }

                    return (
                      <button
                        key={idx}
                        disabled={isQuizSubmitted}
                        onClick={() => handleAnswer(opt)}
                        className={`w-full p-4 rounded-xl border text-left text-sm transition-all flex items-center justify-between ${btnStyle}`}
                      >
                        <span>
                          {opt.meaning} (Hán Việt: {opt.hvd})
                        </span>
                        {isQuizSubmitted && isCorrect && (
                          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                        )}
                        {isQuizSubmitted && isSelected && !isCorrect && (
                          <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Next Question Button */}
                {isQuizSubmitted && (
                  <div className="pt-4 border-t border-slate-100 flex justify-end">
                    <button
                      onClick={nextQuizQuestion}
                      className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold shadow transition-all"
                    >
                      <span>{safeQuizIndex + 1 >= levelWords.length ? 'Xem kết quả' : 'Câu Tiếp Theo'}</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Recent Quiz History */}
          {quizHistory.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex items-center justify-between text-xs text-slate-600">
              <span>Lần thi gần nhất ({quizHistory[0].level}):</span>
              <strong className="text-emerald-700">
                {quizHistory[0].score}/{quizHistory[0].total} ({quizHistory[0].accuracy}%)
              </strong>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
