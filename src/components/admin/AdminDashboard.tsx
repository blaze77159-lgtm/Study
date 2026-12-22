import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Bell,
  BookOpen,
  CreditCard,
  Download,
  FileText,
  FolderTree,
  Layers,
  LayoutDashboard,
  ListChecks,
  Megaphone,
  Menu,
  Radio,
  Settings,
  Tag,
  Trash2,
  UserCheck,
  Users,
  Video,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { exportCsv, extractFriendlyError, formatCurrency, formatTimestamp, truncate } from '../../lib/utils';
import {
  APP_IDENTITY,
  AdminSection,
  Announcement,
  AppSettings,
  Category,
  Chapter,
  Course,
  Enrollment,
  ExamTest,
  Lecture,
  LiveClass,
  PaymentRecord,
  StudyMaterial,
  Subject,
  TestAttempt,
  Topic,
  UserProfile,
} from '../../types';
import { BrandLogo, ConfirmDialog, EmptyState, FieldLabel, LoadingSpinner, inputCls } from '../UI';
import { AdminCategoriesManager, AdminCoursesManager, AdminStructureManager } from './AdminCoursesModule';
import {
  AdminAnnouncementsManager,
  AdminLiveClassesManager,
  AdminMaterialsManager,
  AdminNotificationsSender,
  AdminTestsManager,
} from './AdminContentOpsModule';

const NAV_ITEMS: { id: AdminSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'courses', label: 'Manage Courses', icon: BookOpen },
  { id: 'categories', label: 'Course Categories', icon: Tag },
  { id: 'subjects', label: 'Subjects', icon: Layers },
  { id: 'chapters', label: 'Chapters', icon: FolderTree },
  { id: 'topics', label: 'Topics', icon: ListChecks },
  { id: 'lectures', label: 'Lectures', icon: Video },
  { id: 'students', label: 'Students', icon: Users },
  { id: 'enrollments', label: 'Enrollments', icon: UserCheck },
  { id: 'tests', label: 'Tests', icon: ListChecks },
  { id: 'materials', label: 'Study Materials', icon: FileText },
  { id: 'live-classes', label: 'Live Classes', icon: Radio },
  { id: 'announcements', label: 'Announcements', icon: Megaphone },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'payments', label: 'Payments', icon: CreditCard },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'settings', label: 'App Settings', icon: Settings },
];

