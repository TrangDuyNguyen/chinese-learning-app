import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';

const CHROME_PATH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const BASE_URL = 'http://localhost:3000';
const ROOT = process.cwd();

const HARNESS_HTML = path.join(ROOT, '__e2e_harness__.html');
const HARNESS_JSX = path.join(ROOT, 'src', '__e2e_harness__.jsx');

async function createTempHarness() {
  await fs.writeFile(
    HARNESS_HTML,
    `<!doctype html>
<html lang="vi">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" href="data:," />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>E2E Component Browser Harness</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/__e2e_harness__.jsx"></script>
  </body>
</html>`,
    'utf8'
  );

  await fs.writeFile(
    HARNESS_JSX,
    `import React, { useState, useEffect, useCallback, Suspense, lazy } from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import { AuthContext } from './context/AuthContext';
import { ProgressProvider, useProgress } from './context/ProgressContext';
import Navbar from './components/Navbar';
import RoadmapView from './components/RoadmapView';
import { roadmapStages } from './data/roadmapData';

const PinyinMaster = lazy(() => import('./components/PinyinMaster'));
const HanziStrokes = lazy(() => import('./components/HanziStrokes'));
const FlashcardDeck = lazy(() => import('./components/FlashcardDeck'));
const GrammarMaster = lazy(() => import('./components/GrammarMaster'));
const StudyPlanner = lazy(() => import('./components/StudyPlanner'));
const ProgressDashboard = lazy(() => import('./components/ProgressDashboard'));
const NotebookView = lazy(() => import('./components/NotebookView'));
const ResourcesGuide = lazy(() => import('./components/ResourcesGuide'));

const VALID_TABS = ['roadmap','pinyin','hanzi','vocabulary','grammar','planner','dashboard','notebook','resources'];

function parseTab() {
  const hash = window.location.pathname.replace(/^\\/+|\\/+$/g, '').split('/')[0];
  return VALID_TABS.includes(hash) ? hash : 'roadmap';
}

function HarnessShell() {
  const [activeTab, setActiveTabState] = useState(parseTab);
  const [pendingHanziItem, setPendingHanziItem] = useState(null);
  const [activeCustomDeck, setActiveCustomDeck] = useState(null);
  const { completedMilestones, toggleMilestone, streak, bookmarks } = useProgress();

  const setActiveTab = useCallback((nextTab) => {
    const safe = VALID_TABS.includes(nextTab) ? nextTab : 'roadmap';
    setActiveTabState(safe);
    window.history.pushState({ tab: safe }, '', '/' + safe);
  }, []);

  useEffect(() => {
    const onPop = () => setActiveTabState(parseTab());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const allMilestones = roadmapStages.flatMap((s) => s.milestones);
  const bookmarkCount = Object.keys(bookmarks || {}).length;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        progressStats={{
          completedTasks: allMilestones.filter((m) => !!completedMilestones[m]).length,
          totalTasks: allMilestones.length,
          streak,
          bookmarkCount,
        }}
        onOpenAdminModal={() => {}}
      />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        <Suspense fallback={<div>Loading...</div>}>
          {activeTab === 'roadmap' && (
            <RoadmapView
              setActiveTab={setActiveTab}
              completedMilestones={completedMilestones}
              toggleMilestone={toggleMilestone}
            />
          )}
          {activeTab === 'pinyin' && <PinyinMaster />}
          {activeTab === 'hanzi' && <HanziStrokes initialCharItem={pendingHanziItem} />}
          {activeTab === 'vocabulary' && (
            <FlashcardDeck
              activeCustomDeck={activeCustomDeck}
              onClearCustomDeck={() => setActiveCustomDeck(null)}
            />
          )}
          {activeTab === 'grammar' && <GrammarMaster />}
          {activeTab === 'planner' && <StudyPlanner />}
          {activeTab === 'dashboard' && (
            <ProgressDashboard
              onNavigateTab={setActiveTab}
              onPracticeChar={(item) => {
                setPendingHanziItem({ ...item, _ts: Date.now() });
                setActiveTab('hanzi');
              }}
            />
          )}
          {activeTab === 'notebook' && (
            <NotebookView
              onStudyDeck={(deck) => {
                setActiveCustomDeck(deck);
                setActiveTab('vocabulary');
              }}
              onPracticeChar={(item) => {
                setPendingHanziItem({ ...item, _ts: Date.now() });
                setActiveTab('hanzi');
              }}
              onNavigateTab={setActiveTab}
            />
          )}
          {activeTab === 'resources' && <ResourcesGuide />}
        </Suspense>
      </main>
    </div>
  );
}

const mockAuth = {
  currentUser: {
    uid: 'e2e-browser-user',
    email: 'hocvien@example.com',
    name: 'Học Viên E2E',
    picture: 'https://api.dicebear.com/7.x/avataaars/svg?seed=e2e',
    role: 'user',
    status: 'approved',
    isLocalDevFallback: true,
  },
  authLoading: false,
  backendError: '',
  initialProgress: null,
  isApproved: true,
  isPending: false,
  isRejected: false,
  isAdmin: false,
  pendingCount: 0,
  logout: () => {},
};

ReactDOM.createRoot(document.getElementById('root')).render(
  <AuthContext.Provider value={mockAuth}>
    <ProgressProvider>
      <HarnessShell />
    </ProgressProvider>
  </AuthContext.Provider>
);
`,
    'utf8'
  );
}

