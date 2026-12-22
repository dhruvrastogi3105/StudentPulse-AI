import React from "react";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  FileText,
  Mic,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Target,
} from "lucide-react";
import { ThemeMode } from "../types";

interface LandingPageProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onStartOnboarding: () => void;
  onOpenAuth: (mode: "signin" | "signup") => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  theme,
  onToggleTheme,
  onStartOnboarding,
  onOpenAuth,
}) => {
  return (
    <div className="min-h-screen flex flex-col bg-[#F5F5F7] text-[#1D1D1F] dark:bg-[#080C16] dark:text-[#F5F5F7] transition-colors relative overflow-hidden">
      {/* Subtle Apple-style ambient radial glow */}
      <div className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[900px] h-[420px] rounded-full bg-teal-500/10 dark:bg-teal-500/15 blur-3xl" />

      {/* Header */}
      <header className="border-b border-black/[0.06] dark:border-white/[0.08] bg-white/75 dark:bg-[#0D1322]/75 backdrop-blur-xl sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-navy-900 dark:bg-teal-500/15 border border-navy-800 dark:border-teal-500/30 text-teal-400 flex items-center justify-center">
              <Activity className="w-4 h-4" />
            </div>
            <span className="font-semibold text-base tracking-tight">StudentPulse AI</span>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={onToggleTheme}
              className="p-2 rounded-lg border border-slate-200 dark:border-navy-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-navy-800 transition-colors"
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
              title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              onClick={() => onOpenAuth("signin")}
              className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-navy-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-navy-800 transition-colors"
            >
              Sign In
            </button>
            <button
              onClick={() => onOpenAuth("signup")}
              className="hidden sm:inline-flex px-3.5 py-2 text-xs font-medium rounded-lg border border-teal-500/40 text-teal-700 dark:text-teal-300 hover:bg-teal-500/10 transition-colors"
            >
              Sign Up
            </button>
            <button
              onClick={onStartOnboarding}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-teal-600 hover:bg-teal-500 text-white transition-colors"
            >
              Get Started
            </button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="flex-1">
        <section className="max-w-5xl mx-auto px-5 sm:px-8 pt-14 pb-16 sm:pt-20 sm:pb-24">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-teal-500/10 text-teal-700 dark:text-teal-300 border border-teal-500/25 mb-6">
            <ShieldCheck className="w-3.5 h-3.5" />
            Explainable Career Readiness • No Black-Box Scores
          </div>

          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight max-w-3xl">
            Practise role-specific AI interviews. See your real readiness.
          </h1>

          <p className="mt-5 text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
            Pick a target career role, complete an adaptive 5-question interview tailored to your skill gaps, and get rubric-backed scores with verbatim quotes from your answers.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <button
              onClick={onStartOnboarding}
              className="px-6 py-3 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors shadow-sm"
            >
              Get Started
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => onOpenAuth("signup")}
              className="px-6 py-3 rounded-xl border border-slate-300 dark:border-navy-700 bg-white dark:bg-navy-900 hover:bg-slate-50 dark:hover:bg-navy-800 text-slate-800 dark:text-slate-100 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors"
            >
              Sign Up
            </button>
            <button
              onClick={() => onOpenAuth("signin")}
              className="px-6 py-3 rounded-xl border border-slate-300 dark:border-navy-700 bg-white/60 dark:bg-navy-900/60 hover:bg-slate-50 dark:hover:bg-navy-800 text-slate-700 dark:text-slate-200 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors"
            >
              Sign In
            </button>
          </div>

          {/* 3 Pillars */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-14">
            <div className="p-6 rounded-xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700/80 shadow-card">
              <div className="w-9 h-9 rounded-lg bg-teal-500/10 text-teal-600 dark:text-teal-400 flex items-center justify-center mb-4">
                <Target className="w-4 h-4" />
              </div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                1. Role-Weighted Readiness
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                Unmeasured skills are never assumed to be zero. Coverage below 70% is transparently marked Provisional.
              </p>
            </div>

            <div className="p-6 rounded-xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700/80 shadow-card">
              <div className="w-9 h-9 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-4">
                <Mic className="w-4 h-4" />
              </div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                2. Adaptive AI Interviews
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                Questions target your highest-need skills across technical, behavioural, and project-based prompts with voice or text input.
              </p>
            </div>

            <div className="p-6 rounded-xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700/80 shadow-card">
              <div className="w-9 h-9 rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center mb-4">
                <FileText className="w-4 h-4" />
              </div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                3. Explainable Feedback & Plan
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                See 0–5 ratings on accuracy, relevance, clarity, and examples with quoted lines, a better sample answer, and a weekly plan.
              </p>
            </div>
          </div>

          {/* Transparency Strip */}
          <div className="mt-10 p-4 rounded-xl bg-white dark:bg-navy-900/70 border border-slate-200 dark:border-navy-700/70 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600 dark:text-slate-400">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-teal-500" />
              <span>Data stays in your browser storage. Sample data is clearly labelled Demo.</span>
            </div>
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-teal-500" />
                GitHub Import
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-teal-500" />
                Resume & JD Match
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-teal-500" />
                Skill Passport
              </span>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
