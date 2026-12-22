import React, { useMemo, useState } from 'react';
import {
  Bell,
  Bookmark,
  Calendar,
  CheckCheck,
  ExternalLink,
  FileText,
  Megaphone,
  NotebookPen,
  Radio,
  Search,
  Trash2,
} from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatTimestamp, isSafeHttpUrl, makeId, truncate } from '../lib/utils';
import {
  Announcement,
  Bookmark as BookmarkItem,
  LiveClass,
  NotificationItem,
  PersonalNote,
  StudyMaterial,
} from '../types';
import { useAuth } from '../context/AuthContext';
import { EmptyState, inputCls } from './UI';

export const StudyMaterialsView: React.FC<{
  materials: StudyMaterial[];
  bookmarks: BookmarkItem[];
  initialFilter?: string;
  isAdmin: boolean;
  onOpenAdmin?: () => void;
  notify: (type: 'success' | 'error' | 'info', text: string) => void;
}> = ({ materials, bookmarks, initialFilter = 'all', isAdmin, onOpenAdmin, notify }) => {
  const { firebaseUser } = useAuth();
  const [filter, setFilter] = useState(initialFilter);
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    return materials.filter((m) => {
      if (filter === 'free' && !m.isFree) return false;
      if (filter === 'paid' && m.isFree) return false;
      if (['note', 'ebook', 'assignment', 'worksheet', 'pyq'].includes(filter) && m.materialType !== filter)
        return false;
      if (search.trim()) {
        const hay = `${m.title} ${m.description || ''} ${m.materialType}`.toLowerCase();
        if (!hay.includes(search.toLowerCase())) return false;
      }
      return true;
    });
  }, [materials, filter, search]);

  const toggleBookmark = async (m: StudyMaterial) => {
    if (!firebaseUser) return;
    const id = `${firebaseUser.uid}_material_${m.id}`;
    const exists = bookmarks.some((b) => b.itemType === 'material' && b.itemId === m.id);
    try {
      if (exists) {
        await deleteDoc(doc(db, 'bookmarks', id));
        notify('info', 'Removed bookmark.');
      } else {
        await setDoc(doc(db, 'bookmarks', id), {
          userId: firebaseUser.uid,
          itemType: 'material',
          itemId: m.id,
          title: m.title,
          courseId: m.courseId || '',
          subtitle: m.materialType,
          createdAt: serverTimestamp(),
        });
        notify('success', 'Material bookmarked.');
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `bookmarks/${id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Study Materials & PDFs</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Notes, e-books, worksheets, assignments, and previous year questions uploaded by your instructors.
        </p>
      </div>

      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search PDFs, notes, worksheets..."
            className={`${inputCls} pl-10`}
          />
        </div>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className={`${inputCls} md:w-52`}
          aria-label="Filter study materials"
        >
          <option value="all">All Materials</option>
          <option value="free">Free Resources</option>
          <option value="paid">Course / Paid Notes</option>
          <option value="note">Chapter Notes</option>
          <option value="ebook">E-Books</option>
          <option value="assignment">Assignments</option>
          <option value="worksheet">Practice Worksheets</option>
          <option value="pyq">Previous Year Questions</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No Study Materials Available Yet"
          description="Uploaded PDF notes, e-books, and worksheets will appear here once added by an administrator."
          icon={<FileText className="h-6 w-6" />}
          actionLabel={isAdmin ? 'Upload Material in Admin' : undefined}
          onAction={isAdmin ? onOpenAdmin : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((m) => {
            const isBookmarked = bookmarks.some((b) => b.itemType === 'material' && b.itemId === m.id);
            return (
              <div
                key={m.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 flex items-start justify-between gap-4"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950/40 text-[#1D4ED8] dark:text-blue-400">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400 capitalize">
                      {m.materialType} · {m.isFree ? 'Free' : 'Enrolled'}
                    </p>
                    <h3 className="mt-0.5 text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                      {m.title}
                    </h3>
                    {m.description && (
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                        {m.description}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {firebaseUser && (
                    <button
                      onClick={() => toggleBookmark(m)}
                      aria-label="Bookmark material"
                      className="p-2 rounded-lg text-slate-400 hover:text-[#1D4ED8] hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Bookmark className={`h-4 w-4 ${isBookmarked ? 'fill-current text-[#1D4ED8]' : ''}`} />
                    </button>
                  )}
                  <a
                    href={isSafeHttpUrl(m.fileUrl) ? m.fileUrl : '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl bg-[#1D4ED8] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
                  >
                    Open
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const LiveClassesView: React.FC<{
  liveClasses: LiveClass[];
  isAdmin: boolean;
  onOpenAdmin?: () => void;
}> = ({ liveClasses, isAdmin, onOpenAdmin }) => {
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');
  const filtered = liveClasses.filter((c) =>
    tab === 'upcoming'
      ? c.status === 'live' || c.status === 'scheduled'
      : c.status === 'completed' || c.status === 'cancelled'
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Live Classes & Timetable</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Join scheduled sessions via authorized external live-streaming or meeting links.
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800 self-start">
          {(['upcoming', 'past'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg capitalize cursor-pointer ${
                tab === t
                  ? 'bg-white dark:bg-[#131C31] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t === 'upcoming' ? 'Upcoming & Live' : 'Past & Cancelled'}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={tab === 'upcoming' ? 'No Upcoming Live Classes' : 'No Past Classes Recorded'}
          description="Scheduled live sessions will appear here with date, time, teacher, and authorized join link."
          icon={<Radio className="h-6 w-6" />}
          actionLabel={isAdmin ? 'Schedule Class in Admin' : undefined}
          onAction={isAdmin ? onOpenAdmin : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((cls) => (
            <div
              key={cls.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <p
                  className={`text-xs font-semibold capitalize ${
                    cls.status === 'live'
                      ? 'text-rose-600 dark:text-rose-400'
                      : cls.status === 'cancelled'
                      ? 'text-slate-400'
                      : 'text-[#1D4ED8] dark:text-blue-400'
                  }`}
                >
                  {cls.status} · {cls.scheduledDate} · {cls.scheduledTime}
                </p>
                <h3 className="mt-1.5 text-base font-bold text-slate-900 dark:text-slate-100">{cls.title}</h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{cls.teacherName}</p>
                {cls.description && (
                  <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{cls.description}</p>
                )}
              </div>
              {cls.streamUrl && isSafeHttpUrl(cls.streamUrl) && cls.status !== 'cancelled' ? (
                <a
                  href={cls.streamUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1E40AF]"
                >
                  <Calendar className="h-3.5 w-3.5" />
                  {cls.status === 'live' ? 'Join Live Session' : 'Open Class Link'}
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              ) : (
                <p className="text-xs text-slate-400">
                  {cls.status === 'cancelled' ? 'Session cancelled' : 'Join link will be added by instructor'}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const BookmarksView: React.FC<{
  bookmarks: BookmarkItem[];
  onOpenCourse: (courseId: string) => void;
  notify: (type: 'success' | 'error' | 'info', text: string) => void;
}> = ({ bookmarks, onOpenCourse, notify }) => (
  <div className="space-y-6">
    <div>
      <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Bookmarks</h1>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Quick access to saved courses, lectures, and notes.</p>
    </div>
    {bookmarks.length === 0 ? (
      <EmptyState
        title="No Bookmarks Yet"
        description="Save courses, lectures, or study materials to revisit them quickly from here."
        icon={<Bookmark className="h-6 w-6" />}
      />
    ) : (
      <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31]">
        {bookmarks.map((b) => (
          <div key={b.id} className="p-4 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                {b.itemType} {b.subtitle ? `· ${b.subtitle}` : ''}
              </p>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">{b.title}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {b.courseId && (
                <button
                  onClick={() => onOpenCourse(b.courseId!)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  Open
                </button>
              )}
              <button
                onClick={async () => {
                  try {
                    await deleteDoc(doc(db, 'bookmarks', b.id));
                    notify('info', 'Bookmark removed.');
                  } catch (err) {
                    handleFirestoreError(err, OperationType.DELETE, `bookmarks/${b.id}`);
                  }
                }}
                aria-label="Remove bookmark"
                className="p-2 text-slate-400 hover:text-red-600 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    )}
  </div>
);

export const PersonalNotesView: React.FC<{
  notes: PersonalNote[];
  notify: (type: 'success' | 'error' | 'info', text: string) => void;
}> = ({ notes, notify }) => {
  const { firebaseUser } = useAuth();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !title.trim()) return;
    setSaving(true);
    const id = makeId('note');
    try {
      await setDoc(doc(db, 'personalNotes', id), {
        userId: firebaseUser.uid,
        title: truncate(title, 160),
        content: truncate(content, 5000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setTitle('');
      setContent('');
      notify('success', 'Note saved.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `personalNotes/${id}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Saved Notes</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Private study notes synced securely to your account.</p>
      </div>
      <form onSubmit={handleSave} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-3">
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Note title..." required className={inputCls} />
        <textarea value={content} onChange={(e) => setContent(e.target.value)} placeholder="Write your study note..." rows={3} className={inputCls} />
        <button type="submit" disabled={saving} className="rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] cursor-pointer disabled:opacity-60">
          {saving ? 'Saving...' : 'Save Note'}
        </button>
      </form>
      {notes.length === 0 ? (
        <EmptyState
          title="No Personal Notes Yet"
          description="Use the form above or take notes inside any video lecture to keep key formulas handy."
          icon={<NotebookPen className="h-6 w-6" />}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {notes.map((n) => (
            <div key={n.id} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{n.title}</h3>
                <button
                  onClick={async () => {
                    try {
                      await deleteDoc(doc(db, 'personalNotes', n.id));
                      notify('info', 'Note deleted.');
                    } catch (err) {
                      handleFirestoreError(err, OperationType.DELETE, `personalNotes/${n.id}`);
                    }
                  }}
                  aria-label="Delete note"
                  className="text-slate-400 hover:text-red-600 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 whitespace-pre-line leading-relaxed">{n.content}</p>
              <p className="mt-3 text-[11px] text-slate-400">{formatTimestamp(n.updatedAt || n.createdAt)}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const AnnouncementsView: React.FC<{ announcements: Announcement[] }> = ({ announcements }) => (
  <div className="space-y-6">
    <div>
      <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Announcements</h1>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Latest updates published by administrators.</p>
    </div>
    {announcements.length === 0 ? (
      <EmptyState
        title="No Announcements Yet"
        description="Important notices and course updates will appear here."
        icon={<Megaphone className="h-6 w-6" />}
      />
    ) : (
      <div className="space-y-3">
        {announcements.map((a) => (
          <div key={a.id} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {a.priority === 'important' ? 'Important' : 'General'} · {formatTimestamp(a.createdAt)}
            </p>
            <h3 className="mt-1 text-base font-bold text-slate-900 dark:text-slate-100">{a.title}</h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 whitespace-pre-line leading-relaxed">{a.body}</p>
          </div>
        ))}
      </div>
    )}
  </div>
);

export const NotificationsView: React.FC<{
  notifications: NotificationItem[];
  notify: (type: 'success' | 'error' | 'info', text: string) => void;
}> = ({ notifications, notify }) => {
  const { firebaseUser } = useAuth();
  const markRead = async (item: NotificationItem) => {
    if (!firebaseUser || item.userId === 'all' || item.isRead) return;
    try {
      await updateDoc(doc(db, 'notifications', item.id), {
        isRead: true,
        updatedAt: serverTimestamp(),
      });
      notify('info', 'Marked as read.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `notifications/${item.id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Notifications</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Course, test, live class, and enrollment alerts.</p>
      </div>
      {notifications.length === 0 ? (
        <EmptyState
          title="You're All Caught Up"
          description="Notifications about new lectures, exams, live sessions, and enrollments will appear here."
          icon={<Bell className="h-6 w-6" />}
        />
      ) : (
        <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31]">
          {notifications.map((n) => (
            <div key={n.id} className={`p-4 flex items-start justify-between gap-4 ${n.isRead ? 'opacity-75' : ''}`}>
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#1D4ED8] dark:text-blue-400 capitalize">
                  {n.type} · {formatTimestamp(n.createdAt)}{n.isRead ? ' · Read' : ' · Unread'}
                </p>
                <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">{n.title}</p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{n.message}</p>
              </div>
              {n.userId === firebaseUser?.uid && !n.isRead && (
                <button
                  onClick={() => markRead(n)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0 cursor-pointer"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Mark Read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
