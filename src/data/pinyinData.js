export const initialsData = [
  {
    group: "Âm hai môi & Âm môi răng",
    desc: "Khép hai môi lại hoặc dùng răng trên chạm môi dưới",
    items: [
      { pinyin: "b", ipa: "[p]", vnEquivalent: "Gần giống 'b' hoặc 'p' không bật hơi trong tiếng Việt", example: "爸爸 (bàba - bố)", tip: "Hai môi khép chặt, không bật hơi, luồng hơi thoát ra êm." },
      { pinyin: "p", ipa: "[pʰ]", vnEquivalent: "Giống 'p' bật hơi thật mạnh", example: "苹果 (píngguǒ - táo)", tip: "BẬT HƠI MẠNH: Để tờ giấy ăn trước miệng, phát âm giấy phải bay mạnh.", isAspirated: true },
      { pinyin: "m", ipa: "[m]", vnEquivalent: "Giống 'm' tiếng Việt", example: "妈妈 (māma - mẹ)", tip: "Hai môi khép, luồng hơi đi qua khoang mũi." },
      { pinyin: "f", ipa: "[f]", vnEquivalent: "Giống 'ph' tiếng Việt", example: "飞机 (fēijī - máy bay)", tip: "Răng trên chạm nhẹ môi dưới, hơi thoát qua khe răng." }
    ]
  },
  {
    group: "Âm đầu lưỡi giữa",
    desc: "Đầu lưỡi chạm vào lợi trên",
    items: [
      { pinyin: "d", ipa: "[t]", vnEquivalent: "Giống âm 't' trong tiếng Việt (không phải 'đ')", example: "弟弟 (dìdi - em trai)", tip: "Không bật hơi, tương tự chữ 't' trong 'tôi'." },
      { pinyin: "t", ipa: "[tʰ]", vnEquivalent: "Giống âm 'th' tiếng Việt có bật hơi", example: "天气 (tiānqì - thời tiết)", tip: "BẬT HƠI: Đầu lưỡi chạm lợi trên rồi hạ nhanh, tống hơi mạnh.", isAspirated: true },
      { pinyin: "n", ipa: "[n]", vnEquivalent: "Giống 'n' tiếng Việt", example: "你好 (nǐhǎo - xin chào)", tip: "Âm mũi, đầu lưỡi chạm lợi trên." },
      { pinyin: "l", ipa: "[l]", vnEquivalent: "Giống 'l' tiếng Việt", example: "老师 (lǎoshī - giáo viên)", tip: "Đầu lưỡi chạm lợi trên, luồng hơi thoát ra hai bên lưỡi." }
    ]
  },
  {
    group: "Âm cuống lưỡi",
    desc: "Phần gốc lưỡi nâng lên chạm ngạc mềm",
    items: [
      { pinyin: "g", ipa: "[k]", vnEquivalent: "Giống âm 'c / k' tiếng Việt (không phải 'g')", example: "哥哥 (gēge - anh trai)", tip: "Không bật hơi, phát âm dứt khoát như 'ca'." },
      { pinyin: "k", ipa: "[kʰ]", vnEquivalent: "Giống âm 'kh' tiếng Việt nhưng bật hơi dứt khoát", example: "咖啡 (kāfēi - cà phê)", tip: "BẬT HƠI: Cuống lưỡi bật mạnh tống hơi ra ngoài.", isAspirated: true },
      { pinyin: "h", ipa: "[x]", vnEquivalent: "Nằm giữa 'h' và 'kh' tiếng Việt", example: "喝茶 (hēchá - uống trà)", tip: "Hơi cọ xát nhẹ ở cuống họng, không bật mạnh như 'k'." }
    ]
  },
  {
    group: "Âm mặt lưỡi (Nhóm âm dễ sai)",
    desc: "Mặt lưỡi nâng lên chạm ngạc cứng (chỉ đi với vận mẫu bắt đầu bằng i và ü)",
    items: [
      { pinyin: "j", ipa: "[tɕ]", vnEquivalent: "Gần giống 'ch' nhẹ tiếng Việt", example: "家 (jiā - nhà)", tip: "Mặt lưỡi áp sát ngạc cứng, không bật hơi, khóe miệng kéo sang hai bên." },
      { pinyin: "q", ipa: "[tɕʰ]", vnEquivalent: "Giống 'ch' bật hơi thật mạnh", example: "钱 (qián - tiền)", tip: "BẬT HƠI CỰC MẠNH: Giữ nguyên khẩu hình của 'j' nhưng tống hơi dứt khoát.", isAspirated: true },
      { pinyin: "x", ipa: "[ɕ]", vnEquivalent: "Giống 'x' tiếng Việt nhưng đầu lưỡi hạ thấp", example: "谢谢 (xièxie - cảm ơn)", tip: "Mặt lưỡi nâng lên gần ngạc cứng, luồng hơi ma sát qua khe." }
    ]
  },
  {
    group: "Âm đầu lưỡi trước (z, c, s)",
    desc: "Đầu lưỡi thẳng chạm mặt sau răng trên/dưới",
    items: [
      { pinyin: "z", ipa: "[ts]", vnEquivalent: "Gần giống 'tr' hoặc 'ch' phát âm nhẹ ở kẽ răng", example: "早上 (zǎoshang - buổi sáng)", tip: "Đầu lưỡi thẳng, chạm sau răng trên, không bật hơi." },
      { pinyin: "c", ipa: "[tsʰ]", vnEquivalent: "Giống 'x' bật hơi cực mạnh ở đầu lưỡi", example: "菜 (cài - món ăn)", tip: "BẬT HƠI: Giữ khẩu hình 'z', tống luồng hơi cực mạnh qua kẽ răng.", isAspirated: true },
      { pinyin: "s", ipa: "[s]", vnEquivalent: "Giống 'x' tiếng Việt (nhẹ nhàng)", example: "三 (sān - số ba)", tip: "Đầu lưỡi tiếp cận sau răng trên, hơi thoát nhẹ nhàng." }
    ]
  },
  {
    group: "Âm uốn lưỡi (zh, ch, sh, r)",
    desc: "Đầu lưỡi cong lên chạm ngạc cứng trên (đặc sản Bắc Kinh)",
    items: [
      { pinyin: "zh", ipa: "[tʂ]", vnEquivalent: "Uốn cong lưỡi như phát âm 'tr' miền Nam nhưng không rung", example: "中国 (zhōngguó - Trung Quốc)", tip: "Uốn đầu lưỡi lên vòm họng, không bật hơi." },
      { pinyin: "ch", ipa: "[tʂʰ]", vnEquivalent: "Uốn cong lưỡi và BẬT HƠI thật mạnh", example: "吃饭 (chīfàn - ăn cơm)", tip: "BẬT HƠI: Uốn lưỡi lên, sau đó bật mạnh luồng hơi ra ngoài.", isAspirated: true },
      { pinyin: "sh", ipa: "[ʂ]", vnEquivalent: "Uốn cong lưỡi phát âm 's' nặng", example: "水 (shuǐ - nước)", tip: "Uốn cong đầu lưỡi lên vòm ngạc, luồng hơi ma sát thoát ra." },
      { pinyin: "r", ipa: "[ʐ]", vnEquivalent: "Giống 'r' tiếng Việt hoặc lai giữa 'r' và 'd'", example: "热 (rè - nóng)", tip: "Uốn cong đầu lưỡi, dây thanh đới rung lên khi phát âm." }
    ]
  }
];

