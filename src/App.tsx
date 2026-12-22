import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  Bookmark,
  BookOpen,
  ClipboardCheck,
  FileText,
  GraduationCap,
  HelpCircle,
  Home,
  Info,
  Mail,
  Megaphone,
  Menu,
  Moon,
  NotebookPen,
  Radio,
  Settings,
  ShieldCheck,
  Sun,
  User,
  X,
} from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  where,
} from 'firebase/firestore';
import { db } from './lib/firebase';
import {
  APP_IDENTITY,
  Announcement,
  AppSettings,
  AppView,
  Bookmark as BookmarkItem,
  Category,
  Course,
  Enrollment,
  ExamTest,
  LiveClass,
  NotificationItem,
  PersonalNote,
  StudentProgress,
  StudyMaterial,
  TestAttempt,
} from './types';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  BrandLogo,
  LoadingSpinner,
  OfflineIndicator,
  PWAInstallButton,
  ToastBanner,
} from './components/UI';
import { SplashScreen, WelcomeScreen } from './components/SplashAndWelcome';
import { AuthView } from './components/AuthView';
import { StudentHome } from './components/StudentHome';
import { CourseCatalog, CourseDetail } from './components/CourseCatalog';
import { CoursePlayer } from './components/CoursePlayer';
import { TakeTestRunner, TestResultView, TestsListView } from './components/TestsView';
import {
  AnnouncementsView,
  BookmarksView,
  LiveClassesView,
  NotificationsView,
  PersonalNotesView,
  StudyMaterialsView,
} from './components/MaterialsAndLive';
import {
  AboutView,
  SettingsView,
  StaticInfoView,
  StudentProfileView,
} from './components/ProfileAndInfoPages';
import { AdminDashboard } from './components/admin/AdminDashboard';

