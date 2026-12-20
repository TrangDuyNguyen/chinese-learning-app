import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import HanziWriter from 'hanzi-writer';
import {
  Play,
  RotateCcw,
  Lightbulb,
  Volume2,
  Eye,
  EyeOff,
  ChevronLeft,
  ChevronRight,
  Shuffle,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Search,
  Gauge,
  PenTool,
  Brain,
  BookOpen,
  Keyboard,
  Loader2
} from 'lucide-react';
import { loadHskLevel } from '../data/hsk/index';
import { commonRadicals, strokeOrderRules } from '../data/radicalsData';
import { speakChinese } from '../utils/speech';
import { useProgress } from '../context/ProgressContext';

// Extract individual CJK Chinese characters from any string
const extractHanziChars = (str = '') => {
  const matches = str.match(/[\u4e00-\u9fff]/g);
  return matches ? matches : [];
};

// Build unified practice items from Radicals & Rules
const buildRadicalPracticeItems = () => {
  const items = [];
  const seen = new Set();

  strokeOrderRules.forEach((r, idx) => {
    const chars = extractHanziChars(r.exampleChar);
    if (chars.length > 0 && !seen.has(chars[0])) {
      seen.add(chars[0]);
      items.push({
        id: `rule-${idx}`,
        word: chars[0],
        pinyin: r.pinyin,
        hvd: r.meaningVn,
        meaning: r.meaningVn,
        tag: `Quy tắc ${idx + 1}`,
        note: r.breakdown,
        source: 'radicals'
      });
    }
  });

  commonRadicals.forEach((rad, idx) => {
    // Parse example characters like "你 (bạn)"
    rad.examples.forEach((ex, exIdx) => {
      const chars = extractHanziChars(ex);
      const meaningMatch = ex.match(/\(([^)]+)\)/);
      const exMeaning = meaningMatch ? meaningMatch[1] : rad.meaning;
      if (chars.length > 0 && !seen.has(chars[0])) {
        seen.add(chars[0]);
        items.push({
          id: `rad-${idx}-ex-${exIdx}`,
          word: chars[0],
          pinyin: rad.pinyin,
          hvd: `Bộ ${rad.nameHVD} (${rad.radical})`,
          meaning: exMeaning,
          tag: `Bộ ${rad.nameHVD}`,
          note: `${rad.radical} — ${rad.meaning}`,
          source: 'radicals'
        });
      }
    });
  });

  return items;
};

// Map loaded HSK vocabulary into Chalkboard practice items
const mapVocabToPracticeItems = (list = []) =>
  list
    .map((v) => ({
      id: v.id,
      word: v.char,
      pinyin: v.pinyin,
      hvd: v.hvd,
      meaning: v.meaning,
      tag: v.level,
      category: v.category,
      note: v.example ? `${v.example.zh} (${v.example.vi})` : '',
      source: 'vocab'
    }))
    .filter((item) => extractHanziChars(item.word).length > 0);

const PAGE_SIZE = 25;

const MODES = [
  {
    id: 'trace',
    label: 'Tập tô nét mờ',
    shortDesc: 'Có khung mờ + chấm nét đúng/sai',
    icon: PenTool
  },
  {
    id: 'recall',
    label: 'Tự viết ẩn mẫu',
    shortDesc: 'Không khung mờ, sai 3 lần tự gợi ý',
    icon: Sparkles
  },
  {
    id: 'no-pinyin',
    label: 'Cai Pinyin',
    shortDesc: 'Ẩn Pinyin & chữ mẫu, nhớ từ nghĩa Việt',
    icon: Brain
  }
];