export const finalsData = [
  {
    category: "Vận mẫu đơn (Nguyên âm cơ bản)",
    items: [
      { pinyin: "a", ipa: "[a]", vnEquivalent: "Giống 'a' tiếng Việt", example: "八 (bā - tám)" },
      { pinyin: "o", ipa: "[o]", vnEquivalent: "Giống 'ô' hoặc hơi ngả sang 'ua'", example: "我 (wǒ - tôi)" },
      { pinyin: "e", ipa: "[ɤ]", vnEquivalent: "Gần giống 'ưa' tiếng Việt (tròn miệng, hạ hàm)", example: "饿 (è - đói)" },
      { pinyin: "i", ipa: "[i]", vnEquivalent: "Giống 'i' (lưu ý: đi với z, c, s, zh, ch, sh, r đọc là 'ư')", example: "你 (nǐ - bạn), 是 (shì - là)" },
      { pinyin: "u", ipa: "[u]", vnEquivalent: "Giống 'u' tiếng Việt", example: "五 (wǔ - năm)" },
      { pinyin: "ü", ipa: "[y]", vnEquivalent: "Giống 'uy' tròn môi (giữ môi tròn từ đầu đến cuối)", example: "绿 (lǜ - xanh lá)" }
    ]
  },
  {
    category: "Vận mẫu kép thông dụng",
    items: [
      { pinyin: "ai", ipa: "[aɪ]", vnEquivalent: "Giống 'ai' tiếng Việt", example: "爱 (ài - yêu)" },
      { pinyin: "ei", ipa: "[eɪ]", vnEquivalent: "Giống 'ây' tiếng Việt", example: "杯 (bēi - cốc)" },
      { pinyin: "ao", ipa: "[aʊ]", vnEquivalent: "Giống 'ao' tiếng Việt", example: "包 (bāo - túi/bao)" },
      { pinyin: "ou", ipa: "[oʊ]", vnEquivalent: "Giống 'âu' tiếng Việt", example: "狗 (gǒu - con chó)" },
      { pinyin: "ia", ipa: "[ja]", vnEquivalent: "Giống 'ia' tiếng Việt", example: "家 (jiā - gia đình)" },
      { pinyin: "ie", ipa: "[jɛ]", vnEquivalent: "Giống 'iê' tiếng Việt", example: "鞋 (xié - giày)" },
      { pinyin: "ua", ipa: "[wa]", vnEquivalent: "Giống 'oa' tiếng Việt", example: "花 (huā - hoa)" },
      { pinyin: "uo", ipa: "[wo]", vnEquivalent: "Giống 'ua/uô' tiếng Việt", example: "桌 (zhuō - bàn)" },
      { pinyin: "üe", ipa: "[ɥɛ]", vnEquivalent: "Tròn môi đọc 'u-yê'", example: "月 (yuè - mặt trăng)" }
    ]
  },
  {
    category: "Vận mẫu mũi (Kết thúc bằng n hoặc ng)",
    items: [
      { pinyin: "an", ipa: "[an]", vnEquivalent: "Giống 'an' tiếng Việt", example: "看 (kàn - xem/nhìn)" },
      { pinyin: "en", ipa: "[ən]", vnEquivalent: "Giống 'ân' tiếng Việt", example: "人 (rén - người)" },
      { pinyin: "in", ipa: "[in]", vnEquivalent: "Giống 'in' tiếng Việt", example: "心 (xīn - trái tim)" },
      { pinyin: "ang", ipa: "[aŋ]", vnEquivalent: "Giống 'ang' tiếng Việt", example: "忙 (máng - bận)" },
      { pinyin: "eng", ipa: "[əŋ]", vnEquivalent: "Giống 'âng' tiếng Việt", example: "风 (fēng - gió)" },
      { pinyin: "ing", ipa: "[iŋ]", vnEquivalent: "Giống 'inh' tiếng Việt", example: "听 (tīng - nghe)" },
      { pinyin: "ong", ipa: "[ʊŋ]", vnEquivalent: "Giống 'ung' tiếng Việt", example: "红 (hóng - màu đỏ)" }
    ]
  }
];

