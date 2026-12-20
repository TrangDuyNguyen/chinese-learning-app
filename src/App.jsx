import React, { useState, useEffect, useCallback, Suspense, lazy } from 'react';
import { Loader2 } from 'lucide-react';
import Navbar from './components/Navbar';
import RoadmapView from './components/RoadmapView';
import AuthGate from './components/AuthGate';
import { AuthProvider } from './context/AuthContext';
import { ProgressProvider, useProgress } from './context/ProgressContext';
import { roadmapStages } from './data/roadmapData';

const PinyinMaster = lazy(() => import('./components/PinyinMaster'));
const HanziStrokes = lazy(() => import('./components/HanziStrokes'));
const FlashcardDeck = lazy(() => import('./components/FlashcardDeck'));
const GrammarMaster = lazy(() => import('./components/GrammarMaster'));
const StudyPlanner = lazy(() => import('./components/StudyPlanner'));
const ProgressDashboard = lazy(() => import('./components/ProgressDashboard'));
const NotebookView = lazy(() => import('./components/NotebookView'));
const ResourcesGuide = lazy(() => import('./components/ResourcesGuide'));
const AdminApprovalModal = lazy(() => import('./components/AdminApprovalModal'));

const VALID_TABS = [
  'roadmap',
  'pinyin',
  'hanzi',
  'vocabulary',
  'grammar',
  'planner',
  'dashboard',
  'notebook',
  'resources',
];

function parseTabFromPathname(pathname) {
  const slug = String(pathname || '/')
    .replace(/^\/+|\/+$/g, '')
    .split('/')[0]
    .toLowerCase();
  return VALID_TABS.includes(slug) ? slug : 'roadmap';
}

function TabLoader() {
  return (
    <div className="flex items-center justify-center py-20 gap-2 text-slate-400 text-xs">
      <Loader2 className="w-5 h-5 animate-spin text-red-600" />
      <span>Đang tải nội dung bài học...</span>
    </div>
  );
}

function MainApp() {
  const [activeTab, setActiveTabState] = useState(() =>
    typeof window !== 'undefined' ? parseTabFromPathname(window.location.pathname) : 'roadmap'
  );
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);

  // Cross-tab handoff states (Dashboard / Notebook -> Chalkboard or Flashcard custom deck)
  const [pendingHanziItem, setPendingHanziItem] = useState(null);
  const [activeCustomDeck, setActiveCustomDeck] = useState(null);

  const { completedMilestones, toggleMilestone, streak, bookmarks } = useProgress();

  // Sync URL History API (pushState & popstate)
  const setActiveTab = useCallback((nextTab) => {
    const safeTab = VALID_TABS.includes(nextTab) ? nextTab : 'roadmap';
    setActiveTabState(safeTab);
    if (typeof window !== 'undefined') {
      const targetPath = `/${safeTab}`;
      if (window.location.pathname !== targetPath) {
        window.history.pushState({ tab: safeTab }, '', targetPath);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const initialTab = parseTabFromPathname(window.location.pathname);
    if (window.location.pathname === '/' || !VALID_TABS.includes(window.location.pathname.slice(1))) {
      window.history.replaceState({ tab: initialTab }, '', `/${initialTab}`);
    }

    const handlePopState = () => {
      setActiveTabState(parseTabFromPathname(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handlePracticeChar = useCallback(
    (charItem) => {
      setPendingHanziItem({ ...charItem, _ts: Date.now() });
      setActiveTab('hanzi');
    },
    [setActiveTab]
  );

  const handleStudyCustomDeck = useCallback(
    (deck) => {
      setActiveCustomDeck(deck);
      setActiveTab('vocabulary');
    },
    [setActiveTab]
  );

  const allMilestones = roadmapStages.flatMap((s) => s.milestones);
  const totalTasks = allMilestones.length;
  const completedTasks = allMilestones.filter((m) => !!completedMilestones[m]).length;
  const bookmarkCount = Object.keys(bookmarks || {}).length;

  return (
    <AuthGate>
      <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 selection:bg-red-500 selection:text-white">
        {/* Header & Sticky Nav */}
        <Navbar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          progressStats={{ completedTasks, totalTasks, streak, bookmarkCount }}
          onOpenAdminModal={() => setIsAdminModalOpen(true)}
        />

        {/* Main Content Area */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-8">
          <Suspense fallback={<TabLoader />}>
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
                onPracticeChar={handlePracticeChar}
              />
            )}
            {activeTab === 'notebook' && (
              <NotebookView
                onStudyDeck={handleStudyCustomDeck}
                onPracticeChar={handlePracticeChar}
                onNavigateTab={setActiveTab}
              />
            )}
            {activeTab === 'resources' && <ResourcesGuide />}
          </Suspense>
        </main>

        {/* Admin Approval Modal (lazy-loaded only when opened) */}
        {isAdminModalOpen && (
          <Suspense fallback={null}>
            <AdminApprovalModal
              isOpen={isAdminModalOpen}
              onClose={() => setIsAdminModalOpen(false)}
            />
          </Suspense>
        )}

        {/* Footer */}
        <footer className="bg-white border-t border-slate-200 mt-auto py-8">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-red-600"></span>
              <span className="font-semibold text-slate-700">
                Dự án Lộ Trình Học Tiếng Trung Từ Con Số 0 (Zero to Hero)
              </span>
            </div>

            <div className="italic text-center text-slate-400">
              “千里之行，始于足下 — Đường đi ngàn dặm bắt đầu từ một bước chân.”
            </div>

            <div>Khung chuẩn hóa HSK 3.0 & Giao tiếp thực tế</div>
          </div>
        </footer>
      </div>
    </AuthGate>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ProgressProvider>
        <MainApp />
      </ProgressProvider>
    </AuthProvider>
  );
}