export const AdminDashboard: React.FC<{
  settings: AppSettings | null;
  onExit: () => void;
  onSettingsUpdated: () => void;
  notify: (type: 'success' | 'error' | 'info', text: string) => void;
}> = ({ settings, onExit, onSettingsUpdated, notify }) => {
  const [section, setSection] = useState<AdminSection>('dashboard');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const [courses, setCourses] = useState<Course[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [lectures, setLectures] = useState<Lecture[]>([]);
  const [students, setStudents] = useState<UserProfile[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [tests, setTests] = useState<ExamTest[]>([]);
  const [attempts, setAttempts] = useState<TestAttempt[]>([]);
  const [materials, setMaterials] = useState<StudyMaterial[]>([]);
  const [liveClasses, setLiveClasses] = useState<LiveClass[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [rzpStatus, setRzpStatus] = useState<{ configured: boolean; webhookConfigured: boolean } | null>(null);

  // Enrollments form state
  const [enrollUserId, setEnrollUserId] = useState('');
  const [enrollCourseId, setEnrollCourseId] = useState('');
  const [studentSearch, setStudentSearch] = useState('');
  const [revokeTarget, setRevokeTarget] = useState<Enrollment | null>(null);

  // App Settings form
  const [settingsForm, setSettingsForm] = useState({
    appName: settings?.appName || APP_IDENTITY.name,
    tagline: settings?.tagline || APP_IDENTITY.tagline,
    developerName: settings?.developerName || APP_IDENTITY.developer,
    supportEmail: settings?.supportEmail || '',
    supportPhone: settings?.supportPhone || '',
    websiteUrl: settings?.websiteUrl || '',
    youtubeUrl: settings?.youtubeUrl || '',
    telegramUrl: settings?.telegramUrl || '',
    instagramUrl: settings?.instagramUrl || '',
    maintenanceMode: Boolean(settings?.maintenanceMode),
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [cS, catS, subS, chS, topS, lecS, uS, eS, tS, attS, mS, lS, aS, pS] = await Promise.all([
        getDocs(collection(db, 'courses')),
        getDocs(collection(db, 'categories')),
        getDocs(collection(db, 'subjects')),
        getDocs(collection(db, 'chapters')),
        getDocs(collection(db, 'topics')),
        getDocs(collection(db, 'lectures')),
        getDocs(collection(db, 'users')),
        getDocs(collection(db, 'enrollments')),
        getDocs(collection(db, 'tests')),
        getDocs(collection(db, 'testAttempts')),
        getDocs(collection(db, 'studyMaterials')),
        getDocs(collection(db, 'liveClasses')),
        getDocs(collection(db, 'announcements')),
        getDocs(collection(db, 'payments')),
      ]);
      setCourses(cS.docs.map((d) => ({ id: d.id, ...d.data() } as Course)));
      setCategories(catS.docs.map((d) => ({ id: d.id, ...d.data() } as Category)).sort((a, b) => a.order - b.order));
      setSubjects(subS.docs.map((d) => ({ id: d.id, ...d.data() } as Subject)));
      setChapters(chS.docs.map((d) => ({ id: d.id, ...d.data() } as Chapter)));
      setTopics(topS.docs.map((d) => ({ id: d.id, ...d.data() } as Topic)));
      setLectures(lecS.docs.map((d) => ({ id: d.id, ...d.data() } as Lecture)));
      setStudents(uS.docs.map((d) => d.data() as UserProfile));
      setEnrollments(eS.docs.map((d) => ({ id: d.id, ...d.data() } as Enrollment)));
      setTests(tS.docs.map((d) => ({ id: d.id, ...d.data() } as ExamTest)));
      setAttempts(attS.docs.map((d) => ({ id: d.id, ...d.data() } as TestAttempt)));
      setMaterials(mS.docs.map((d) => ({ id: d.id, ...d.data() } as StudyMaterial)));
      setLiveClasses(lS.docs.map((d) => ({ id: d.id, ...d.data() } as LiveClass)));
      setAnnouncements(aS.docs.map((d) => ({ id: d.id, ...d.data() } as Announcement)));
      setPayments(pS.docs.map((d) => ({ id: d.id, ...d.data() } as PaymentRecord)));
    } catch (err) {
      notify('error', extractFriendlyError(err));
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void loadAll();
    fetch('/api/config/status')
      .then((r) => r.json())
      .then((d) => setRzpStatus(d.razorpay || { configured: false, webhookConfigured: false }))
      .catch(() => setRzpStatus({ configured: false, webhookConfigured: false }));
  }, [loadAll]);

  const handleManualEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    const user = students.find((s) => s.uid === enrollUserId);
    const course = courses.find((c) => c.id === enrollCourseId);
    if (!user || !course) return;
    const id = `${course.id}_${user.uid}`;
    try {
      await setDoc(doc(db, 'enrollments', id), {
        userId: user.uid,
        courseId: course.id,
        courseTitle: course.title,
        studentName: user.displayName,
        studentEmail: user.email,
        source: 'admin',
        status: 'active',
        amountPaid: 0,
        enrolledAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      notify('success', `Granted ${user.displayName} access to ${course.title}.`);
      setEnrollUserId('');
      setEnrollCourseId('');
      void loadAll();
    } catch (err) {
      notify('error', extractFriendlyError(err));
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await setDoc(doc(db, 'appSettings', 'general'), {
        appName: truncate(settingsForm.appName, 80),
        tagline: truncate(settingsForm.tagline, 120),
        developerName: truncate(settingsForm.developerName, 80),
        supportEmail: truncate(settingsForm.supportEmail, 200),
        supportPhone: truncate(settingsForm.supportPhone, 30),
        websiteUrl: settingsForm.websiteUrl.trim().slice(0, 300),
        youtubeUrl: settingsForm.youtubeUrl.trim().slice(0, 300),
        telegramUrl: settingsForm.telegramUrl.trim().slice(0, 300),
        instagramUrl: settingsForm.instagramUrl.trim().slice(0, 300),
        maintenanceMode: settingsForm.maintenanceMode,
        updatedAt: serverTimestamp(),
      });
      notify('success', 'App settings saved.');
      onSettingsUpdated();
    } catch (err) {
      notify('error', extractFriendlyError(err));
    }
  };

  const overviewChart = [
    { label: 'Students', count: students.length },
    { label: 'Courses', count: courses.length },
    { label: 'Lectures', count: lectures.length },
    { label: 'Tests', count: tests.length },
    { label: 'Materials', count: materials.length },
    { label: 'Enrollments', count: enrollments.filter((e) => e.status === 'active').length },
  ];

  const publishedCourses = courses.filter((c) => c.status === 'published').length;
  const filteredStudents = students.filter((s) =>
    `${s.displayName} ${s.email} ${s.phone || ''}`.toLowerCase().includes(studentSearch.toLowerCase())
  );

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <BrandLogo size="sm" />
        <button onClick={() => setDrawerOpen(false)} className="lg:hidden p-1.5 text-slate-500"><X className="h-5 w-5" /></button>
      </div>
      <div className="px-3 py-3 border-b border-slate-200 dark:border-slate-800">
        <button
          onClick={onExit}
          className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Student App
        </button>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              onClick={() => { setSection(item.id); setDrawerOpen(false); }}
              className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-[#1D4ED8] text-white font-semibold'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F6F8FC] dark:bg-[#0B1120] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 max-w-[82vw] bg-white dark:bg-[#131C31] h-full shadow-2xl">{sidebarContent}</div>
          <div className="flex-1 bg-black/50" onClick={() => setDrawerOpen(false)} />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-14 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-[#131C31]/90 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button onClick={() => setDrawerOpen(true)} className="lg:hidden p-2 -ml-2 text-slate-600 dark:text-slate-300"><Menu className="h-5 w-5" /></button>
            <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
              Admin Console · {NAV_ITEMS.find((n) => n.id === section)?.label}
            </p>
          </div>
          <button
            onClick={() => void loadAll()}
            className="text-xs font-semibold text-[#1D4ED8] dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Refresh Data
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          {loading ? (
            <LoadingSpinner label="Loading admin console..." />
          ) : section === 'dashboard' ? (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Admin Overview</h1>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                  Live counts from Cloud Firestore. No placeholder or mock statistics.
                </p>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                {[
                  { label: 'Total Students', val: students.length },
                  { label: 'Total Courses', val: courses.length },
                  { label: 'Published Courses', val: publishedCourses },
                  { label: 'Total Lectures', val: lectures.length },
                  { label: 'Total Tests', val: tests.length },
                  { label: 'Study Materials', val: materials.length },
                ].map((k) => (
                  <div key={k.label} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{k.label}</p>
                    <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">{k.val}</p>
                  </div>
                ))}
              </div>
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-6">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-4">Platform Content Snapshot</h2>
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={overviewChart}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                      <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#1D4ED8" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          ) : section === 'courses' ? (
            <AdminCoursesManager courses={courses} categories={categories} onRefresh={loadAll} notify={notify} />
          ) : section === 'categories' ? (
            <AdminCategoriesManager categories={categories} onRefresh={loadAll} notify={notify} />
          ) : section === 'subjects' || section === 'chapters' || section === 'topics' || section === 'lectures' ? (
            <AdminStructureManager
              mode={section}
              courses={courses}
              subjects={subjects}
              chapters={chapters}
              topics={topics}
              lectures={lectures}
              onRefresh={loadAll}
              notify={notify}
            />
          ) : section === 'students' ? (
            <div className="space-y-5">
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Students ({students.length})</h2>
              <input value={studentSearch} onChange={(e) => setStudentSearch(e.target.value)} placeholder="Search by name, email, or phone..." className={`${inputCls} max-w-md`} />
              <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Name</th>
                      <th className="px-4 py-3">Email</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3">Enrolled</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredStudents.map((s) => (
                      <tr key={s.uid}>
                        <td className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100">{s.displayName}</td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-400">{s.email}</td>
                        <td className="px-4 py-3 capitalize">{s.role}</td>
                        <td className="px-4 py-3 font-mono tabular-nums">{enrollments.filter((e) => e.userId === s.uid && e.status === 'active').length}</td>
                        <td className="px-4 py-3">
                          <select
                            value={s.status}
                            onChange={async (e) => {
                              await updateDoc(doc(db, 'users', s.uid), { status: e.target.value, updatedAt: serverTimestamp() });
                              notify('info', 'Account status updated.');
                              void loadAll();
                            }}
                            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2 py-1"
                          >
                            <option value="active">Active</option>
                            <option value="suspended">Suspended</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : section === 'enrollments' ? (
            <div className="space-y-5">
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Enrollments</h2>
              <form onSubmit={handleManualEnroll} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 grid grid-cols-1 sm:grid-cols-12 gap-3">
                <select value={enrollUserId} onChange={(e) => setEnrollUserId(e.target.value)} required className={`${inputCls} sm:col-span-5`}>
                  <option value="">Select student...</option>
                  {students.map((s) => <option key={s.uid} value={s.uid}>{s.displayName} ({s.email})</option>)}
                </select>
                <select value={enrollCourseId} onChange={(e) => setEnrollCourseId(e.target.value)} required className={`${inputCls} sm:col-span-5`}>
                  <option value="">Select course...</option>
                  {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                </select>
                <button type="submit" className="rounded-xl bg-[#1D4ED8] px-4 py-2.5 text-xs font-semibold text-white sm:col-span-2 cursor-pointer">Enroll</button>
              </form>
              {enrollments.length === 0 ? (
                <EmptyState title="No Enrollments Yet" description="Student enrollments appear here automatically or when granted manually." />
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31]">
                  {enrollments.map((en) => (
                    <div key={en.id} className="p-4 flex items-center justify-between gap-3 text-xs">
                      <div>
                        <p className="font-semibold text-sm text-slate-900 dark:text-slate-100">{en.courseTitle}</p>
                        <p className="text-slate-500">{en.studentName || en.userId} · {en.source} · {en.status} · {formatTimestamp(en.enrolledAt)}</p>
                      </div>
                      <button onClick={() => setRevokeTarget(en)} className="p-2 text-slate-400 hover:text-red-600 cursor-pointer"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  ))}
                </div>
              )}
              <ConfirmDialog
                open={!!revokeTarget}
                title="Remove Enrollment?"
                message={`Remove access to "${revokeTarget?.courseTitle}" for ${revokeTarget?.studentName || 'this student'}?`}
                confirmLabel="Remove Access"
                onCancel={() => setRevokeTarget(null)}
                onConfirm={async () => {
                  if (!revokeTarget) return;
                  await deleteDoc(doc(db, 'enrollments', revokeTarget.id));
                  setRevokeTarget(null);
                  notify('info', 'Enrollment removed.');
                  void loadAll();
                }}
              />
            </div>
          ) : section === 'tests' ? (
            <AdminTestsManager tests={tests} courses={courses} onRefresh={loadAll} notify={notify} />
          ) : section === 'materials' ? (
            <AdminMaterialsManager materials={materials} courses={courses} onRefresh={loadAll} notify={notify} />
          ) : section === 'live-classes' ? (
            <AdminLiveClassesManager liveClasses={liveClasses} courses={courses} onRefresh={loadAll} notify={notify} />
          ) : section === 'announcements' ? (
            <AdminAnnouncementsManager announcements={announcements} onRefresh={loadAll} notify={notify} />
          ) : section === 'notifications' ? (
            <AdminNotificationsSender students={students} notify={notify} />
          ) : section === 'payments' ? (
            <div className="space-y-5">
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Payments (Razorpay)</h2>
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-2 text-sm">
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  Gateway Status: {rzpStatus?.configured ? 'Configured on Server' : 'Configuration Required'}
                </p>
                {!rzpStatus?.configured && (
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    Add <span className="font-mono">RAZORPAY_KEY_ID</span>, <span className="font-mono">RAZORPAY_KEY_SECRET</span>, and <span className="font-mono">RAZORPAY_WEBHOOK_SECRET</span> in Settings → Secrets. Paid transactions are strictly verified server-side.
                  </p>
                )}
              </div>
              {payments.length === 0 ? (
                <EmptyState title="No Transactions Recorded" description="Verified payments will appear here." />
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31]">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                      <tr><th className="px-4 py-3">Course</th><th className="px-4 py-3">Order</th><th className="px-4 py-3 text-right">Amount</th><th className="px-4 py-3">Status</th></tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {payments.map((p) => (
                        <tr key={p.id}>
                          <td className="px-4 py-3 font-medium">{p.courseTitle || p.courseId}</td>
                          <td className="px-4 py-3 font-mono">{p.orderId || '—'}</td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">{formatCurrency(p.amount, p.currency)}</td>
                          <td className="px-4 py-3 capitalize">{p.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : section === 'reports' ? (
            <div className="space-y-5">
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Reports & Exports</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {[
                  {
                    label: 'Export Courses CSV',
                    count: courses.length,
                    fn: () => exportCsv('edumaster_courses.csv', ['ID', 'Title', 'Teacher', 'Price', 'Status'], courses.map((c) => [c.id, c.title, c.teacherName || '', c.price, c.status])),
                  },
                  {
                    label: 'Export Students CSV',
                    count: students.length,
                    fn: () => exportCsv('edumaster_students.csv', ['UID', 'Name', 'Email', 'Role', 'Status'], students.map((s) => [s.uid, s.displayName, s.email, s.role, s.status])),
                  },
                  {
                    label: 'Export Test Attempts CSV',
                    count: attempts.length,
                    fn: () => exportCsv('edumaster_attempts.csv', ['AttemptID', 'Test', 'Student', 'Status', 'TotalMarks'], attempts.map((a) => [a.id, a.testTitle, a.studentName || a.userId, a.status, a.totalMarks])),
                  },
                ].map((r) => (
                  <div key={r.label} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 flex items-center justify-between">
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{r.label}</p>
                      <p className="text-xs font-mono tabular-nums text-slate-500 mt-1">{r.count} records</p>
                    </div>
                    <button onClick={r.fn} className="rounded-xl bg-[#1D4ED8] p-2.5 text-white hover:bg-[#1E40AF] cursor-pointer" aria-label={r.label}>
                      <Download className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-5 max-w-2xl">
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">App Settings</h2>
              <form onSubmit={handleSaveSettings} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div><FieldLabel>Application Name</FieldLabel><input value={settingsForm.appName} onChange={(e) => setSettingsForm({ ...settingsForm, appName: e.target.value })} className={inputCls} /></div>
                  <div><FieldLabel>Tagline</FieldLabel><input value={settingsForm.tagline} onChange={(e) => setSettingsForm({ ...settingsForm, tagline: e.target.value })} className={inputCls} /></div>
                  <div><FieldLabel>Developer Name</FieldLabel><input value={settingsForm.developerName} onChange={(e) => setSettingsForm({ ...settingsForm, developerName: e.target.value })} className={inputCls} /></div>
                  <div><FieldLabel>Support Email</FieldLabel><input value={settingsForm.supportEmail} onChange={(e) => setSettingsForm({ ...settingsForm, supportEmail: e.target.value })} className={inputCls} /></div>
                  <div><FieldLabel>Support Phone</FieldLabel><input value={settingsForm.supportPhone} onChange={(e) => setSettingsForm({ ...settingsForm, supportPhone: e.target.value })} className={inputCls} /></div>
                  <div><FieldLabel>Website URL</FieldLabel><input value={settingsForm.websiteUrl} onChange={(e) => setSettingsForm({ ...settingsForm, websiteUrl: e.target.value })} className={inputCls} /></div>
                  <div><FieldLabel>YouTube URL</FieldLabel><input value={settingsForm.youtubeUrl} onChange={(e) => setSettingsForm({ ...settingsForm, youtubeUrl: e.target.value })} className={inputCls} /></div>
                  <div><FieldLabel>Telegram URL</FieldLabel><input value={settingsForm.telegramUrl} onChange={(e) => setSettingsForm({ ...settingsForm, telegramUrl: e.target.value })} className={inputCls} /></div>
                </div>
                <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input type="checkbox" checked={settingsForm.maintenanceMode} onChange={(e) => setSettingsForm({ ...settingsForm, maintenanceMode: e.target.checked })} className="h-4 w-4 accent-[#1D4ED8]" />
                  Enable Maintenance Mode
                </label>
                <button type="submit" className="rounded-xl bg-[#1D4ED8] px-5 py-2.5 text-sm font-semibold text-white cursor-pointer">Save Settings</button>
              </form>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
