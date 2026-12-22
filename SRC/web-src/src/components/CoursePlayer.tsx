import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  ExternalLink,
  FileText,
  NotebookPen,
  PlayCircle,
  Trash2,
} from 'lucide-react';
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
import { formatDuration, getEmbedVideoUrl, isSafeHttpUrl, makeId, truncate } from '../lib/utils';
import {
  Bookmark as BookmarkItem,
  Chapter,
  Course,
  Lecture,
  PersonalNote,
  StudentProgress,
  StudyMaterial,
  Subject,
} from '../types';
import { useAuth } from '../context/AuthContext';
import { EmptyState, LoadingSpinner, inputCls } from './UI';

interface Props {
  course: Course;
  isEnrolled: boolean;
  isAdmin: boolean;
  bookmarks: BookmarkItem[];
  onBack: () => void;
  notify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const CoursePlayer: React.FC<Props> = ({ course, isEnrolled, isAdmin, bookmarks, onBack, notify }) => {
  const { firebaseUser } = useAuth();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [lectures, setLectures] = useState<Lecture[]>([]);
  const [materials, setMaterials] = useState<StudyMaterial[]>([]);
  const [progressMap, setProgressMap] = useState<Record<string, StudentProgress>>({});
  const [notes, setNotes] = useState<PersonalNote[]>([]);
  const [loading, setLoading] = useState(true);

  const [activeLectureId, setActiveLectureId] = useState<string>('');
  const [speed, setSpeed] = useState(1);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lastSavedRef = useRef<number>(0);

  useEffect(() => {
    if (!firebaseUser) {
      setLoading(false);
      return;
    }
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const [subSnap, chSnap, lecSnap, matSnap, progSnap, noteSnap] = await Promise.all([
          getDocs(query(collection(db, 'subjects'), where('courseId', '==', course.id))),
          getDocs(query(collection(db, 'chapters'), where('courseId', '==', course.id))),
          getDocs(query(collection(db, 'lectures'), where('courseId', '==', course.id))),
          getDocs(query(collection(db, 'studyMaterials'), where('courseId', '==', course.id))),
          getDocs(
            query(
              collection(db, 'studentProgress'),
              where('userId', '==', firebaseUser.uid)
            )
          ),
          getDocs(
            query(
              collection(db, 'personalNotes'),
              where('userId', '==', firebaseUser.uid)
            )
          ),
        ]);
        if (!active) return;
        setSubjects(subSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Subject)).sort((a, b) => a.order - b.order));
        setChapters(chSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Chapter)).sort((a, b) => a.order - b.order));
        const lecs = lecSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Lecture)).sort((a, b) => a.order - b.order);
        setLectures(lecs);
        if (lecs.length > 0) setActiveLectureId((prev) => prev || lecs[0].id);

        setMaterials(matSnap.docs.map((d) => ({ id: d.id, ...d.data() } as StudyMaterial)));
        const pMap: Record<string, StudentProgress> = {};
        progSnap.docs.forEach((d) => {
          const data = { id: d.id, ...d.data() } as StudentProgress;
          if (data.courseId === course.id) pMap[data.lectureId] = data;
        });
        setProgressMap(pMap);
        setNotes(
          noteSnap.docs
            .map((d) => ({ id: d.id, ...d.data() } as PersonalNote))
            .filter((n) => n.courseId === course.id)
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, `courses/${course.id}/player`);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [course.id, firebaseUser]);

  const activeLecture = useMemo(
    () => lectures.find((l) => l.id === activeLectureId) || lectures[0] || null,
    [lectures, activeLectureId]
  );

  const activeIndex = activeLecture ? lectures.findIndex((l) => l.id === activeLecture.id) : -1;
  const activeProg = activeLecture ? progressMap[activeLecture.id] : undefined;
  const isBookmarked = activeLecture
    ? bookmarks.some((b) => b.itemType === 'lecture' && b.itemId === activeLecture.id)
    : false;

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
  }, [speed, activeLecture?.id]);

  // Resume from last watched position on lecture change
  useEffect(() => {
    if (videoRef.current && activeProg && activeProg.watchedSeconds > 5 && !activeProg.completed) {
      try {
        videoRef.current.currentTime = activeProg.watchedSeconds;
      } catch {
        // metadata may not be loaded yet
      }
    }
  }, [activeLecture?.id, activeProg?.watchedSeconds]);

  const saveProgress = async (lecture: Lecture, watchedSeconds: number, durationSeconds: number, completed: boolean) => {
    if (!firebaseUser) return;
    const progressId = `${firebaseUser.uid}_${lecture.id}`;
    const payload = {
      userId: firebaseUser.uid,
      courseId: course.id,
      lectureId: lecture.id,
      watchedSeconds: Math.max(0, Math.floor(watchedSeconds)),
      durationSeconds: Math.max(0, Math.floor(durationSeconds || lecture.durationSeconds || 0)),
      completed,
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'studentProgress', progressId), payload, { merge: true });
      setProgressMap((prev) => ({
        ...prev,
        [lecture.id]: { id: progressId, ...payload } as StudentProgress,
      }));
    } catch (err) {
      console.error('Progress save error:', err);
    }
  };

  const handleTimeUpdate = () => {
    if (!videoRef.current || !activeLecture) return;
    const now = Date.now();
    if (now - lastSavedRef.current < 10_000) return; // debounce >= 10s for Firestore quota efficiency
    lastSavedRef.current = now;
    const cur = videoRef.current.currentTime;
    const dur = videoRef.current.duration || activeLecture.durationSeconds || 0;
    const done = Boolean(activeProg?.completed) || (dur > 0 && cur / dur >= 0.9);
    void saveProgress(activeLecture, cur, dur, done);
  };

  const toggleComplete = async () => {
    if (!activeLecture) return;
    const next = !activeProg?.completed;
    await saveProgress(
      activeLecture,
      videoRef.current?.currentTime || activeProg?.watchedSeconds || 0,
      videoRef.current?.duration || activeLecture.durationSeconds || 0,
      next
    );
    notify('success', next ? 'Lecture marked complete.' : 'Lecture marked incomplete.');
  };

  const toggleLectureBookmark = async () => {
    if (!firebaseUser || !activeLecture) return;
    const id = `${firebaseUser.uid}_lecture_${activeLecture.id}`;
    try {
      if (isBookmarked) {
        await deleteDoc(doc(db, 'bookmarks', id));
        notify('info', 'Bookmark removed.');
      } else {
        await setDoc(doc(db, 'bookmarks', id), {
          userId: firebaseUser.uid,
          itemType: 'lecture',
          itemId: activeLecture.id,
          title: activeLecture.title,
          courseId: course.id,
          subtitle: course.title,
          createdAt: serverTimestamp(),
        });
        notify('success', 'Lecture bookmarked.');
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `bookmarks/${id}`);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !noteTitle.trim()) return;
    setSavingNote(true);
    const id = makeId('note');
    try {
      await setDoc(doc(db, 'personalNotes', id), {
        userId: firebaseUser.uid,
        courseId: course.id,
        lectureId: activeLecture?.id || '',
        title: truncate(noteTitle, 160),
        content: truncate(noteContent, 5000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNotes((prev) => [
        {
          id,
          userId: firebaseUser.uid,
          courseId: course.id,
          lectureId: activeLecture?.id || '',
          title: truncate(noteTitle, 160),
          content: truncate(noteContent, 5000),
        },
        ...prev,
      ]);
      setNoteTitle('');
      setNoteContent('');
      notify('success', 'Personal note saved.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `personalNotes/${id}`);
    } finally {
      setSavingNote(false);
    }
  };

  const handleDeleteNote = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'personalNotes', id));
      setNotes((prev) => prev.filter((n) => n.id !== id));
      notify('info', 'Note deleted.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `personalNotes/${id}`);
    }
  };

  if (loading) return <LoadingSpinner label="Loading course player..." />;

  if (!isEnrolled && !isAdmin) {
    return (
      <EmptyState
        title="Enrollment Required"
        description="Please enroll in this course to unlock lectures and study materials."
        actionLabel="Back to Course Details"
        onAction={onBack}
      />
    );
  }

  const parsedVideo = activeLecture ? getEmbedVideoUrl(activeLecture.videoUrl) : { type: 'invalid' as const, src: '' };
  const completedCount = lectures.filter((l) => progressMap[l.id]?.completed).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          {course.title}
        </button>
        <p className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
          {completedCount} / {lectures.length} lectures completed
        </p>
      </div>

      {lectures.length === 0 ? (
        <EmptyState
          title="No Lectures Published Yet"
          description="This course does not contain any lectures yet. Check back after the administrator uploads video lessons."
          icon={<PlayCircle className="h-6 w-6" />}
          actionLabel="Back to Course"
          onAction={onBack}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Main Video & Details */}
          <div className="lg:col-span-8 space-y-5">
            <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-black aspect-video">
              {parsedVideo.type === 'iframe' ? (
                <iframe
                  src={parsedVideo.src}
                  title={activeLecture?.title || 'Lecture'}
                  className="h-full w-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                  allowFullScreen
                />
              ) : parsedVideo.type === 'video' ? (
                <video
                  ref={videoRef}
                  src={parsedVideo.src}
                  controls
                  playsInline
                  onTimeUpdate={handleTimeUpdate}
                  onPause={() => {
                    if (videoRef.current && activeLecture) {
                      void saveProgress(
                        activeLecture,
                        videoRef.current.currentTime,
                        videoRef.current.duration || activeLecture.durationSeconds,
                        Boolean(activeProg?.completed)
                      );
                    }
                  }}
                  onEnded={() => {
                    if (activeLecture) {
                      void saveProgress(
                        activeLecture,
                        videoRef.current?.duration || activeLecture.durationSeconds,
                        videoRef.current?.duration || activeLecture.durationSeconds,
                        true
                      );
                    }
                  }}
                  className="h-full w-full"
                />
              ) : (
                <div className="h-full w-full flex flex-col items-center justify-center text-slate-300 p-6 text-center">
                  <PlayCircle className="h-10 w-10 mb-2 opacity-60" />
                  <p className="text-sm font-medium">No valid video source configured for this lecture.</p>
                </div>
              )}
            </div>

            {activeLecture && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">{activeLecture.title}</h1>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {[activeLecture.teacherName || course.teacherName, formatDuration(activeLecture.durationSeconds)]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {parsedVideo.type === 'video' && (
                      <select
                        value={speed}
                        onChange={(e) => setSpeed(Number(e.target.value))}
                        aria-label="Playback speed"
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5 text-xs font-mono text-slate-700 dark:text-slate-200"
                      >
                        {[0.75, 1, 1.25, 1.5, 2].map((s) => (
                          <option key={s} value={s}>{s}x</option>
                        ))}
                      </select>
                    )}
                    <button
                      onClick={toggleLectureBookmark}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Bookmark className={`h-3.5 w-3.5 ${isBookmarked ? 'fill-current text-[#1D4ED8]' : ''}`} />
                      {isBookmarked ? 'Saved' : 'Bookmark'}
                    </button>
                    <button
                      onClick={toggleComplete}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                        activeProg?.completed
                          ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                          : 'bg-[#1D4ED8] text-white hover:bg-[#1E40AF]'
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {activeProg?.completed ? 'Completed' : 'Mark Complete'}
                    </button>
                  </div>
                </div>

                {activeLecture.description && (
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                    {activeLecture.description}
                  </p>
                )}

                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <button
                    disabled={activeIndex <= 0}
                    onClick={() => activeIndex > 0 && setActiveLectureId(lectures[activeIndex - 1].id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Previous
                  </button>
                  <button
                    disabled={activeIndex >= lectures.length - 1}
                    onClick={() => activeIndex < lectures.length - 1 && setActiveLectureId(lectures[activeIndex + 1].id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
                  >
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Personal Notes */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <NotebookPen className="h-4 w-4 text-[#1D4ED8]" />
                Personal Notes
              </h2>
              <form onSubmit={handleAddNote} className="space-y-3">
                <input
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  placeholder="Note heading..."
                  required
                  className={inputCls}
                />
                <textarea
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  placeholder="Write your takeaway or formula..."
                  rows={3}
                  className={inputCls}
                />
                <button
                  type="submit"
                  disabled={savingNote}
                  className="rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] cursor-pointer disabled:opacity-60"
                >
                  {savingNote ? 'Saving...' : 'Save Note'}
                </button>
              </form>
              {notes.length > 0 && (
                <div className="divide-y divide-slate-200 dark:divide-slate-800 pt-2">
                  {notes.map((n) => (
                    <div key={n.id} className="py-3 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{n.title}</p>
                        {n.content && (
                          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 whitespace-pre-line">
                            {n.content}
                          </p>
                        )}
                      </div>
                      <button
                        onClick={() => handleDeleteNote(n.id)}
                        aria-label="Delete note"
                        className="text-slate-400 hover:text-red-600 p-1 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Curriculum & Materials Sidebar */}
          <div className="lg:col-span-4 space-y-5">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] overflow-hidden">
              <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Course Curriculum</h2>
              </div>
              <div className="max-h-[460px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {subjects.length > 0 ? (
                  subjects.map((sub) => {
                    const subChs = chapters.filter((c) => c.subjectId === sub.id);
                    const subLecs = lectures.filter((l) => l.subjectId === sub.id);
                    return (
                      <div key={sub.id} className="p-3.5">
                        <p className="text-xs font-bold text-slate-900 dark:text-slate-100 mb-2">{sub.title}</p>
                        {subChs.map((ch) => {
                          const chLecs = subLecs.filter((l) => l.chapterId === ch.id);
                          return (
                            <div key={ch.id} className="mb-2 last:mb-0">
                              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1 pl-1">
                                {ch.title}
                              </p>
                              <div className="space-y-1">
                                {chLecs.map((lec) => {
                                  const isCurrent = lec.id === activeLecture?.id;
                                  const done = progressMap[lec.id]?.completed;
                                  return (
                                    <button
                                      key={lec.id}
                                      onClick={() => setActiveLectureId(lec.id)}
                                      className={`w-full text-left flex items-start gap-2.5 rounded-xl px-2.5 py-2 text-xs transition-colors cursor-pointer ${
                                        isCurrent
                                          ? 'bg-blue-50 dark:bg-blue-950/50 text-[#1D4ED8] dark:text-blue-300 font-semibold'
                                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                                      }`}
                                    >
                                      {done ? (
                                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                                      ) : (
                                        <Circle className="h-4 w-4 shrink-0 text-slate-300 dark:text-slate-600 mt-0.5" />
                                      )}
                                      <div className="min-w-0 flex-1">
                                        <p className="truncate">{lec.title}</p>
                                        <p className="text-[10px] opacity-75 font-mono tabular-nums">
                                          {formatDuration(lec.durationSeconds)}
                                        </p>
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })
                ) : (
                  <div className="p-3 space-y-1">
                    {lectures.map((lec) => (
                      <button
                        key={lec.id}
                        onClick={() => setActiveLectureId(lec.id)}
                        className={`w-full text-left flex items-center gap-2 rounded-xl px-3 py-2 text-xs cursor-pointer ${
                          lec.id === activeLecture?.id
                            ? 'bg-blue-50 dark:bg-blue-950/50 text-[#1D4ED8] font-semibold'
                            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <PlayCircle className="h-4 w-4 shrink-0" />
                        <span className="truncate">{lec.title}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Course Materials */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-3">Study Materials</h2>
              {materials.length > 0 ? (
                <div className="space-y-2">
                  {materials.map((m) => (
                    <a
                      key={m.id}
                      href={isSafeHttpUrl(m.fileUrl) ? m.fileUrl : '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 p-2.5 text-xs hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <FileText className="h-4 w-4 shrink-0 text-[#1D4ED8]" />
                        <span className="truncate font-medium text-slate-800 dark:text-slate-200">{m.title}</span>
                      </span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    </a>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">No downloadable PDFs attached yet.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
