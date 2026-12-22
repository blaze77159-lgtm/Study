import React, { useEffect, useState } from 'react';
import { ArrowRight, BarChart3, BookOpen, Video } from 'lucide-react';
import { APP_IDENTITY, BRAND_ASSETS } from '../types';

export const SplashScreen: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  useEffect(() => {
    const timer = window.setTimeout(onDone, 1250);
    return () => window.clearTimeout(timer);
  }, [onDone]);

  return (
    <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-gradient-to-br from-[#0B1120] via-[#13224A] to-[#1D4ED8] text-white px-6">
      <div className="flex flex-col items-center text-center animate-[fadeIn_0.5s_ease-out]">
        <img
          src={BRAND_ASSETS.icon}
          alt="EDU MASTER"
          referrerPolicy="no-referrer"
          className="h-24 w-24 rounded-3xl object-cover shadow-2xl ring-1 ring-white/20"
        />
        <h1 className="mt-6 text-4xl font-extrabold tracking-tight">{APP_IDENTITY.name}</h1>
        <p className="mt-2 text-xs font-semibold tracking-[0.22em] text-blue-100">
          {APP_IDENTITY.tagline}
        </p>
      </div>
      <div className="absolute bottom-10 text-center">
        <p className="text-xs font-medium tracking-wider text-blue-100/80">{APP_IDENTITY.developerCredit}</p>
      </div>
    </div>
  );
};

const SLIDES = [
  {
    icon: BookOpen,
    title: 'Structured Courses, Built for Clarity',
    description:
      'Organize learning across subjects, chapters, topics, and lectures with real-time progress synced to your account across devices.',
  },
  {
    icon: Video,
    title: 'Video Lectures & Live Schedules',
    description:
      'Resume lectures right where you left off, adjust playback speed, save timestamped personal notes, and join scheduled live classes.',
  },
  {
    icon: BarChart3,
    title: 'Timed Exams & Honest Performance Insights',
    description:
      'Attempt online tests with automatic grading, accuracy analysis, and detailed post-submission answer key reviews.',
  },
];

export const WelcomeScreen: React.FC<{ onGetStarted: () => void; onSignIn: () => void }> = ({
  onGetStarted,
  onSignIn,
}) => {
  const [slide, setSlide] = useState(0);
  const current = SLIDES[slide];
  const SlideIcon = current.icon;

  return (
    <div className="min-h-screen bg-[#F6F8FC] dark:bg-[#0B1120] flex flex-col">
      <header className="w-full max-w-6xl mx-auto flex items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2.5">
          <img
            src={BRAND_ASSETS.icon}
            alt="EDU MASTER"
            referrerPolicy="no-referrer"
            className="h-9 w-9 rounded-xl object-cover"
          />
          <span className="font-[var(--font-display)] text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {APP_IDENTITY.name}
          </span>
        </div>
        <button
          onClick={onSignIn}
          className="text-sm font-semibold text-[#1D4ED8] dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
        >
          Sign In
        </button>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-8 lg:py-14 grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-14 items-stretch">
        <div className="flex flex-col justify-center">
          <p className="text-xs font-semibold tracking-[0.18em] text-[#1D4ED8] dark:text-blue-400">
            {APP_IDENTITY.tagline}
          </p>
          <h1 className="mt-4 text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 leading-[1.12]">
            {current.title}
          </h1>
          <p className="mt-5 text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-lg">
            {current.description}
          </p>

          <div className="mt-8 flex items-center gap-2">
            {SLIDES.map((s, idx) => (
              <button
                key={s.title}
                onClick={() => setSlide(idx)}
                aria-label={`View highlight ${idx + 1}`}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  slide === idx ? 'w-8 bg-[#1D4ED8]' : 'w-2 bg-slate-300 dark:bg-slate-700'
                }`}
              />
            ))}
          </div>

          <div className="mt-9 flex flex-wrap items-center gap-3">
            {slide < SLIDES.length - 1 ? (
              <button
                onClick={() => setSlide((s) => s + 1)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] px-6 py-3 text-sm font-semibold text-white hover:bg-[#1E40AF] transition-colors cursor-pointer"
              >
                Next
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                onClick={onGetStarted}
                className="inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] px-6 py-3 text-sm font-semibold text-white hover:bg-[#1E40AF] transition-colors cursor-pointer"
              >
                Get Started
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
            <button
              onClick={onGetStarted}
              className="rounded-xl border border-slate-300 dark:border-slate-700 px-5 py-3 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-[#131C31] transition-colors cursor-pointer"
            >
              Skip to App
            </button>
          </div>

          <p className="mt-10 text-xs text-slate-500 dark:text-slate-400">
            {APP_IDENTITY.developerCredit} · Android Package: <span className="font-mono">{APP_IDENTITY.packageName}</span>
          </p>
        </div>

        <div className="relative rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] min-h-[300px] lg:min-h-[440px]">
          <img
            src={BRAND_ASSETS.welcomeHero}
            alt="Modern focused study environment"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B1120]/80 via-[#0B1120]/20 to-transparent" />
          <div className="absolute bottom-6 left-6 right-6 text-white">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 backdrop-blur-sm mb-3">
              <SlideIcon className="h-5 w-5" />
            </div>
            <p className="text-sm font-semibold text-white/95">Slide {slide + 1} of {SLIDES.length}</p>
            <p className="mt-1 text-xs text-white/80">
              Empty-ready Firebase database. Administrators create every course, lecture, material, and test directly from the CMS.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
};
