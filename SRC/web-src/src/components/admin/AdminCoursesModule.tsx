import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Edit2,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { uploadFileToStorage } from '../../lib/storage';
import { extractFriendlyError, formatCurrency, formatDuration, makeId, truncate } from '../../lib/utils';
import {
  Category,
  Chapter,
  Course,
  CourseStatus,
  CourseVisibility,
  Lecture,
  Subject,
  Topic,
} from '../../types';
import { ConfirmDialog, CourseThumbnailFallback, EmptyState, FieldLabel, Modal, inputCls } from '../UI';

type NotifyFn = (type: 'success' | 'error' | 'info', text: string) => void;

export const AdminCoursesManager: React.FC<{
  courses: Course[];
  categories: Category[];
  onRefresh: () => void;
  notify: NotifyFn;
}> = ({ courses, categories, onRefresh, notify }) => {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Course | null>(null);
  const [deleting, setDeleting] = useState<Course | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploadPct, setUploadPct] = useState<number | null>(null);

  const [form, setForm] = useState({
    title: '',
    thumbnailUrl: '',
    shortDescription: '',
    fullDescription: '',
    teacherName: '',
    category: '',
    language: '',
    duration: '',
    price: '0',
    originalPrice: '0',
    startDate: '',
    status: 'draft' as CourseStatus,
    visibility: 'public' as CourseVisibility,
    featured: false,
  });

  const openCreate = () => {
    setEditing(null);
    setForm({
      title: '',
      thumbnailUrl: '',
      shortDescription: '',
      fullDescription: '',
      teacherName: '',
      category: categories[0]?.name || '',
      language: '',
      duration: '',
      price: '0',
      originalPrice: '0',
      startDate: '',
      status: 'draft',
      visibility: 'public',
      featured: false,
    });
    setModalOpen(true);
  };

  const openEdit = (c: Course) => {
    setEditing(c);
    setForm({
      title: c.title,
      thumbnailUrl: c.thumbnailUrl || '',
      shortDescription: c.shortDescription || '',
      fullDescription: c.fullDescription || '',
      teacherName: c.teacherName || '',
      category: c.category || '',
      language: c.language || '',
      duration: c.duration || '',
      price: String(c.price ?? 0),
      originalPrice: String(c.originalPrice ?? 0),
      startDate: c.startDate || '',
      status: c.status,
      visibility: c.visibility,
      featured: Boolean(c.featured),
    });
    setModalOpen(true);
  };

  const handleThumbUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploadPct(0);
      const url = await uploadFileToStorage('courses', editing?.id || 'thumbs', file, setUploadPct);
      setForm((f) => ({ ...f, thumbnailUrl: url }));
      notify('success', 'Thumbnail uploaded.');
    } catch (err) {
      notify('error', extractFriendlyError(err));
    } finally {
      setUploadPct(null);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    setBusy(true);
    const id = editing ? editing.id : makeId('course');
    const payload = {
      title: truncate(form.title, 160),
      thumbnailUrl: form.thumbnailUrl.trim().slice(0, 1200),
      shortDescription: truncate(form.shortDescription, 320),
      fullDescription: truncate(form.fullDescription, 5000),
      teacherName: truncate(form.teacherName, 120),
      category: truncate(form.category, 80),
      language: truncate(form.language, 60),
      duration: truncate(form.duration, 80),
      price: Math.max(0, Number(form.price) || 0),
      originalPrice: Math.max(0, Number(form.originalPrice) || 0),
      startDate: truncate(form.startDate, 40),
      status: form.status,
      visibility: form.visibility,
      featured: Boolean(form.featured),
      updatedAt: serverTimestamp(),
      ...(editing ? {} : { createdAt: serverTimestamp() }),
    };
    try {
      if (editing) {
        await updateDoc(doc(db, 'courses', id), payload);
        notify('success', 'Course updated.');
      } else {
        await setDoc(doc(db, 'courses', id), payload);
        notify('success', 'Course created.');
      }
      setModalOpen(false);
      onRefresh();
    } catch (err) {
      handleFirestoreError(err, editing ? OperationType.UPDATE : OperationType.CREATE, `courses/${id}`);
    } finally {
      setBusy(false);
    }
  };

  const handleDuplicate = async (c: Course) => {
    const newId = makeId('course');
    try {
      await setDoc(doc(db, 'courses', newId), {
        title: truncate(`${c.title} (Copy)`, 160),
        thumbnailUrl: c.thumbnailUrl || '',
        shortDescription: c.shortDescription || '',
        fullDescription: c.fullDescription || '',
        teacherName: c.teacherName || '',
        category: c.category || '',
        language: c.language || '',
        duration: c.duration || '',
        price: c.price || 0,
        originalPrice: c.originalPrice || 0,
        startDate: c.startDate || '',
        status: 'draft',
        visibility: c.visibility,
        featured: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      notify('success', 'Course duplicated as draft.');
      onRefresh();
    } catch (err) {
      notify('error', extractFriendlyError(err));
    }
  };

  const handleStatusChange = async (c: Course, status: CourseStatus) => {
    try {
      await updateDoc(doc(db, 'courses', c.id), { status, updatedAt: serverTimestamp() });
      notify('success', `Course marked ${status}.`);
      onRefresh();
    } catch (err) {
      notify('error', extractFriendlyError(err));
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await deleteDoc(doc(db, 'courses', deleting.id));
      notify('info', 'Course deleted.');
      setDeleting(null);
      onRefresh();
    } catch (err) {
      notify('error', extractFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const filtered = courses.filter((c) =>
    `${c.title} ${c.teacherName || ''} ${c.category || ''}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Manage Courses</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Create, edit, publish, archive, or duplicate courses.</p>
        </div>
        <button onClick={openCreate} className="inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1E40AF] cursor-pointer">
          <Plus className="h-4 w-4" />
          New Course
        </button>
      </div>

      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search courses..."
        className={`${inputCls} max-w-md`}
      />

      {filtered.length === 0 ? (
        <EmptyState
          title="No Courses Created Yet"
          description="Click New Course to create your first custom course in EDU MASTER."
          actionLabel="Create First Course"
          onAction={openCreate}
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">Course</th>
                <th className="px-4 py-3">Teacher</th>
                <th className="px-4 py-3 text-right">Price</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-14 rounded-lg overflow-hidden shrink-0 bg-slate-100 dark:bg-slate-800">
                        {c.thumbnailUrl ? (
                          <img src={c.thumbnailUrl} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                        ) : (
                          <CourseThumbnailFallback title={c.title} className="h-full w-full text-[9px]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 dark:text-slate-100 truncate max-w-[220px]">{c.title}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{c.category || 'Uncategorized'}{c.featured ? ' · Featured' : ''}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">{c.teacherName || '—'}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {formatCurrency(c.price)}
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={c.status}
                      onChange={(e) => handleStatusChange(c, e.target.value as CourseStatus)}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2 py-1 text-xs font-medium text-slate-700 dark:text-slate-200"
                    >
                      <option value="draft">Draft</option>
                      <option value="published">Published</option>
                      <option value="archived">Archived</option>
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button onClick={() => openEdit(c)} title="Edit" className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#1D4ED8] cursor-pointer">
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button onClick={() => handleDuplicate(c)} title="Duplicate" className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                        <Copy className="h-4 w-4" />
                      </button>
                      <button onClick={() => setDeleting(c)} title="Delete" className="p-2 rounded-lg text-slate-500 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600 cursor-pointer">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Course' : 'Create New Course'} maxWidth="max-w-2xl">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <FieldLabel required>Course Name</FieldLabel>
              <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required className={inputCls} placeholder="Enter course title" />
            </div>
            <div className="sm:col-span-2">
              <FieldLabel>Course Thumbnail URL (or upload)</FieldLabel>
              <div className="flex gap-2">
                <input value={form.thumbnailUrl} onChange={(e) => setForm({ ...form, thumbnailUrl: e.target.value })} className={inputCls} placeholder="https://..." />
                <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0 cursor-pointer">
                  <Upload className="h-4 w-4" />
                  {uploadPct !== null ? `${uploadPct}%` : 'Upload'}
                  <input type="file" accept="image/*" onChange={handleThumbUpload} className="hidden" />
                </label>
              </div>
            </div>
            <div>
              <FieldLabel>Teacher Name</FieldLabel>
              <input value={form.teacherName} onChange={(e) => setForm({ ...form, teacherName: e.target.value })} className={inputCls} placeholder="Instructor name" />
            </div>
            <div>
              <FieldLabel>Category</FieldLabel>
              <input list="course-cats" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={inputCls} placeholder="Select or type category" />
              <datalist id="course-cats">
                {categories.map((cat) => <option key={cat.id} value={cat.name} />)}
              </datalist>
            </div>
            <div>
              <FieldLabel>Language</FieldLabel>
              <input value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })} className={inputCls} placeholder="e.g., English, Hindi" />
            </div>
            <div>
              <FieldLabel>Course Duration</FieldLabel>
              <input value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} className={inputCls} placeholder="e.g., 6 Months" />
            </div>
            <div>
              <FieldLabel required>Price (₹, 0 = Free)</FieldLabel>
              <input type="number" min="0" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className={inputCls} />
            </div>
            <div>
              <FieldLabel>Original Price (₹)</FieldLabel>
              <input type="number" min="0" value={form.originalPrice} onChange={(e) => setForm({ ...form, originalPrice: e.target.value })} className={inputCls} />
            </div>
            <div>
              <FieldLabel>Start Date</FieldLabel>
              <input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} className={inputCls} />
            </div>
            <div>
              <FieldLabel>Status</FieldLabel>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as CourseStatus })} className={inputCls}>
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            <div>
              <FieldLabel>Visibility</FieldLabel>
              <select value={form.visibility} onChange={(e) => setForm({ ...form, visibility: e.target.value as CourseVisibility })} className={inputCls}>
                <option value="public">Public</option>
                <option value="private">Private (Enrolled Only)</option>
              </select>
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 pt-6 cursor-pointer">
              <input type="checkbox" checked={form.featured} onChange={(e) => setForm({ ...form, featured: e.target.checked })} className="h-4 w-4 rounded accent-[#1D4ED8]" />
              Feature on Student Home banner
            </label>
            <div className="sm:col-span-2">
              <FieldLabel>Short Description</FieldLabel>
              <input value={form.shortDescription} onChange={(e) => setForm({ ...form, shortDescription: e.target.value })} className={inputCls} maxLength={320} />
            </div>
            <div className="sm:col-span-2">
              <FieldLabel>Full Description</FieldLabel>
              <textarea value={form.fullDescription} onChange={(e) => setForm({ ...form, fullDescription: e.target.value })} rows={4} className={inputCls} maxLength={5000} />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium cursor-pointer">Cancel</button>
            <button type="submit" disabled={busy} className="rounded-xl bg-[#1D4ED8] px-5 py-2 text-sm font-semibold text-white hover:bg-[#1E40AF] cursor-pointer disabled:opacity-60">
              {busy ? 'Saving...' : editing ? 'Save Changes' : 'Create Course'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        title="Delete Course?"
        message={`This will permanently delete "${deleting?.title}". Are you sure?`}
        confirmLabel="Delete Course"
        busy={busy}
        onCancel={() => setDeleting(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
};

export const AdminCategoriesManager: React.FC<{
  categories: Category[];
  onRefresh: () => void;
  notify: NotifyFn;
}> = ({ categories, onRefresh, notify }) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [deleting, setDeleting] = useState<Category | null>(null);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const id = makeId('cat');
    try {
      await setDoc(doc(db, 'categories', id), {
        name: truncate(name, 80),
        description: truncate(description, 400),
        order: categories.length,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setName('');
      setDescription('');
      notify('success', 'Category added.');
      onRefresh();
    } catch (err) {
      notify('error', extractFriendlyError(err));
    }
  };

  return (
    <div className="space-y-5">
      <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Course Categories</h2>
      <form onSubmit={handleAdd} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 grid grid-cols-1 sm:grid-cols-12 gap-3">
        <input value={name} onChange={(e) => setName(e.target.value)} required placeholder="Category name" className={`${inputCls} sm:col-span-4`} />
        <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description (optional)" className={`${inputCls} sm:col-span-6`} />
        <button type="submit" className="rounded-xl bg-[#1D4ED8] px-4 py-2.5 text-sm font-semibold text-white sm:col-span-2 cursor-pointer">Add</button>
      </form>
      {categories.length === 0 ? (
        <EmptyState title="No Categories Yet" description="Create categories to organize courses." />
      ) : (
        <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31]">
          {categories.map((cat) => (
            <div key={cat.id} className="p-4 flex items-center justify-between gap-4">
              <div>
                <p className="font-semibold text-sm text-slate-900 dark:text-slate-100">{cat.name}</p>
                {cat.description && <p className="text-xs text-slate-500 dark:text-slate-400">{cat.description}</p>}
              </div>
              <button onClick={() => setDeleting(cat)} className="p-2 text-slate-400 hover:text-red-600 cursor-pointer">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
      <ConfirmDialog
        open={!!deleting}
        title="Delete Category?"
        message={`Delete "${deleting?.name}"?`}
        confirmLabel="Delete"
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteDoc(doc(db, 'categories', deleting.id));
          setDeleting(null);
          notify('info', 'Category deleted.');
          onRefresh();
        }}
      />
    </div>
  );
};

export const AdminStructureManager: React.FC<{
  mode: 'subjects' | 'chapters' | 'topics' | 'lectures';
  courses: Course[];
  subjects: Subject[];
  chapters: Chapter[];
  topics: Topic[];
  lectures: Lecture[];
  onRefresh: () => void;
  notify: NotifyFn;
}> = ({ mode, courses, subjects, chapters, topics, lectures, onRefresh, notify }) => {
  const [courseId, setCourseId] = useState(courses[0]?.id || '');
  const [subjectId, setSubjectId] = useState('');
  const [chapterId, setChapterId] = useState('');
  const [topicId, setTopicId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [durationSeconds, setDurationSeconds] = useState('0');
  const [teacherName, setTeacherName] = useState('');
  const [isFreePreview, setIsFreePreview] = useState(false);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<{ col: string; id: string; title: string } | null>(null);

  const activeCourseId = courseId || courses[0]?.id || '';
  const courseSubjects = useMemo(
    () => subjects.filter((s) => s.courseId === activeCourseId).sort((a, b) => a.order - b.order),
    [subjects, activeCourseId]
  );
  const activeSubjectId = subjectId && courseSubjects.some((s) => s.id === subjectId)
    ? subjectId
    : courseSubjects[0]?.id || '';

  const subjectChapters = useMemo(
    () => chapters.filter((c) => c.subjectId === activeSubjectId).sort((a, b) => a.order - b.order),
    [chapters, activeSubjectId]
  );
  const activeChapterId = chapterId && subjectChapters.some((c) => c.id === chapterId)
    ? chapterId
    : subjectChapters[0]?.id || '';

  const chapterTopics = useMemo(
    () => topics.filter((t) => t.chapterId === activeChapterId).sort((a, b) => a.order - b.order),
    [topics, activeChapterId]
  );
  const chapterLectures = useMemo(
    () => lectures.filter((l) => l.chapterId === activeChapterId).sort((a, b) => a.order - b.order),
    [lectures, activeChapterId]
  );

  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeCourseId) return;
    try {
      setUploadPct(0);
      const url = await uploadFileToStorage('lectures', activeCourseId, file, setUploadPct);
      setVideoUrl(url);
      notify('success', 'Lecture video uploaded.');
    } catch (err) {
      notify('error', extractFriendlyError(err));
    } finally {
      setUploadPct(null);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !activeCourseId) return;
    try {
      if (mode === 'subjects') {
        const id = makeId('sub');
        await setDoc(doc(db, 'subjects', id), {
          courseId: activeCourseId,
          title: truncate(title, 140),
          description: truncate(description, 600),
          order: courseSubjects.length,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else if (mode === 'chapters') {
        if (!activeSubjectId) { notify('error', 'Create a subject first.'); return; }
        const id = makeId('ch');
        await setDoc(doc(db, 'chapters', id), {
          courseId: activeCourseId,
          subjectId: activeSubjectId,
          title: truncate(title, 140),
          description: truncate(description, 600),
          order: subjectChapters.length,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else if (mode === 'topics') {
        if (!activeSubjectId || !activeChapterId) { notify('error', 'Create a chapter first.'); return; }
        const id = makeId('top');
        await setDoc(doc(db, 'topics', id), {
          courseId: activeCourseId,
          subjectId: activeSubjectId,
          chapterId: activeChapterId,
          title: truncate(title, 140),
          order: chapterTopics.length,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        if (!activeSubjectId || !activeChapterId) { notify('error', 'Create a subject and chapter first.'); return; }
        const id = makeId('lec');
        await setDoc(doc(db, 'lectures', id), {
          courseId: activeCourseId,
          subjectId: activeSubjectId,
          chapterId: activeChapterId,
          topicId: topicId || '',
          title: truncate(title, 180),
          description: truncate(description, 2500),
          videoUrl: videoUrl.trim().slice(0, 1500),
          durationSeconds: Math.max(0, Number(durationSeconds) || 0),
          teacherName: truncate(teacherName, 120),
          isFreePreview,
          order: chapterLectures.length,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setTitle('');
      setDescription('');
      setVideoUrl('');
      setDurationSeconds('0');
      notify('success', `${mode.slice(0, -1)} added.`);
      onRefresh();
    } catch (err) {
      notify('error', extractFriendlyError(err));
    }
  };

  const swapSubjectOrder = async (idx: number, dir: -1 | 1) => {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= courseSubjects.length) return;
    const a = courseSubjects[idx];
    const b = courseSubjects[targetIdx];
    try {
      await Promise.all([
        updateDoc(doc(db, 'subjects', a.id), { order: targetIdx, updatedAt: serverTimestamp() }),
        updateDoc(doc(db, 'subjects', b.id), { order: idx, updatedAt: serverTimestamp() }),
      ]);
      onRefresh();
    } catch (err) {
      notify('error', extractFriendlyError(err));
    }
  };

  if (courses.length === 0) {
    return (
      <EmptyState
        title="Create a Course First"
        description={`You need at least one course before adding ${mode}. Open Manage Courses to get started.`}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 capitalize">{mode}</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">Hierarchy: Course → Subject → Chapter → Topic → Lecture</p>
      </div>

      {/* Hierarchy Selectors */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <FieldLabel>Course</FieldLabel>
          <select value={activeCourseId} onChange={(e) => { setCourseId(e.target.value); setSubjectId(''); setChapterId(''); }} className={inputCls}>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
        </div>
        {mode !== 'subjects' && (
          <div>
            <FieldLabel>Subject</FieldLabel>
            <select value={activeSubjectId} onChange={(e) => { setSubjectId(e.target.value); setChapterId(''); }} className={inputCls}>
              {courseSubjects.length === 0 && <option value="">No subjects yet</option>}
              {courseSubjects.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
            </select>
          </div>
        )}
        {(mode === 'topics' || mode === 'lectures') && (
          <div>
            <FieldLabel>Chapter</FieldLabel>
            <select value={activeChapterId} onChange={(e) => setChapterId(e.target.value)} className={inputCls}>
              {subjectChapters.length === 0 && <option value="">No chapters yet</option>}
              {subjectChapters.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </div>
        )}
      </div>

      {/* Creation Form */}
      <form onSubmit={handleAdd} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input value={title} onChange={(e) => setTitle(e.target.value)} required placeholder={`New ${mode.slice(0, -1)} title`} className={inputCls} />
          {mode !== 'topics' && (
            <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description (optional)" className={inputCls} />
          )}
          {mode === 'lectures' && (
            <>
              <div className="sm:col-span-2 flex gap-2">
                <input value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} required placeholder="Video URL (YouTube, Vimeo, MP4 HTTPS, or upload)" className={inputCls} />
                <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 text-xs font-semibold shrink-0 cursor-pointer">
                  <Upload className="h-4 w-4" />
                  {uploadPct !== null ? `${uploadPct}%` : 'Upload'}
                  <input type="file" accept="video/*" onChange={handleVideoUpload} className="hidden" />
                </label>
              </div>
              <input value={teacherName} onChange={(e) => setTeacherName(e.target.value)} placeholder="Teacher name" className={inputCls} />
              <input type="number" min="0" value={durationSeconds} onChange={(e) => setDurationSeconds(e.target.value)} placeholder="Duration (seconds)" className={inputCls} />
              {chapterTopics.length > 0 && (
                <select value={topicId} onChange={(e) => setTopicId(e.target.value)} className={inputCls}>
                  <option value="">Topic (optional)</option>
                  {chapterTopics.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
                </select>
              )}
              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input type="checkbox" checked={isFreePreview} onChange={(e) => setIsFreePreview(e.target.checked)} className="h-4 w-4 accent-[#1D4ED8]" />
                Allow Free Preview
              </label>
            </>
          )}
        </div>
        <button type="submit" className="rounded-xl bg-[#1D4ED8] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#1E40AF] cursor-pointer">
          Add {mode.slice(0, -1)}
        </button>
      </form>

      {/* Existing List */}
      <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31]">
        {mode === 'subjects' && courseSubjects.map((s, idx) => (
          <div key={s.id} className="p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{idx + 1}. {s.title}</p>
              {s.description && <p className="text-xs text-slate-500">{s.description}</p>}
            </div>
            <div className="flex items-center gap-1">
              <button onClick={() => swapSubjectOrder(idx, -1)} disabled={idx === 0} className="p-1.5 text-slate-400 hover:text-slate-800 disabled:opacity-30 cursor-pointer"><ArrowUp className="h-4 w-4" /></button>
              <button onClick={() => swapSubjectOrder(idx, 1)} disabled={idx === courseSubjects.length - 1} className="p-1.5 text-slate-400 hover:text-slate-800 disabled:opacity-30 cursor-pointer"><ArrowDown className="h-4 w-4" /></button>
              <button onClick={() => setDeleting({ col: 'subjects', id: s.id, title: s.title })} className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"><Trash2 className="h-4 w-4" /></button>
            </div>
          </div>
        ))}
        {mode === 'chapters' && subjectChapters.map((c, idx) => (
          <div key={c.id} className="p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{idx + 1}. {c.title}</p>
              {c.description && <p className="text-xs text-slate-500">{c.description}</p>}
            </div>
            <button onClick={() => setDeleting({ col: 'chapters', id: c.id, title: c.title })} className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"><Trash2 className="h-4 w-4" /></button>
          </div>
        ))}
        {mode === 'topics' && chapterTopics.map((t, idx) => (
          <div key={t.id} className="p-4 flex items-center justify-between gap-3">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{idx + 1}. {t.title}</p>
            <button onClick={() => setDeleting({ col: 'topics', id: t.id, title: t.title })} className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"><Trash2 className="h-4 w-4" /></button>
          </div>
        ))}
        {mode === 'lectures' && chapterLectures.map((l, idx) => (
          <div key={l.id} className="p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">{idx + 1}. {l.title}</p>
              <p className="text-xs text-slate-500 font-mono tabular-nums">
                {formatDuration(l.durationSeconds)} · {l.isFreePreview ? 'Free Preview' : 'Enrolled'}
              </p>
            </div>
            <button onClick={() => setDeleting({ col: 'lectures', id: l.id, title: l.title })} className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"><Trash2 className="h-4 w-4" /></button>
          </div>
        ))}
        {((mode === 'subjects' && courseSubjects.length === 0) ||
          (mode === 'chapters' && subjectChapters.length === 0) ||
          (mode === 'topics' && chapterTopics.length === 0) ||
          (mode === 'lectures' && chapterLectures.length === 0)) && (
          <p className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">No {mode} added here yet.</p>
        )}
      </div>

      <ConfirmDialog
        open={!!deleting}
        title="Delete Item?"
        message={`Delete "${deleting?.title}"?`}
        confirmLabel="Delete"
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteDoc(doc(db, deleting.col, deleting.id));
          setDeleting(null);
          notify('info', 'Item deleted.');
          onRefresh();
        }}
      />
    </div>
  );
};
