import React, { useState, useMemo } from 'react';
import {
  BookMarked,
  Star,
  Volume2,
  PenTool,
  Trash2,
  Plus,
  Layers,
  Search,
  Edit3,
  Check,
  X,
  Play,
  FolderPlus,
} from 'lucide-react';
import { useProgress } from '../context/ProgressContext';
import { speakChinese } from '../utils/speech';
import { loadHskLevel } from '../data/hsk/index';

export default function NotebookView({ onStudyDeck, onPracticeChar, onNavigateTab }) {
  const {
    bookmarks,
    customDecks,
    saveWordNote,
    removeWordBookmark,
    saveCustomDeck,
    deleteCustomDeck,
  } = useProgress();

  const [search, setSearch] = useState('');
  const [levelFilter, setLevelFilter] = useState('ALL');
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [noteDraft, setNoteDraft] = useState('');

  // Custom Deck Builder state
  const [isBuilderOpen, setIsBuilderOpen] = useState(false);
  const [editingDeckId, setEditingDeckId] = useState(null);
  const [deckName, setDeckName] = useState('');
  const [deckDesc, setDeckDesc] = useState('');
  const [selectedWordIds, setSelectedWordIds] = useState([]);
  const [hskCatalog, setHskCatalog] = useState([]);
  const [catalogSearch, setCatalogSearch] = useState('');

  const bookmarkList = useMemo(() => {
    return Object.values(bookmarks || {}).sort((a, b) =>
      String(b.savedAt || '').localeCompare(String(a.savedAt || ''))
    );
  }, [bookmarks]);

  const filteredBookmarks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookmarkList.filter((item) => {
      if (levelFilter !== 'ALL' && item.level !== levelFilter) return false;
      if (!q) return true;
      return (
        (item.char && item.char.toLowerCase().includes(q)) ||
        (item.pinyin && item.pinyin.toLowerCase().includes(q)) ||
        (item.hvd && item.hvd.toLowerCase().includes(q)) ||
        (item.meaning && item.meaning.toLowerCase().includes(q)) ||
        (item.note && item.note.toLowerCase().includes(q))
      );
    });
  }, [bookmarkList, search, levelFilter]);

  const openDeckBuilder = async (existingDeck = null) => {
    if (existingDeck) {
      setEditingDeckId(existingDeck.id);
      setDeckName(existingDeck.name);
      setDeckDesc(existingDeck.description || '');
      setSelectedWordIds(existingDeck.wordIds || []);
    } else {
      setEditingDeckId(null);
      setDeckName('');
      setDeckDesc('');
      setSelectedWordIds(bookmarkList.slice(0, 10).map((b) => b.wordId));
    }
    setIsBuilderOpen(true);
    if (hskCatalog.length === 0) {
      try {
        const all = await loadHskLevel('ALL');
        setHskCatalog(all);
      } catch {
        // ignore
      }
    }
  };

  const catalogCandidates = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    const pool = hskCatalog.length > 0 ? hskCatalog : bookmarkList.map((b) => ({ ...b, id: b.wordId }));
    const filtered = q
      ? pool.filter(
          (w) =>
            w.char.toLowerCase().includes(q) ||
            w.pinyin.toLowerCase().includes(q) ||
            w.hvd.toLowerCase().includes(q) ||
            w.meaning.toLowerCase().includes(q)
        )
      : bookmarkList.length > 0
      ? bookmarkList.map((b) => ({ ...b, id: b.wordId }))
      : pool;
    return filtered.slice(0, 30);
  }, [hskCatalog, bookmarkList, catalogSearch]);

  const toggleSelectDeckWord = (wordId) => {
    setSelectedWordIds((prev) =>
      prev.includes(wordId) ? prev.filter((id) => id !== wordId) : [...prev, wordId]
    );
  };

  const handleSaveDeck = async (e) => {
    e.preventDefault();
    if (!deckName.trim() || selectedWordIds.length === 0) return;
    await saveCustomDeck({
      id: editingDeckId,
      name: deckName.trim(),
      description: deckDesc.trim(),
      wordIds: selectedWordIds,
    });
    setIsBuilderOpen(false);
  };

  const startEditNote = (item) => {
    setEditingNoteId(item.wordId);
    setNoteDraft(item.note || '');
  };

  const commitNote = async (item) => {
    await saveWordNote(item, noteDraft);
    setEditingNoteId(null);
  };

  return (
    <div className="space-y-8 pb-12">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold mb-2">
            <BookMarked className="w-3.5 h-3.5" />
            <span>Sổ Tay Cá Nhân Đồng Bộ Cloud</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Từ Vựng Đã Đánh Dấu ⭐ & Bộ Thẻ Ôn Tập Riêng
          </h1>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl">
            Lưu lại những từ khó nhớ, tự viết mẹo liên tưởng <strong>Âm Hán - Việt</strong> và gom thành bộ thẻ riêng để ôn tập SM-2 hoặc luyện viết trên Bảng Phấn.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {bookmarkList.length > 0 && (
            <button
              type="button"
              onClick={() =>
                onStudyDeck({
                  id: 'all-bookmarks',
                  name: 'Tất cả từ đã lưu ⭐',
                  wordIds: bookmarkList.map((b) => b.wordId),
                  words: bookmarkList.map((b) => ({ ...b, id: b.wordId })),
                })
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold shadow-sm transition-all"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Ôn SM-2 ({bookmarkList.length} từ đã lưu)</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => openDeckBuilder(null)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-sm transition-all"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            <span>Tạo bộ thẻ riêng</span>
          </button>
        </div>
      </div>

      {/* Custom Deck Builder Modal / Drawer */}
      {isBuilderOpen && (
        <div className="bg-white rounded-3xl border-2 border-slate-900 p-6 shadow-lg space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-lg font-extrabold text-slate-900">
              {editingDeckId ? 'Chỉnh sửa bộ thẻ cá nhân' : 'Tạo bộ thẻ ôn tập mới'}
            </h2>
            <button
              type="button"
              onClick={() => setIsBuilderOpen(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSaveDeck} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Tên bộ thẻ *
                </label>
                <input
                  type="text"
                  required
                  value={deckName}
                  onChange={(e) => setDeckName(e.target.value)}
                  placeholder="Ví dụ: Từ vựng đi du lịch Bắc Kinh"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:border-red-500 outline-none text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Mô tả ngắn (tuỳ chọn)
                </label>
                <input
                  type="text"
                  value={deckDesc}
                  onChange={(e) => setDeckDesc(e.target.value)}
                  placeholder="Ví dụ: Ôn mỗi tối trước kỳ thi HSK 3"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:border-red-500 outline-none text-xs"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-700">
                  Chọn từ đưa vào bộ thẻ (Đã chọn: <strong className="text-red-600">{selectedWordIds.length}</strong> từ)
                </span>
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 min-w-[240px]">
                  <Search className="w-3.5 h-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={catalogSearch}
                    onChange={(e) => setCatalogSearch(e.target.value)}
                    placeholder="Tìm trong kho 1.200+ từ HSK 1–4..."
                    className="w-full text-xs bg-transparent outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2 max-h-56 overflow-y-auto p-1">
                {catalogCandidates.map((w) => {
                  const id = w.id || w.wordId;
                  const checked = selectedWordIds.includes(id);
                  return (
                    <button
                      type="button"
                      key={id}
                      onClick={() => toggleSelectDeckWord(id)}
                      className={`p-2.5 rounded-xl border text-left transition-all ${
                        checked
                          ? 'bg-red-50 border-red-500 text-red-900'
                          : 'bg-slate-50 border-slate-200 hover:border-slate-300 text-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-hanzi text-base font-bold">{w.char}</span>
                        {checked && <Check className="w-3.5 h-3.5 text-red-600" />}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">{w.pinyin}</div>
                      <div className="text-[11px] font-medium truncate">{w.meaning}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsBuilderOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={!deckName.trim() || selectedWordIds.length === 0}
                className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-xs font-bold shadow"
              >
                Lưu bộ thẻ ({selectedWordIds.length} từ)
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Custom Decks Section */}
      {customDecks.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <Layers className="w-4 h-4 text-red-600" />
            <span>Bộ Thẻ Cá Nhân Của Bạn ({customDecks.length})</span>
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {customDecks.map((deck) => (
              <div
                key={deck.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-slate-900 text-sm truncate">{deck.name}</h3>
                    <span className="px-2 py-0.5 rounded-full bg-red-50 text-red-700 text-[11px] font-bold shrink-0">
                      {deck.wordIds?.length || 0} từ
                    </span>
                  </div>
                  {deck.description && (
                    <p className="text-xs text-slate-500 line-clamp-2">{deck.description}</p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => onStudyDeck(deck)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold transition-colors"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Ôn tập SM-2
                  </button>
                  <button
                    type="button"
                    onClick={() => openDeckBuilder(deck)}
                    className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600"
                    title="Sửa bộ thẻ"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteCustomDeck(deck.id)}
                    className="p-2 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-500"
                    title="Xóa bộ thẻ"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Bookmarked Words Section */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
            <span>Từ Vựng Đã Đánh Dấu ({bookmarkList.length})</span>
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            {['ALL', 'HSK 1', 'HSK 2', 'HSK 3', 'HSK 4'].map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setLevelFilter(lvl)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                  levelFilter === lvl
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {lvl === 'ALL' ? 'Tất cả' : lvl}
              </button>
            ))}

            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm từ hoặc ghi chú..."
                className="w-full text-xs bg-transparent outline-none"
              />
            </div>
          </div>
        </div>

        {bookmarkList.length === 0 ? (
          <div className="rounded-2xl bg-slate-50 border border-dashed border-slate-200 p-10 text-center space-y-3">
            <Star className="w-8 h-8 text-amber-400 mx-auto" />
            <p className="text-sm font-bold text-slate-800">Sổ tay của bạn đang trống</p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Khi học ở mục <strong>Từ Vựng Flashcard</strong>, hãy bấm nút <strong>⭐ Sổ tay</strong> trên thẻ từ bất kỳ để lưu vào đây và viết ghi chú mẹo nhớ riêng.
            </p>
            <button
              type="button"
              onClick={() => onNavigateTab('vocabulary')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              Đi tới Kho Từ Vựng HSK 1–4
            </button>
          </div>
        ) : filteredBookmarks.length === 0 ? (
          <div className="text-center py-8 text-xs text-slate-400">
            Không có từ đã lưu nào khớp với bộ lọc hiện tại.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredBookmarks.map((item) => {
              const isEditing = editingNoteId === item.wordId;
              return (
                <div
                  key={item.wordId}
                  className="p-4 rounded-2xl border border-slate-200 hover:border-amber-400 transition-all space-y-3 flex flex-col justify-between"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="min-w-[52px] h-13 px-2 py-1.5 rounded-xl bg-amber-50 border border-amber-200 font-hanzi text-2xl font-bold text-slate-900 flex items-center justify-center">
                        {item.char}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-red-600">{item.pinyin}</span>
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">
                            {item.level}
                          </span>
                        </div>
                        <div className="text-sm font-extrabold text-slate-900">{item.meaning}</div>
                        {item.hvd && (
                          <div className="text-xs text-slate-500">
                            Hán-Việt: <strong className="text-slate-700">{item.hvd}</strong>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => speakChinese(item.char)}
                        className="p-2 rounded-xl bg-slate-100 hover:bg-red-50 hover:text-red-600 text-slate-600"
                        title="Nghe phát âm"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onPracticeChar({
                            id: item.wordId,
                            word: item.char,
                            pinyin: item.pinyin,
                            hvd: item.hvd,
                            meaning: item.meaning,
                            tag: item.level,
                            source: 'custom',
                          })
                        }
                        className="p-2 rounded-xl bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white"
                        title="Đưa sang Bảng Phấn tập viết"
                      >
                        <PenTool className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeWordBookmark(item.wordId)}
                        className="p-2 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-400"
                        title="Xóa khỏi Sổ tay"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Personal Mnemonic Note */}
                  <div className="pt-2 border-t border-slate-100">
                    {isEditing ? (
                      <div className="space-y-2">
                        <textarea
                          rows={2}
                          value={noteDraft}
                          onChange={(e) => setNoteDraft(e.target.value)}
                          placeholder="Ghi mẹo nhớ chiết tự / âm Hán-Việt của riêng bạn..."
                          className="w-full px-3 py-2 rounded-xl border border-amber-300 focus:border-amber-500 outline-none text-xs"
                        />
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingNoteId(null)}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 text-xs font-semibold"
                          >
                            Hủy
                          </button>
                          <button
                            type="button"
                            onClick={() => commitNote(item)}
                            className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                          >
                            <Check className="w-3.5 h-3.5" /> Lưu ghi chú
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => startEditNote(item)}
                        className="w-full text-left px-3 py-2 rounded-xl bg-amber-50/60 hover:bg-amber-50 border border-amber-100 text-xs text-slate-600 flex items-center justify-between gap-2"
                      >
                        <span className="truncate">
                          {item.note ? (
                            <>
                              <strong className="text-amber-900">Ghi chú:</strong> {item.note}
                            </>
                          ) : (
                            <span className="italic text-slate-400">
                              + Thêm mẹo nhớ Hán-Việt / ghi chú cá nhân...
                            </span>
                          )}
                        </span>
                        <Edit3 className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
