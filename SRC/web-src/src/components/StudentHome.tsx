import React from 'react';
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  Calendar,
  ClipboardCheck,
  FileText,
  FolderOpen,
  Megaphone,
  NotebookPen,
  PlayCircle,
  Radio,
  ShieldCheck,
} from 'lucide-react';
import {
  Announcement,
  AppView,
  BRAND_ASSETS,
  Course,
  Enrollment,
  LiveClass,
  StudentProgress,
  TestAttempt,
} from '../types';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatTimestamp, getDiscountPercent } from '../lib/utils';
import { CourseThumbnailFallback, EmptyState } from './UI';

interface Props {
  courses: Course[];
  enrollments: Enrollment[];
  liveClasses: LiveClass[];
  announcements: Announcement[];
  progress: StudentProgress[];
  attempts: TestAttempt[];
  bookmarksCount: number;
  onNavigate: (view: AppView, opts?: { courseId?: string; materialFilter?: string }) => void;
}

export const StudentHome: React.FC<Props> = ({
  courses,
  enrollments,
  liveClasses,
  announcements,
  progress,
  attempts,
  bookmarksCount,
  onNavigate,
}) => {
  const { profile, firebaseUser, isAdmin } = useAuth();
  const firstName = (profile?.displayName || firebaseUser?.displayName || 'Learner').split(' ')[0];

  const featuredCourse = courses.find((c) => c.featured) || courses[0] || null;
  const upcomingLives = liveClasses.filter((c) => c.status === 'live' || c.status === 'scheduled').slice(0, 3);
  const activeEnrollments = enrollments.filter((e) => e.status === 'active');
  const completedLessons = progress.filter((p) => p.completed).length;
  const recentProgress = [...progress].sort(
    (a, b) => (b.updatedAt?.toMillis() || 0) - (a.updatedAt?.toMillis() || 0)
  )[0];
  const avgAccuracy =
    attempts.length > 0
      ? Math.round(
          attempts.reduce((sum, a) => sum + (a.accuracy || 0), 0) / attempts.length
        )
      : 0;

  // Inspired by clean 3x3 mobile quick-access grid layout from reference screenshot
  const quickTiles = [
    { label: 'Live Classes', icon: Radio, color: 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40', onClick: () => onNavigate('live-classes') },
    { label: 'Recorded Courses', icon: PlayCircle, color: 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40', onClick: () => onNavigate('courses') },
    { label: 'Test Series', icon: ClipboardCheck, color: 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40', onClick: () => onNavigate('tests') },
    { label: 'Free Notes', icon: FileText, color: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40', onClick: () => onNavigate('materials', { materialFilter: 'free' }) },
    { label: 'Paid Notes', icon: FolderOpen, color: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40', onClick: () => onNavigate('materials', { materialFilter: 'paid' }) },
    { label: 'E-Books', icon: BookOpen, color: 'text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/40', onClick: () => onNavigate('materials', { materialFilter: 'ebook' }) },
    { label: 'Study Timetable', icon: Calendar, color: 'text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-950/40', onClick: () => onNavigate('live-classes') },
    { label: 'Bookmarks', icon: Bookmark, color: 'text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/40', onClick: () => onNavigate('bookmarks') },
    { label: 'Saved Notes', icon: NotebookPen, color: 'text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800', onClick: () => onNavigate('notes') },
  ];

  return (
    <div className="space-y-8">
      {/* Greeting Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Hello, {firstName}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {activeEnrollments.length > 0
              ? `You are enrolled in ${activeEnrollments.length} course${activeEnrollments.length === 1 ? '' : 's'}. Pick up where you left off.`
              : 'Welcome to EDU MASTER. Explore published courses when available or manage content from the Admin panel.'}
          </p>
        </div>
        {isAdmin && (
          <button
            onClick={() => onNavigate('admin')}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 dark:bg-slate-100 px-4 py-2.5 text-sm font-semibold text-white dark:text-slate-900 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShieldCheck className="h-4 w-4" />
            Open Admin Dashboard
          </button>
        )}
      </div>

      {/* Featured Banner Slot */}
      {featuredCourse ? (
        <div
          onClick={() => onNavigate('course-detail', { courseId: featuredCourse.id })}
          className="group grid grid-cols-1 md:grid-cols-12 overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] cursor-pointer hover:border-[#1D4ED8]/50 transition-colors"
        >
          <div className="md:col-span-5 relative min-h-[190px] bg-slate-100 dark:bg-slate-800">
            {featuredCourse.thumbnailUrl ? (
              <img
                src={featuredCourse.thumbnailUrl}
                alt={featuredCourse.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              <CourseThumbnailFallback title={featuredCourse.title} className="h-full w-full" />
            )}
          </div>
          <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-center">
            <p className="text-xs font-medium text-[#1D4ED8] dark:text-blue-400">
              Featured Course{featuredCourse.category ? ` · ${featuredCourse.category}` : ''}
            </p>
            <h2 className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
              {featuredCourse.title}
            </h2>
            {featuredCourse.shortDescription && (
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 line-clamp-2">
                {featuredCourse.shortDescription}
              </p>
            )}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-baseline gap-2.5 tabular-nums font-mono">
                <span className="text-xl font-bold text-slate-900 dark:text-slate-100">
                  {formatCurrency(featuredCourse.price)}
                </span>
                {featuredCourse.originalPrice > featuredCourse.price && (
                  <>
                    <span className="text-sm text-slate-400 line-through">
                      {formatCurrency(featuredCourse.originalPrice)}
                    </span>
                    <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      {getDiscountPercent(featuredCourse.price, featuredCourse.originalPrice)}% off
                    </span>
                  </>
                )}
              </div>
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1D4ED8] dark:text-blue-400 group-hover:translate-x-0.5 transition-transform">
                View Course
                <ArrowRight className="h-4 w-4" />
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-12 overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31]">
          <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-center">
            <p className="text-xs font-semibold tracking-wider text-[#1D4ED8] dark:text-blue-400">
              Clean Database Ready
            </p>
            <h2 className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
              No Courses Available Yet
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-lg">
              EDU MASTER starts with an empty course catalog. Once an administrator creates and publishes courses, they will appear right here for students to browse and enroll.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                onClick={() => onNavigate('courses')}
                className="rounded-xl bg-[#1D4ED8] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E40AF] transition-colors cursor-pointer"
              >
                Browse Courses
              </button>
              {isAdmin && (
                <button
                  onClick={() => onNavigate('admin')}
                  className="rounded-xl border border-slate-300 dark:border-slate-700 px-5 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Create First Course
                </button>
              )}
            </div>
          </div>
          <div className="md:col-span-5 bg-[#EFF3FA] dark:bg-[#0F172A] flex items-center justify-center p-4">
            <img
              src={BRAND_ASSETS.emptyCatalog}
              alt="Clean course library"
              referrerPolicy="no-referrer"
              className="h-44 w-full max-w-xs rounded-xl object-cover"
            />
          </div>
        </div>
      )}

      {/* 3x3 Quick Access Grid (inspired by reference screenshot 1) */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Quick Access</h2>
        </div>
        <div className="grid grid-cols-3 lg:grid-cols-9 gap-3">
          {quickTiles.map((tile) => {
            const Icon = tile.icon;
            return (
              <button
                key={tile.label}
                onClick={tile.onClick}
                className="flex flex-col items-center justify-center gap-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] px-2 py-4 min-h-[96px] text-center hover:border-[#1D4ED8]/50 hover:shadow-xs active:scale-[0.98] transition-all cursor-pointer"
              >
                <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${tile.color}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 leading-tight">
                  {tile.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Real Learning KPI Strip (zero fake metrics) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">My Courses</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {activeEnrollments.length}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Completed Lessons</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {completedLessons}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Test Accuracy</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {attempts.length > 0 ? `${avgAccuracy}%` : '—'}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Saved Bookmarks</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {bookmarksCount}
          </p>
        </div>
      </section>

      {/* Continue Learning & Upcoming Live */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Continue Learning</h2>
            <button
              onClick={() => onNavigate('my-courses')}
              className="text-xs font-semibold text-[#1D4ED8] dark:text-blue-400 hover:underline cursor-pointer"
            >
              View All
            </button>
          </div>
          {recentProgress ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs text-slate-500 dark:text-slate-400">Last Active Course</p>
                <p className="mt-1 font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {courses.find((c) => c.id === recentProgress.courseId)?.title || 'Enrolled Course'}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  {recentProgress.completed ? 'Completed' : 'In Progress'}
                </p>
              </div>
              <button
                onClick={() => onNavigate('player', { courseId: recentProgress.courseId })}
                className="rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] shrink-0 cursor-pointer"
              >
                Resume
              </button>
            </div>
          ) : (
            <EmptyState
              title="No active lectures yet"
              description="Enroll in a published course to start watching lectures and tracking progress."
              actionLabel="Browse Courses"
              onAction={() => onNavigate('courses')}
            />
          )}
        </section>

        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Upcoming Live Classes</h2>
            <button
              onClick={() => onNavigate('live-classes')}
              className="text-xs font-semibold text-[#1D4ED8] dark:text-blue-400 hover:underline cursor-pointer"
            >
              Schedule
            </button>
          </div>
          {upcomingLives.length > 0 ? (
            <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31]">
              {upcomingLives.map((cls) => (
                <div key={cls.id} className="p-4 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                      {cls.status === 'live' ? 'Live Now' : `${cls.scheduledDate} · ${cls.scheduledTime}`}
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {cls.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{cls.teacherName}</p>
                  </div>
                  <button
                    onClick={() => onNavigate('live-classes')}
                    className="rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
                  >
                    {cls.status === 'live' ? 'Join' : 'Details'}
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title="No live classes scheduled"
              description="When an instructor schedules an upcoming live session, it will appear here."
              icon={<Radio className="h-5 w-5" />}
            />
          )}
        </section>
      </div>

      {/* Announcements */}
      {announcements.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Recent Announcements</h2>
            <button
              onClick={() => onNavigate('announcements')}
              className="text-xs font-semibold text-[#1D4ED8] dark:text-blue-400 hover:underline cursor-pointer"
            >
              See All
            </button>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31]">
            {announcements.slice(0, 3).map((a) => (
              <div key={a.id} className="p-4 flex items-start gap-3">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950/40 text-[#1D4ED8] dark:text-blue-400">
                  <Megaphone className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{a.title}</p>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 line-clamp-2">{a.body}</p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    {formatTimestamp(a.createdAt)} · {a.priority === 'important' ? 'Important' : 'Update'}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