export const tonesData = [
  {
    toneNumber: 1,
    name: "Thanh 1 (Âm Bình)",
    mark: "ā",
    symbol: "—",
    pitch: "5 - 5 (Cao & Phẳng)",
    color: "bg-blue-500 text-white",
    desc: "Bắt đầu ở cao độ 5 và giữ nguyên độ cao đến hết âm tiết. Giọng ngân dài, vang, đều đặn.",
    vnNote: "Không giống dấu ngang tiếng Việt (tiếng Việt ở cao độ 3-3). Thanh 1 tiếng Trung cao và vang hơn hẳn!",
    examples: ["mā (妈 - Mẹ)", "bā (八 - Tám)", "fēijī (飞机 - Máy bay)"]
  },
  {
    toneNumber: 2,
    name: "Thanh 2 (Dương Bình)",
    mark: "á",
    symbol: "／",
    pitch: "3 - 5 (Đi lên)",
    color: "bg-emerald-500 text-white",
    desc: "Bắt đầu ở cao độ 3 trung bình rồi vuốt mạnh lên cao độ 5.",
    vnNote: "Gần giống dấu SẮC trong tiếng Việt, nhưng thanh thoát và vuốt mượt mà hơn.",
    examples: ["má (麻 - Cây gai)", "rén (人 - Người)", "xuéxí (学习 - Học tập)"]
  },
  {
    toneNumber: 3,
    name: "Thanh 3 (Thượng Thanh)",
    mark: "ǎ",
    symbol: "∨",
    pitch: "2 - 1 - 4 (Xuống sâu rồi lượn lên)",
    color: "bg-amber-500 text-white",
    desc: "Bắt đầu từ độ cao 2, hạ sâu xuống 1 rồi lượn vút lên 4. Khi nói nhanh trong câu thường chỉ đọc nửa đầu thanh 3 (2-1).",
    vnNote: "Giống sự kết hợp giữa dấu HỎI và dấu NẶNG của tiếng Việt.",
    examples: ["mǎ (马 - Con ngựa)", "nǐ (你 - Bạn)", "hǎo (好 - Tốt)"]
  },
  {
    toneNumber: 4,
    name: "Thanh 4 (Khứ Thanh)",
    mark: "à",
    symbol: "＼",
    pitch: "5 - 1 (Rơi mạnh, dứt khoát)",
    color: "bg-rose-500 text-white",
    desc: "Bắt đầu từ đỉnh cao độ 5, hạ cực nhanh và mạnh xuống đáy cao độ 1. Âm thanh ngắn, dứt khoát, uy lực.",
    vnNote: "Cực kỳ chú ý: KHÔNG PHẢI dấu HUYỀN tiếng Việt! Dấu huyền tiếng Việt trầm và nhẹ (2-1), còn thanh 4 tiếng Trung rơi từ đỉnh 5 xuống 1 với lực rất mạnh.",
    examples: ["mà (骂 - Mắng mỏ)", "bàba (爸爸 - Bố)", "búshì (不是 - Không phải)"]
  },
  {
    toneNumber: 0,
    name: "Khinh Thanh (Thanh nhẹ)",
    mark: "a",
    symbol: "•",
    pitch: "Ngắn, nhẹ, phụ thuộc âm trước",
    color: "bg-slate-500 text-white",
    desc: "Không đánh dấu thanh điệu. Phát âm cực ngắn, nhẹ như rơi một chiếc lá.",
    vnNote: "Thường gặp ở từ láy hoặc các trợ từ ngữ khí: 吗 (ma), 呢 (ne), 吧 (ba), 的 (de).",
    examples: ["māma (妈妈)", "xièxie (谢谢)", "hǎo ma (好吗)"]
  }
];