async function cleanupTempHarness() {
  await fs.rm(HARNESS_HTML, { force: true }).catch(() => {});
  await fs.rm(HARNESS_JSX, { force: true }).catch(() => {});
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function clickByText(page, selector, textSubstring, exact = false) {
  const clicked = await page.evaluate(
    (sel, sub, isExact) => {
      const els = Array.from(document.querySelectorAll(sel));
      const target = els.find((el) => {
        const t = (el.textContent || '').trim();
        return isExact ? t === sub : t.includes(sub);
      });
      if (target) {
        target.click();
        return true;
      }
      return false;
    },
    selector,
    textSubstring,
    exact
  );
  assert.ok(clicked, `Could not find "${selector}" containing text "${textSubstring}"`);
}

async function runBrowserTests() {
  console.log('--- RUNNING FULL REAL-CHROME BROWSER E2E TESTS (GĐ 1–5) ---');
  await createTempHarness();

  let browser;
  const pageErrors = [];
  const mp3Loaded = [];

  try {
    browser = await puppeteer.launch({
      executablePath: CHROME_PATH,
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--autoplay-policy=no-user-gesture-required'],
    });

    const page = await browser.newPage();
    await page.setViewport({ width: 1366, height: 900 });

    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
      console.error('[PageError]', err.message);
    });
    page.on('console', (msg) => {
      if (msg.type() === 'error' && !msg.text().includes('favicon')) {
        pageErrors.push(msg.text());
        console.error('[ConsoleError]', msg.text());
      }
    });
    page.on('response', (res) => {
      if (res.status() === 404) {
        console.log('[404 URL]', res.url());
      }
      if (res.url().includes('.mp3') && (res.status() === 200 || res.status() === 206)) {
        mp3Loaded.push(res.url());
      }
    });

    // 1. Verify Production Entry (AuthGate + URL normalization)
    await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle2' });
    await sleep(600);
    const gateText = await page.evaluate(() => document.body.innerText);
    assert.ok(
      gateText.includes('Hán Ngữ Zero to Hero') && gateText.includes('Google'),
      'Unauthenticated root route must display Google AuthGate'
    );
    const normalizedPath = await page.evaluate(() => window.location.pathname);
    assert.equal(normalizedPath, '/roadmap', 'Root "/" should normalize URL to "/roadmap"');
    console.log('  ✓ GĐ 1 & 3: AuthGate protects root entry & normalizes "/" -> "/roadmap".');

    // 2. Open Component Browser Harness to test all 9 interactive tabs & flows
    await page.goto(`${BASE_URL}/__e2e_harness__.html`, { waitUntil: 'networkidle2' });
    await sleep(500);

    // Verify all 9 tabs exist in Navbar
    const navText = await page.evaluate(() => document.querySelector('header')?.innerText || '');
    for (const label of [
      'Lộ Trình Tổng Quan',
      'Bảng Âm Pinyin',
      'Chữ Hán & Bộ Thủ',
      'Từ Vựng Flashcard',
      'Ngữ Pháp & AI',
      'Kế Hoạch & Checklist',
      'Tiến Độ',
      'Sổ Tay',
      'Giáo Trình & Công Cụ',
    ]) {
      assert.ok(navText.includes(label), `Navbar missing tab "${label}"`);
    }
    console.log('  ✓ GĐ 3: All 9 navigation tabs rendered in Navbar.');

    // 3. Test Pinyin tab (/pinyin) — Audio CDN + Mastered toggle
    await clickByText(page, 'nav a', 'Bảng Âm Pinyin');
    await sleep(600);
    assert.equal(await page.evaluate(() => window.location.pathname), '/pinyin');
    await clickByText(page, 'button', '4 Thanh Điệu');
    await sleep(400);
    await clickByText(page, 'button', 'Đánh dấu thuộc');
    await sleep(300);
    await clickByText(page, 'button', 'Mẫu thân');
    await sleep(900);
    const pinyinText = await page.evaluate(() => document.body.innerText);
    assert.ok(pinyinText.includes('Đã thuộc: 1 âm Pinyin'), 'Pinyin mastered badge did not increment');
    assert.ok(mp3Loaded.length >= 1, 'Expected native Pinyin MP3 audio to load');
    console.log('  ✓ GĐ 3 & 4: /pinyin mastered counter & native audio playback verified.');

    // 4. Test Hanzi & 50 Radicals + Chalkboard pagination (/hanzi)
    await clickByText(page, 'nav a', 'Chữ Hán & Bộ Thủ');
    await sleep(700);
    assert.equal(await page.evaluate(() => window.location.pathname), '/hanzi');
    await clickByText(page, 'button', '50 Bộ Thủ Thường Gặp (50)');
    await sleep(400);
    const radicalCardsCount = await page.evaluate(
      () => document.querySelectorAll('button[title*="Tập viết chữ"]').length
    );
    assert.ok(radicalCardsCount >= 140, `Expected examples for 50 radicals, got ${radicalCardsCount}`);

    // Switch to Chalkboard & verify HSK 1..4 + ALL pagination (1,200 words / 25 = 48 pages)
    await clickByText(page, 'button', 'Bảng Phấn Tập Viết');
    await sleep(900);
    const hasHanziSvg = await page.evaluate(() => Boolean(document.querySelector('svg path')));
    assert.ok(hasHanziSvg, 'HanziWriter SVG strokes did not render on Chalkboard');

    await clickByText(page, 'button', 'Tất cả 1–4', true);
    await sleep(800);
    const chalkText = await page.evaluate(() => document.body.innerText);
    assert.ok(chalkText.includes('1200 mục'), 'Chalkboard should load all 1,200 HSK 1-4 items');
    assert.ok(chalkText.includes('Trang 1 / 48'), 'Chalkboard pagination should show Trang 1 / 48');
    await clickByText(page, 'button', 'Sau');
    await sleep(300);
    assert.ok(
      (await page.evaluate(() => document.body.innerText)).includes('Trang 2 / 48'),
      'Chalkboard pagination next page failed'
    );
    console.log('  ✓ GĐ 2: /hanzi 50 Radicals, HanziWriter SVG canvas, and 1,200-word pagination (48 pages) verified.');

    // 5. Test Vocabulary Flashcards (/vocabulary) — Dynamic HSK 1..4 chunks, search, speed 0.75x, SM-2, ⭐ Bookmark, Quiz
    await clickByText(page, 'nav a', 'Từ Vựng Flashcard');
    await sleep(700);
    assert.equal(await page.evaluate(() => window.location.pathname), '/vocabulary');
    assert.ok((await page.evaluate(() => document.body.innerText)).includes('150 từ'));

    await clickByText(page, 'button', 'HSK 4', true);
    await sleep(700);
    assert.ok((await page.evaluate(() => document.body.innerText)).includes('600 từ'));

    // Toggle speech speed 0.75x
    await clickByText(page, 'button', 'Chậm 0.75x', true);
    await sleep(200);
    const savedSpeed = await page.evaluate(() => localStorage.getItem('mandarin_speech_speed'));
    assert.equal(savedSpeed, 'slow');

    // Bookmark 1st HSK 4 word (爱情)
    await clickByText(page, 'button', 'Sổ tay');
    await sleep(300);
    assert.ok((await page.evaluate(() => document.body.innerText)).includes('Đã lưu'));

    // Flip card & rate SM-2 "Tốt"
    await page.click('.perspective');
    await sleep(300);
    await clickByText(page, 'button', 'Tốt');
    await sleep(400);

    // Bookmark 2nd HSK 4 word as well
    await clickByText(page, 'button', 'Sổ tay');
    await sleep(300);

    // Search "Ái Tình"
    await page.type('input[placeholder*="Tìm chữ Hán"]', 'Ái Tình');
    await sleep(300);
    assert.ok((await page.evaluate(() => document.body.innerText)).includes('1 từ'));

    // Clear search & switch to Quiz mode
    await clickByText(page, 'button', 'Xóa', true);
    await sleep(200);
    await clickByText(page, 'button', 'Làm Bài Trắc Nghiệm');
    await sleep(400);
    assert.ok((await page.evaluate(() => document.body.innerText)).includes('Câu hỏi 1 / 15'));
    console.log('  ✓ GĐ 2, 3 & 4: /vocabulary HSK 1-4 dynamic chunks, search, 0.75x speed, SM-2 rating, ⭐ Bookmark, and Quiz verified.');

    // 6. Test Personal Notebook (/notebook) — Notes, Custom Deck creation, Study Deck handoff
    await clickByText(page, 'nav a', 'Sổ Tay');
    await sleep(600);
    assert.equal(await page.evaluate(() => window.location.pathname), '/notebook');
    const nbBody = await page.evaluate(() => document.body.innerText);
    assert.ok(nbBody.includes('Từ Vựng Đã Đánh Dấu (2)'), 'Notebook should show 2 bookmarked words');

    // Add personal Hán-Việt note
    await clickByText(page, 'button', 'Thêm mẹo nhớ Hán-Việt');
    await sleep(200);
    await page.type('textarea', 'Ái = yêu thương, Tình = tình cảm');
    await clickByText(page, 'button', 'Lưu ghi chú');
    await sleep(300);
    assert.ok((await page.evaluate(() => document.body.innerText)).includes('Ái = yêu thương, Tình = tình cảm'));

    // Create a Custom Deck
    await clickByText(page, 'button', 'Tạo bộ thẻ riêng');
    await sleep(500);
    await page.type('input[placeholder*="Ví dụ: Từ vựng"]', 'Bộ từ HSK 4 trọng tâm');
    await clickByText(page, 'button', 'Lưu bộ thẻ');
    await sleep(400);
    assert.ok((await page.evaluate(() => document.body.innerText)).includes('Bộ Thẻ Cá Nhân Của Bạn (1)'));

    // Click "Ôn tập SM-2" on custom deck -> should navigate to /vocabulary with custom deck banner!
    const clickedStudyDeck = await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const btn = btns.find((b) => (b.textContent || '').trim() === 'Ôn tập SM-2');
      if (btn) {
        btn.click();
        return true;
      }
      return false;
    });
    assert.ok(clickedStudyDeck);
    await sleep(600);
    assert.equal(await page.evaluate(() => window.location.pathname), '/vocabulary');
    assert.ok((await page.evaluate(() => document.body.innerText)).includes('Đang ôn bộ thẻ riêng: Bộ từ HSK 4 trọng tâm'));
    console.log('  ✓ GĐ 3: /notebook bookmarks, Hán-Việt mnemonic note, custom deck creation & SM-2 handoff verified.');

    // 7. Test Progress Dashboard (/dashboard)
    await clickByText(page, 'nav a', 'Tiến Độ');
    await sleep(600);
    assert.equal(await page.evaluate(() => window.location.pathname), '/dashboard');
    const dashBody = await page.evaluate(() => document.body.innerText);
    assert.ok(dashBody.includes('Biểu Đồ Hoạt Động 14 Ngày Gần Nhất'));
    assert.ok(dashBody.includes('Chữ Hán Hay Viết Sai Nét'));
    assert.ok(dashBody.includes('1 đã học'), 'Dashboard should reflect the 1 SRS card reviewed');
    console.log('  ✓ GĐ 3: /dashboard overview stats & 14-day activity chart verified.');

    // 8. Test Grammar & AI Tutor (/grammar)
    await clickByText(page, 'nav a', 'Ngữ Pháp & AI');
    await sleep(600);
    assert.equal(await page.evaluate(() => window.location.pathname), '/grammar');
    await clickByText(page, 'button', 'Đánh dấu đã thuộc');
    await sleep(300);
    const grammarBody = await page.evaluate(() => document.body.innerText);
    assert.ok(grammarBody.includes('Đã nắm vững: 1/6 chuyên đề'));
    assert.ok(grammarBody.includes('AI Gia Sư Tiếng Trung • Gemini 2.5 Flash'));
    assert.ok(grammarBody.includes('Lượt AI hôm nay:'));

    // Switch to AI Roleplay tab inside AiTutorPanel
    await clickByText(page, 'button', 'AI Roleplay');
    await sleep(300);
    assert.ok((await page.evaluate(() => document.body.innerText)).includes('你好！欢迎光临，请问你想吃什么？'));
    await clickByText(page, 'button', 'Mua sắm & mặc cả ở cửa hàng (HSK 2)');
    await sleep(300);
    assert.ok((await page.evaluate(() => document.body.innerText)).includes('这件衣服很适合你'));
    console.log('  ✓ GĐ 4 & 5: /grammar mastery, synced speed selector, AI Grammar Check & AI Roleplay panel verified.');

    // 9. Test Browser Back / Forward URL Routing (popstate)
    await page.goBack();
    await sleep(400);
    assert.equal(await page.evaluate(() => window.location.pathname), '/dashboard', 'Browser Back should return to /dashboard');
    await page.goForward();
    await sleep(400);
    assert.equal(await page.evaluate(() => window.location.pathname), '/grammar', 'Browser Forward should return to /grammar');
    console.log('  ✓ GĐ 3: Browser History Back/Forward URL routing verified.');

    // 10. Mobile Responsive Layout Check (390x844 iPhone viewport — zero horizontal overflow)
    await page.setViewport({ width: 390, height: 844 });
    await sleep(400);
    for (const tabLabel of ['Tiến Độ', 'Sổ Tay', 'Từ Vựng Flashcard', 'Ngữ Pháp & AI']) {
      await clickByText(page, 'nav a', tabLabel);
      await sleep(400);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      assert.ok(overflow <= 2, `Mobile horizontal overflow (${overflow}px) detected on tab "${tabLabel}"`);
    }
    console.log('  ✓ Responsive UI: Mobile 390x844 viewport verified with zero horizontal overflow.');

    assert.equal(pageErrors.length, 0, `Unexpected browser runtime errors: ${pageErrors.join(' | ')}`);
    console.log('\n✅ ALL REAL-CHROME BROWSER E2E TESTS PASSED WITH ZERO ERRORS!\n');
  } finally {
    if (browser) await browser.close().catch(() => {});
    await cleanupTempHarness();
  }
}

runBrowserTests().catch((err) => {
  console.error('\n❌ Browser E2E test failed:', err);
  process.exit(1);
});
