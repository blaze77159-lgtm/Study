import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Flag,
  HelpCircle,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatDuration, extractFriendlyError } from '../lib/utils';
import { ExamTest, TestAnswerKey, TestAttempt, TestQuestion } from '../types';
import { useAuth } from '../context/AuthContext';
import { ConfirmDialog, EmptyState, LoadingSpinner } from './UI';

export const TestsListView: React.FC<{
  tests: ExamTest[];
  attempts: TestAttempt[];
  isAdmin: boolean;
  onStartTest: (test: ExamTest) => void;
  onViewResult: (test: ExamTest, attempt: TestAttempt) => void;
  onOpenAdmin?: () => void;
}> = ({ tests, attempts, isAdmin, onStartTest, onViewResult, onOpenAdmin }) => {
  const attemptMap = useMemo(() => {
    const m: Record<string, TestAttempt> = {};
    attempts.forEach((a) => {
      m[a.testId] = a;
    });
    return m;
  }, [attempts]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Online Tests & Exams</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Attempt timed assessments with automatic grading and detailed performance analysis after submission.
        </p>
      </div>

      {tests.length === 0 ? (
        <EmptyState
          title="No Tests Published Yet"
          description="Administrators can create online tests, configure negative marking, and add MCQ questions from the Admin Dashboard."
          icon={<ClipboardCheck className="h-6 w-6" />}
          actionLabel={isAdmin ? 'Create Test in Admin' : undefined}
          onAction={isAdmin ? onOpenAdmin : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {tests.map((test) => {
            const attempt = attemptMap[test.id];
            const submitted = attempt?.status === 'submitted';
            return (
              <div
                key={test.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {test.durationMinutes} min · {test.totalMarks} marks · {test.questionCount} questions
                    {test.negativeMarking > 0 ? ` · -${test.negativeMarking} negative` : ''}
                  </p>
                  <h3 className="mt-2 text-lg font-bold text-slate-900 dark:text-slate-100">{test.title}</h3>
                  {test.description && (
                    <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 line-clamp-2">
                      {test.description}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                  {submitted && attempt ? (
                    <>
                      <p className="text-xs font-mono tabular-nums text-emerald-600 dark:text-emerald-400 font-semibold">
                        Score: {attempt.score ?? 0} / {attempt.totalMarks} · {attempt.accuracy ?? 0}% accuracy
                      </p>
                      <button
                        onClick={() => onViewResult(test, attempt)}
                        className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        View Analysis
                      </button>
                    </>
                  ) : (
                    <>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {attempt?.status === 'in_progress' ? 'Attempt in progress' : 'Ready to start'}
                      </p>
                      <button
                        onClick={() => onStartTest(test)}
                        className="rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] cursor-pointer"
                      >
                        {attempt?.status === 'in_progress' ? 'Resume Test' : 'Start Test'}
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const TakeTestRunner: React.FC<{
  test: ExamTest;
  onExit: () => void;
  onSubmitted: (attempt: TestAttempt) => void;
  notify: (type: 'success' | 'error' | 'info', text: string) => void;
}> = ({ test, onExit, onSubmitted, notify }) => {
  const { firebaseUser, profile } = useAuth();
  const [questions, setQuestions] = useState<TestQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [marked, setMarked] = useState<string[]>([]);
  const [remainingSec, setRemainingSec] = useState(test.durationMinutes * 60);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const attemptId = firebaseUser ? `${test.id}_${firebaseUser.uid}` : '';

  useEffect(() => {
    if (!firebaseUser) return;
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const qSnap = await getDocs(collection(db, 'tests', test.id, 'questions'));
        if (!active) return;
        const list = qSnap.docs
          .map((d) => ({ id: d.id, ...d.data() } as TestQuestion))
          .sort((a, b) => a.order - b.order);
        setQuestions(list);

        // Load or create attempt record
        const attRef = doc(db, 'testAttempts', attemptId);
        const attSnap = await getDoc(attRef);
        if (attSnap.exists()) {
          const data = { id: attSnap.id, ...attSnap.data() } as TestAttempt;
          if (data.status === 'submitted') {
            onSubmitted(data);
            return;
          }
          setAnswers(data.answers || {});
          setMarked(data.markedForReview || []);
        } else {
          await setDoc(attRef, {
            testId: test.id,
            testTitle: test.title,
            courseId: test.courseId || '',
            userId: firebaseUser.uid,
            studentName: profile?.displayName || firebaseUser.displayName || 'Student',
            answers: {},
            markedForReview: [],
            status: 'in_progress',
            totalMarks: test.totalMarks,
            startedAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        notify('error', extractFriendlyError(err));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [test.id, test.title, test.courseId, test.totalMarks, firebaseUser, attemptId, onSubmitted, profile?.displayName, notify]);

  const handleSubmit = async () => {
    if (!firebaseUser || submitting) return;
    setSubmitting(true);
    try {
      // First transition attempt to 'submitted' so Firestore rules unlock read access to answerKeys
      const attRef = doc(db, 'testAttempts', attemptId);
      const keySnapCheck = {
        answers,
        markedForReview: marked,
        status: 'submitted' as const,
        submittedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await updateDoc(attRef, keySnapCheck);

      // Now read protected answerKeys & evaluate deterministically via backend API
      const keysSnap = await getDocs(collection(db, 'tests', test.id, 'answerKeys'));
      const keyMap: Record<string, { correctIndex: number; marks: number }> = {};
      keysSnap.docs.forEach((d) => {
        const kd = d.data() as TestAnswerKey;
        const qObj = questions.find((q) => q.id === d.id);
        keyMap[d.id] = { correctIndex: kd.correctIndex, marks: qObj?.marks || 1 };
      });

      const evalRes = await fetch('/api/tests/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers, keyMap, negativeMarking: test.negativeMarking }),
      });
      const stats = await evalRes.json();

      // Update display state with calculated stats (note: rules lock post-submitted edits for non-admins,
      // so we compute and show authoritative backend stats right away in the result screen!)
      const finished: TestAttempt = {
        id: attemptId,
        testId: test.id,
        testTitle: test.title,
        courseId: test.courseId,
        userId: firebaseUser.uid,
        studentName: profile?.displayName || firebaseUser.displayName || 'Student',
        answers,
        markedForReview: marked,
        status: 'submitted',
        score: Number(stats.score || 0),
        totalMarks: Number(stats.totalMarks || test.totalMarks),
        correctCount: Number(stats.correctCount || 0),
        incorrectCount: Number(stats.incorrectCount || 0),
        skippedCount: Number(stats.skippedCount || 0),
        accuracy: Number(stats.accuracy || 0),
      };
      notify('success', 'Test submitted and evaluated.');
      onSubmitted(finished);
    } catch (err) {
      notify('error', extractFriendlyError(err));
    } finally {
      setSubmitting(false);
      setConfirmOpen(false);
    }
  };

  useEffect(() => {
    if (loading || questions.length === 0) return;
    const t = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(t);
          void handleSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [loading, questions.length]);

  if (loading) return <LoadingSpinner label="Preparing exam..." />;

  if (questions.length === 0) {
    return (
      <EmptyState
        title="No Questions Added Yet"
        description="This test does not contain any questions yet."
        icon={<HelpCircle className="h-6 w-6" />}
        actionLabel="Back to Tests"
        onAction={onExit}
      />
    );
  }

  const q = questions[currentIdx];
  const selectedOpt = answers[q.id];
  const isMarked = marked.includes(q.id);
  const answeredCount = Object.keys(answers).filter((k) => answers[k] >= 0).length;

  const toggleMark = () => {
    setMarked((prev) => (prev.includes(q.id) ? prev.filter((id) => id !== q.id) : [...prev, q.id]));
  };

  return (
    <div className="space-y-5">
      {/* Exam Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] px-5 py-3.5">
        <div className="min-w-0">
          <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 truncate">
            {test.title}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Answered {answeredCount} / {questions.length}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span
            className={`inline-flex items-center gap-1.5 font-mono tabular-nums text-sm font-bold ${
              remainingSec < 120 ? 'text-red-600 dark:text-red-400' : 'text-slate-900 dark:text-slate-100'
            }`}
          >
            <Clock className="h-4 w-4" />
            {formatDuration(remainingSec)}
          </span>
          <button
            onClick={() => setConfirmOpen(true)}
            className="rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] cursor-pointer"
          >
            Submit Test
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Question Card */}
        <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-6 space-y-6">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-mono tabular-nums font-semibold text-slate-500 dark:text-slate-400">
              Question {currentIdx + 1} of {questions.length} · {q.marks} mark{q.marks === 1 ? '' : 's'}
            </p>
            <button
              onClick={toggleMark}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold border cursor-pointer ${
                isMarked
                  ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                  : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Flag className="h-3.5 w-3.5" />
              {isMarked ? 'Marked' : 'Mark for Review'}
            </button>
          </div>

          <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 leading-relaxed">
            {q.questionText}
          </h2>

          <div className="space-y-3">
            {q.options.map((opt, idx) => {
              const active = selectedOpt === idx;
              return (
                <button
                  key={idx}
                  onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: idx }))}
                  className={`w-full text-left flex items-start gap-3 rounded-xl border p-4 text-sm transition-colors cursor-pointer ${
                    active
                      ? 'border-[#1D4ED8] bg-blue-50 dark:bg-blue-950/40 text-slate-900 dark:text-slate-100 font-medium'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-mono font-bold ${
                      active
                        ? 'bg-[#1D4ED8] text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {String.fromCharCode(65 + idx)}
                  </span>
                  <span className="leading-snug">{opt}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              onClick={() =>
                setAnswers((prev) => {
                  const next = { ...prev };
                  delete next[q.id];
                  return next;
                })
              }
              className="text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
            >
              Clear Response
            </button>
            <div className="flex items-center gap-2">
              <button
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
              >
                Previous
              </button>
              <button
                disabled={currentIdx === questions.length - 1}
                onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                className="rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        </div>

        {/* Question Palette */}
        <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-3">Question Palette</h3>
          <div className="grid grid-cols-5 gap-2">
            {questions.map((item, idx) => {
              const hasAns = answers[item.id] !== undefined && answers[item.id] >= 0;
              const isFlag = marked.includes(item.id);
              const isCur = idx === currentIdx;
              const cls = isFlag
                ? 'bg-amber-500 text-white'
                : hasAns
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300';
              return (
                <button
                  key={item.id}
                  onClick={() => setCurrentIdx(idx)}
                  className={`h-10 rounded-lg text-xs font-mono font-bold transition-transform cursor-pointer ${cls} ${
                    isCur ? 'ring-2 ring-[#1D4ED8] ring-offset-1 dark:ring-offset-[#131C31]' : ''
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            <span>Emerald: Answered</span>
            <span>Amber: Marked</span>
            <span>Gray: Unvisited</span>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Submit Examination?"
        message={`You have answered ${answeredCount} of ${questions.length} questions. After submitting, your responses are locked and answer keys will be revealed.`}
        confirmLabel="Submit Now"
        destructive={false}
        busy={submitting}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={handleSubmit}
      />
    </div>
  );
};

export const TestResultView: React.FC<{
  test: ExamTest;
  attempt: TestAttempt;
  onBack: () => void;
}> = ({ test, attempt, onBack }) => {
  const [questions, setQuestions] = useState<TestQuestion[]>([]);
  const [keyMap, setKeyMap] = useState<Record<string, TestAnswerKey>>({});
  const [computed, setComputed] = useState({
    score: attempt.score ?? 0,
    totalMarks: attempt.totalMarks || test.totalMarks,
    correctCount: attempt.correctCount ?? 0,
    incorrectCount: attempt.incorrectCount ?? 0,
    skippedCount: attempt.skippedCount ?? 0,
    accuracy: attempt.accuracy ?? 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const [qSnap, kSnap] = await Promise.all([
          getDocs(collection(db, 'tests', test.id, 'questions')),
          getDocs(collection(db, 'tests', test.id, 'answerKeys')),
        ]);
        if (!active) return;
        const qs = qSnap.docs
          .map((d) => ({ id: d.id, ...d.data() } as TestQuestion))
          .sort((a, b) => a.order - b.order);
        const km: Record<string, TestAnswerKey> = {};
        const evalMap: Record<string, { correctIndex: number; marks: number }> = {};
        kSnap.docs.forEach((d) => {
          const data = { id: d.id, ...d.data() } as TestAnswerKey;
          km[d.id] = data;
          const qObj = qs.find((item) => item.id === d.id);
          evalMap[d.id] = { correctIndex: data.correctIndex, marks: qObj?.marks || 1 };
        });
        setQuestions(qs);
        setKeyMap(km);

        // Compute deterministic stats via backend if reopening a previously submitted attempt
        const res = await fetch('/api/tests/evaluate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            answers: attempt.answers || {},
            keyMap: evalMap,
            negativeMarking: test.negativeMarking,
          }),
        });
        if (res.ok) {
          const stats = await res.json();
          setComputed({
            score: Number(stats.score || 0),
            totalMarks: Number(stats.totalMarks || test.totalMarks),
            correctCount: Number(stats.correctCount || 0),
            incorrectCount: Number(stats.incorrectCount || 0),
            skippedCount: Number(stats.skippedCount || 0),
            accuracy: Number(stats.accuracy || 0),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, `tests/${test.id}/answerKeys`);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [test.id, test.negativeMarking, test.totalMarks, attempt.answers]);

  if (loading) return <LoadingSpinner label="Loading result analysis..." />;

  const chartData = [
    { name: 'Correct', value: computed.correctCount, color: '#059669' },
    { name: 'Incorrect', value: computed.incorrectCount, color: '#DC2626' },
    { name: 'Skipped', value: computed.skippedCount, color: '#64748B' },
  ];

  return (
    <div className="space-y-6">
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Tests
      </button>

      <div>
        <p className="text-xs font-semibold text-[#1D4ED8] dark:text-blue-400">Result Summary</p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">{test.title}</h1>
      </div>

      {/* KPI Strip inspired by reference screenshot #5 */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Score</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-[#1D4ED8] dark:text-blue-400">
            {computed.score} / {computed.totalMarks}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Accuracy</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {computed.accuracy}%
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Correct</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
            {computed.correctCount}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Incorrect · Skipped</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-rose-600 dark:text-rose-400">
            {computed.incorrectCount} · <span className="text-slate-500">{computed.skippedCount}</span>
          </p>
        </div>
      </div>

      {/* Breakdown Chart */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-6">
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-4">Performance Breakdown</h2>
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                {chartData.map((d) => (
                  <Cell key={d.name} fill={d.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Detailed Answer Key Review */}
      <div className="space-y-3">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Answer Review</h2>
        {questions.map((q, idx) => {
          const picked = attempt.answers?.[q.id];
          const key = keyMap[q.id];
          const isCorrect = picked !== undefined && key && picked === key.correctIndex;
          const isSkipped = picked === undefined || picked < 0;
          return (
            <div
              key={q.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {idx + 1}. {q.questionText}
                </p>
                {isSkipped ? (
                  <span className="text-xs font-semibold text-slate-500 shrink-0">Skipped</span>
                ) : isCorrect ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 shrink-0">
                    <CheckCircle2 className="h-4 w-4" /> Correct
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 shrink-0">
                    <XCircle className="h-4 w-4" /> Incorrect
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {q.options.map((opt, oi) => {
                  const isAns = key?.correctIndex === oi;
                  const isPick = picked === oi;
                  const style = isAns
                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200 font-semibold'
                    : isPick && !isAns
                    ? 'border-red-500 bg-red-50 dark:bg-red-950/30 text-red-900 dark:text-red-200'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400';
                  return (
                    <div key={oi} className={`rounded-lg border px-3 py-2 ${style}`}>
                      {String.fromCharCode(65 + oi)}. {opt}
                    </div>
                  );
                })}
              </div>
              {key?.explanation && (
                <p className="text-xs text-slate-600 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <strong>Explanation:</strong> {key.explanation}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
