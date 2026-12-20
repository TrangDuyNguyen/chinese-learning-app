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
  Star,
  Search,
  Gauge,
  Loader2,
  BookMarked,
  X,
} from 'lucide-react';
import { loadHskLevel } from '../data/hsk/index';
import {
  speakChinese,
  getSpeechSpeed,
  setSpeechSpeed,
  subscribeSpeechSpeed,
} from '../utils/speech';
import { useAuth } from '../context/AuthContext';
import { useProgress } from '../context/ProgressContext';
import { api } from '../services/api';

const QUIZ_MAX_QUESTIONS = 15;

function buildQuizDeck(pool) {
  if (!pool || pool.length === 0) return [];
  const shuffled = [...pool].sort(() => 0.5 - Math.random());
  return shuffled.slice(0, Math.min(QUIZ_MAX_QUESTIONS, shuffled.length));
}

function generateQuizOptions(correct, optionPool) {
  if (!correct || !optionPool || optionPool.length === 0) return [];
  const wrong = optionPool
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

export default function FlashcardDeck({ activeCustomDeck = null, onClearCustomDeck = null }) {
  const { currentUser } = useAuth();
  const { bookmarks, toggleWordBookmark, syncSrsActivity } = useProgress();
  const uid = currentUser?.uid || null;

  const [mode, setMode] = useState('flashcard'); // 'flashcard' | 'quiz'
  const [filterLevel, setFilterLevel] = useState('HSK 1');
  const [searchQuery, setSearchQuery] = useState('');
  const [dueOnly, setDueOnly] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [showPinyin, setShowPinyin] = useState(true);

  // Dynamic chunk loaded words
  const [loadedWords, setLoadedWords] = useState([]);
  const [loadingWords, setLoadingWords] = useState(true);

  // Speech speed ('normal' = 1.0x | 'slow' = 0.75x)
  const [speechRate, setSpeechRate] = useState(() => getSpeechSpeed());
  useEffect(() => subscribeSpeechSpeed(setSpeechRate), []);

  // SRS state synced with /api/srs
  const [srsCards, setSrsCards] = useState({});
  const [quizHistory, setQuizHistory] = useState([]);
  const [isSubmittingSrs, setIsSubmittingSrs] = useState(false);

  // Quiz state
  const [quizQuestions, setQuizQuestions] = useState([]);
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizOptions, setQuizOptions] = useState([]);
  const [selectedOption, setSelectedOption] = useState(null);
  const [quizScore, setQuizScore] = useState(0);
  const [isQuizSubmitted, setIsQuizSubmitted] = useState(false);
  const [quizFinished, setQuizFinished] = useState(false);

  // Load vocabulary chunk dynamically whenever filterLevel or activeCustomDeck changes
  useEffect(() => {
    let cancelled = false;
    setLoadingWords(true);

    const targetLevel = activeCustomDeck ? 'ALL' : filterLevel;
    loadHskLevel(targetLevel)
      .then((words) => {
        if (cancelled) return;
        if (activeCustomDeck) {
          if (Array.isArray(activeCustomDeck.words) && activeCustomDeck.words.length > 0) {
            setLoadedWords(activeCustomDeck.words);
          } else {
            const idSet = new Set(activeCustomDeck.wordIds || []);
            const matched = words.filter((w) => idSet.has(w.id));
            // Fallback to bookmark snapshots for any custom id not in static chunks
            const matchedIds = new Set(matched.map((w) => w.id));
            const extraFromBookmarks = (activeCustomDeck.wordIds || [])
              .filter((id) => !matchedIds.has(id) && bookmarks[id])
              .map((id) => ({ ...bookmarks[id], id }));
            setLoadedWords([...matched, ...extraFromBookmarks]);
          }
        } else {
          setLoadedWords(words);
        }
        setLoadingWords(false);
      })
      .catch((err) => {
        console.error('Failed to load HSK chunk:', err);
        if (!cancelled) setLoadingWords(false);
      });

    return () => {
      cancelled = true;
    };
  }, [filterLevel, activeCustomDeck, bookmarks]);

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
            localStorage.setItem(
              cacheKey,
              JSON.stringify({ cards: data.cards || {}, quizHistory: data.quizHistory || [] })
            );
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

  const searchedWords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return loadedWords;
    return loadedWords.filter(
      (w) =>
        w.char.toLowerCase().includes(q) ||
        w.pinyin.toLowerCase().includes(q) ||
        w.hvd.toLowerCase().includes(q) ||
        w.meaning.toLowerCase().includes(q)
    );
  }, [loadedWords, searchQuery]);

  const dueCount = useMemo(
    () => searchedWords.filter((w) => isWordDue(w.id)).length,
    [searchedWords, isWordDue]
  );

  const filteredWords = useMemo(() => {
    if (!dueOnly) return searchedWords;
    const dueList = searchedWords.filter((w) => isWordDue(w.id));
    return dueList.length > 0 ? dueList : searchedWords;
  }, [searchedWords, dueOnly, isWordDue]);

  const safeCardIndex = filteredWords.length > 0 ? Math.min(currentIndex, filteredWords.length - 1) : 0;
  const currentWord = filteredWords[safeCardIndex] || filteredWords[0] || null;
  const currentSrsCard = currentWord ? srsCards[String(currentWord.id)] : null;
  const currentBookmark = currentWord ? bookmarks[String(currentWord.id)] : null;
  const isBookmarked = Boolean(currentBookmark);

  const resetQuizForPool = useCallback((pool) => {
    const deck = buildQuizDeck(pool);
    setQuizQuestions(deck);
    setQuizIndex(0);
    setQuizScore(0);
    setSelectedOption(null);
    setIsQuizSubmitted(false);
    setQuizFinished(false);
    setQuizOptions(deck.length > 0 ? generateQuizOptions(deck[0], pool.length >= 4 ? pool : deck) : []);
  }, []);

  // Re-initialize quiz deck when loadedWords changes while in quiz mode
  useEffect(() => {
    if (mode === 'quiz' && loadedWords.length > 0) {
      resetQuizForPool(loadedWords);
    }
  }, [loadedWords, mode, resetQuizForPool]);

  const handleChangeFilterLevel = (lvl) => {
    if (activeCustomDeck && onClearCustomDeck) {
      onClearCustomDeck();
    }
    setFilterLevel(lvl);
    setCurrentIndex(0);
    setIsFlipped(false);
  };

  const handleNext = () => {
    if (filteredWords.length === 0) return;
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev + 1) % filteredWords.length);
  };

  const handlePrev = () => {
    if (filteredWords.length === 0) return;
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev - 1 + filteredWords.length) % filteredWords.length);
  };

  const handleShuffle = () => {
    if (filteredWords.length === 0) return;
    setIsFlipped(false);
    setCurrentIndex(Math.floor(Math.random() * filteredWords.length));
  };

  const handleSrsRating = async (e, rating) => {
    e.stopPropagation();
    if (!currentWord || isSubmittingSrs) return;
    const wordId = String(currentWord.id);
    setIsSubmittingSrs(true);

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
        syncSrsActivity({
          dailyActivity: res?.dailyActivity || null,
          streak: res?.streak,
          localDelta: { cards: 1 },
        });
      } else {
        syncSrsActivity({ localDelta: { cards: 1 } });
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
      syncSrsActivity({ localDelta: { cards: 1 } });
    } finally {
      setIsSubmittingSrs(false);
      handleNext();
    }
  };

  const currentQuizWord = quizQuestions[quizIndex] || null;

  const handleAnswer = (option) => {
    if (isQuizSubmitted || !currentQuizWord) return;
    setSelectedOption(option);
    setIsQuizSubmitted(true);
    if (option.id === currentQuizWord.id) {
      setQuizScore((prev) => prev + 1);
    }
  };

  const nextQuizQuestion = () => {
    if (quizIndex + 1 >= quizQuestions.length) {
      setQuizFinished(true);
      const quizLabel = activeCustomDeck ? activeCustomDeck.name : filterLevel;
      if (!currentUser?.isLocalDevFallback) {
        api
          .submitQuizResult(quizScore, quizQuestions.length, quizLabel)
          .then((res) => {
            if (res?.quizHistory) {
              setQuizHistory(res.quizHistory);
              const cacheKey = getSrsCacheKey(uid);
              if (cacheKey) {
                try {
                  localStorage.setItem(
                    cacheKey,
                    JSON.stringify({ cards: srsCards, quizHistory: res.quizHistory })
                  );
                } catch {
                  // ignore
                }
              }
            }
            syncSrsActivity({
              dailyActivity: res?.dailyActivity || null,
              localDelta: { quizQuestions: quizQuestions.length },
            });
          })
          .catch(() => {
            syncSrsActivity({ localDelta: { quizQuestions: quizQuestions.length } });
          });
      } else {
        syncSrsActivity({ localDelta: { quizQuestions: quizQuestions.length } });
      }
      return;
    }
    const nextIdx = quizIndex + 1;
    setQuizIndex(nextIdx);
    setSelectedOption(null);
    setIsQuizSubmitted(false);
    const optionPool = loadedWords.length >= 4 ? loadedWords : quizQuestions;
    setQuizOptions(generateQuizOptions(quizQuestions[nextIdx], optionPool));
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
              <span>Kho Từ Vựng HSK 1–4 (1.200+ Từ • SM-2 SRS)</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              Thẻ Ghi Nhớ Từ Vựng Flashcard & Trắc Nghiệm
            </h1>
            <p className="text-sm text-slate-500 mt-1 max-w-2xl">
              Học từ vựng qua thuật toán lặp lại ngắt quãng <strong>SM-2 (Spaced Repetition)</strong> đồng bộ Cloud, kết hợp đối chiếu <strong>Âm Hán - Việt</strong> và phát âm Bắc Kinh chuẩn.
            </p>
          </div>

          {/* Mode Switcher & Speech Speed */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Speed toggle: Slow (0.75x) vs Normal (1.0x) */}
            <div
              className="inline-flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs"
              title="Tốc độ đọc phát âm"
            >
              <Gauge className="w-3.5 h-3.5 text-slate-400 ml-1.5 mr-1" />
              <button
                type="button"
                onClick={() => setSpeechSpeed('slow')}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                  speechRate === 'slow'
                    ? 'bg-amber-500 text-slate-950 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Chậm 0.75x
              </button>
              <button
                type="button"
                onClick={() => setSpeechSpeed('normal')}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                  speechRate === 'normal'
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Chuẩn 1.0x
              </button>
            </div>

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
                resetQuizForPool(loadedWords);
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

        {/* Active Custom Deck Banner */}
        {activeCustomDeck && (
          <div className="mt-4 p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-amber-900">
              <BookMarked className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                Đang ôn bộ thẻ riêng: <strong>{activeCustomDeck.name}</strong> ({loadedWords.length} từ)
              </span>
            </div>
            {onClearCustomDeck && (
              <button
                type="button"
                onClick={onClearCustomDeck}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-amber-100 text-amber-800 border border-amber-300 text-xs font-bold transition-colors"
              >
                <X className="w-3.5 h-3.5" />
                Quay lại kho HSK
              </button>
            )}
          </div>
        )}

        {/* Level Filters + Search + SRS Due Filter */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mt-6 pt-6 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-400 mr-1">Cấp độ:</span>
            {['HSK 1', 'HSK 2', 'HSK 3', 'HSK 4', 'ALL'].map((lvl) => {
              const isSelected = !activeCustomDeck && filterLevel === lvl;
              return (
                <button
                  key={lvl}
                  onClick={() => handleChangeFilterLevel(lvl)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                    isSelected
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {lvl === 'ALL' ? 'Tất cả HSK 1–4' : lvl}
                </button>
              );
            })}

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
          </div>

          {/* Quick Search Box */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 min-w-[230px]">
              <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentIndex(0);
                  setIsFlipped(false);
                }}
                placeholder="Tìm chữ Hán, Pinyin, Hán-Việt, nghĩa..."
                className="w-full text-xs bg-transparent outline-none placeholder:text-slate-400"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setCurrentIndex(0);
                  }}
                  className="text-[11px] text-slate-400 hover:text-slate-600 font-semibold"
                >
                  Xóa
                </button>
              )}
            </div>

            <span className="text-xs text-slate-400 whitespace-nowrap">
              {searchedWords.length} từ
            </span>
          </div>
        </div>
      </div>

      {/* Loading chunk indicator */}
      {loadingWords && (
        <div className="flex items-center justify-center py-16 gap-2 text-slate-500 text-xs">
          <Loader2 className="w-5 h-5 animate-spin text-red-600" />
          <span>Đang tải gói học liệu {activeCustomDeck ? activeCustomDeck.name : filterLevel}...</span>
        </div>
      )}

      {/* Empty Search Result */}
      {!loadingWords && mode === 'flashcard' && filteredWords.length === 0 && (
        <div className="max-w-xl mx-auto bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2">
          <p className="text-sm font-bold text-slate-800">Không tìm thấy từ vựng phù hợp</p>
          <p className="text-xs text-slate-500">Hãy thử từ khóa khác hoặc chuyển sang cấp độ HSK khác.</p>
        </div>
      )}

      {/* FLASHCARD MODE */}
      {!loadingWords && mode === 'flashcard' && currentWord && (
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
            className="relative min-h-[26rem] w-full cursor-pointer perspective select-none"
          >
            <div
              className={`w-full min-h-[26rem] rounded-3xl border-2 transition-transform duration-500 transform-style-3d p-7 sm:p-8 shadow-xl flex flex-col justify-between gap-4 ${
                isFlipped
                  ? 'bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white border-slate-700'
                  : 'bg-white border-slate-200 hover:border-red-400'
              }`}
            >
              {/* Card Top Badges & Bookmark + Audio */}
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

                <div className="flex items-center gap-1.5 shrink-0">
                  {/* ⭐ Bookmark to Personal Notebook */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleWordBookmark(currentWord);
                    }}
                    className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-bold transition-all ${
                      isBookmarked
                        ? 'bg-amber-400 text-slate-950 shadow-sm'
                        : isFlipped
                        ? 'bg-white/10 hover:bg-white/20 text-slate-200'
                        : 'bg-slate-100 hover:bg-amber-50 hover:text-amber-700 text-slate-600'
                    }`}
                    title={isBookmarked ? 'Đã lưu trong Sổ Tay (Bấm để bỏ lưu)' : 'Lưu vào Sổ Tay Cá Nhân'}
                  >
                    <Star className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
                    <span className="hidden sm:inline">{isBookmarked ? 'Đã lưu' : 'Sổ tay'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      speakChinese(currentWord.char, { rate: speechRate });
                    }}
                    className={`p-2 rounded-xl transition-all ${
                      isFlipped
                        ? 'bg-white/10 hover:bg-white/20 text-white'
                        : 'bg-slate-100 hover:bg-red-50 hover:text-red-600 text-slate-600'
                    }`}
                    title="Nghe phát âm chuẩn Bắc Kinh"
                  >
                    <Volume2 className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Card Center Content */}
              {!isFlipped ? (
                <div className="text-center space-y-4 my-auto py-4">
                  <div className="font-hanzi text-6xl sm:text-7xl font-bold tracking-wider text-slate-900">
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
                <div className="space-y-3.5 my-auto">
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
                      {currentWord.traditional && currentWord.traditional !== currentWord.char && (
                        <>
                          <span>•</span>
                          <span>
                            Phồn thể: <strong>{currentWord.traditional}</strong>
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  {currentBookmark?.note && (
                    <div className="px-3 py-2 rounded-xl bg-amber-400/15 border border-amber-400/30 text-xs text-amber-200">
                      <strong>Ghi chú Sổ tay:</strong> {currentBookmark.note}
                    </div>
                  )}

                  {currentWord.example && (
                    <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-amber-300 uppercase tracking-wider">
                          Ví dụ ứng dụng:
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            speakChinese(currentWord.example.zh, { rate: speechRate });
                          }}
                          className="p-1 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white"
                          title="Nghe câu ví dụ"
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
      {!loadingWords && mode === 'quiz' && currentQuizWord && (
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
                    {quizScore}/{quizQuestions.length}
                  </strong>{' '}
                  câu đúng ({Math.round((quizScore / quizQuestions.length) * 100)}%). Kết quả đã được lưu vào tài khoản.
                </p>
                <button
                  onClick={() => resetQuizForPool(loadedWords)}
                  className="px-6 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-sm shadow transition-all"
                >
                  Đề mới ngẫu nhiên ({Math.min(QUIZ_MAX_QUESTIONS, loadedWords.length)} câu)
                </button>
              </div>
            ) : (
              <>
                {/* Progress & Score */}
                <div className="flex items-center justify-between text-xs text-slate-500 border-b border-slate-100 pb-4">
                  <div>
                    Câu hỏi <strong className="text-slate-800">{quizIndex + 1}</strong> / {quizQuestions.length}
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
                    onClick={() => speakChinese(currentQuizWord.char, { rate: speechRate })}
                    className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-red-600 pt-1"
                  >
                    <Volume2 className="w-4 h-4" /> Nghe phát âm ({speechRate === 'slow' ? '0.75x' : '1.0x'})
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
                      <span>{quizIndex + 1 >= quizQuestions.length ? 'Xem kết quả' : 'Câu Tiếp Theo'}</span>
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