export const toneChangeRules = [
  {
    title: "1. Quy tắc biến điệu hai Thanh 3 (∨ + ∨ -> ／ + ∨)",
    desc: "Khi hai âm tiết cùng mang thanh 3 đứng liền kề nhau, thanh 3 thứ nhất BẮT BUỘC biến thành thanh 2.",
    formula: "Thanh 3 + Thanh 3 => Thanh 2 + Thanh 3",
    examples: [
      { original: "nǐ (你) + hǎo (好)", pronounced: "ní hǎo (你好)", meaning: "Xin chào" },
      { original: "kě (可) + yǐ (以)", pronounced: "ké yǐ (可以)", meaning: "Có thể" },
      { original: "shǒu (手) + biǎo (表)", pronounced: "shóu biǎo (手表)", meaning: "Đồng hồ đeo tay" }
    ]
  },
  {
    title: "2. Quy tắc biến điệu của chữ '一' (yī - Số 1)",
    desc: "Bản thân '一' đọc là thanh 1 (yī). Nhưng khi ghép từ sẽ biến điệu tùy theo âm tiết đứng sau nó.",
    formula: "一 + Thanh 4 => YÍ (Thanh 2) | 一 + Thanh 1/2/3 => YÌ (Thanh 4)",
    examples: [
      { original: "yī + dìng (一定)", pronounced: "yí dìng", meaning: "Nhất định (Đứng trước thanh 4)" },
      { original: "yī + kuài (一块)", pronounced: "yí kuài", meaning: "Cùng nhau (Đứng trước thanh 4)" },
      { original: "yī + tiān (一天)", pronounced: "yì tiān", meaning: "Một ngày (Đứng trước thanh 1)" },
      { original: "yī + nián (一年)", pronounced: "yì nián", meaning: "Một năm (Đứng trước thanh 2)" }
    ]
  },
  {
    title: "3. Quy tắc biến điệu của chữ '不' (bù - Không)",
    desc: "Bản thân '不' mang thanh 4 (bù). Nhưng khi đứng TRƯỚC một thanh 4 khác, nó biến thành thanh 2 (bú).",
    formula: "不 (bù) + Thanh 4 => BÚ (Thanh 2) + Thanh 4",
    examples: [
      { original: "bù + shì (不是)", pronounced: "bú shì", meaning: "Không phải" },
      { original: "bù + duì (不对)", pronounced: "bú duì", meaning: "Không đúng" },
      { original: "bù + qù (不去)", pronounced: "bú qù", meaning: "Không đi" },
      { original: "bù + hǎo (不好)", pronounced: "bù hǎo", meaning: "Không tốt (Đứng trước thanh 3 giữ nguyên thanh 4)" }
    ]
  }
];

// --- DỮ LIỆU MA TRẬN PINYIN HSK 1 ---
const TONE_VOWEL_MAP = {
  a: ['ā', 'á', 'ǎ', 'à'],
  o: ['ō', 'ó', 'ǒ', 'ò'],
  e: ['ē', 'é', 'ě', 'è'],
  i: ['ī', 'í', 'ǐ', 'ì'],
  u: ['ū', 'ú', 'ǔ', 'ù'],
  ü: ['ǖ', 'ǘ', 'ǚ', 'ǜ'],
};

/**
 * Gắn dấu thanh điệu (1..4) vào âm tiết Pinyin không dấu theo đúng quy tắc chuẩn:
 * a > o > e > i/u (âm sau) > ü
 */
