import React, { useState } from 'react';
import { Edit2, ListPlus, Plus, Trash2, Upload } from 'lucide-react';
import { collection, deleteDoc, doc, getDocs, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { uploadFileToStorage } from '../../lib/storage';
import { extractFriendlyError, formatTimestamp, makeId, truncate } from '../../lib/utils';
import {
  Announcement,
  Course,
  ExamTest,
  LiveClass,
  LiveClassStatus,
  MaterialType,
  NotificationType,
  StudyMaterial,
  TestAnswerKey,
  TestQuestion,
  UserProfile,
} from '../../types';
import { ConfirmDialog, EmptyState, FieldLabel, Modal, inputCls } from '../UI';

type NotifyFn = (type: 'success' | 'error' | 'info', text: string) => void;

export const AdminTestsManager: React.FC<{
  tests: ExamTest[];
  courses: Course[];
  onRefresh: () => void;
  notify: NotifyFn;
}> = ({ tests, courses, onRefresh, notify }) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ExamTest | null>(null);
  const [deleting, setDeleting] = useState<ExamTest | null>(null);
  const [form, setForm] = useState({
    title: '',
    description: '',
    courseId: '',
    durationMinutes: '30',
    negativeMarking: '0',
    startDate: '',
    endDate: '',
    status: 'draft' as 'draft' | 'published',
  });

  // Question manager state
  const [activeTest, setActiveTest] = useState<ExamTest | null>(null);
  const [questions, setQuestions] = useState<TestQuestion[]>([]);
  const [keys, setKeys] = useState<Record<string, TestAnswerKey>>({});
  const [qForm, setQForm] = useState({
    questionText: '',
    opt0: '',
    opt1: '',
    opt2: '',
    opt3: '',
    correctIndex: '0',
    marks: '1',
    explanation: '',
  });

  const openQuestions = async (test: ExamTest) => {
    setActiveTest(test);
    try {
      const [qs, ks] = await Promise.all([
        getDocs(collection(db, 'tests', test.id, 'questions')),
        getDocs(collection(db, 'tests', test.id, 'answerKeys')),
      ]);
      setQuestions(qs.docs.map((d) => ({ id: d.id, ...d.data() } as TestQuestion)).sort((a, b) => a.order - b.order));
      const km: Record<string, TestAnswerKey> = {};
      ks.docs.forEach((d) => { km[d.id] = { id: d.id, ...d.data() } as TestAnswerKey; });
      setKeys(km);
    } catch (err) {
      notify('error', extractFriendlyError(err));
    }
  };

  const handleSaveTest = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = editing ? editing.id : makeId('test');
    const payload = {
      title: truncate(form.title, 160),
      description: truncate(form.description, 2000),
      courseId: form.courseId || '',
      durationMinutes: Math.max(1, Number(form.durationMinutes) || 30),
      totalMarks: editing?.totalMarks || 0,
      negativeMarking: Math.max(0, Number(form.negativeMarking) || 0),
      questionCount: editing?.questionCount || 0,
      startDate: form.startDate || '',
      endDate: form.endDate || '',
      status: form.status,
      updatedAt: serverTimestamp(),
      ...(editing ? {} : { createdAt: serverTimestamp() }),
    };
    try {
      if (editing) await updateDoc(doc(db, 'tests', id), payload);
      else await setDoc(doc(db, 'tests', id), payload);
      setModalOpen(false);
      notify('success', editing ? 'Test updated.' : 'Test created.');
      onRefresh();
    } catch (err) {
      notify('error', extractFriendlyError(err));
    }
  };

  const handleAddQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTest) return;
    const options = [qForm.opt0, qForm.opt1, qForm.opt2, qForm.opt3].map((s) => s.trim()).filter(Boolean);
    if (options.length < 2) {
      notify('error', 'Provide at least 2 MCQ options.');
      return;
    }
    const qId = makeId('q');
    const marks = Math.max(0.5, Number(qForm.marks) || 1);
    const correctIndex = Math.min(options.length - 1, Math.max(0, Number(qForm.correctIndex) || 0));
    try {
      // Split question prompt and protected answer key into separate collections
      await Promise.all([
        setDoc(doc(db, 'tests', activeTest.id, 'questions', qId), {
          testId: activeTest.id,
          questionText: truncate(qForm.questionText, 2000),
          options,
          marks,
          order: questions.length,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
        setDoc(doc(db, 'tests', activeTest.id, 'answerKeys', qId), {
          testId: activeTest.id,
          correctIndex,
          explanation: truncate(qForm.explanation, 2000),
          updatedAt: serverTimestamp(),
        }),
      ]);
      const nextCount = questions.length + 1;
      const nextTotal = questions.reduce((s, q) => s + q.marks, 0) + marks;
      await updateDoc(doc(db, 'tests', activeTest.id), {
        questionCount: nextCount,
        totalMarks: Number(nextTotal.toFixed(2)),
        updatedAt: serverTimestamp(),
      });
      setQForm({ questionText: '', opt0: '', opt1: '', opt2: '', opt3: '', correctIndex: '0', marks: '1', explanation: '' });
      notify('success', 'Question added.');
      await openQuestions({ ...activeTest, questionCount: nextCount, totalMarks: nextTotal });
      onRefresh();
    } catch (err) {
      notify('error', extractFriendlyError(err));
    }
  };

  const handleDeleteQuestion = async (q: TestQuestion) => {
    if (!activeTest) return;
    try {
      await Promise.all([
        deleteDoc(doc(db, 'tests', activeTest.id, 'questions', q.id)),
        deleteDoc(doc(db, 'tests', activeTest.id, 'answerKeys', q.id)),
      ]);
      const remaining = questions.filter((item) => item.id !== q.id);
      const nextTotal = remaining.reduce((s, item) => s + item.marks, 0);
      await updateDoc(doc(db, 'tests', activeTest.id), {
        questionCount: remaining.length,
        totalMarks: Number(nextTotal.toFixed(2)),
        updatedAt: serverTimestamp(),
      });
      setQuestions(remaining);
      onRefresh();
      notify('info', 'Question removed.');
    } catch (err) {
      notify('error', extractFriendlyError(err));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Online Tests</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Answer keys are stored in a protected subcollection locked until submission.</p>
        </div>
        <button
          onClick={() => {
            setEditing(null);
            setForm({ title: '', description: '', courseId: '', durationMinutes: '30', negativeMarking: '0', startDate: '', endDate: '', status: 'draft' });
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] px-4 py-2.5 text-sm font-semibold text-white cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          New Test
        </button>
      </div>

      {tests.length === 0 ? (
        <EmptyState title="No Tests Created Yet" description="Create a test and add MCQ questions with protected answer keys." />
      ) : (
        <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31]">
          {tests.map((t) => (
            <div key={t.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{t.title}</p>
                <p className="text-xs text-slate-500 font-mono tabular-nums">
                  {t.status} · {t.durationMinutes} min · {t.questionCount} Qs · {t.totalMarks} marks · -{t.negativeMarking} neg
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => openQuestions(t)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold cursor-pointer">
                  <ListPlus className="h-3.5 w-3.5" /> Questions
                </button>
                <button
                  onClick={() => {
                    setEditing(t);
                    setForm({
                      title: t.title,
                      description: t.description || '',
                      courseId: t.courseId || '',
                      durationMinutes: String(t.durationMinutes),
                      negativeMarking: String(t.negativeMarking),
                      startDate: t.startDate || '',
                      endDate: t.endDate || '',
                      status: t.status,
                    });
                    setModalOpen(true);
                  }}
                  className="p-2 text-slate-500 hover:text-[#1D4ED8] cursor-pointer"
                >
                  <Edit2 className="h-4 w-4" />
                </button>
                <button onClick={() => setDeleting(t)} className="p-2 text-slate-500 hover:text-red-600 cursor-pointer">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Test' : 'Create Test'}>
        <form onSubmit={handleSaveTest} className="space-y-4">
          <div><FieldLabel required>Test Title</FieldLabel><input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required className={inputCls} /></div>
          <div><FieldLabel>Description</FieldLabel><textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} className={inputCls} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><FieldLabel>Course (optional)</FieldLabel><select value={form.courseId} onChange={(e) => setForm({ ...form, courseId: e.target.value })} className={inputCls}><option value="">General</option>{courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select></div>
            <div><FieldLabel>Status</FieldLabel><select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as 'draft' | 'published' })} className={inputCls}><option value="draft">Draft</option><option value="published">Published</option></select></div>
            <div><FieldLabel>Duration (min)</FieldLabel><input type="number" min="1" value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })} className={inputCls} /></div>
            <div><FieldLabel>Negative Marking</FieldLabel><input type="number" step="0.25" min="0" value={form.negativeMarking} onChange={(e) => setForm({ ...form, negativeMarking: e.target.value })} className={inputCls} /></div>
          </div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm cursor-pointer">Cancel</button><button type="submit" className="rounded-xl bg-[#1D4ED8] px-5 py-2 text-sm font-semibold text-white cursor-pointer">Save</button></div>
        </form>
      </Modal>

      <Modal open={!!activeTest} onClose={() => setActiveTest(null)} title={`Questions — ${activeTest?.title || ''}`} maxWidth="max-w-2xl">
        <div className="space-y-5">
          <form onSubmit={handleAddQuestion} className="space-y-3 pb-4 border-b border-slate-200 dark:border-slate-800">
            <textarea value={qForm.questionText} onChange={(e) => setQForm({ ...qForm, questionText: e.target.value })} required placeholder="Question prompt..." rows={2} className={inputCls} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input value={qForm.opt0} onChange={(e) => setQForm({ ...qForm, opt0: e.target.value })} required placeholder="Option A" className={inputCls} />
              <input value={qForm.opt1} onChange={(e) => setQForm({ ...qForm, opt1: e.target.value })} required placeholder="Option B" className={inputCls} />
              <input value={qForm.opt2} onChange={(e) => setQForm({ ...qForm, opt2: e.target.value })} placeholder="Option C" className={inputCls} />
              <input value={qForm.opt3} onChange={(e) => setQForm({ ...qForm, opt3: e.target.value })} placeholder="Option D" className={inputCls} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <select value={qForm.correctIndex} onChange={(e) => setQForm({ ...qForm, correctIndex: e.target.value })} className={inputCls}>
                <option value="0">Correct: Option A</option>
                <option value="1">Correct: Option B</option>
                <option value="2">Correct: Option C</option>
                <option value="3">Correct: Option D</option>
              </select>
              <input type="number" step="0.5" min="0.5" value={qForm.marks} onChange={(e) => setQForm({ ...qForm, marks: e.target.value })} placeholder="Marks" className={inputCls} />
            </div>
            <input value={qForm.explanation} onChange={(e) => setQForm({ ...qForm, explanation: e.target.value })} placeholder="Explanation (shown after submit)" className={inputCls} />
            <button type="submit" className="rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white cursor-pointer">Add Question</button>
          </form>

          <div className="space-y-2">
            {questions.map((q, idx) => (
              <div key={q.id} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex items-start justify-between gap-3">
                <div className="text-xs">
                  <p className="font-semibold text-slate-900 dark:text-slate-100">{idx + 1}. {q.questionText}</p>
                  <p className="mt-1 text-slate-500">
                    Correct: {String.fromCharCode(65 + (keys[q.id]?.correctIndex ?? 0))} · {q.marks} mark{q.marks === 1 ? '' : 's'}
                  </p>
                </div>
                <button onClick={() => handleDeleteQuestion(q)} className="text-slate-400 hover:text-red-600 cursor-pointer"><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
            {questions.length === 0 && <p className="text-xs text-slate-500 text-center py-4">No questions yet.</p>}
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        title="Delete Test?"
        message={`Delete "${deleting?.title}"?`}
        confirmLabel="Delete"
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteDoc(doc(db, 'tests', deleting.id));
          setDeleting(null);
          notify('info', 'Test deleted.');
          onRefresh();
        }}
      />
    </div>
  );
};

export const AdminMaterialsManager: React.FC<{
  materials: StudyMaterial[];
  courses: Course[];
  onRefresh: () => void;
  notify: NotifyFn;
}> = ({ materials, courses, onRefresh, notify }) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [materialType, setMaterialType] = useState<MaterialType>('note');
  const [courseId, setCourseId] = useState('');
  const [fileUrl, setFileUrl] = useState('');
  const [isFree, setIsFree] = useState(true);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<StudyMaterial | null>(null);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploadPct(0);
      const url = await uploadFileToStorage('materials', courseId || 'general', file, setUploadPct);
      setFileUrl(url);
      notify('success', 'File uploaded.');
    } catch (err) {
      notify('error', extractFriendlyError(err));
    } finally {
      setUploadPct(null);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = makeId('mat');
    try {
      await setDoc(doc(db, 'studyMaterials', id), {
        title: truncate(title, 160),
        description: truncate(description, 1200),
        materialType,
        courseId: courseId || '',
        fileUrl: fileUrl.trim().slice(0, 1500),
        isFree,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setTitle(''); setDescription(''); setFileUrl('');
      notify('success', 'Study material added.');
      onRefresh();
    } catch (err) {
      notify('error', extractFriendlyError(err));
    }
  };

  return (
    <div className="space-y-5">
      <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Study Materials</h2>
      <form onSubmit={handleAdd} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="Title" className={inputCls} />
          <select value={materialType} onChange={(e) => setMaterialType(e.target.value as MaterialType)} className={inputCls}>
            <option value="note">Chapter Notes</option>
            <option value="ebook">E-Book</option>
            <option value="assignment">Assignment</option>
            <option value="worksheet">Practice Worksheet</option>
            <option value="pyq">Previous Year Questions</option>
          </select>
          <select value={courseId} onChange={(e) => setCourseId(e.target.value)} className={inputCls}>
            <option value="">General (All Students)</option>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 px-1 cursor-pointer">
            <input type="checkbox" checked={isFree} onChange={(e) => setIsFree(e.target.checked)} className="h-4 w-4 accent-[#1D4ED8]" />
            Free Access
          </label>
          <div className="sm:col-span-2 flex gap-2">
            <input value={fileUrl} onChange={(e) => setFileUrl(e.target.value)} required placeholder="HTTPS PDF URL or upload file" className={inputCls} />
            <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 text-xs font-semibold shrink-0 cursor-pointer">
              <Upload className="h-4 w-4" />
              {uploadPct !== null ? `${uploadPct}%` : 'Upload'}
              <input type="file" onChange={handleUpload} className="hidden" />
            </label>
          </div>
          <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Short description" className={`${inputCls} sm:col-span-2`} />
        </div>
        <button type="submit" className="rounded-xl bg-[#1D4ED8] px-5 py-2.5 text-xs font-semibold text-white cursor-pointer">Save Material</button>
      </form>

      {materials.length === 0 ? (
        <EmptyState title="No Materials Uploaded" description="Upload PDFs, e-books, or worksheets above." />
      ) : (
        <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31]">
          {materials.map((m) => (
            <div key={m.id} className="p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{m.title}</p>
                <p className="text-xs text-slate-500 capitalize">{m.materialType} · {m.isFree ? 'Free' : 'Enrolled'}</p>
              </div>
              <button onClick={() => setDeleting(m)} className="p-2 text-slate-400 hover:text-red-600 cursor-pointer"><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
        </div>
      )}
      <ConfirmDialog open={!!deleting} title="Delete Material?" message={`Delete "${deleting?.title}"?`} confirmLabel="Delete" onCancel={() => setDeleting(null)} onConfirm={async () => {
        if (!deleting) return;
        await deleteDoc(doc(db, 'studyMaterials', deleting.id));
        setDeleting(null);
        notify('info', 'Material deleted.');
        onRefresh();
      }} />
    </div>
  );
};

export const AdminLiveClassesManager: React.FC<{
  liveClasses: LiveClass[];
  courses: Course[];
  onRefresh: () => void;
  notify: NotifyFn;
}> = ({ liveClasses, courses, onRefresh, notify }) => {
  const [form, setForm] = useState({
    title: '', teacherName: '', courseId: '', scheduledDate: '', scheduledTime: '', streamUrl: '', status: 'scheduled' as LiveClassStatus, description: '',
  });
  const [deleting, setDeleting] = useState<LiveClass | null>(null);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = makeId('live');
    try {
      await setDoc(doc(db, 'liveClasses', id), {
        ...form,
        title: truncate(form.title, 160),
        teacherName: truncate(form.teacherName, 120),
        streamUrl: form.streamUrl.trim().slice(0, 1500),
        description: truncate(form.description, 1500),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setForm({ title: '', teacherName: '', courseId: '', scheduledDate: '', scheduledTime: '', streamUrl: '', status: 'scheduled', description: '' });
      notify('success', 'Live class scheduled.');
      onRefresh();
    } catch (err) {
      notify('error', extractFriendlyError(err));
    }
  };

  return (
    <div className="space-y-5">
      <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Live Classes</h2>
      <form onSubmit={handleAdd} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
        <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required placeholder="Class title" className={inputCls} />
        <input value={form.teacherName} onChange={(e) => setForm({ ...form, teacherName: e.target.value })} required placeholder="Teacher name" className={inputCls} />
        <input type="date" value={form.scheduledDate} onChange={(e) => setForm({ ...form, scheduledDate: e.target.value })} required className={inputCls} />
        <input type="time" value={form.scheduledTime} onChange={(e) => setForm({ ...form, scheduledTime: e.target.value })} required className={inputCls} />
        <select value={form.courseId} onChange={(e) => setForm({ ...form, courseId: e.target.value })} className={inputCls}>
          <option value="">General Session</option>
          {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
        <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as LiveClassStatus })} className={inputCls}>
          <option value="scheduled">Scheduled</option>
          <option value="live">Live Now</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <input value={form.streamUrl} onChange={(e) => setForm({ ...form, streamUrl: e.target.value })} placeholder="Authorized streaming / meeting URL (https://...)" className={`${inputCls} sm:col-span-2`} />
        <div className="sm:col-span-2"><button type="submit" className="rounded-xl bg-[#1D4ED8] px-5 py-2.5 text-xs font-semibold text-white cursor-pointer">Schedule Class</button></div>
      </form>

      {liveClasses.length === 0 ? (
        <EmptyState title="No Live Classes Scheduled" description="Use the form above to schedule live classes." />
      ) : (
        <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31]">
          {liveClasses.map((cls) => (
            <div key={cls.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{cls.title}</p>
                <p className="text-xs text-slate-500">{cls.teacherName} · {cls.scheduledDate} · {cls.scheduledTime}</p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={cls.status}
                  onChange={async (e) => {
                    await updateDoc(doc(db, 'liveClasses', cls.id), { status: e.target.value, updatedAt: serverTimestamp() });
                    notify('info', 'Class status updated.');
                    onRefresh();
                  }}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2 py-1 text-xs"
                >
                  <option value="scheduled">Scheduled</option>
                  <option value="live">Live</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
                <button onClick={() => setDeleting(cls)} className="p-2 text-slate-400 hover:text-red-600 cursor-pointer"><Trash2 className="h-4 w-4" /></button>
              </div>
            </div>
          ))}
        </div>
      )}
      <ConfirmDialog open={!!deleting} title="Delete Class?" message={`Delete "${deleting?.title}"?`} confirmLabel="Delete" onCancel={() => setDeleting(null)} onConfirm={async () => {
        if (!deleting) return;
        await deleteDoc(doc(db, 'liveClasses', deleting.id));
        setDeleting(null);
        notify('info', 'Class deleted.');
        onRefresh();
      }} />
    </div>
  );
};

export const AdminAnnouncementsManager: React.FC<{
  announcements: Announcement[];
  onRefresh: () => void;
  notify: NotifyFn;
}> = ({ announcements, onRefresh, notify }) => {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [priority, setPriority] = useState<'normal' | 'important'>('normal');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = makeId('ann');
    try {
      await setDoc(doc(db, 'announcements', id), {
        title: truncate(title, 160),
        body: truncate(body, 3000),
        priority,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setTitle(''); setBody('');
      notify('success', 'Announcement published.');
      onRefresh();
    } catch (err) {
      notify('error', extractFriendlyError(err));
    }
  };

  return (
    <div className="space-y-5">
      <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Announcements</h2>
      <form onSubmit={handleAdd} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="Title" className={`${inputCls} sm:col-span-2`} />
          <select value={priority} onChange={(e) => setPriority(e.target.value as 'normal' | 'important')} className={inputCls}>
            <option value="normal">Normal</option>
            <option value="important">Important</option>
          </select>
        </div>
        <textarea value={body} onChange={(e) => setBody(e.target.value)} required rows={3} placeholder="Announcement message..." className={inputCls} />
        <button type="submit" className="rounded-xl bg-[#1D4ED8] px-5 py-2.5 text-xs font-semibold text-white cursor-pointer">Publish Announcement</button>
      </form>
      <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31]">
        {announcements.length === 0 ? (
          <p className="p-6 text-center text-xs text-slate-500">No announcements yet.</p>
        ) : (
          announcements.map((a) => (
            <div key={a.id} className="p-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{a.title}</p>
                <p className="text-xs text-slate-500 mt-0.5">{a.priority} · {formatTimestamp(a.createdAt)}</p>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{a.body}</p>
              </div>
              <button onClick={async () => { await deleteDoc(doc(db, 'announcements', a.id)); onRefresh(); }} className="p-2 text-slate-400 hover:text-red-600 cursor-pointer"><Trash2 className="h-4 w-4" /></button>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export const AdminNotificationsSender: React.FC<{
  students: UserProfile[];
  notify: NotifyFn;
}> = ({ students, notify }) => {
  const [userId, setUserId] = useState('all');
  const [type, setType] = useState<NotificationType>('announcement');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = makeId('notif');
    try {
      await setDoc(doc(db, 'notifications', id), {
        userId,
        type,
        title: truncate(title, 160),
        message: truncate(message, 1000),
        isRead: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setTitle(''); setMessage('');
      notify('success', 'Notification sent.');
    } catch (err) {
      notify('error', extractFriendlyError(err));
    }
  };

  return (
    <div className="space-y-5 max-w-2xl">
      <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Send Notifications</h2>
      <form onSubmit={handleSend} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <FieldLabel>Recipient</FieldLabel>
            <select value={userId} onChange={(e) => setUserId(e.target.value)} className={inputCls}>
              <option value="all">All Students (Broadcast)</option>
              {students.map((s) => <option key={s.uid} value={s.uid}>{s.displayName} ({s.email})</option>)}
            </select>
          </div>
          <div>
            <FieldLabel>Category</FieldLabel>
            <select value={type} onChange={(e) => setType(e.target.value as NotificationType)} className={inputCls}>
              <option value="announcement">Announcement</option>
              <option value="course">New Course</option>
              <option value="lecture">New Lecture</option>
              <option value="test">Upcoming Test</option>
              <option value="live">Live Class</option>
              <option value="enrollment">Enrollment</option>
              <option value="system">System Update</option>
            </select>
          </div>
        </div>
        <div><FieldLabel required>Title</FieldLabel><input value={title} onChange={(e) => setTitle(e.target.value)} required className={inputCls} /></div>
        <div><FieldLabel required>Message</FieldLabel><textarea value={message} onChange={(e) => setMessage(e.target.value)} required rows={3} className={inputCls} /></div>
        <button type="submit" className="rounded-xl bg-[#1D4ED8] px-5 py-2.5 text-sm font-semibold text-white cursor-pointer">Send Notification</button>
      </form>
    </div>
  );
};
