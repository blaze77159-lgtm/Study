import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Bookmark, BookOpen, CheckCircle2, Clock, Globe, Lock, Search, User } from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { extractFriendlyError, formatCurrency, getDiscountPercent } from '../lib/utils';
import { BRAND_ASSETS, Bookmark as BookmarkItem, Category, Chapter, Course, Enrollment, Subject } from '../types';
import { useAuth } from '../context/AuthContext';
import { CourseThumbnailFallback, EmptyState, Modal, inputCls } from './UI';

interface CatalogProps {
  courses: Course[];
  categories: Category[];
  enrollments: Enrollment[];
  onlyEnrolled?: boolean;
  isAdmin?: boolean;
  onSelectCourse: (courseId: string) => void;
  onOpenAdmin?: () => void;
}

export const CourseCatalog: React.FC<CatalogProps> = ({
  courses,
  categories,
  enrollments,
  onlyEnrolled = false,
  isAdmin = false,
  onSelectCourse,
  onOpenAdmin,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [priceFilter, setPriceFilter] = useState<'all' | 'free' | 'paid'>('all');

  const enrolledIds = useMemo(
    () => new Set(enrollments.filter((e) => e.status === 'active').map((e) => e.courseId)),
    [enrollments]
  );

  const filtered = useMemo(() => {
    return courses.filter((c) => {
      if (onlyEnrolled && !enrolledIds.has(c.id)) return false;
      if (selectedCategory !== 'all' && (c.category || '') !== selectedCategory) return false;
      if (priceFilter === 'free' && c.price > 0) return false;
      if (priceFilter === 'paid' && c.price <= 0) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${c.title} ${c.shortDescription || ''} ${c.teacherName || ''} ${c.category || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [courses, onlyEnrolled, enrolledIds, selectedCategory, priceFilter, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            {onlyEnrolled ? 'My Courses' : 'Browse Courses'}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {onlyEnrolled
              ? 'Courses you have enrolled in appear below.'
              : 'Explore courses created and published by administrators.'}
          </p>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search courses by title, teacher, or category..."
            className={`${inputCls} pl-10`}
          />
        </div>
        <select
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          className={`${inputCls} md:w-52`}
          aria-label="Filter by category"
        >
          <option value="all">All Categories</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.name}>{cat.name}</option>
          ))}
        </select>
        {!onlyEnrolled && (
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800 shrink-0">
            {(['all', 'free', 'paid'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setPriceFilter(tab)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg capitalize transition-colors cursor-pointer ${
                  priceFilter === tab
                    ? 'bg-white dark:bg-[#131C31] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Course List Cards (horizontal style inspired by reference screenshots 2 & 4) */}
      {filtered.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((course) => {
            const discount = getDiscountPercent(course.price, course.originalPrice);
            const isEnrolled = enrolledIds.has(course.id);
            return (
              <button
                key={course.id}
                onClick={() => onSelectCourse(course.id)}
                className="text-left flex flex-row items-stretch gap-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-3.5 hover:border-[#1D4ED8]/50 transition-colors cursor-pointer"
              >
                <div className="w-28 sm:w-36 shrink-0 rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800 aspect-[4/3]">
                  {course.thumbnailUrl ? (
                    <img
                      src={course.thumbnailUrl}
                      alt={course.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <CourseThumbnailFallback title={course.title} className="h-full w-full" />
                  )}
                </div>
                <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 line-clamp-2">
                      {course.title}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
                      {[course.category, course.language, course.teacherName].filter(Boolean).join(' · ') || 'General Course'}
                    </p>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    {isEnrolled ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Enrolled
                      </span>
                    ) : (
                      <div className="flex items-baseline gap-2 font-mono tabular-nums">
                        <span className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                          {formatCurrency(course.price)}
                        </span>
                        {course.originalPrice > course.price && (
                          <>
                            <span className="text-xs text-slate-400 line-through">
                              {formatCurrency(course.originalPrice)}
                            </span>
                            <span className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                              {discount}% off
                            </span>
                          </>
                        )}
                      </div>
                    )}
                    {course.duration && (
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">{course.duration}</span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <EmptyState
          image={BRAND_ASSETS.emptyCatalog}
          title={onlyEnrolled ? 'No Enrolled Courses Yet' : 'No Courses Available Yet'}
          description={
            onlyEnrolled
              ? 'You have not enrolled in any course yet. Browse available courses to get started.'
              : search || selectedCategory !== 'all' || priceFilter !== 'all'
              ? 'No courses match your active filters. Try clearing your search or filters.'
              : 'Administrators can add and publish courses from the Admin Dashboard.'
          }
          actionLabel={isAdmin && !onlyEnrolled ? 'Create Course in Admin' : undefined}
          onAction={isAdmin && !onlyEnrolled ? onOpenAdmin : undefined}
        />
      )}
    </div>
  );
};

interface DetailProps {
  course: Course;
  isEnrolled: boolean;
  bookmarks: BookmarkItem[];
  onBack: () => void;
  onStartLearning: (courseId: string) => void;
  onEnrolled: () => void;
  onRequireAuth: () => void;
  notify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const CourseDetail: React.FC<DetailProps> = ({
  course,
  isEnrolled,
  bookmarks,
  onBack,
  onStartLearning,
  onEnrolled,
  onRequireAuth,
  notify,
}) => {
  const { firebaseUser, profile } = useAuth();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [enrolling, setEnrolling] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [razorpayStatus, setRazorpayStatus] = useState<{ configured: boolean; keyId: string | null } | null>(null);

  const isBookmarked = bookmarks.some((b) => b.itemType === 'course' && b.itemId === course.id);

  useEffect(() => {
    if (!firebaseUser) return;
    let active = true;
    (async () => {
      try {
        const [subSnap, chSnap] = await Promise.all([
          getDocs(query(collection(db, 'subjects'), where('courseId', '==', course.id))),
          getDocs(query(collection(db, 'chapters'), where('courseId', '==', course.id))),
        ]);
        if (!active) return;
        setSubjects(
          subSnap.docs
            .map((d) => ({ id: d.id, ...d.data() } as Subject))
            .sort((a, b) => a.order - b.order)
        );
        setChapters(
          chSnap.docs
            .map((d) => ({ id: d.id, ...d.data() } as Chapter))
            .sort((a, b) => a.order - b.order)
        );
      } catch (err) {
        console.error('Syllabus preview error:', err);
      }
    })();
    return () => {
      active = false;
    };
  }, [course.id, firebaseUser]);

  const toggleBookmark = async () => {
    if (!firebaseUser) {
      onRequireAuth();
      return;
    }
    const id = `${firebaseUser.uid}_course_${course.id}`;
    try {
      if (isBookmarked) {
        await deleteDoc(doc(db, 'bookmarks', id));
        notify('info', 'Removed from bookmarks.');
      } else {
        await setDoc(doc(db, 'bookmarks', id), {
          userId: firebaseUser.uid,
          itemType: 'course',
          itemId: course.id,
          title: course.title,
          courseId: course.id,
          subtitle: course.category || '',
          createdAt: serverTimestamp(),
        });
        notify('success', 'Course bookmarked.');
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `bookmarks/${id}`);
    }
  };

  const handleEnrollFree = async () => {
    if (!firebaseUser) {
      onRequireAuth();
      return;
    }
    setEnrolling(true);
    const enrollmentId = `${course.id}_${firebaseUser.uid}`;
    try {
      await setDoc(doc(db, 'enrollments', enrollmentId), {
        userId: firebaseUser.uid,
        courseId: course.id,
        courseTitle: course.title,
        studentName: profile?.displayName || firebaseUser.displayName || 'Student',
        studentEmail: firebaseUser.email || '',
        source: 'free',
        status: 'active',
        amountPaid: 0,
        enrolledAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      notify('success', `Enrolled in ${course.title}!`);
      onEnrolled();
    } catch (err) {
      notify('error', extractFriendlyError(err));
    } finally {
      setEnrolling(false);
    }
  };

  const handlePaidCheckout = async () => {
    if (!firebaseUser) {
      onRequireAuth();
      return;
    }
    setPaymentModalOpen(true);
    try {
      const res = await fetch('/api/config/status');
      const data = await res.json();
      setRazorpayStatus(data.razorpay || { configured: false, keyId: null });
    } catch {
      setRazorpayStatus({ configured: false, keyId: null });
    }
  };

  const discount = getDiscountPercent(course.price, course.originalPrice);

  return (
    <div className="space-y-6">
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Courses
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31]">
            <div className="aspect-[16/8] w-full bg-slate-100 dark:bg-slate-800">
              {course.thumbnailUrl ? (
                <img
                  src={course.thumbnailUrl}
                  alt={course.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <CourseThumbnailFallback title={course.title} className="h-full w-full" />
              )}
            </div>
            <div className="p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-medium text-[#1D4ED8] dark:text-blue-400">
                  {[course.category, course.language].filter(Boolean).join(' · ') || 'Course'}
                </p>
                <button
                  onClick={toggleBookmark}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#1D4ED8] cursor-pointer"
                >
                  <Bookmark className={`h-4 w-4 ${isBookmarked ? 'fill-current text-[#1D4ED8]' : ''}`} />
                  {isBookmarked ? 'Saved' : 'Save'}
                </button>
              </div>
              <h1 className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
                {course.title}
              </h1>
              {course.shortDescription && (
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {course.shortDescription}
                </p>
              )}

              <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-600 dark:text-slate-400">
                {course.teacherName && (
                  <span className="inline-flex items-center gap-1.5">
                    <User className="h-3.5 w-3.5" />
                    {course.teacherName}
                  </span>
                )}
                {course.duration && (
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" />
                    {course.duration}
                  </span>
                )}
                {course.language && (
                  <span className="inline-flex items-center gap-1.5">
                    <Globe className="h-3.5 w-3.5" />
                    {course.language}
                  </span>
                )}
                {course.startDate && <span>Starts {course.startDate}</span>}
              </div>

              {course.fullDescription && (
                <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-800">
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">About This Course</h2>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 whitespace-pre-line leading-relaxed">
                    {course.fullDescription}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Syllabus Preview */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-6">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-4">Course Structure</h2>
            {subjects.length > 0 ? (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {subjects.map((sub, i) => {
                  const subChapters = chapters.filter((ch) => ch.subjectId === sub.id);
                  return (
                    <div key={sub.id} className="py-3.5 first:pt-0 last:pb-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {i + 1}. {sub.title}
                      </p>
                      {subChapters.length > 0 ? (
                        <ul className="mt-2 space-y-1 pl-4 text-xs text-slate-600 dark:text-slate-400">
                          {subChapters.map((ch) => (
                            <li key={ch.id} className="flex items-center gap-2">
                              <BookOpen className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                              {ch.title}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-1 pl-4 text-xs text-slate-400">Chapters will appear here once added.</p>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {firebaseUser
                  ? 'No subjects or chapters added to this course yet.'
                  : 'Sign in to view full course structure.'}
              </p>
            )}
          </div>
        </div>

        {/* Sticky Purchase / Enroll card */}
        <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-6 lg:sticky lg:top-20">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Course Fee</p>
          <div className="mt-1 flex items-baseline gap-2.5 font-mono tabular-nums">
            <span className="text-3xl font-bold text-slate-900 dark:text-slate-100">
              {formatCurrency(course.price)}
            </span>
            {course.originalPrice > course.price && (
              <span className="text-sm text-slate-400 line-through">
                {formatCurrency(course.originalPrice)}
              </span>
            )}
          </div>
          {discount > 0 && (
            <p className="mt-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              Save {discount}% off original price
            </p>
          )}

          <div className="mt-6 space-y-3">
            {isEnrolled ? (
              <button
                onClick={() => onStartLearning(course.id)}
                className="w-full rounded-xl bg-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white hover:bg-[#1E40AF] transition-colors cursor-pointer"
              >
                Open Course Player
              </button>
            ) : course.price <= 0 ? (
              <button
                onClick={handleEnrollFree}
                disabled={enrolling}
                className="w-full rounded-xl bg-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white hover:bg-[#1E40AF] transition-colors cursor-pointer disabled:opacity-60"
              >
                {enrolling ? 'Enrolling...' : 'Enroll for Free'}
              </button>
            ) : (
              <button
                onClick={handlePaidCheckout}
                className="w-full rounded-xl bg-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white hover:bg-[#1E40AF] transition-colors cursor-pointer"
              >
                Proceed to Checkout
              </button>
            )}
          </div>

          <p className="mt-4 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5 shrink-0" />
            Protected enrollment verified via Firebase rules.
          </p>
        </div>
      </div>

      <Modal open={paymentModalOpen} onClose={() => setPaymentModalOpen(false)} title="Razorpay Checkout Status">
        {razorpayStatus === null ? (
          <p className="text-sm text-slate-600 dark:text-slate-300">Checking server payment gateway configuration...</p>
        ) : razorpayStatus.configured ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-700 dark:text-slate-300">
              Razorpay server keys are configured. You can create a verified order for <strong>{course.title}</strong> ({formatCurrency(course.price)}).
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Server endpoints ready: <span className="font-mono">/api/payments/razorpay/create-order</span>, <span className="font-mono">/verify</span>, and <span className="font-mono">/webhook</span>.
            </p>
          </div>
        ) : (
          <div className="space-y-3 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            <p className="font-semibold text-slate-900 dark:text-slate-100">
              Payment Gateway Not Configured Yet
            </p>
            <p>
              To accept paid enrollments securely, configure these server-side environment secrets in Settings → Secrets:
            </p>
            <ul className="list-disc pl-5 text-xs font-mono space-y-1 text-slate-600 dark:text-slate-400">
              <li>RAZORPAY_KEY_ID</li>
              <li>RAZORPAY_KEY_SECRET</li>
              <li>RAZORPAY_WEBHOOK_SECRET</li>
            </ul>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Paid access is never unlocked from frontend-only state. Administrators can also manually enroll students from the Admin Dashboard.
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
};
