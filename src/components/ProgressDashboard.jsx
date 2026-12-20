import React, { useEffect, useState, useMemo } from 'react';
import {
  BarChart3,
  Flame,
  Brain,
  Award,
  PenTool,
  Compass,
  AlertTriangle,
  ArrowRight,
  BookMarked,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useProgress } from '../context/ProgressContext';
import { api } from '../services/api';
import { roadmapStages } from '../data/roadmapData';
import { grammarLessons } from '../data/grammarData';

function getLast14Dates() {
  const result = [];
  const today = new Date();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    result.push({
      key: `${y}-${m}-${day}`,
      shortLabel: `${day}/${m}`,
    });
  }
  return result;
}

export default function ProgressDashboard({ onNavigateTab, onPracticeChar }) {
  const { currentUser } = useAuth();
  const uid = currentUser?.uid || null;
  const {
    completedMilestones,
    pinyinMastered,
    grammarMastered,
    dailyActivity,
    streak,
    writingStats,
    bookmarks,
  } = useProgress();

  const [srsCards, setSrsCards] = useState({});
  const [quizHistory, setQuizHistory] = useState([]);

  useEffect(() => {
    if (!uid) return;
    try {
      const cached = localStorage.getItem(`mandarin_srs_${uid}`);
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
      .then((res) => {
        if (res?.cards) setSrsCards(res.cards);
        if (res?.quizHistory) setQuizHistory(res.quizHistory);
      })
      .catch(() => {});
  }, [uid, currentUser?.isLocalDevFallback]);

  const allMilestones = useMemo(() => roadmapStages.flatMap((s) => s.milestones), []);
  const completedMilestoneCount = useMemo(
    () => allMilestones.filter((m) => Boolean(completedMilestones?.[m])).length,
    [allMilestones, completedMilestones]
  );

  const srsEntries = Object.entries(srsCards || {});
  const learnedWordsCount = srsEntries.length;
  const dueReviewedCount = srsEntries.filter(
    ([, c]) => !c?.nextReviewAt || Date.parse(c.nextReviewAt) <= Date.now()
  ).length;
  const masteredWordsCount = srsEntries.filter(([, c]) => (c?.interval || 0) >= 6).length;

  const avgQuizAccuracy = useMemo(() => {
    if (!quizHistory || quizHistory.length === 0) return null;
    const sum = quizHistory.reduce((acc, q) => acc + (Number(q.accuracy) || 0), 0);
    return Math.round(sum / quizHistory.length);
  }, [quizHistory]);

  const masteredPinyinCount = Object.values(pinyinMastered || {}).filter(Boolean).length;
  const masteredGrammarCount = grammarLessons.filter((g) => grammarMastered?.[g.id]).length;
  const bookmarkCount = Object.keys(bookmarks || {}).length;

  // 14-day chart series
  const chartDays = useMemo(() => {
    const dates = getLast14Dates();
    return dates.map((d) => {
      const entry = dailyActivity?.[d.key] || { cards: 0, chars: 0, quizQuestions: 0 };
      const cards = Number(entry.cards) || 0;
      const chars = Number(entry.chars) || 0;
      const quiz = Number(entry.quizQuestions) || 0;
      return {
        ...d,
        cards,
        chars,
        quiz,
        total: cards + chars + quiz,
      };
    });
  }, [dailyActivity]);

  const maxDayTotal = useMemo(
    () => Math.max(5, ...chartDays.map((d) => d.total)),
    [chartDays]
  );

  // Top characters with stroke mistakes (or most practiced if zero mistakes)
  const hardChars = useMemo(() => {
    const charsObj = writingStats?.chars || {};
    return Object.entries(charsObj)
      .map(([char, stat]) => ({
        char,
        mistakes: Number(stat?.mistakes) || 0,
        completed: Number(stat?.completed) || 0,
        lastPracticedAt: stat?.lastPracticedAt || null,
      }))
      .sort((a, b) => b.mistakes - a.mistakes || b.completed - a.completed)
      .slice(0, 12);
  }, [writingStats]);

  return (
    <div className="space-y-8 pb-12">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-100 text-red-700 text-xs font-bold mb-2">
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Phân Tích Học Tập Cá Nhân Hóa</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Dashboard Tiến Độ & Điểm Yếu Cần Khắc Phục
          </h1>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl">
            Theo dõi chuỗi ngày học liên tục, lịch ôn tập SM-2, biểu đồ hoạt động 14 ngày và danh sách chữ Hán bạn hay viết sai nét.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onNavigateTab('vocabulary')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold shadow-sm transition-all"
          >
            <span>Ôn từ vựng ngay</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('notebook')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold transition-all"
          >
            <BookMarked className="w-3.5 h-3.5 text-amber-600" />
            <span>Sổ tay ({bookmarkCount})</span>
          </button>
        </div>
      </div>

      {/* 4 Overview Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">Chuỗi Ngày Học</span>
            <div className="p-2 rounded-xl bg-amber-50 text-amber-600">
              <Flame className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-black text-slate-900">{streak} ngày</div>
          <p className="text-xs text-slate-500">
            {streak > 0
              ? 'Giữ vững nhịp độ mỗi ngày để không đứt chuỗi!'
              : 'Ôn 1 thẻ hoặc viết 1 chữ để kích hoạt Streak hôm nay.'}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">Từ Vựng SM-2 SRS</span>
            <div className="p-2 rounded-xl bg-red-50 text-red-600">
              <Brain className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-black text-slate-900">
            {learnedWordsCount} <span className="text-sm font-semibold text-slate-400">đã học</span>
          </div>
          <p className="text-xs text-slate-500">
            Đã nhớ sâu: <strong className="text-emerald-700">{masteredWordsCount}</strong> • Đến hạn ôn:{' '}
            <strong className="text-amber-700">{dueReviewedCount}</strong>
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">Tiến Độ Lộ Trình</span>
            <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
              <Compass className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-black text-slate-900">
            {completedMilestoneCount}/{allMilestones.length}
          </div>
          <p className="text-xs text-slate-500">
            Pinyin thuộc: <strong>{masteredPinyinCount}</strong> • Ngữ pháp:{' '}
            <strong>
              {masteredGrammarCount}/{grammarLessons.length}
            </strong>
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">Điểm Quiz Trung Bình</span>
            <div className="p-2 rounded-xl bg-sky-50 text-sky-600">
              <Award className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-black text-slate-900">
            {avgQuizAccuracy !== null ? `${avgQuizAccuracy}%` : '—'}
          </div>
          <p className="text-xs text-slate-500">
            {quizHistory.length > 0
              ? `Tổng cộng ${quizHistory.length} bài kiểm tra đã hoàn thành`
              : 'Chưa có lịch sử làm bài trắc nghiệm'}
          </p>
        </div>
      </div>

      {/* 14-Day Activity Chart */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              Biểu Đồ Hoạt Động 14 Ngày Gần Nhất
            </h2>
            <p className="text-xs text-slate-500">
              Tổng hợp số thẻ Flashcard đã chấm SM-2, chữ Hán viết hoàn chỉnh và số câu Quiz đã làm mỗi ngày.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-red-500" /> Thẻ SRS
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" /> Chữ viết
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-400" /> Câu Quiz
            </span>
          </div>
        </div>

        <div className="grid grid-cols-14 gap-1.5 sm:gap-2.5 items-end h-44 pt-6 px-1 border-b border-slate-100">
          {chartDays.map((day) => {
            const heightPct = day.total > 0 ? Math.max(10, Math.round((day.total / maxDayTotal) * 100)) : 4;
            const cardsPct = day.total > 0 ? (day.cards / day.total) * 100 : 0;
            const charsPct = day.total > 0 ? (day.chars / day.total) * 100 : 0;
            const quizPct = day.total > 0 ? (day.quiz / day.total) * 100 : 0;

            return (
              <div
                key={day.key}
                className="flex flex-col items-center justify-end h-full gap-1.5 group"
                title={`${day.shortLabel}: ${day.cards} thẻ SRS, ${day.chars} chữ viết, ${day.quiz} câu Quiz`}
              >
                <span className="text-[10px] font-bold text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity">
                  {day.total}
                </span>
                <div className="w-full max-w-[28px] h-32 flex items-end justify-center">
                  {day.total === 0 ? (
                    <div className="w-full h-1.5 rounded-full bg-slate-100" />
                  ) : (
                    <div
                      className="w-full rounded-t-lg overflow-hidden flex flex-col justify-end transition-all"
                      style={{ height: `${heightPct}%` }}
                    >
                      {quizPct > 0 && (
                        <div style={{ height: `${quizPct}%` }} className="bg-amber-400 w-full" />
                      )}
                      {charsPct > 0 && (
                        <div style={{ height: `${charsPct}%` }} className="bg-emerald-500 w-full" />
                      )}
                      {cardsPct > 0 && (
                        <div style={{ height: `${cardsPct}%` }} className="bg-red-500 w-full" />
                      )}
                    </div>
                  )}
                </div>
                <span className="text-[10px] text-slate-400 font-medium">{day.shortLabel}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom 2-Column Section: Mistake-Prone Hanzi & Quiz History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Chữ Hán hay viết sai nét */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-500" />
                <span>Chữ Hán Hay Viết Sai Nét</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Đã viết xong tổng cộng <strong>{writingStats?.completedChars || 0}</strong> lượt chữ (
                {writingStats?.mistakes || 0} lỗi bút thuận). Bấm vào chữ để mở thẳng Bảng Phấn luyện lại.
              </p>
            </div>
          </div>

          {hardChars.length === 0 ? (
            <div className="rounded-xl bg-slate-50 border border-dashed border-slate-200 p-6 text-center space-y-3">
              <p className="text-xs text-slate-500">
                Bạn chưa có dữ liệu luyện viết trên Bảng Phấn. Hãy thử viết vài chữ Hán để hệ thống thống kê lỗi bút thuận nhé!
              </p>
              <button
                type="button"
                onClick={() =>
                  onPracticeChar({
                    id: 'dash-sample',
                    word: '学习',
                    pinyin: 'xuéxí',
                    hvd: 'Học Tập',
                    meaning: 'Học tập',
                    tag: 'Bảng Phấn',
                    source: 'custom',
                  })
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-700 text-amber-300 text-xs font-bold shadow-sm transition-colors"
              >
                <PenTool className="w-3.5 h-3.5" />
                Mở Bảng Phấn Tập Viết
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {hardChars.map((item) => (
                <button
                  key={item.char}
                  type="button"
                  onClick={() =>
                    onPracticeChar({
                      id: `repractice-${item.char}`,
                      word: item.char,
                      pinyin: '',
                      hvd: 'Ôn lại chữ hay sai',
                      meaning: `Luyện lại chữ "${item.char}"`,
                      tag: item.mistakes > 0 ? `Sai ${item.mistakes} nét` : 'Đã luyện',
                      source: 'custom',
                    })
                  }
                  className="p-3.5 rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/40 text-left transition-all flex items-center justify-between gap-2 group"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-emerald-950 text-amber-300 font-hanzi text-2xl font-bold flex items-center justify-center shrink-0">
                      {item.char}
                    </div>
                    <div>
                      <div
                        className={`text-xs font-bold ${
                          item.mistakes > 0 ? 'text-rose-600' : 'text-emerald-700'
                        }`}
                      >
                        {item.mistakes > 0 ? `${item.mistakes} lỗi nét` : 'Chuẩn 100%'}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Viết {item.completed} lần
                      </div>
                    </div>
                  </div>
                  <PenTool className="w-3.5 h-3.5 text-slate-300 group-hover:text-emerald-700 shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Lịch sử Quiz gần đây */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <Award className="w-5 h-5 text-red-600" />
              <span>Lịch Sử Trắc Nghiệm Gần Đây</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Kết quả các bài kiểm tra từ vựng gần nhất của bạn.
            </p>
          </div>

          {quizHistory.length === 0 ? (
            <div className="rounded-xl bg-slate-50 border border-dashed border-slate-200 p-6 text-center space-y-2">
              <p className="text-xs text-slate-500">
                Chưa có bài trắc nghiệm nào được ghi nhận.
              </p>
              <button
                type="button"
                onClick={() => onNavigateTab('vocabulary')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold"
              >
                Làm Quiz từ vựng
              </button>
            </div>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {quizHistory.slice(0, 8).map((q, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-bold text-slate-800">{q.level}</div>
                    <div className="text-[11px] text-slate-400">
                      {q.completedAt ? new Date(q.completedAt).toLocaleDateString('vi-VN') : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-600 font-medium">
                      {q.score}/{q.total}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full font-bold ${
                        q.accuracy >= 80
                          ? 'bg-emerald-100 text-emerald-800'
                          : q.accuracy >= 50
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {q.accuracy}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