export function applyPinyinTone(syllable, tone = 1) {
  if (!syllable || tone < 1 || tone > 4) return syllable;
  const idx = tone - 1;
  const s = syllable.toLowerCase();

  if (s.includes('a')) return s.replace('a', TONE_VOWEL_MAP.a[idx]);
  if (s.includes('o')) return s.replace('o', TONE_VOWEL_MAP.o[idx]);
  if (s.includes('e')) return s.replace('e', TONE_VOWEL_MAP.e[idx]);
  if (s.includes('iu')) return s.replace('u', TONE_VOWEL_MAP.u[idx]);
  if (s.includes('ui')) return s.replace('i', TONE_VOWEL_MAP.i[idx]);
  if (s.includes('i')) return s.replace('i', TONE_VOWEL_MAP.i[idx]);
  if (s.includes('u')) return s.replace('u', TONE_VOWEL_MAP.u[idx]);
  if (s.includes('ü')) return s.replace('ü', TONE_VOWEL_MAP.ü[idx]);
  return s;
}

export const hsk1MatrixFinals = [
  'a', 'o', 'e', 'i', 'u', 'ü',
  'ai', 'ei', 'ao', 'ou',
  'ia', 'ie', 'iao', 'iu',
  'ua', 'uo', 'uai', 'ui', 'üe', 'er',
  'an', 'en', 'in', 'ian', 'uan', 'üan',
  'ang', 'eng', 'ing', 'ong', 'iang'
];

export const hsk1MatrixInitials = [
  { id: '∅', label: '∅', note: 'Không thanh mẫu', isAspirated: false, isRetroflex: false },
  { id: 'y', label: 'y', note: 'Bán nguyên âm y', isAspirated: false, isRetroflex: false },
  { id: 'w', label: 'w', note: 'Bán nguyên âm w', isAspirated: false, isRetroflex: false },
  { id: 'b', label: 'b', note: 'Không bật hơi', isAspirated: false, isRetroflex: false },
  { id: 'p', label: 'p', note: 'Bật hơi mạnh', isAspirated: true, isRetroflex: false },
  { id: 'm', label: 'm', note: 'Âm mũi', isAspirated: false, isRetroflex: false },
  { id: 'f', label: 'f', note: 'Môi răng', isAspirated: false, isRetroflex: false },
  { id: 'd', label: 'd', note: 'Không bật hơi', isAspirated: false, isRetroflex: false },
  { id: 't', label: 't', note: 'Bật hơi mạnh', isAspirated: true, isRetroflex: false },
  { id: 'n', label: 'n', note: 'Âm mũi', isAspirated: false, isRetroflex: false },
  { id: 'l', label: 'l', note: 'Âm bên', isAspirated: false, isRetroflex: false },
  { id: 'g', label: 'g', note: 'Không bật hơi', isAspirated: false, isRetroflex: false },
  { id: 'k', label: 'k', note: 'Bật hơi mạnh', isAspirated: true, isRetroflex: false },
  { id: 'h', label: 'h', note: 'Cuống họng', isAspirated: false, isRetroflex: false },
  { id: 'j', label: 'j', note: 'Mặt lưỡi', isAspirated: false, isRetroflex: false },
  { id: 'q', label: 'q', note: 'Mặt lưỡi + Bật hơi', isAspirated: true, isRetroflex: false },
  { id: 'x', label: 'x', note: 'Mặt lưỡi', isAspirated: false, isRetroflex: false },
  { id: 'zh', label: 'zh', note: 'Uốn lưỡi', isAspirated: false, isRetroflex: true },
  { id: 'ch', label: 'ch', note: 'Uốn lưỡi + Bật hơi', isAspirated: true, isRetroflex: true },
  { id: 'sh', label: 'sh', note: 'Uốn lưỡi', isAspirated: false, isRetroflex: true },
  { id: 'r', label: 'r', note: 'Uốn lưỡi (rung)', isAspirated: false, isRetroflex: true },
  { id: 'z', label: 'z', note: 'Đầu lưỡi thẳng', isAspirated: false, isRetroflex: false },
  { id: 'c', label: 'c', note: 'Đầu lưỡi + Bật hơi', isAspirated: true, isRetroflex: false },
  { id: 's', label: 's', note: 'Đầu lưỡi thẳng', isAspirated: false, isRetroflex: false }
];

