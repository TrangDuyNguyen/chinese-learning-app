import React, { useMemo, useState } from 'react';
import { Volume2, Wind, Info, Sparkles, BookOpen } from 'lucide-react';
import {
  hsk1MatrixFinals,
  hsk1MatrixInitials,
  hsk1MatrixCells,
  applyPinyinTone,
  initialsData,
  finalsData,
} from '../data/pinyinData';
import { playPinyinAudio, speakChinese, extractChineseText } from '../utils/speech';

const TONE_OPTIONS = [
  { tone: 1, label: 'Thanh 1', mark: 'ā', desc: 'Cao & phẳng' },
  { tone: 2, label: 'Thanh 2', mark: 'á', desc: 'Vuốt lên (như sắc)' },
  { tone: 3, label: 'Thanh 3', mark: 'ǎ', desc: 'Xuống rồi lên' },
  { tone: 4, label: 'Thanh 4', mark: 'à', desc: 'Rơi mạnh, dứt khoát' },
];

export default function PinyinMatrix() {
  const [selectedTone, setSelectedTone] = useState(1);
  const [highlightMode, setHighlightMode] = useState('all'); // 'all' | 'aspirated' | 'retroflex'
  const [selectedCell, setSelectedCell] = useState({
    initialId: 'n',
    finalId: 'i',
    syllable: 'ni',
    examples: ['你 (nǐ - bạn)'],
  });

  // Lookup map for Vietnamese pronunciation tips from initialsData & finalsData
  const initialTipMap = useMemo(() => {
    const map = {};
    initialsData.forEach((group) => {
      group.items.forEach((item) => {
        map[item.pinyin] = item;
      });
    });
    return map;
  }, []);

  const finalTipMap = useMemo(() => {
    const map = {};
    finalsData.forEach((group) => {
      group.items.forEach((item) => {
        map[item.pinyin] = item;
      });
    });
    return map;
  }, []);

  const handleCellClick = (initialId, finalId, cellData) => {
    const toned = applyPinyinTone(cellData.syllable, selectedTone);
    const firstHanzi = cellData.examples?.[0] ? extractChineseText(cellData.examples[0]) : null;
    playPinyinAudio(toned, firstHanzi);
    setSelectedCell({
      initialId,
      finalId,
      syllable: cellData.syllable,
      examples: cellData.examples || [],
    });
  };

  const handleToneButtonPlay = (tone) => {
    if (!selectedCell) return;
    const toned = applyPinyinTone(selectedCell.syllable, tone);
    playPinyinAudio(toned);
  };

  const selectedInitialInfo = selectedCell ? initialTipMap[selectedCell.initialId] : null;
  const selectedFinalInfo = selectedCell ? finalTipMap[selectedCell.finalId] : null;
  const selectedInitialMeta = hsk1MatrixInitials.find((i) => i.id === selectedCell?.initialId);

  return (
    <div className="space-y-5">
      {/* Controls Bar: Tone Selector & Highlight Filter */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">
            Chọn thanh điệu mặc định cho bảng
          </div>
          <div className="flex flex-wrap gap-2">
            {TONE_OPTIONS.map((t) => {
              const active = selectedTone === t.tone;
              return (
                <button
                  key={t.tone}
                  onClick={() => setSelectedTone(t.tone)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5 ${
                    active
                      ? 'bg-red-600 text-white border-red-600 shadow-sm'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-red-300'
                  }`}
                >
                  <span className="text-sm font-black">{t.mark}</span>
                  <span>{t.label}</span>
                  <span className={`hidden sm:inline text-[10px] font-medium ${active ? 'text-red-100' : 'text-slate-400'}`}>
                    ({t.desc})
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">
            Đánh dấu nhóm âm khó
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              onClick={() => setHighlightMode('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                highlightMode === 'all'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Tất cả HSK 1
            </button>
            <button
              onClick={() => setHighlightMode('aspirated')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 ${
                highlightMode === 'aspirated'
                  ? 'bg-amber-600 text-white'
                  : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
              }`}
            >
              <Wind className="w-3.5 h-3.5" /> Âm bật hơi (p, t, k, q, c, ch)
            </button>
            <button
              onClick={() => setHighlightMode('retroflex')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                highlightMode === 'retroflex'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-indigo-50 text-indigo-800 hover:bg-indigo-100'
              }`}
            >
              Âm uốn lưỡi (zh, ch, sh, r)
            </button>
          </div>
        </div>
      </div>

      {/* Inspector Panel for Selected Syllable */}
      {selectedCell && (
        <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-slate-800 text-white rounded-2xl p-5 shadow-md border border-slate-700">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left: Selected syllable + 4 tones quick play */}
            <div className="lg:col-span-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" /> Âm đang chọn • Bấm để nghe 4 thanh
                </span>
                {selectedInitialMeta?.isAspirated && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/30 text-[10px] font-bold flex items-center gap-1">
                    <Wind className="w-3 h-3" /> Bật hơi mạnh
                  </span>
                )}
              </div>

              <div className="grid grid-cols-4 gap-2">
                {[1, 2, 3, 4].map((tone) => {
                  const toned = applyPinyinTone(selectedCell.syllable, tone);
                  const isCurrentTone = tone === selectedTone;
                  return (
                    <button
                      key={tone}
                      onClick={() => handleToneButtonPlay(tone)}
                      className={`p-2.5 rounded-xl border text-center transition-all active:scale-95 group ${
                        isCurrentTone
                          ? 'bg-red-600 border-red-400 text-white shadow-sm'
                          : 'bg-white/10 border-white/15 hover:bg-white/20 text-white'
                      }`}
                      title={`Nghe thanh ${tone}: ${toned}`}
                    >
                      <div className="text-lg font-black">{toned}</div>
                      <div className="text-[10px] text-slate-300 flex items-center justify-center gap-1 mt-0.5">
                        <Volume2 className="w-3 h-3 text-amber-300" />
                        <span>Thanh {tone}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Middle: Vietnamese Pronunciation Tips */}
            <div className="lg:col-span-4 space-y-2 bg-white/5 rounded-xl p-3.5 border border-white/10">
              <div className="text-xs font-bold text-sky-300 flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5" /> Mẹo phát âm cho người Việt
              </div>
              <div className="space-y-1.5 text-xs text-slate-200 leading-relaxed">
                {selectedInitialInfo ? (
                  <p>
                    <strong className="text-white">Thanh mẫu "{selectedCell.initialId}":</strong>{' '}
                    {selectedInitialInfo.vnEquivalent}.{' '}
                    <span className="text-slate-300">{selectedInitialInfo.tip}</span>
                  </p>
                ) : (
                  <p>
                    <strong className="text-white">Thanh mẫu "{selectedCell.initialId}":</strong>{' '}
                    {selectedInitialMeta?.note || 'Âm mở đầu bằng nguyên âm / bán nguyên âm.'}
                  </p>
                )}
                {selectedFinalInfo && (
                  <p>
                    <strong className="text-white">Vận mẫu "{selectedCell.finalId}":</strong>{' '}
                    {selectedFinalInfo.vnEquivalent}.
                  </p>
                )}
              </div>
            </div>

            {/* Right: HSK 1 Word Examples */}
            <div className="lg:col-span-3 space-y-2">
              <div className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" /> Từ vựng HSK 1 mẫu (Bấm để nghe)
              </div>
              <div className="flex flex-col gap-1.5">
                {selectedCell.examples.map((ex, idx) => {
                  const hanzi = extractChineseText(ex);
                  return (
                    <button
                      key={idx}
                      onClick={() => speakChinese(hanzi || ex)}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs text-left transition-colors"
                    >
                      <span className="font-semibold text-white">{ex}</span>
                      <Volume2 className="w-3.5 h-3.5 text-emerald-300 shrink-0 ml-2" />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2D Pinyin Matrix Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span>
            Bấm vào <strong>bất kỳ ô nào</strong> để nghe phát âm chuẩn. Có thể bấm vào tiêu đề{' '}
            <strong>Thanh mẫu (cột trái)</strong> hoặc <strong>Vận mẫu (hàng trên)</strong> để nghe âm đơn lẻ.
          </span>
          <span className="text-[11px] font-semibold text-slate-400">
            Phạm vi: Toàn bộ âm tiết HSK 1
          </span>
        </div>

        <div className="overflow-x-auto max-h-[65vh] overflow-y-auto">
          <table className="border-collapse w-full text-center">
            <thead>
              <tr>
                <th className="sticky top-0 left-0 z-30 bg-slate-900 text-white text-[11px] font-bold px-3 py-2.5 border-b border-r border-slate-700 min-w-[72px]">
                  Thanh \ Vận
                </th>
                {hsk1MatrixFinals.map((final) => {
                  const isColHighlighted = selectedCell?.finalId === final;
                  return (
                    <th
                      key={final}
                      onClick={() => playPinyinAudio(final)}
                      title={`Bấm để nghe vận mẫu "${final}"`}
                      className={`sticky top-0 z-20 px-2.5 py-2.5 text-xs font-black border-b border-r border-slate-200 cursor-pointer transition-colors min-w-[54px] select-none ${
                        isColHighlighted
                          ? 'bg-red-600 text-white'
                          : 'bg-slate-100 text-slate-800 hover:bg-red-100 hover:text-red-700'
                      }`}
                    >
                      {final}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {hsk1MatrixInitials.map((initial) => {
                const rowCells = hsk1MatrixCells[initial.id] || {};
                const isRowHighlighted = selectedCell?.initialId === initial.id;
                const isDimmedByFilter =
                  (highlightMode === 'aspirated' && !initial.isAspirated) ||
                  (highlightMode === 'retroflex' && !initial.isRetroflex);

                return (
                  <tr
                    key={initial.id}
                    className={isDimmedByFilter ? 'opacity-40 transition-opacity' : 'transition-opacity'}
                  >
                    {/* Sticky Row Header: Initial */}
                    <th
                      onClick={() => {
                        if (initial.id !== '∅') playPinyinAudio(initial.id);
                      }}
                      title={initial.id === '∅' ? 'Không thanh mẫu' : `Bấm để nghe thanh mẫu "${initial.id}" (${initial.note})`}
                      className={`sticky left-0 z-10 px-3 py-2 text-xs font-black border-b border-r border-slate-200 cursor-pointer select-none transition-colors ${
                        isRowHighlighted
                          ? 'bg-red-600 text-white'
                          : initial.isAspirated && highlightMode === 'aspirated'
                          ? 'bg-amber-100 text-amber-900'
                          : initial.isRetroflex && highlightMode === 'retroflex'
                          ? 'bg-indigo-100 text-indigo-900'
                          : 'bg-slate-50 text-slate-800 hover:bg-red-100 hover:text-red-700'
                      }`}
                    >
                      <div className="flex items-center justify-center gap-1">
                        <span>{initial.label}</span>
                        {initial.isAspirated && (
                          <Wind className={`w-3 h-3 ${isRowHighlighted ? 'text-amber-200' : 'text-amber-600'}`} />
                        )}
                      </div>
                    </th>

                    {/* Matrix Cells */}
                    {hsk1MatrixFinals.map((final) => {
                      const cellData = rowCells[final];
                      if (!cellData) {
                        return (
                          <td
                            key={final}
                            className={`border-b border-r border-slate-100 text-[10px] text-slate-200 select-none ${
                              isRowHighlighted || selectedCell?.finalId === final
                                ? 'bg-red-50/30'
                                : 'bg-slate-50/40'
                            }`}
                          >
                            ·
                          </td>
                        );
                      }

                      const tonedSyllable = applyPinyinTone(cellData.syllable, selectedTone);
                      const isSelected =
                        selectedCell?.initialId === initial.id && selectedCell?.finalId === final;
                      const isCrosshair =
                        isRowHighlighted || selectedCell?.finalId === final;

                      return (
                        <td
                          key={final}
                          className="border-b border-r border-slate-100 p-0.5"
                        >
                          <button
                            onClick={() => handleCellClick(initial.id, final, cellData)}
                            title={`${tonedSyllable} — ${cellData.examples?.[0] || ''}`}
                            className={`w-full py-2 px-1 rounded-lg text-xs font-bold transition-all active:scale-95 ${
                              isSelected
                                ? 'bg-red-600 text-white shadow-sm ring-2 ring-red-300'
                                : isCrosshair
                                ? 'bg-red-50 text-red-900 hover:bg-red-100'
                                : 'bg-white text-slate-800 hover:bg-red-50 hover:text-red-700'
                            }`}
                          >
                            {tonedSyllable}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
