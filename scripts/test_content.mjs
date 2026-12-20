import { commonRadicals, basicStrokes, strokeOrderRules } from '../src/data/radicalsData.js';
import { loadHskLevel, HSK_LEVELS } from '../src/data/hsk/index.js';

function assert(cond, msg) {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${msg}`);
  }
}

async function main() {
  console.log('--- RUNNING CONTENT INTEGRITY CHECK (GĐ 2) ---');

  assert(basicStrokes.length === 8, `Expected 8 basic strokes, got ${basicStrokes.length}`);
  assert(strokeOrderRules.length === 7, `Expected 7 stroke order rules, got ${strokeOrderRules.length}`);
  assert(commonRadicals.length === 50, `Expected 50 core radicals, got ${commonRadicals.length}`);

  for (const [idx, rad] of commonRadicals.entries()) {
    assert(rad.radical && rad.nameHVD && rad.pinyin && rad.meaning, `Radical #${idx + 1} missing required fields`);
    assert(typeof rad.strokes === 'number' && rad.strokes > 0, `Radical #${idx + 1} invalid strokes`);
    assert(Array.isArray(rad.examples) && rad.examples.length >= 2, `Radical #${idx + 1} needs examples`);
  }
  console.log(`  ✓ Radicals verified: ${commonRadicals.length} radicals, 8 strokes, 7 rules.`);

  const counts = {};
  const seenIds = new Set();
  const seenCharsByLevel = new Set();
  let totalWords = 0;

  for (const level of HSK_LEVELS) {
    const words = await loadHskLevel(level);
    counts[level] = words.length;
    totalWords += words.length;

    for (const w of words) {
      assert(w.id && typeof w.id === 'string', `Missing id in ${level}`);
      assert(!seenIds.has(w.id), `Duplicate word id "${w.id}"`);
      seenIds.add(w.id);

      for (const field of ['char', 'traditional', 'pinyin', 'hvd', 'meaning', 'type', 'category', 'level']) {
        assert(typeof w[field] === 'string' && w[field].trim().length > 0, `Word ${w.id} missing field "${field}"`);
      }
      assert(w.level === level, `Word ${w.id} has mismatched level "${w.level}" (expected "${level}")`);
      assert(/[\u4e00-\u9fff]/.test(w.char), `Word ${w.id} char "${w.char}" has no CJK character`);
      assert(
        w.example &&
          typeof w.example.zh === 'string' &&
          w.example.zh.trim() &&
          typeof w.example.pinyin === 'string' &&
          w.example.pinyin.trim() &&
          typeof w.example.vi === 'string' &&
          w.example.vi.trim(),
        `Word ${w.id} missing valid example { zh, pinyin, vi }`
      );

      const levelCharKey = `${level}::${w.char}`;
      assert(!seenCharsByLevel.has(levelCharKey), `Duplicate char "${w.char}" within ${level} (id: ${w.id})`);
      seenCharsByLevel.add(levelCharKey);
    }
  }

  console.log('  ✓ HSK word counts:', counts, `=> Total: ${totalWords}`);
  assert(counts['HSK 1'] >= 150, `HSK 1 needs >= 150 words, got ${counts['HSK 1']}`);
  assert(counts['HSK 2'] >= 150, `HSK 2 needs >= 150 words, got ${counts['HSK 2']}`);
  assert(counts['HSK 3'] >= 300, `HSK 3 needs >= 300 words, got ${counts['HSK 3']}`);
  assert(counts['HSK 4'] >= 600, `HSK 4 needs >= 600 words, got ${counts['HSK 4']}`);
  assert(totalWords >= 1200, `Total HSK 1-4 words must be >= 1200, got ${totalWords}`);

  const allLoaded = await loadHskLevel('ALL');
  assert(allLoaded.length === totalWords, `loadHskLevel('ALL') returned ${allLoaded.length}, expected ${totalWords}`);

  console.log('\n✅ ALL CONTENT INTEGRITY CHECKS PASSED!\n');
}

main().catch((err) => {
  console.error('\n❌ Content test failed:', err.message);
  process.exit(1);
});