const AppShell: React.FC = () => {
  const { firebaseUser, profile, authReady, isAdmin } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [showSplash, setShowSplash] = useState(true);
  const [showWelcome, setShowWelcome] = useState(() => {
    try {
      return !localStorage.getItem('edumaster_seen_welcome');
    } catch {
      return false;
    }
  });
  const [showAuth, setShowAuth] = useState(false);

  const [view, setView] = useState<AppView>('home');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedCourseId, setSelectedCourseId] = useState<string>('');
  const [materialFilter, setMaterialFilter] = useState<string>('all');
  const [activeTest, setActiveTest] = useState<ExamTest | null>(null);
  const [activeAttempt, setActiveAttempt] = useState<TestAttempt | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  // Live Firestore collections (zero fake/predefined educational records)
  const [courses, setCourses] = useState<Course[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [tests, setTests] = useState<ExamTest[]>([]);
  const [attempts, setAttempts] = useState<TestAttempt[]>([]);
  const [materials, setMaterials] = useState<StudyMaterial[]>([]);
  const [liveClasses, setLiveClasses] = useState<LiveClass[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);
  const [progress, setProgress] = useState<StudentProgress[]>([]);
  const [notes, setNotes] = useState<PersonalNote[]>([]);
  const [settings, setSettings] = useState<AppSettings | null>(null);

  const notify = useCallback((type: 'success' | 'error' | 'info', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => setToast(null), 4000);
  }, []);

  const loadSettings = useCallback(async () => {
    try {
      const snap = await getDoc(doc(db, 'appSettings', 'general'));
      if (snap.exists()) setSettings(snap.data() as AppSettings);
    } catch {
      // default identity constants used when empty
    }
  }, []);

  const loadPublicData = useCallback(async () => {
    try {
      const [cSnap, catSnap, tSnap, mSnap] = await Promise.all([
        getDocs(query(collection(db, 'courses'), where('status', '==', 'published'), where('visibility', '==', 'public'), limit(100))),
        getDocs(query(collection(db, 'categories'), limit(50))),
        getDocs(query(collection(db, 'tests'), where('status', '==', 'published'), limit(100))),
        getDocs(query(collection(db, 'studyMaterials'), where('isFree', '==', true), limit(100))),
      ]);
      setCourses(cSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Course)));
      setCategories(catSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Category)).sort((a, b) => a.order - b.order));
      setTests(tSnap.docs.map((d) => ({ id: d.id, ...d.data() } as ExamTest)));
      setMaterials(mSnap.docs.map((d) => ({ id: d.id, ...d.data() } as StudyMaterial)));
    } catch (err) {
      console.error('Public catalog load error:', err);
    }
  }, []);

  const loadUserData = useCallback(async () => {
    if (!firebaseUser) {
      setEnrollments([]);
      setAttempts([]);
      setLiveClasses([]);
      setAnnouncements([]);
      setNotifications([]);
      setBookmarks([]);
      setProgress([]);
      setNotes([]);
      return;
    }
    const uid = firebaseUser.uid;
    try {
      const [enS, attS, lS, aS, nUserS, nAllS, bmS, pS, ntS] = await Promise.all([
        getDocs(query(collection(db, 'enrollments'), where('userId', '==', uid), limit(100))),
        getDocs(query(collection(db, 'testAttempts'), where('userId', '==', uid), limit(100))),
        getDocs(query(collection(db, 'liveClasses'), limit(100))),
        getDocs(query(collection(db, 'announcements'), limit(50))),
        getDocs(query(collection(db, 'notifications'), where('userId', '==', uid), limit(50))),
        getDocs(query(collection(db, 'notifications'), where('userId', '==', 'all'), limit(50))),
        getDocs(query(collection(db, 'bookmarks'), where('userId', '==', uid), limit(100))),
        getDocs(query(collection(db, 'studentProgress'), where('userId', '==', uid), limit(200))),
        getDocs(query(collection(db, 'personalNotes'), where('userId', '==', uid), limit(100))),
      ]);
      setEnrollments(enS.docs.map((d) => ({ id: d.id, ...d.data() } as Enrollment)));
      setAttempts(attS.docs.map((d) => ({ id: d.id, ...d.data() } as TestAttempt)));
      setLiveClasses(lS.docs.map((d) => ({ id: d.id, ...d.data() } as LiveClass)));
      setAnnouncements(aS.docs.map((d) => ({ id: d.id, ...d.data() } as Announcement)));
      const combinedNotifs = [
        ...nUserS.docs.map((d) => ({ id: d.id, ...d.data() } as NotificationItem)),
        ...nAllS.docs.map((d) => ({ id: d.id, ...d.data() } as NotificationItem)),
      ];
      setNotifications(combinedNotifs);
      setBookmarks(bmS.docs.map((d) => ({ id: d.id, ...d.data() } as BookmarkItem)));
      setProgress(pS.docs.map((d) => ({ id: d.id, ...d.data() } as StudentProgress)));
      setNotes(ntS.docs.map((d) => ({ id: d.id, ...d.data() } as PersonalNote)));
    } catch (err) {
      console.error('User data load error:', err);
    }
  }, [firebaseUser]);

  useEffect(() => {
    if (!authReady) return;
    void loadSettings();
    void loadPublicData();
    void loadUserData();
  }, [authReady, loadSettings, loadPublicData, loadUserData]);

  const navigate = (next: AppView, opts?: { courseId?: string; materialFilter?: string }) => {
    if (opts?.courseId) setSelectedCourseId(opts.courseId);
    if (opts?.materialFilter) setMaterialFilter(opts.materialFilter);
    if (next === 'admin' && !isAdmin) {
      notify('error', 'Administrator access is required.');
      return;
    }
    if (
      !firebaseUser &&
      ['my-courses', 'player', 'take-test', 'test-result', 'bookmarks', 'notes', 'notifications', 'profile'].includes(next)
    ) {
      setShowAuth(true);
      return;
    }
    setView(next);
    setDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  if (showSplash) {
    return <SplashScreen onDone={() => setShowSplash(false)} />;
  }

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F8FC] dark:bg-[#0B1120]">
        <LoadingSpinner label="Connecting to EDU MASTER..." />
      </div>
    );
  }

  if (showWelcome && !firebaseUser && !showAuth) {
    return (
      <WelcomeScreen
        onGetStarted={() => {
          try { localStorage.setItem('edumaster_seen_welcome', '1'); } catch { /* ignore */ }
          setShowWelcome(false);
        }}
        onSignIn={() => {
          try { localStorage.setItem('edumaster_seen_welcome', '1'); } catch { /* ignore */ }
          setShowWelcome(false);
          setShowAuth(true);
        }}
      />
    );
  }

  if (showAuth && !firebaseUser) {
    return <AuthView onSuccess={() => setShowAuth(false)} onBack={() => setShowAuth(false)} />;
  }

  if (view === 'admin' && isAdmin) {
    return (
      <>
        <AdminDashboard
          settings={settings}
          onExit={() => {
            setView('home');
            void loadPublicData();
            void loadUserData();
          }}
          onSettingsUpdated={loadSettings}
          notify={notify}
        />
        <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
        <OfflineIndicator />
      </>
    );
  }

  const selectedCourse = courses.find((c) => c.id === selectedCourseId) || courses[0] || null;
  const isEnrolledSelected = selectedCourse
    ? enrollments.some((e) => e.courseId === selectedCourse.id && e.status === 'active')
    : false;
  const unreadNotifs = notifications.filter((n) => !n.isRead).length;

  const sidebarLinks: { id: AppView; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'courses', label: 'Browse Courses', icon: BookOpen },
    { id: 'my-courses', label: 'My Courses', icon: GraduationCap },
    { id: 'live-classes', label: 'Live Classes', icon: Radio },
    { id: 'tests', label: 'Tests & Exams', icon: ClipboardCheck },
    { id: 'materials', label: 'Study Materials', icon: FileText },
    { id: 'bookmarks', label: 'Bookmarks', icon: Bookmark },
    { id: 'notes', label: 'Saved Notes', icon: NotebookPen },
    { id: 'announcements', label: 'Announcements', icon: Megaphone },
  ];

  const infoLinks: { id: AppView; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'about', label: 'About EDU MASTER', icon: Info },
    { id: 'contact', label: 'Contact Us', icon: Mail },
    { id: 'help', label: 'Help & Support', icon: HelpCircle },
    { id: 'settings', label: 'App Settings', icon: Settings },
  ];

  const bottomTabs: { id: AppView; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'courses', label: 'Courses', icon: BookOpen },
    { id: 'tests', label: 'Tests', icon: ClipboardCheck },
    { id: 'materials', label: 'Materials', icon: FileText },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  const navContent = (
    <div className="flex flex-col h-full">
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <button onClick={() => navigate('home')} className="cursor-pointer">
          <BrandLogo size="sm" />
        </button>
        <button onClick={() => setDrawerOpen(false)} className="lg:hidden p-1.5 text-slate-500">
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
        {sidebarLinks.map((item) => {
          const Icon = item.icon;
          const active = view === item.id;
          return (
            <button
              key={item.id}
              onClick={() => navigate(item.id)}
              className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-blue-50 dark:bg-blue-950/50 text-[#1D4ED8] dark:text-blue-300 font-semibold'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}

        {isAdmin && (
          <div className="pt-3 mt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              onClick={() => navigate('admin')}
              className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 cursor-pointer"
            >
              <ShieldCheck className="h-4 w-4 shrink-0" />
              Admin Dashboard
            </button>
          </div>
        )}

        <div className="pt-3 mt-3 border-t border-slate-200 dark:border-slate-800 space-y-0.5">
          {infoLinks.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => navigate(item.id)}
                className={`w-full flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  view === item.id
                    ? 'bg-blue-50 dark:bg-blue-950/50 text-[#1D4ED8] dark:text-blue-300 font-semibold'
                    : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <div className="p-4 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
        <p className="font-semibold text-slate-700 dark:text-slate-300">{APP_IDENTITY.developerCredit}</p>
        <div className="mt-1 flex gap-3">
          <button onClick={() => navigate('privacy')} className="hover:underline cursor-pointer">Privacy</button>
          <button onClick={() => navigate('terms')} className="hover:underline cursor-pointer">Terms</button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F6F8FC] dark:bg-[#0B1120] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] sticky top-0 h-screen">
        {navContent}
      </aside>

      {/* Mobile Navigation Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 max-w-[82vw] bg-white dark:bg-[#131C31] h-full shadow-2xl">
            {navContent}
          </div>
          <div className="flex-1 bg-black/50" onClick={() => setDrawerOpen(false)} />
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Top Bar (<= 56px to respect mobile sticky budget) */}
        <header className="sticky top-0 z-30 h-14 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-[#131C31]/90 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
              className="lg:hidden -ml-2 flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="lg:hidden">
              <BrandLogo size="sm" />
            </div>
            <p className="hidden lg:block text-xs font-medium text-slate-500 dark:text-slate-400">
              {APP_IDENTITY.tagline}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:block">
              <PWAInstallButton compact />
            </div>
            <button
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            {firebaseUser && (
              <button
                onClick={() => navigate('notifications')}
                aria-label="Notifications"
                className="relative flex h-9 w-9 items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Bell className="h-4 w-4" />
                {unreadNotifs > 0 && (
                  <span className="absolute top-1 right-1 h-4 min-w-[16px] px-1 rounded-full bg-rose-600 text-[10px] font-bold text-white flex items-center justify-center">
                    {unreadNotifs}
                  </span>
                )}
              </button>
            )}
            {firebaseUser ? (
              <button
                onClick={() => navigate('profile')}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="max-w-[100px] truncate">{profile?.displayName?.split(' ')[0] || 'Account'}</span>
              </button>
            ) : (
              <button
                onClick={() => setShowAuth(true)}
                className="rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign In
              </button>
            )}
          </div>
        </header>

        {/* Scrollable Content */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10">
          {view === 'home' && (
            <StudentHome
              courses={courses}
              enrollments={enrollments}
              liveClasses={liveClasses}
              announcements={announcements}
              progress={progress}
              attempts={attempts}
              bookmarksCount={bookmarks.length}
              onNavigate={navigate}
            />
          )}
          {view === 'courses' && (
            <CourseCatalog
              courses={courses}
              categories={categories}
              enrollments={enrollments}
              isAdmin={isAdmin}
              onSelectCourse={(cid) => navigate('course-detail', { courseId: cid })}
              onOpenAdmin={() => navigate('admin')}
            />
          )}
          {view === 'my-courses' && (
            <CourseCatalog
              courses={courses}
              categories={categories}
              enrollments={enrollments}
              onlyEnrolled
              onSelectCourse={(cid) => navigate('player', { courseId: cid })}
            />
          )}
          {view === 'course-detail' && selectedCourse && (
            <CourseDetail
              course={selectedCourse}
              isEnrolled={isEnrolledSelected}
              bookmarks={bookmarks}
              onBack={() => navigate('courses')}
              onStartLearning={(cid) => navigate('player', { courseId: cid })}
              onEnrolled={() => void loadUserData()}
              onRequireAuth={() => setShowAuth(true)}
              notify={notify}
            />
          )}
          {view === 'player' && selectedCourse && (
            <CoursePlayer
              course={selectedCourse}
              isEnrolled={isEnrolledSelected}
              isAdmin={isAdmin}
              bookmarks={bookmarks}
              onBack={() => navigate('course-detail', { courseId: selectedCourse.id })}
              notify={notify}
            />
          )}
          {view === 'tests' && (
            <TestsListView
              tests={tests}
              attempts={attempts}
              isAdmin={isAdmin}
              onStartTest={(test) => {
                if (!firebaseUser) { setShowAuth(true); return; }
                setActiveTest(test);
                setView('take-test');
              }}
              onViewResult={(test, attempt) => {
                setActiveTest(test);
                setActiveAttempt(attempt);
                setView('test-result');
              }}
              onOpenAdmin={() => navigate('admin')}
            />
          )}
          {view === 'take-test' && activeTest && (
            <TakeTestRunner
              test={activeTest}
              onExit={() => navigate('tests')}
              onSubmitted={(attempt) => {
                setActiveAttempt(attempt);
                void loadUserData();
                setView('test-result');
              }}
              notify={notify}
            />
          )}
          {view === 'test-result' && activeTest && activeAttempt && (
            <TestResultView
              test={activeTest}
              attempt={activeAttempt}
              onBack={() => navigate('tests')}
            />
          )}
          {view === 'materials' && (
            <StudyMaterialsView
              materials={materials}
              bookmarks={bookmarks}
              initialFilter={materialFilter}
              isAdmin={isAdmin}
              onOpenAdmin={() => navigate('admin')}
              notify={notify}
            />
          )}
          {view === 'live-classes' && (
            <LiveClassesView
              liveClasses={liveClasses}
              isAdmin={isAdmin}
              onOpenAdmin={() => navigate('admin')}
            />
          )}
          {view === 'bookmarks' && (
            <BookmarksView
              bookmarks={bookmarks}
              onOpenCourse={(cid) => navigate('course-detail', { courseId: cid })}
              notify={notify}
            />
          )}
          {view === 'notes' && <PersonalNotesView notes={notes} notify={notify} />}
          {view === 'announcements' && <AnnouncementsView announcements={announcements} />}
          {view === 'notifications' && <NotificationsView notifications={notifications} notify={notify} />}
          {view === 'profile' && (
            <StudentProfileView
              enrollments={enrollments}
              progress={progress}
              attempts={attempts}
              notify={notify}
            />
          )}
          {view === 'about' && <AboutView settings={settings} />}
          {view === 'settings' && <SettingsView settings={settings} />}
          {(view === 'contact' || view === 'help' || view === 'privacy' || view === 'terms') && (
            <StaticInfoView kind={view} settings={settings} />
          )}
        </main>

        {/* Mobile Bottom Tab Bar */}
        <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 pb-safe border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#131C31]/95 backdrop-blur-md grid grid-cols-5">
          {bottomTabs.map((tab) => {
            const Icon = tab.icon;
            const active = view === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => navigate(tab.id)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
                  active ? 'text-[#1D4ED8] dark:text-blue-400 font-semibold' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
      <OfflineIndicator />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <AppShell />
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