// Ánh xạ [initial][final] -> { syllable, examples: ["汉字 (pinyin - nghĩa)"] } chỉ gồm các âm tiết xuất hiện trong HSK 1
export const hsk1MatrixCells = {
  '∅': {
    ai: { syllable: 'ai', examples: ['爱 (ài - yêu)'] },
    er: { syllable: 'er', examples: ['二 (èr - số 2)', '儿子 (érzi - con trai)'] },
  },
  y: {
    i: { syllable: 'yi', examples: ['一 (yī - số 1)', '医生 (yīshēng - bác sĩ)'] },
    ie: { syllable: 'ye', examples: ['也 (yě - cũng)'] },
    ou: { syllable: 'you', examples: ['有 (yǒu - có)', '朋友 (péngyou - bạn bè)'] },
    ü: { syllable: 'yu', examples: ['下雨 (xiàyǔ - mưa)', '汉语 (Hànyǔ - tiếng Hán)'] },
    üe: { syllable: 'yue', examples: ['月 (yuè - tháng/trăng)'] },
    üan: { syllable: 'yuan', examples: ['医院 (yīyuàn - bệnh viện)'] },
    ing: { syllable: 'ying', examples: ['电影 (diànyǐng - phim)'] },
    iang: { syllable: 'yang', examples: ['怎么样 (zěnmeyàng - thế nào)'] },
  },
  w: {
    u: { syllable: 'wu', examples: ['五 (wǔ - số 5)', '中午 (zhōngwǔ - buổi trưa)'] },
    o: { syllable: 'wo', examples: ['我 (wǒ - tôi)'] },
    ei: { syllable: 'wei', examples: ['喂 (wèi - alo)'] },
    an: { syllable: 'wan', examples: ['晚上 (wǎnshang - buổi tối)'] },
  },
  b: {
    a: { syllable: 'ba', examples: ['八 (bā - số 8)', '爸爸 (bàba - bố)'] },
    u: { syllable: 'bu', examples: ['不 (bù - không)'] },
    ei: { syllable: 'bei', examples: ['杯子 (bēizi - cái cốc)', '北京 (Běijīng - Bắc Kinh)'] },
    en: { syllable: 'ben', examples: ['本 (běn - quyển/cuốn)'] },
  },
  p: {
    iao: { syllable: 'piao', examples: ['漂亮 (piàoliang - xinh đẹp)'] },
    eng: { syllable: 'peng', examples: ['朋友 (péngyou - bạn bè)'] },
    ing: { syllable: 'ping', examples: ['苹果 (píngguǒ - quả táo)'] },
  },
  m: {
    a: { syllable: 'ma', examples: ['妈妈 (māma - mẹ)', '吗 (ma - trợ từ hỏi)'] },
    e: { syllable: 'me', examples: ['什么 (shénme - cái gì)', '怎么 (zěnme - thế nào)'] },
    i: { syllable: 'mi', examples: ['米饭 (mǐfàn - cơm)'] },
    ai: { syllable: 'mai', examples: ['买 (mǎi - mua)'] },
    ei: { syllable: 'mei', examples: ['没有 (méiyǒu - không có)', '妹妹 (mèimei - em gái)'] },
    ao: { syllable: 'mao', examples: ['猫 (māo - con mèo)'] },
    en: { syllable: 'men', examples: ['我们 (wǒmen - chúng tôi)'] },
    ing: { syllable: 'ming', examples: ['明天 (míngtiān - ngày mai)', '名字 (míngzi - tên)'] },
  },
  f: {
    u: { syllable: 'fu', examples: ['衣服 (yīfu - quần áo)'] },
    ei: { syllable: 'fei', examples: ['飞机 (fēijī - máy bay)'] },
    an: { syllable: 'fan', examples: ['米饭 (mǐfàn - cơm)', '饭店 (fàndiàn - nhà hàng)'] },
    en: { syllable: 'fen', examples: ['分钟 (fēnzhōng - phút)'] },
  },
  d: {
    a: { syllable: 'da', examples: ['大 (dà - to/lớn)', '打电话 (dǎ diànhuà - gọi điện)'] },
    e: { syllable: 'de', examples: ['的 (de - của)'] },
    i: { syllable: 'di', examples: ['弟弟 (dìdi - em trai)'] },
    u: { syllable: 'du', examples: ['读 (dú - đọc)'] },
    uo: { syllable: 'duo', examples: ['多 (duō - nhiều)', '多少 (duōshao - bao nhiêu)'] },
    ui: { syllable: 'dui', examples: ['对不起 (duìbuqǐ - xin lỗi)'] },
    ou: { syllable: 'dou', examples: ['都 (dōu - đều)'] },
    ian: { syllable: 'dian', examples: ['点 (diǎn - giờ)', '电脑 (diànnǎo - máy tính)'] },
    ong: { syllable: 'dong', examples: ['东西 (dōngxi - đồ vật)'] },
  },
  t: {
    a: { syllable: 'ta', examples: ['他 (tā - anh ấy)', '她 (tā - cô ấy)'] },
    ai: { syllable: 'tai', examples: ['太 (tài - quá)'] },
    ian: { syllable: 'tian', examples: ['今天 (jīntiān - hôm nay)', '天气 (tiānqì - thời tiết)'] },
    ing: { syllable: 'ting', examples: ['听 (tīng - nghe)'] },
    ong: { syllable: 'tong', examples: ['同学 (tóngxué - bạn học)'] },
  },
  n: {
    a: { syllable: 'na', examples: ['哪 (nǎ - nào)', '那 (nà - kia)'] },
    e: { syllable: 'ne', examples: ['呢 (ne - thế còn...)'] },
    i: { syllable: 'ni', examples: ['你 (nǐ - bạn)'] },
    ü: { syllable: 'nü', examples: ['女儿 (nǚ\'ér - con gái)'] },
    ao: { syllable: 'nao', examples: ['电脑 (diànnǎo - máy tính)'] },
    an: { syllable: 'nan', examples: ['男 (nán - nam)'] },
    ian: { syllable: 'nian', examples: ['年 (nián - năm)'] },
    eng: { syllable: 'neng', examples: ['能 (néng - có thể)'] },
  },
  l: {
    e: { syllable: 'le', examples: ['了 (le - rồi)'] },
    i: { syllable: 'li', examples: ['里 (lǐ - bên trong)'] },
    ai: { syllable: 'lai', examples: ['来 (lái - đến)'] },
    ao: { syllable: 'lao', examples: ['老师 (lǎoshī - giáo viên)'] },
    iu: { syllable: 'liu', examples: ['六 (liù - số 6)'] },
    eng: { syllable: 'leng', examples: ['冷 (lěng - lạnh)'] },
    iang: { syllable: 'liang', examples: ['两 (liǎng - hai)'] },
  },
  g: {
    e: { syllable: 'ge', examples: ['个 (gè - cái)', '哥哥 (gēge - anh trai)'] },
    uo: { syllable: 'guo', examples: ['中国 (Zhōngguó - Trung Quốc)', '水果 (shuǐguǒ - hoa quả)'] },
    ao: { syllable: 'gao', examples: ['高兴 (gāoxìng - vui vẻ)'] },
    ou: { syllable: 'gou', examples: ['狗 (gǒu - con chó)'] },
    ong: { syllable: 'gong', examples: ['工作 (gōngzuò - công việc)'] },
  },
  k: {
    e: { syllable: 'ke', examples: ['可以 (kěyǐ - có thể)', '不客气 (bú kèqi - đừng khách sáo)'] },
    ai: { syllable: 'kai', examples: ['开 (kāi - mở/lái xe)'] },
    uai: { syllable: 'kuai', examples: ['块 (kuài - đồng/tệ)'] },
    an: { syllable: 'kan', examples: ['看 (kàn - nhìn/xem)'] },
  },
  h: {
    e: { syllable: 'he', examples: ['喝 (hē - uống)', '和 (hé - và)'] },
    ua: { syllable: 'hua', examples: ['说话 (shuōhuà - nói chuyện)', '电话 (diànhuà - điện thoại)'] },
    uo: { syllable: 'huo', examples: ['火车站 (huǒchēzhàn - ga tàu)'] },
    ao: { syllable: 'hao', examples: ['好 (hǎo - tốt)', '号 (hào - ngày/số)'] },
    ou: { syllable: 'hou', examples: ['后面 (hòumian - phía sau)'] },
    ui: { syllable: 'hui', examples: ['回 (huí - về)', '会 (huì - biết/sẽ)'] },
    an: { syllable: 'han', examples: ['汉语 (Hànyǔ - tiếng Hán)'] },
    en: { syllable: 'hen', examples: ['很 (hěn - rất)'] },
  },
  j: {
    i: { syllable: 'ji', examples: ['几 (jǐ - mấy)', '飞机 (fēijī - máy bay)'] },
    ia: { syllable: 'jia', examples: ['家 (jiā - nhà/gia đình)'] },
    ie: { syllable: 'jie', examples: ['姐姐 (jiějie - chị gái)'] },
    iu: { syllable: 'jiu', examples: ['九 (jiǔ - số 9)'] },
    iao: { syllable: 'jiao', examples: ['叫 (jiào - gọi là)', '睡觉 (shuìjiào - ngủ)'] },
    in: { syllable: 'jin', examples: ['今天 (jīntiān - hôm nay)'] },
    ian: { syllable: 'jian', examples: ['再见 (zàijiàn - tạm biệt)', '看见 (kànjiàn - nhìn thấy)'] },
    ing: { syllable: 'jing', examples: ['北京 (Běijīng - Bắc Kinh)'] },
  },
  q: {
    i: { syllable: 'qi', examples: ['七 (qī - số 7)', '星期 (xīngqī - tuần)'] },
    ü: { syllable: 'qu', examples: ['去 (qù - đi)'] },
    ian: { syllable: 'qian', examples: ['钱 (qián - tiền)', '前面 (qiánmian - phía trước)'] },
    ing: { syllable: 'qing', examples: ['请 (qǐng - mời)'] },
  },
  x: {
    i: { syllable: 'xi', examples: ['喜欢 (xǐhuan - thích)', '东西 (dōngxi - đồ vật)'] },
    ia: { syllable: 'xia', examples: ['下 (xià - dưới/xuống)', '下午 (xiàwǔ - buổi chiều)'] },
    ie: { syllable: 'xie', examples: ['谢谢 (xièxie - cảm ơn)', '写 (xiě - viết)'] },
    iao: { syllable: 'xiao', examples: ['小 (xiǎo - nhỏ)', '学校 (xuéxiào - trường học)'] },
    üe: { syllable: 'xue', examples: ['学习 (xuéxí - học tập)', '学生 (xuésheng - học sinh)'] },
    ian: { syllable: 'xian', examples: ['现在 (xiànzài - bây giờ)', '先生 (xiānsheng - ông/ngài)'] },
    ing: { syllable: 'xing', examples: ['星期 (xīngqī - tuần)', '高兴 (gāoxìng - vui vẻ)'] },
    iang: { syllable: 'xiang', examples: ['想 (xiǎng - muốn/nhớ)'] },
  },
  zh: {
    e: { syllable: 'zhe', examples: ['这 (zhè - này)'] },
    u: { syllable: 'zhu', examples: ['住 (zhù - sống/ở)'] },
    uo: { syllable: 'zhuo', examples: ['桌子 (zhuōzi - cái bàn)'] },
    an: { syllable: 'zhan', examples: ['火车站 (huǒchēzhàn - ga tàu)'] },
    ong: { syllable: 'zhong', examples: ['中国 (Zhōngguó - Trung Quốc)', '中午 (zhōngwǔ - buổi trưa)'] },
  },
  ch: {
    a: { syllable: 'cha', examples: ['茶 (chá - trà)'] },
    e: { syllable: 'che', examples: ['出租车 (chūzūchē - taxi)', '火车站 (huǒchēzhàn - ga tàu)'] },
    i: { syllable: 'chi', examples: ['吃 (chī - ăn)'] },
    u: { syllable: 'chu', examples: ['出租车 (chūzūchē - taxi)'] },
  },
  sh: {
    i: { syllable: 'shi', examples: ['是 (shì - là)', '十 (shí - số 10)', '老师 (lǎoshī - giáo viên)'] },
    u: { syllable: 'shu', examples: ['书 (shū - sách)'] },
    uo: { syllable: 'shuo', examples: ['说话 (shuōhuà - nói chuyện)'] },
    ei: { syllable: 'shei', examples: ['谁 (shéi - ai)'] },
    ao: { syllable: 'shao', examples: ['少 (shǎo - ít)', '多少 (duōshao - bao nhiêu)'] },
    ui: { syllable: 'shui', examples: ['水 (shuǐ - nước)', '睡觉 (shuìjiào - ngủ)'] },
    en: { syllable: 'shen', examples: ['什么 (shénme - cái gì)'] },
    ang: { syllable: 'shang', examples: ['上 (shàng - trên/lên)', '上午 (shàngwǔ - buổi sáng)'] },
    eng: { syllable: 'sheng', examples: ['学生 (xuésheng - học sinh)', '医生 (yīshēng - bác sĩ)'] },
  },
  r: {
    e: { syllable: 're', examples: ['热 (rè - nóng)'] },
    i: { syllable: 'ri', examples: ['日 (rì - ngày/mặt trời)'] },
    en: { syllable: 'ren', examples: ['人 (rén - người)', '认识 (rènshi - quen biết)'] },
  },
  z: {
    i: { syllable: 'zi', examples: ['字 (zì - chữ)', '桌子 (zhuōzi - cái bàn)'] },
    u: { syllable: 'zu', examples: ['出租车 (chūzūchē - taxi)'] },
    uo: { syllable: 'zuo', examples: ['做 (zuò - làm)', '坐 (zuò - ngồi)'] },
    ai: { syllable: 'zai', examples: ['在 (zài - ở/đang)', '再见 (zàijiàn - tạm biệt)'] },
    en: { syllable: 'zen', examples: ['怎么 (zěnme - thế nào)'] },
  },
  c: {
    ai: { syllable: 'cai', examples: ['菜 (cài - món ăn/rau)'] },
  },
  s: {
    i: { syllable: 'si', examples: ['四 (sì - số 4)'] },
    ui: { syllable: 'sui', examples: ['岁 (suì - tuổi)'] },
    an: { syllable: 'san', examples: ['三 (sān - số 3)'] },
  },
};
