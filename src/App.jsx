import React, { useState, Suspense, lazy } from 'react';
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
const ResourcesGuide = lazy(() => import('./components/ResourcesGuide'));
const AdminApprovalModal = lazy(() => import('./components/AdminApprovalModal'));

function TabLoader() {
  return (
    <div className="flex items-center justify-center py-20 gap-2 text-slate-400 text-xs">
      <Loader2 className="w-5 h-5 animate-spin text-red-600" />
      <span>Đang tải nội dung bài học...</span>
    </div>
  );
}

function MainApp() {
  const [activeTab, setActiveTab] = useState('roadmap');
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);

  const { completedMilestones, toggleMilestone, streak } = useProgress();

  const allMilestones = roadmapStages.flatMap((s) => s.milestones);
  const totalTasks = allMilestones.length;
  const completedTasks = allMilestones.filter((m) => !!completedMilestones[m]).length;

  return (
    <AuthGate>
      <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 selection:bg-red-500 selection:text-white">
        {/* Header & Sticky Nav */}
        <Navbar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          progressStats={{ completedTasks, totalTasks, streak }}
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
            {activeTab === 'hanzi' && <HanziStrokes />}
            {activeTab === 'vocabulary' && <FlashcardDeck />}
            {activeTab === 'grammar' && <GrammarMaster />}
            {activeTab === 'planner' && <StudyPlanner />}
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
