// Dynamic chunked HSK 1–4 vocabulary loader
// Keeps initial main bundle lightweight; each HSK level chunk is downloaded only on demand.

const levelCache = new Map();

const LOADERS = {
  'HSK 1': () => import('./hsk1.js').then((m) => m.hsk1Words),
  'HSK 2': () => import('./hsk2.js').then((m) => m.hsk2Words),
  'HSK 3': () => import('./hsk3.js').then((m) => m.hsk3Words),
  'HSK 4': () => import('./hsk4.js').then((m) => m.hsk4Words),
};

export const HSK_LEVELS = ['HSK 1', 'HSK 2', 'HSK 3', 'HSK 4'];

export async function loadHskLevel(level = 'HSK 1') {
  if (level === 'ALL') {
    const lists = await Promise.all(HSK_LEVELS.map((lvl) => loadHskLevel(lvl)));
    return lists.flat();
  }

  const loader = LOADERS[level];
  if (!loader) {
    return [];
  }

  if (!levelCache.has(level)) {
    const promise = loader().catch((err) => {
      levelCache.delete(level);
      throw err;
    });
    levelCache.set(level, promise);
  }

  return levelCache.get(level);
}