export default function ChalkboardWriter({ initialItem = null }) {
  const { writingStats, recordWritingAttempt } = useProgress();
  const radicalItems = useMemo(() => buildRadicalPracticeItems(), []);

  // Source selector state: 'vocab' | 'radicals' | 'custom'
  const [sourceTab, setSourceTab] = useState('vocab');
  const [hskFilter, setHskFilter] = useState('HSK 1');
  const [vocabItems, setVocabItems] = useState([]);
  const [loadingVocab, setLoadingVocab] = useState(true);
  const [searchText, setSearchText] = useState('');
  const [page, setPage] = useState(1);
  const [customInput, setCustomInput] = useState('');

  // Current practice word & character index within multi-char word
  const [currentItem, setCurrentItem] = useState(
    () =>
      initialItem || {
        id: 'hsk1-01',
        word: '你好',
        pinyin: 'nǐ hǎo',
        hvd: 'Nhĩ Hảo',
        meaning: 'Xin chào',
        tag: 'HSK 1',
        note: '你好！很高兴认识你。',
        source: 'vocab',
      }
  );

  // Dynamically load HSK chunk when hskFilter changes
  useEffect(() => {
    let cancelled = false;
    setLoadingVocab(true);
    loadHskLevel(hskFilter)
      .then((words) => {
        if (cancelled) return;
        const mapped = mapVocabToPracticeItems(words);
        setVocabItems(mapped);
        setLoadingVocab(false);
        if (!initialItem && mapped.length > 0) {
          setCurrentItem((prev) => (prev?.source === 'vocab' ? prev : mapped[0]));
        }
      })
      .catch(() => {
        if (!cancelled) setLoadingVocab(false);
      });
    return () => {
      cancelled = true;
    };
  }, [hskFilter, initialItem]);

  useEffect(() => {
    setPage(1);
  }, [sourceTab, hskFilter, searchText]);
  const [charIndex, setCharIndex] = useState(0);

  // Mode & visual options
  const [mode, setMode] = useState('trace'); // 'trace' | 'recall' | 'no-pinyin'
  const [speed, setSpeed] = useState('normal'); // 'slow' | 'normal'
  const [peekAnswer, setPeekAnswer] = useState(false);
  const [showStepStrip, setShowStepStrip] = useState(true);

  // HanziWriter state
  const writerContainerRef = useRef(null);
  const writerInstanceRef = useRef(null);
  const [charData, setCharData] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [isLoadingChar, setIsLoadingChar] = useState(true);
  const [isAnimating, setIsAnimating] = useState(false);
  const [currentStrokeIdx, setCurrentStrokeIdx] = useState(0);
  const [isCharCompleted, setIsCharCompleted] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type: 'success' | 'error' | 'info', text: string }

  // Per-character stroke counter for syncing on completion
  const currentCharCorrectRef = useRef(0);
  const sessionStats = writingStats || {
    completedChars: 0,
    correctStrokes: 0,
    mistakes: 0,
  };

  // Sync when parent passes a new initialItem (e.g. clicking "Tập viết" from Radicals/Rules)
  useEffect(() => {
    if (initialItem && initialItem.word) {
      setCurrentItem(initialItem);
      setCharIndex(0);
      setPeekAnswer(false);
      setIsCharCompleted(false);
      setFeedback(null);
      if (initialItem.source === 'radicals') {
        setSourceTab('radicals');
      }
    }
  }, [initialItem]);

  // Adjust step strip default visibility when switching modes
  useEffect(() => {
    setPeekAnswer(false);
    setShowStepStrip(mode === 'trace');
  }, [mode]);

  const charsInWord = useMemo(() => extractHanziChars(currentItem?.word || '你'), [currentItem]);
  const activeChar = charsInWord[charIndex] || charsInWord[0] || '你';

  // Filtered list for picker panel
  const filteredList = useMemo(() => {
    const base = sourceTab === 'vocab' ? vocabItems : radicalItems;
    return base.filter((item) => {
      if (!searchText.trim()) return true;
      const q = searchText.trim().toLowerCase();
      return (
        item.word.includes(q) ||
        (item.pinyin && item.pinyin.toLowerCase().includes(q)) ||
        (item.meaning && item.meaning.toLowerCase().includes(q)) ||
        (item.hvd && item.hvd.toLowerCase().includes(q))
      );
    });
  }, [sourceTab, vocabItems, radicalItems, searchText]);

  const totalPages = Math.max(1, Math.ceil(filteredList.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedList = useMemo(
    () => filteredList.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredList, safePage]
  );

  const startQuizOnWriter = useCallback(
    (writer, totalStrokes) => {
      if (!writer) return;
      currentCharCorrectRef.current = 0;
      setCurrentStrokeIdx(0);
      setIsCharCompleted(false);
      writer.quiz({
        leniency: 1.15,
        showHintAfterMisses: mode === 'trace' ? 2 : 3,
        highlightOnComplete: true,
        onMistake: (strokeData) => {
          setFeedback({
            type: 'error',
            text: strokeData.isBackwards
              ? `Nét ${strokeData.strokeNum + 1} bị viết ngược chiều! Hãy thử lại đúng chiều bút thuận.`
              : `Chưa đúng nét số ${strokeData.strokeNum + 1}. Sai ${strokeData.mistakesOnStroke} lần — bấm "Gợi ý" nếu cần.`
          });
        },
        onCorrectStroke: (strokeData) => {
          currentCharCorrectRef.current += 1;
          const nextIdx = strokeData.strokeNum + 1;
          setCurrentStrokeIdx(nextIdx);
          if (strokeData.strokesRemaining > 0) {
            setFeedback({
              type: 'info',
              text: `Chuẩn! Đã xong nét ${nextIdx}/${totalStrokes}. Tiếp tục nét ${nextIdx + 1}.`
            });
          }
        },
        onComplete: (summary) => {
          setIsCharCompleted(true);
          setCurrentStrokeIdx(totalStrokes);
          recordWritingAttempt({
            char: summary.character,
            correctStrokes: currentCharCorrectRef.current || totalStrokes,
            mistakes: summary.totalMistakes || 0,
            completed: true
          });
          setFeedback({
            type: 'success',
            text:
              summary.totalMistakes === 0
                ? `Xuất sắc! Bạn viết "${summary.character}" chuẩn 100% không sai nét nào!`
                : `Hoàn thành chữ "${summary.character}" (sai ${summary.totalMistakes} lần). Viết thêm lần nữa để khắc sâu nhé!`
          });
        }
      });
    },
    [mode, recordWritingAttempt]
  );

  // Initialize HanziWriter whenever activeChar, mode, or speed changes
  useEffect(() => {
    let cancelled = false;
    const container = writerContainerRef.current;
    if (!container) return;

    // Clean previous SVG
    container.innerHTML = '';
    writerInstanceRef.current = null;
    setIsLoadingChar(true);
    setLoadError(null);
    setCharData(null);
    setIsAnimating(false);
    setIsCharCompleted(false);
    setCurrentStrokeIdx(0);
    setFeedback(null);

    const boardSize = 280;
    const strokeAnimationSpeed = speed === 'slow' ? 0.55 : 1.15;
    const delayBetweenStrokes = speed === 'slow' ? 420 : 180;
    const showOutline = mode === 'trace' || peekAnswer;

    HanziWriter.loadCharacterData(activeChar)
      .then((data) => {
        if (cancelled || !data) return;
        setCharData(data);
        setIsLoadingChar(false);

        const writer = HanziWriter.create(container, activeChar, {
          width: boardSize,
          height: boardSize,
          padding: 16,
          showCharacter: false,
          showOutline,
          strokeColor: '#f8fafc', // Chalk white
          radicalColor: '#fde047', // Warm chalk yellow for radical strokes
          outlineColor: 'rgba(255, 255, 255, 0.22)',
          drawingColor: '#fef08a',
          drawingWidth: 24,
          highlightColor: '#fb923c', // Chalk orange hint
          highlightCompleteColor: '#4ade80', // Chalk green completion flash
          strokeAnimationSpeed,
          delayBetweenStrokes,
          charDataLoader: () => Promise.resolve(data)
        });

        writerInstanceRef.current = writer;
        startQuizOnWriter(writer, data.strokes.length);
      })
      .catch(() => {
        if (cancelled) return;
        setIsLoadingChar(false);
        setLoadError(
          `Chưa có dữ liệu bút thuận cho ký tự "${activeChar}". Hãy chọn một chữ Hán thông dụng khác để luyện viết.`
        );
      });

    return () => {
      cancelled = true;
      if (writerInstanceRef.current) {
        try {
          writerInstanceRef.current.cancelQuiz();
        } catch {
          // ignore cleanup error
        }
      }
      if (container) {
        container.innerHTML = '';
      }
    };
  }, [activeChar, mode, speed, startQuizOnWriter]);

  // Toggle outline dynamically when user clicks "Xem lén" in recall / no-pinyin modes
  useEffect(() => {
    const writer = writerInstanceRef.current;
    if (!writer || mode === 'trace') return;
    if (peekAnswer) {
      writer.showOutline();
    } else {
      writer.hideOutline();
    }
  }, [peekAnswer, mode]);

  const handleAnimate = () => {
    const writer = writerInstanceRef.current;
    if (!writer || !charData || isAnimating) return;
    setIsAnimating(true);
    setFeedback({ type: 'info', text: 'Đang chiếu hoạt ảnh thứ tự từng nét...' });
    writer.cancelQuiz();
    writer.animateCharacter({
      onComplete: () => {
        setIsAnimating(false);
        writer.hideCharacter({ duration: 250 });
        startQuizOnWriter(writer, charData.strokes.length);
        setFeedback({ type: 'info', text: 'Đến lượt bạn! Hãy viết lại theo đúng thứ tự vừa xem.' });
      }
    });
  };

  const handleHintStroke = () => {
    const writer = writerInstanceRef.current;
    if (!writer || !charData || isCharCompleted) return;
    const idx = Math.min(currentStrokeIdx, charData.strokes.length - 1);
    writer.highlightStroke(idx);
    setFeedback({
      type: 'info',
      text: `Gợi ý nét số ${idx + 1}/${charData.strokes.length} đã được chiếu sáng trên bảng phấn.`
    });
  };

  const handleReset = () => {
    const writer = writerInstanceRef.current;
    if (!writer || !charData) return;
    writer.cancelQuiz();
    writer.hideCharacter({ duration: 0 });
    setFeedback(null);
    startQuizOnWriter(writer, charData.strokes.length);
  };

  const selectItem = (item) => {
    setCurrentItem(item);
    setCharIndex(0);
    setPeekAnswer(false);
    setIsCharCompleted(false);
  };

  const handlePrevNext = (delta) => {
    if (filteredList.length === 0) return;
    const idx = filteredList.findIndex((x) => x.id === currentItem.id);
    const nextIdx =
      idx === -1
        ? 0
        : (idx + delta + filteredList.length) % filteredList.length;
    selectItem(filteredList[nextIdx]);
  };

  const handleRandom = () => {
    if (filteredList.length === 0) return;
    const randomIdx = Math.floor(Math.random() * filteredList.length);
    selectItem(filteredList[randomIdx]);
  };

  const handleCustomSubmit = (e) => {
    e.preventDefault();
    const chars = extractHanziChars(customInput);
    if (chars.length === 0) {
      setFeedback({
        type: 'error',
        text: 'Vui lòng nhập ít nhất 1 chữ Hán (ví dụ: 你好, 学习, 中国).'
      });
      return;
    }
    selectItem({
      id: `custom-${Date.now()}`,
      word: chars.join(''),
      pinyin: '',
      hvd: 'Tự nhập luyện viết',
      meaning: `Tập viết tự do (${chars.length} chữ)`,
      tag: 'Tự nhập',
      note: '',
      source: 'custom'
    });
  };

  // Scaling transform for mini stroke-by-stroke step tiles (60x60 SVG)
  const miniTransform = useMemo(() => HanziWriter.getScalingTransform(60, 60, 5).transform, []);

  // Whether to mask Pinyin & Hanzi text (in "Cai Pinyin" mode until completed or peeked)
  const isMasked = mode === 'no-pinyin' && !isCharCompleted && !peekAnswer;

  return (
    <div className="space-y-6">
      {/* Mode selector + Session stats bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* 3 Progressive Modes */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 flex-1">
            {MODES.map((m) => {
              const Icon = m.icon;
              const active = mode === m.id;
              return (
                <button
                  key={m.id}
                  onClick={() => setMode(m.id)}
                  className={`flex items-start gap-2.5 p-3 rounded-xl border text-left transition-all ${
                    active
                      ? 'bg-emerald-950 text-white border-emerald-900 shadow-md'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/40'
                  }`}
                >
                  <div
                    className={`p-1.5 rounded-lg shrink-0 ${
                      active ? 'bg-amber-400/20 text-amber-300' : 'bg-white text-slate-500 border border-slate-200'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold leading-tight">{m.label}</div>
                    <div
                      className={`text-[11px] mt-0.5 leading-snug ${
                        active ? 'text-emerald-200' : 'text-slate-500'
                      }`}
                    >
                      {m.shortDesc}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Session Stats */}
          <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 bg-slate-50 px-3.5 py-2.5 rounded-xl border border-slate-200">
            <div className="text-center px-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Đã viết</div>
              <div className="text-base font-black text-emerald-700">{sessionStats.completedChars}</div>
            </div>
            <div className="w-px h-7 bg-slate-200" />
            <div className="text-center px-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Nét đúng</div>
              <div className="text-base font-black text-slate-800">{sessionStats.correctStrokes}</div>
            </div>
            <div className="w-px h-7 bg-slate-200" />
            <div className="text-center px-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Lỗi sai</div>
              <div className="text-base font-black text-rose-600">{sessionStats.mistakes}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Main 2-column layout: Chalkboard (left/main) + Character Picker (right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: CHALKBOARD & STROKE GUIDANCE */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-5">
          {/* Chalkboard Card */}
          <div className="rounded-3xl bg-gradient-to-br from-[#1b3b2e] via-[#153025] to-[#0f241b] border-[8px] border-[#6b4423] shadow-[inset_0_2px_20px_rgba(0,0,0,0.65),0_16px_36px_rgba(15,23,42,0.22)] p-5 sm:p-7 text-white relative overflow-hidden">
            {/* Subtle chalk dust radial glow */}
            <div className="pointer-events-none absolute -top-24 -right-24 w-64 h-64 rounded-full bg-white/[0.03] blur-3xl" />

            {/* Top Word Info Row */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-white/15">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  {currentItem?.tag && (
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-200 text-[11px] font-bold border border-amber-300/25">
                      {currentItem.tag}
                    </span>
                  )}
                  {mode === 'no-pinyin' && (
                    <span className="px-2.5 py-0.5 rounded-full bg-rose-500/25 text-rose-200 text-[11px] font-bold border border-rose-400/30">
                      Chế độ Cai Pinyin
                    </span>
                  )}
                  {charData && (
                    <span className="text-xs text-emerald-200/80 font-medium">
                      {charData.strokes.length} nét
                    </span>
                  )}
                </div>

                {/* Meaning & HVD always visible so user recalls from meaning */}
                <div className="text-xl sm:text-2xl font-extrabold text-amber-50 tracking-tight">
                  {currentItem?.meaning || 'Luyện viết chữ Hán'}
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-emerald-100/90">
                  {currentItem?.hvd && (
                    <span>
                      Hán Việt: <strong className="text-amber-300">{currentItem.hvd}</strong>
                    </span>
                  )}
                  {currentItem?.pinyin && (
                    <span>
                      Pinyin:{' '}
                      {isMasked ? (
                        <span className="inline-block px-2 py-0.5 rounded bg-white/10 text-emerald-200/70 font-mono text-xs">
                          đang ẩn
                        </span>
                      ) : (
                        <strong className="text-white">{currentItem.pinyin}</strong>
                      )}
                    </span>
                  )}
                </div>
              </div>

              {/* Audio & Prev/Next controls */}
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => speakChinese(currentItem?.word || activeChar)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs shadow transition-colors"
                  title="Nghe phát âm tiếng Trung"
                >
                  <Volume2 className="w-4 h-4" />
                  Nghe đọc
                </button>
                <button
                  onClick={() => handlePrevNext(-1)}
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
                  title="Từ trước"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handlePrevNext(1)}
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
                  title="Từ tiếp theo"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  onClick={handleRandom}
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
                  title="Chọn ngẫu nhiên"
                >
                  <Shuffle className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Multi-character stepper (e.g., 你好 -> [你] [好]) */}
            {charsInWord.length > 1 && (
              <div className="flex flex-wrap items-center justify-center gap-2 pt-4">
                <span className="text-xs text-emerald-200/80 mr-1">
                  Từ gồm {charsInWord.length} chữ — chọn từng chữ để viết:
                </span>
                {charsInWord.map((c, idx) => (
                  <button
                    key={`${c}-${idx}`}
                    onClick={() => {
                      setCharIndex(idx);
                      setPeekAnswer(false);
                    }}
                    className={`min-w-[40px] h-10 px-2.5 rounded-xl font-hanzi text-xl font-bold border transition-all ${
                      idx === charIndex
                        ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-md scale-105'
                        : 'bg-white/10 text-white border-white/20 hover:bg-white/20'
                    }`}
                  >
                    {isMasked ? `Chữ ${idx + 1}` : c}
                  </button>
                ))}
              </div>
            )}

            {/* Center Chalkboard Canvas (Tianzige) */}
            <div className="py-6 flex flex-col items-center justify-center gap-4">
              <div className="relative w-[280px] h-[280px] rounded-2xl bg-[#10261d]/90 border-2 border-white/30 shadow-inner select-none touch-none overflow-hidden">
                {/* Tianzige (田字格) Chalk Guides */}
                <svg
                  className="absolute inset-0 w-full h-full pointer-events-none"
                  viewBox="0 0 280 280"
                >
                  {/* Diagonal faint guides */}
                  <line
                    x1="0"
                    y1="0"
                    x2="280"
                    y2="280"
                    stroke="rgba(255,255,255,0.09)"
                    strokeWidth="1"
                    strokeDasharray="5 5"
                  />
                  <line
                    x1="280"
                    y1="0"
                    x2="0"
                    y2="280"
                    stroke="rgba(255,255,255,0.09)"
                    strokeWidth="1"
                    strokeDasharray="5 5"
                  />
                  {/* Center cross Tianzige */}
                  <line
                    x1="140"
                    y1="0"
                    x2="140"
                    y2="280"
                    stroke="rgba(255,255,255,0.26)"
                    strokeWidth="1.2"
                    strokeDasharray="6 6"
                  />
                  <line
                    x1="0"
                    y1="140"
                    x2="280"
                    y2="140"
                    stroke="rgba(255,255,255,0.26)"
                    strokeWidth="1.2"
                    strokeDasharray="6 6"
                  />
                </svg>

                {/* HanziWriter mount point */}
                <div
                  ref={writerContainerRef}
                  className="relative z-10 w-[280px] h-[280px] cursor-crosshair"
                />

                {/* Loading overlay */}
                {isLoadingChar && (
                  <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#10261d]/85 text-emerald-100 text-xs gap-2">
                    <div className="w-6 h-6 border-2 border-amber-300 border-t-transparent rounded-full animate-spin" />
                    <span>Đang tải nét chữ...</span>
                  </div>
                )}

                {/* Error overlay */}
                {loadError && (
                  <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#10261d]/95 p-5 text-center gap-2">
                    <AlertCircle className="w-7 h-7 text-amber-300" />
                    <p className="text-xs text-emerald-100 leading-relaxed">{loadError}</p>
                  </div>
                )}
              </div>

              {/* Stroke Progress Pill & Feedback */}
              <div className="w-full max-w-md space-y-2 text-center">
                {charData && !loadError && (
                  <div className="flex items-center justify-center gap-3 text-xs text-emerald-200/90">
                    <span>
                      Tiến độ nét:{' '}
                      <strong className="text-amber-300">
                        {Math.min(currentStrokeIdx, charData.strokes.length)} / {charData.strokes.length}
                      </strong>
                    </span>
                    <div className="w-28 h-1.5 rounded-full bg-white/15 overflow-hidden">
                      <div
                        className="h-full bg-amber-300 transition-all duration-300"
                        style={{
                          width: `${(Math.min(currentStrokeIdx, charData.strokes.length) / charData.strokes.length) * 100}%`
                        }}
                      />
                    </div>
                  </div>
                )}

                {feedback && (
                  <div
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium border ${
                      feedback.type === 'success'
                        ? 'bg-emerald-500/20 text-emerald-100 border-emerald-400/40'
                        : feedback.type === 'error'
                        ? 'bg-rose-500/20 text-rose-100 border-rose-400/40'
                        : 'bg-white/10 text-amber-100 border-white/15'
                    }`}
                  >
                    {feedback.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />}
                    {feedback.type === 'error' && <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />}
                    <span>{feedback.text}</span>
                  </div>
                )}

                {/* Quick next character CTA after completion */}
                {isCharCompleted && (
                  <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
                    {charIndex < charsInWord.length - 1 ? (
                      <button
                        onClick={() => setCharIndex((prev) => prev + 1)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs shadow transition-colors"
                      >
                        Viết chữ tiếp theo ({charsInWord[charIndex + 1]})
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    ) : (
                      <button
                        onClick={() => handlePrevNext(1)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs shadow transition-colors"
                      >
                        Chuyển sang từ tiếp theo
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      onClick={handleReset}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Viết lại chữ này
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Action Toolbar */}
            <div className="pt-4 border-t border-white/15 flex flex-wrap items-center justify-center gap-2">
              <button
                onClick={handleAnimate}
                disabled={isAnimating || !charData}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 disabled:opacity-40 text-white text-xs font-bold transition-colors"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                {isAnimating ? 'Đang chiếu...' : 'Xem hoạt ảnh nét'}
              </button>

              <button
                onClick={() => setSpeed((s) => (s === 'normal' ? 'slow' : 'normal'))}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-emerald-100 text-xs font-semibold transition-colors"
                title="Đổi tốc độ hoạt ảnh"
              >
                <Gauge className="w-3.5 h-3.5" />
                Tốc độ: {speed === 'slow' ? 'Chậm' : 'Vừa'}
              </button>

              <button
                onClick={handleHintStroke}
                disabled={!charData || isCharCompleted}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 disabled:opacity-40 text-amber-200 border border-amber-300/30 text-xs font-bold transition-colors"
              >
                <Lightbulb className="w-3.5 h-3.5" />
                Gợi ý nét tiếp theo
              </button>

              {mode !== 'trace' && (
                <button
                  onClick={() => setPeekAnswer((p) => !p)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-emerald-100 text-xs font-semibold transition-colors"
                >
                  {peekAnswer ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  {peekAnswer ? 'Ẩn gợi ý' : 'Xem lén mẫu'}
                </button>
              )}

              <button
                onClick={handleReset}
                disabled={!charData}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-40 text-white text-xs font-semibold transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Viết lại
              </button>
            </div>
          </div>

          {/* Stroke-by-Stroke Step Strip (1 -> 2 -> ... -> N) */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Hướng dẫn thứ tự từng nét (1 → {charData ? charData.strokes.length : '…'})
                </h3>
                <p className="text-xs text-slate-500">
                  Nét màu <span className="font-bold text-amber-600">vàng cam</span> là nét mới cần viết ở mỗi bước. Bấm vào từng ô để chiếu sáng nét đó trên bảng.
                </p>
              </div>
              {mode !== 'trace' && (
                <button
                  onClick={() => setShowStepStrip((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold shrink-0 transition-colors"
                >
                  {showStepStrip ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  {showStepStrip ? 'Ẩn sơ đồ' : 'Hiện sơ đồ'}
                </button>
              )}
            </div>

            {!showStepStrip ? (
              <div className="rounded-xl bg-slate-50 border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                Sơ đồ nét đang ẩn để bạn tự nhớ mặt chữ. Bấm <strong>"Hiện sơ đồ"</strong> nếu cần xem hướng dẫn từng nét.
              </div>
            ) : charData ? (
              <div className="flex flex-wrap gap-2">
                {charData.strokes.map((_, stepIdx) => {
                  const isCurrentStep = !isCharCompleted && stepIdx === currentStrokeIdx;
                  const isDoneStep = stepIdx < currentStrokeIdx;
                  return (
                    <button
                      key={stepIdx}
                      onClick={() => {
                        if (writerInstanceRef.current) {
                          writerInstanceRef.current.highlightStroke(stepIdx);
                        }
                      }}
                      title={`Bấm để xem gợi ý nét số ${stepIdx + 1}`}
                      className={`relative rounded-xl p-1 bg-[#163126] border-2 transition-all hover:scale-105 ${
                        isCurrentStep
                          ? 'border-amber-400 ring-2 ring-amber-300/50 shadow-md'
                          : isDoneStep
                          ? 'border-emerald-500/70'
                          : 'border-slate-700/60 opacity-85 hover:opacity-100'
                      }`}
                    >
                      <span
                        className={`absolute top-1 left-1.5 text-[10px] font-bold leading-none ${
                          isCurrentStep
                            ? 'text-amber-300'
                            : isDoneStep
                            ? 'text-emerald-300'
                            : 'text-white/60'
                        }`}
                      >
                        {stepIdx + 1}
                      </span>
                      <svg width="60" height="60" viewBox="0 0 60 60">
                        <line
                          x1="30"
                          y1="0"
                          x2="30"
                          y2="60"
                          stroke="rgba(255,255,255,0.12)"
                          strokeWidth="0.7"
                          strokeDasharray="2 2"
                        />
                        <line
                          x1="0"
                          y1="30"
                          x2="60"
                          y2="30"
                          stroke="rgba(255,255,255,0.12)"
                          strokeWidth="0.7"
                          strokeDasharray="2 2"
                        />
                        <g transform={miniTransform}>
                          {charData.strokes.map((d, sIdx) => {
                            let fill = 'rgba(255,255,255,0.10)';
                            if (sIdx < stepIdx) fill = '#e2e8f0';
                            if (sIdx === stepIdx) fill = '#fbbf24';
                            return <path key={sIdx} d={d} fill={fill} />;
                          })}
                        </g>
                      </svg>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="text-xs text-slate-400 py-2">Đang chuẩn bị sơ đồ nét...</div>
            )}

            {currentItem?.note && (
              <div className="pt-2 border-t border-slate-100 text-xs text-slate-600">
                <strong className="text-slate-800">Ghi chú / Ví dụ:</strong> {currentItem.note}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: CHARACTER SOURCE PICKER */}
        <div className="lg:col-span-5 xl:col-span-4 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-slate-900">Chọn chữ để luyện viết</h3>
            <span className="text-[11px] font-semibold text-slate-400">
              {sourceTab === 'custom' ? 'Tự do' : `${filteredList.length} mục`}
            </span>
          </div>

          {/* 3 Source Tabs */}
          <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
            <button
              onClick={() => setSourceTab('vocab')}
              className={`flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-xs font-bold transition-all ${
                sourceTab === 'vocab' ? 'bg-white text-red-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              HSK
            </button>
            <button
              onClick={() => setSourceTab('radicals')}
              className={`flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-xs font-bold transition-all ${
                sourceTab === 'radicals' ? 'bg-white text-red-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <PenTool className="w-3.5 h-3.5" />
              Bộ thủ
            </button>
            <button
              onClick={() => setSourceTab('custom')}
              className={`flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-xs font-bold transition-all ${
                sourceTab === 'custom' ? 'bg-white text-red-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Keyboard className="w-3.5 h-3.5" />
              Tự nhập
            </button>
          </div>

          {/* Custom Free Input Tab */}
          {sourceTab === 'custom' ? (
            <form onSubmit={handleCustomSubmit} className="space-y-3">
              <p className="text-xs text-slate-600 leading-relaxed">
                Gõ hoặc dán bất kỳ chữ Hán / từ vựng nào bạn hay quên (ví dụ: <strong>学习</strong>, <strong>高兴</strong>, <strong>中国</strong>). Hệ thống sẽ tự tách từng chữ để bạn luyện viết theo đúng bút thuận.
              </p>
              <input
                type="text"
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value)}
                placeholder="Nhập chữ Hán tại đây... (vd: 学习中文)"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100 outline-none text-base font-hanzi"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors"
              >
                Đưa lên Bảng Phấn luyện viết
              </button>

              <div className="pt-2 space-y-2">
                <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Gợi ý nhanh chữ hay nhầm:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {['学习', '中国', '朋友', '高兴', '喜欢', '明天', '谢谢', '再见'].map((sample) => (
                    <button
                      type="button"
                      key={sample}
                      onClick={() => {
                        setCustomInput(sample);
                        selectItem({
                          id: `sample-${sample}`,
                          word: sample,
                          pinyin: '',
                          hvd: 'Luyện nhanh',
                          meaning: `Tập viết từ "${sample}"`,
                          tag: 'Gợi ý',
                          note: '',
                          source: 'custom'
                        });
                      }}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-emerald-50 hover:text-emerald-800 text-sm font-hanzi font-semibold text-slate-700 border border-slate-200 transition-colors"
                    >
                      {sample}
                    </button>
                  ))}
                </div>
              </div>
            </form>
          ) : (
            <>
              {/* HSK Level filter pills */}
              {sourceTab === 'vocab' && (
                <div className="flex flex-wrap gap-1.5">
                  {['HSK 1', 'HSK 2', 'HSK 3', 'HSK 4', 'ALL'].map((lvl) => (
                    <button
                      key={lvl}
                      onClick={() => setHskFilter(lvl)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                        hskFilter === lvl
                          ? 'bg-red-600 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {lvl === 'ALL' ? 'Tất cả 1–4' : lvl}
                    </button>
                  ))}
                </div>
              )}

              {/* Search box */}
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200">
                <Search className="w-4 h-4 text-slate-400 shrink-0" />
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Tìm chữ Hán, Pinyin, Hán-Việt, nghĩa..."
                  className="w-full text-xs bg-transparent outline-none placeholder:text-slate-400"
                />
                {searchText && (
                  <button
                    type="button"
                    onClick={() => setSearchText('')}
                    className="text-[11px] text-slate-400 hover:text-slate-600 font-semibold"
                  >
                    Xóa
                  </button>
                )}
              </div>

              {/* Paginated word list */}
              <div className="max-h-[430px] overflow-y-auto pr-1 space-y-1.5">
                {sourceTab === 'vocab' && loadingVocab ? (
                  <div className="flex items-center justify-center gap-2 py-8 text-xs text-slate-400">
                    <Loader2 className="w-4 h-4 animate-spin text-red-600" />
                    <span>Đang tải từ vựng {hskFilter}...</span>
                  </div>
                ) : paginatedList.length === 0 ? (
                  <div className="text-center py-8 text-xs text-slate-400">
                    Không tìm thấy chữ phù hợp.
                  </div>
                ) : (
                  paginatedList.map((item) => {
                    const isSelected = currentItem?.id === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => selectItem(item)}
                        className={`w-full flex items-center justify-between gap-3 p-2.5 rounded-xl border text-left transition-all ${
                          isSelected
                            ? 'bg-emerald-50 border-emerald-500 shadow-sm'
                            : 'bg-white border-slate-100 hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`min-w-[44px] h-11 px-1.5 rounded-xl flex items-center justify-center font-hanzi text-xl font-bold shrink-0 ${
                              isSelected
                                ? 'bg-emerald-800 text-amber-300'
                                : 'bg-slate-100 text-slate-800'
                            }`}
                          >
                            {mode === 'no-pinyin' && !(isSelected && (isCharCompleted || peekAnswer))
                              ? '？'
                              : item.word}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 truncate">
                              {item.meaning}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {mode === 'no-pinyin' ? item.hvd : `${item.pinyin} • ${item.hvd}`}
                            </div>
                          </div>
                        </div>

                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 shrink-0">
                          {item.tag}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Pagination Controls */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs text-slate-500">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 font-semibold text-slate-700"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" /> Trước
                  </button>
                  <span>
                    Trang <strong className="text-slate-800">{safePage}</strong> / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 font-semibold text-slate-700"
                  >
                    Sau <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
