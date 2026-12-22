import React, { useState } from 'react';
import { Camera, Download, LogOut, Moon, Sun } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { firebaseProjectInfo } from '../lib/firebase';
import { uploadFileToStorage } from '../lib/storage';
import { extractFriendlyError, formatTimestamp, isSafeHttpUrl } from '../lib/utils';
import { APP_IDENTITY, AppSettings, BRAND_ASSETS, Enrollment, StudentProgress, TestAttempt } from '../types';
import { FieldLabel, PWAInstallButton, inputCls } from './UI';

export const StudentProfileView: React.FC<{
  enrollments: Enrollment[];
  progress: StudentProgress[];
  attempts: TestAttempt[];
  notify: (type: 'success' | 'error' | 'info', text: string) => void;
}> = ({ enrollments, progress, attempts, notify }) => {
  const { firebaseUser, profile, isAdmin, updateUserProfile, logout } = useAuth();
  const [name, setName] = useState(profile?.displayName || firebaseUser?.displayName || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateUserProfile({ displayName: name, phone });
      notify('success', 'Profile updated.');
    } catch (err) {
      notify('error', extractFriendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !firebaseUser) return;
    setUploading(true);
    try {
      const url = await uploadFileToStorage('avatars', firebaseUser.uid, file);
      await updateUserProfile({ photoURL: url });
      notify('success', 'Profile photo updated.');
    } catch (err) {
      notify('error', extractFriendlyError(err));
    } finally {
      setUploading(false);
    }
  };

  const completed = progress.filter((p) => p.completed).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">My Profile</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Account details, learning statistics, and test history.
          </p>
        </div>
        <button
          onClick={logout}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-6 space-y-5">
          <div className="flex items-center gap-4">
            <div className="relative h-16 w-16 rounded-2xl overflow-hidden bg-blue-100 dark:bg-blue-950/60 shrink-0 flex items-center justify-center text-xl font-bold text-[#1D4ED8] dark:text-blue-300">
              {profile?.photoURL && isSafeHttpUrl(profile.photoURL) ? (
                <img src={profile.photoURL} alt="Profile" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
              ) : (
                (profile?.displayName || 'S').charAt(0).toUpperCase()
              )}
              <label className="absolute inset-0 bg-black/40 opacity-0 hover:opacity-100 flex items-center justify-center text-white cursor-pointer transition-opacity">
                <Camera className="h-5 w-5" />
                <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" disabled={uploading} />
              </label>
            </div>
            <div className="min-w-0">
              <p className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                {profile?.displayName || firebaseUser?.displayName}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{firebaseUser?.email}</p>
              <p className="mt-1 text-xs font-medium text-[#1D4ED8] dark:text-blue-400">
                {isAdmin ? 'Administrator' : 'Student'} · Joined {formatTimestamp(profile?.createdAt)}
              </p>
            </div>
          </div>

          <form onSubmit={handleSave} className="space-y-4 pt-3 border-t border-slate-200 dark:border-slate-800">
            <div>
              <FieldLabel htmlFor="prof-name">Full Name</FieldLabel>
              <input id="prof-name" value={name} onChange={(e) => setName(e.target.value)} required className={inputCls} />
            </div>
            <div>
              <FieldLabel htmlFor="prof-phone">Phone Number</FieldLabel>
              <input id="prof-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 ..." className={inputCls} />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#1D4ED8] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E40AF] cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 space-y-5">
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Enrolled</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {enrollments.filter((e) => e.status === 'active').length}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Completed</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {completed}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Tests Taken</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {attempts.length}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-3">Test History</h2>
            {attempts.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">You have not submitted any tests yet.</p>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {attempts.map((a) => (
                  <div key={a.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <span className="font-medium text-slate-900 dark:text-slate-100 truncate">{a.testTitle}</span>
                    <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400 shrink-0">
                      {a.status === 'submitted' ? `Submitted · ${a.totalMarks} marks` : 'In Progress'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const SettingsView: React.FC<{ settings: AppSettings | null }> = ({ settings }) => {
  const { theme, toggleTheme } = useTheme();
  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">App Settings</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Display theme, app installation, and platform info.</p>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] divide-y divide-slate-200 dark:divide-slate-800">
        <div className="p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Appearance</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Switch between Light and Dark mode.</p>
          </div>
          <button
            onClick={toggleTheme}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
          </button>
        </div>

        <div className="p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Install EDU MASTER</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Responsive Web App / PWA prepared for future Android Capacitor packaging.
            </p>
          </div>
          <PWAInstallButton />
        </div>

        <div className="p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Android Studio Project Export</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Download the complete EDU MASTER source code, <span className="font-mono">SRC/</span> bundle, and buildable Capacitor Android project as a ZIP archive.
            </p>
          </div>
          <a
            href="/api/export/android-project.zip"
            download="EDU-MASTER-Android-Project.zip"
            className="inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" />
            Download ZIP
          </a>
        </div>

        <div className="p-5 space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2">Backend & Packaging Info</p>
          <p>Firebase Project: <span className="font-mono">{firebaseProjectInfo.projectId}</span></p>
          <p>Firestore Database: <span className="font-mono">{firebaseProjectInfo.databaseId}</span></p>
          <p>Android Package ID (Capacitor): <span className="font-mono">{APP_IDENTITY.packageName}</span></p>
          <p>Platform Name: {settings?.appName || APP_IDENTITY.name}</p>
        </div>
      </div>
    </div>
  );
};

export const AboutView: React.FC<{ settings: AppSettings | null }> = ({ settings }) => (
  <div className="space-y-6 max-w-3xl">
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-8">
      <div className="flex items-center gap-4">
        <img
          src={BRAND_ASSETS.icon}
          alt="EDU MASTER"
          referrerPolicy="no-referrer"
          className="h-16 w-16 rounded-2xl object-cover shadow-sm"
        />
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            {settings?.appName || APP_IDENTITY.name}
          </h1>
          <p className="text-xs font-semibold tracking-widest text-[#1D4ED8] dark:text-blue-400">
            {settings?.tagline || APP_IDENTITY.tagline}
          </p>
        </div>
      </div>

      <p className="mt-6 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
        EDU MASTER is a scalable, Firebase-powered educational platform designed for structured video courses, live class scheduling, downloadable study materials, timed examinations, and full administrator content management.
      </p>

      <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">Developer</p>
          <p className="font-bold text-slate-900 dark:text-slate-100">{APP_IDENTITY.developer}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{APP_IDENTITY.developerCredit}</p>
        </div>
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">Android Package Name</p>
          <p className="font-mono font-semibold text-slate-900 dark:text-slate-100">{APP_IDENTITY.packageName}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Web / PWA (Capacitor-ready)</p>
        </div>
      </div>
    </div>
  </div>
);

export const StaticInfoView: React.FC<{
  kind: 'contact' | 'help' | 'privacy' | 'terms';
  settings: AppSettings | null;
}> = ({ kind, settings }) => {
  const content: Record<string, { title: string; body: string[] }> = {
    contact: {
      title: 'Contact Us',
      body: [
        `For student support, enrollment assistance, or technical questions regarding ${APP_IDENTITY.name}, reach out using the official channels configured by the administrator.`,
        `Support Email: ${settings?.supportEmail || 'Configure in Admin → App Settings'}`,
        `Support Phone: ${settings?.supportPhone || 'Configure in Admin → App Settings'}`,
        settings?.websiteUrl ? `Website: ${settings.websiteUrl}` : '',
        settings?.telegramUrl ? `Telegram: ${settings.telegramUrl}` : '',
        settings?.youtubeUrl ? `YouTube: ${settings.youtubeUrl}` : '',
      ].filter(Boolean),
    },
    help: {
      title: 'Help & Support',
      body: [
        'Enrollment: Browse published courses and enroll in free courses immediately. Paid courses require server-side Razorpay configuration or manual administrator enrollment.',
        'Video Lectures: Progress and completed lecture status sync to Firebase automatically so you can continue learning across devices.',
        'Online Exams: Test answer keys stay protected until your attempt is submitted. After submission, review your score, accuracy breakdown, and explanations.',
        'Admin Access: Administrator permissions are strictly verified via Firebase authentication and server-backed security rules.',
      ],
    },
    privacy: {
      title: 'Privacy Policy',
      body: [
        `${APP_IDENTITY.name} (${APP_IDENTITY.developerCredit}) uses Firebase Authentication and Cloud Firestore to store user account details, course enrollments, learning progress, bookmarks, personal notes, and test attempts.`,
        'Personal details such as email address and phone number are strictly restricted to the owning user account and authorized administrators via Firestore Security Rules.',
        'We do not sell personal student information to third parties.',
      ],
    },
    terms: {
      title: 'Terms & Conditions',
      body: [
        `By accessing ${APP_IDENTITY.name}, you agree to use courses, lectures, live class links, and study materials solely for authorized personal learning.`,
        'Unauthorized redistribution of paid or enrollment-restricted content is prohibited. Administrators reserve the right to manage course access and suspend accounts violating platform policies.',
        'All payments and refunds are processed only after verified backend confirmation when Razorpay credentials are active.',
      ],
    },
  };

  const docData = content[kind];
  return (
    <div className="max-w-3xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-7 space-y-4">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">{docData.title}</h1>
      {docData.body.map((p, i) => (
        <p key={i} className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {p}
        </p>
      ))}
    </div>
  );
};
